import { Card, SimpleGrid, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, LoadingState } from '../components/PageState';
import {
  getActivity,
  getAttendanceOverview,
  getByFaculty,
  getCampaignsByType,
  getDashboard,
  getDonationsProgress,
  getEventsByStatus,
  getEventsTrend,
  getTopEvents,
  getTopVolunteers,
  getVolunteerHours,
} from '../features/statistics/api';

const CHART_COLORS = ['#228BE6', '#40C057', '#FAB005', '#FA5252', '#7950F2', '#15AABF', '#E64980', '#82C91E'];

function filterChartData<T extends { count?: number; Count?: number }>(data: T[]): T[] {
  return data.filter((row) => (row.count ?? row.Count ?? 0) > 0);
}

function ColoredPie({
  data,
  nameKey,
  valueKey,
}: {
  data: Array<Record<string, unknown>>;
  nameKey: string;
  valueKey: string;
}) {
  const chartData = filterChartData(data as Array<{ count: number }>);
  if (!chartData.length) {
    return <Text c="dimmed" size="sm">Недостаточно данных для диаграммы</Text>;
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie data={chartData} dataKey={valueKey} nameKey={nameKey} outerRadius={100} label>
          {chartData.map((_, index) => (
            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function StatisticsPage() {
  const dashboardQuery = useQuery({ queryKey: ['stats-dashboard'], queryFn: getDashboard });
  const activityQuery = useQuery({ queryKey: ['stats-activity'], queryFn: getActivity });
  const facultyQuery = useQuery({ queryKey: ['stats-faculty'], queryFn: getByFaculty });
  const topVolunteersQuery = useQuery({ queryKey: ['stats-top-volunteers'], queryFn: getTopVolunteers });
  const topEventsQuery = useQuery({ queryKey: ['stats-top-events'], queryFn: getTopEvents });
  const eventsTrendQuery = useQuery({ queryKey: ['stats-events-trend'], queryFn: getEventsTrend });
  const donationsProgressQuery = useQuery({ queryKey: ['stats-donations-progress'], queryFn: getDonationsProgress });
  const eventsByStatusQuery = useQuery({ queryKey: ['stats-events-by-status'], queryFn: getEventsByStatus });
  const campaignsByTypeQuery = useQuery({ queryKey: ['stats-campaigns-by-type'], queryFn: getCampaignsByType });
  const volunteerHoursQuery = useQuery({ queryKey: ['stats-volunteer-hours'], queryFn: getVolunteerHours });
  const attendanceQuery = useQuery({ queryKey: ['stats-attendance-overview'], queryFn: getAttendanceOverview });

  const queries = [
    dashboardQuery,
    activityQuery,
    facultyQuery,
    topVolunteersQuery,
    topEventsQuery,
    eventsTrendQuery,
    donationsProgressQuery,
    eventsByStatusQuery,
    campaignsByTypeQuery,
    volunteerHoursQuery,
    attendanceQuery,
  ];

  if (queries.some((q) => q.isLoading)) return <LoadingState />;
  if (queries.some((q) => q.isError)) return <ErrorState message="Не удалось загрузить аналитику" />;

  const topVolunteersChart = (topVolunteersQuery.data ?? []).map((row: { fullName?: string; count: number }) => ({
    name: row.fullName ?? 'Волонтёр',
    count: row.count,
  }));

  const topEventsChart = (topEventsQuery.data ?? []).map((row: { eventTitle?: string; count: number }) => ({
    name: row.eventTitle ?? 'Мероприятие',
    count: row.count,
  }));

  const donationsChart = (donationsProgressQuery.data ?? []).map(
    (row: { title: string; moneyCollected: number; moneyTarget: number; inKindCollected: number; inKindTarget: number }) => ({
      name: row.title.length > 22 ? `${row.title.slice(0, 22)}…` : row.title,
      money: row.moneyCollected,
      moneyTarget: row.moneyTarget || 0,
      inKind: row.inKindCollected,
      inKindTarget: row.inKindTarget || 0,
    })
  );

  return (
    <>
      <Title order={2} mb="md">Статистика и аналитика</Title>
      <SimpleGrid cols={{ base: 1, md: 4 }} mb="md">
        <Card withBorder><Text fw={700}>Пользователи</Text><Text size="xl">{dashboardQuery.data.users}</Text></Card>
        <Card withBorder><Text fw={700}>Мероприятия</Text><Text size="xl">{dashboardQuery.data.events}</Text></Card>
        <Card withBorder><Text fw={700}>Закрытые</Text><Text size="xl">{dashboardQuery.data.closedEvents}</Text></Card>
        <Card withBorder>
          <Text fw={700}>Волонтёрские часы</Text>
          <Text size="xl">{volunteerHoursQuery.data?.totalHours ?? 0}</Text>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} mb="md">
        <Card withBorder>
          <Text fw={600} mb="sm">Динамика записей и уникальных волонтёров (12 мес.)</Text>
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={activityQuery.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="registrations" fill="#74C0FC" name="Записи" barSize={18} />
              <Line type="monotone" dataKey="volunteers" stroke="#228BE6" strokeWidth={3} name="Уникальные волонтёры" dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Тренд мероприятий (12 месяцев)</Text>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={eventsTrendQuery.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="created" fill="#4C6EF5" name="Создано" />
              <Bar dataKey="closed" fill="#2F9E44" name="Завершено" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Волонтёрские часы по месяцам</Text>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={volunteerHoursQuery.data?.byMonth ?? []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="hours" fill="#7950F2" name="Часы" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Посещаемость мероприятий</Text>
          <ColoredPie data={attendanceQuery.data ?? []} nameKey="name" valueKey="count" />
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Топ-10 волонтёров по участию</Text>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={topVolunteersChart} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" name="Участий" fill="#228BE6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Топ-10 мероприятий по числу участников</Text>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={topEventsChart} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" name="Участников" fill="#40C057" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Активность по факультетам</Text>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={facultyQuery.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="faculty" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Волонтёры">
                {facultyQuery.data.map((_: unknown, index: number) => (
                  <Cell key={`faculty-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Мероприятия по статусам</Text>
          <ColoredPie data={eventsByStatusQuery.data ?? []} nameKey="name" valueKey="count" />
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">Кампании пожертвований по типам</Text>
          <ColoredPie data={campaignsByTypeQuery.data ?? []} nameKey="name" valueKey="count" />
        </Card>
      </SimpleGrid>

      <Card withBorder>
        <Text fw={600} mb="sm">Прогресс пожертвований (деньги и вещи)</Text>
        {donationsChart.length > 0 ? (
          <ResponsiveContainer width="100%" height={360}>
            <BarChart data={donationsChart}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="money" fill="#228BE6" name="Собрано денег" />
              <Bar dataKey="moneyTarget" fill="#A5D8FF" name="Цель (деньги)" />
              <Bar dataKey="inKind" fill="#40C057" name="Собрано вещей" />
              <Bar dataKey="inKindTarget" fill="#B2F2BB" name="Цель (вещи)" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <Table withTableBorder>
            <Table.Tbody>
              <Table.Tr>
                <Table.Td>
                  <Text c="dimmed" size="sm">Нет активных кампаний для отображения</Text>
                </Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
