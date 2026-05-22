import { Badge, Button, Card, Grid, Group, SimpleGrid, Stack, Switch, Table, Text, TextInput, Title } from '@mantine/core';
import { VolunteerActivityStars, VolunteerNameWithStars } from '../components/VolunteerActivityStars';
import { VolunteerRatingGuide } from '../components/VolunteerRatingGuide';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { z } from 'zod';
import { apiClient } from '../api/apiClient';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getMyProfile, getMyStatistics, updateMyProfile } from '../features/profile/api';
import { formatRewardLabel, parseRewards } from '../utils/labels';

const CHART_COLORS = ['#228BE6', '#40C057', '#FAB005', '#7950F2', '#FA5252', '#15AABF'];

const schema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(5),
  telegram: z.string().optional(),
  about: z.string().optional(),
  skills: z.string().optional(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card withBorder padding="md">
      <Text size="sm" c="dimmed">{label}</Text>
      <Text fw={700} size="xl" mt={4}>{value}</Text>
    </Card>
  );
}

export function ProfilePage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: ['me-profile'], queryFn: getMyProfile });
  const statsQuery = useQuery({ queryKey: ['me-statistics'], queryFn: getMyStatistics });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: {
      fullName: profileQuery.data?.fullName ?? '',
      phone: profileQuery.data?.phoneNumber ?? profileQuery.data?.phone ?? '',
      telegram: profileQuery.data?.telegram ?? '',
      about: profileQuery.data?.about ?? '',
      skills: profileQuery.data?.skills ?? '',
      isActive: profileQuery.data?.volunteerActivityState !== 2,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      await updateMyProfile({
        fullName: values.fullName,
        phone: values.phone,
        telegram: values.telegram,
        about: values.about,
        skills: values.skills,
      });
      await apiClient.patch('/api/v1/me/volunteer-activity', { state: values.isActive ? 1 : 2 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me-profile'] });
    },
  });

  if (profileQuery.isLoading || statsQuery.isLoading) return <LoadingState />;
  if (profileQuery.isError) return <ErrorState message="Не удалось загрузить профиль" />;
  if (statsQuery.isError) return <ErrorState message="Не удалось загрузить статистику" />;
  if (!profileQuery.data || !statsQuery.data) return <EmptyState title="Профиль не найден" />;

  const stats = statsQuery.data;
  const hoursChartData = stats.hoursByMonth.filter((x) => x.hours > 0);
  const scopeChartData = stats.eventsByScope.filter((x) => x.count > 0);

  return (
    <Stack>
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap={4}>
          <Title order={2}>Профиль волонтёра</Title>
          <VolunteerNameWithStars
            name={profileQuery.data.fullName ?? 'Волонтёр'}
            stars={stats.activityStars}
            nameSize="lg"
          />
        </Stack>
      </Group>

      <VolunteerRatingGuide />

      <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }} spacing="md">
        <Card withBorder padding="md">
          <Text size="sm" c="dimmed">Рейтинг активности</Text>
          {stats.activityStars > 0 ? (
            <VolunteerActivityStars stars={stats.activityStars} size={22} />
          ) : (
            <Text size="sm" c="dimmed" mt={8}>
              Пока без звёзд
            </Text>
          )}
        </Card>
        <StatCard label="Волонтёрские часы" value={stats.totalHours} />
        <StatCard label="Посещено мероприятий" value={stats.eventsAttended} />
        <StatCard label="Записей на мероприятия" value={stats.totalRegistered} />
        <StatCard label="Отмены участия" value={stats.eventsCancelled} />
        <StatCard label="Ожидают отметки" value={stats.eventsPending} />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Card withBorder>
          <Text fw={600} mb="md">Активность по месяцам (часы)</Text>
          {hoursChartData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={hoursChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="hours" name="Часы" fill="#228BE6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Text c="dimmed" size="sm">Пока нет данных о посещённых мероприятиях</Text>
          )}
        </Card>

        <Card withBorder>
          <Text fw={600} mb="md">Мероприятия по уровню</Text>
          {scopeChartData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={scopeChartData} dataKey="count" nameKey="scopeLabel" outerRadius={90} label>
                  {scopeChartData.map((_, index) => (
                    <Cell key={`scope-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <Text c="dimmed" size="sm">Нет завершённых посещений для распределения</Text>
          )}
        </Card>
      </SimpleGrid>

      <Card withBorder>
        <Group justify="space-between" mb="md">
          <Text fw={600}>История посещённых мероприятий</Text>
          {stats.eventsMissed > 0 && (
            <Text size="sm" c="dimmed">Неявок: {stats.eventsMissed}</Text>
          )}
        </Group>
        {!stats.attendedHistory.length ? (
          <Text c="dimmed" size="sm">Вы ещё не отмечены как участник завершённых мероприятий</Text>
        ) : (
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Мероприятие</Table.Th>
                <Table.Th>Дата</Table.Th>
                <Table.Th>Уровень</Table.Th>
                <Table.Th>Часы</Table.Th>
                <Table.Th>Бонусы</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {stats.attendedHistory.map((row) => {
                const rewards = parseRewards(row.rewards);
                return (
                  <Table.Tr key={row.eventId}>
                    <Table.Td>{row.title}</Table.Td>
                    <Table.Td>{new Date(row.startDateTime).toLocaleString()}</Table.Td>
                    <Table.Td>{row.scopeLabel}</Table.Td>
                    <Table.Td>{row.hours}</Table.Td>
                    <Table.Td>
                      <Group gap={4}>
                        {rewards.map((r) => (
                          <Badge key={r} size="sm" variant="light">{formatRewardLabel(r)}</Badge>
                        ))}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Button component={Link} to={`/events/${row.eventId}`} size="xs" variant="light">
                        Открыть
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        )}
      </Card>

      <Title order={3}>Личные данные</Title>
      <Card withBorder component="form" onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}>
        <Grid>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Controller control={form.control} name="fullName" render={({ field, fieldState }) => <TextInput label="ФИО" {...field} error={fieldState.error?.message} />} />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Controller control={form.control} name="phone" render={({ field, fieldState }) => <TextInput label="Телефон" {...field} error={fieldState.error?.message} />} />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Controller control={form.control} name="telegram" render={({ field }) => <TextInput label="Telegram" {...field} value={field.value ?? ''} />} />
          </Grid.Col>
          <Grid.Col span={12}>
            <Controller control={form.control} name="about" render={({ field }) => <TextInput label="О себе" {...field} value={field.value ?? ''} />} />
          </Grid.Col>
          <Grid.Col span={12}>
            <Controller control={form.control} name="skills" render={({ field }) => <TextInput label="Навыки" {...field} value={field.value ?? ''} />} />
          </Grid.Col>
          <Grid.Col span={12}>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={(event) => field.onChange(event.currentTarget?.checked ?? false)}
                  label="Активен"
                />
              )}
            />
          </Grid.Col>
        </Grid>
        <Button type="submit" mt="md" loading={saveMutation.isPending}>Сохранить профиль</Button>
      </Card>
    </Stack>
  );
}
