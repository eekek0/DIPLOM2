import {
  ActionIcon,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Table,
  MultiSelect,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDebouncedValue } from '@mantine/hooks';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import {
  cancelEvent,
  createEvent,
  getLeaderEvent,
  getLeaderEvents,
  publishEvent,
  updateEvent,
  type EventItem,
  type UpsertEventPayload,
} from '../features/events/api';
import {
  eventDirectionOptions,
  eventDirectionTitle,
  eventScopeOptions,
  formatEventStatus,
  formatRewardLabel,
  normalizeRewardCodes,
  parseRewards,
  rewardOptions,
} from '../utils/labels';

const requirementSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Укажите название'),
  requiredQuantity: z.number().int().positive(),
});

const schema = z.object({
  title: z.string().min(3, 'Минимум 3 символа'),
  description: z.string().min(10, 'Минимум 10 символов'),
  coverImageObjectKey: z.string().url('Укажите корректную ссылку').optional().or(z.literal('')),
  location: z.string().min(2),
  startDateTime: z.date(),
  estimatedDurationMinutes: z.number().int().positive(),
  scope: z.enum(['University', 'InterUniversity', 'City', 'International', 'Republican']),
  direction: z.enum([
    'OrphanagePatronage',
    'ElderlyPatronage',
    'SocialPsychLegalSupport',
    'EnvironmentalProtection',
    'IntellectualDevelopment',
    'SportsTourism',
    'InformationSupport',
    'CreativeDevelopment',
    'LeisureActivities',
    'RestorationAssistance',
    'MilitaryGravesCare',
    'HeritageConservation',
  ]),
  rewardTags: z.array(z.string()),
  requirements: z.array(requirementSchema),
});

type FormValues = z.infer<typeof schema>;

function mapEventScope(value: string | number | undefined): FormValues['scope'] {
  const v = String(value ?? 'University');
  if (v === '1' || v === 'University') return 'University';
  if (v === '2' || v === 'InterUniversity') return 'InterUniversity';
  if (v === '3' || v === 'City') return 'City';
  if (v === '4' || v === 'International') return 'International';
  return 'Republican';
}

function mapEventDirection(value: string | number | undefined): FormValues['direction'] {
  const v = String(value ?? 'EnvironmentalProtection');
  const codes = [
    'OrphanagePatronage',
    'ElderlyPatronage',
    'SocialPsychLegalSupport',
    'EnvironmentalProtection',
    'IntellectualDevelopment',
    'SportsTourism',
    'InformationSupport',
    'CreativeDevelopment',
    'LeisureActivities',
    'RestorationAssistance',
    'MilitaryGravesCare',
    'HeritageConservation',
  ] as const;
  if (codes.includes(v as (typeof codes)[number])) return v as FormValues['direction'];
  const n = Number(v);
  if (n >= 1 && n <= 12) return codes[n - 1];
  return 'EnvironmentalProtection';
}

const statusFilterOptions = [
  { value: '', label: 'Все статусы' },
  { value: 'Draft', label: 'Черновик' },
  { value: 'Published', label: 'Опубликовано' },
  { value: 'InProgress', label: 'В процессе' },
  { value: 'Closed', label: 'Завершено' },
  { value: 'Cancelled', label: 'Отменено' },
];

function toPayload(values: FormValues): UpsertEventPayload {
  return {
    title: values.title,
    description: values.description,
    coverImageObjectKey: values.coverImageObjectKey || null,
    location: values.location,
    startDateTime: values.startDateTime.toISOString(),
    estimatedDurationMinutes: values.estimatedDurationMinutes,
    scope: values.scope,
    direction: values.direction,
    rewards: JSON.stringify(normalizeRewardCodes(values.rewardTags)),
    requirements: values.requirements.map((r) => ({
      id: r.id,
      name: r.name,
      requiredQuantity: r.requiredQuantity,
    })),
  };
}

function eventToForm(event: EventItem): FormValues {
  return {
    title: event.title,
    description: event.description,
    coverImageObjectKey: event.coverImageObjectKey ?? '',
    location: event.location,
    startDateTime: new Date(event.startDateTime),
    estimatedDurationMinutes: event.estimatedDurationMinutes,
    scope: mapEventScope(event.scope),
    direction: mapEventDirection(event.direction),
    rewardTags: normalizeRewardCodes(parseRewards(event.rewards)),
    requirements: (event.requirements ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      requiredQuantity: r.requiredQuantity,
    })),
  };
}

export function LeaderEventsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('createdDesc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);

  const listQuery = useQuery({
    queryKey: ['leader-events', page, debouncedSearch, status, sort],
    queryFn: () =>
      getLeaderEvents({
        page,
        pageSize: 10,
        search: debouncedSearch || undefined,
        status: status || undefined,
        sort,
      }),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      coverImageObjectKey: '',
      location: '',
      startDateTime: new Date(),
      estimatedDurationMinutes: 120,
      scope: 'University',
      direction: 'EnvironmentalProtection',
      rewardTags: [],
      requirements: [],
    },
  });

  const requirementsField = useFieldArray({ control: form.control, name: 'requirements' });

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = toPayload(values);
      if (editing) {
        await updateEvent(editing.id, payload);
      } else {
        await createEvent(payload);
      }
    },
    onSuccess: async () => {
      notifications.show({ color: 'green', message: editing ? 'Мероприятие обновлено' : 'Мероприятие создано' });
      await queryClient.invalidateQueries({ queryKey: ['leader-events'] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      setModalOpen(false);
      setEditing(null);
      form.reset();
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось сохранить мероприятие' }),
  });

  const publishMutation = useMutation({
    mutationFn: publishEvent,
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Мероприятие опубликовано' });
      await queryClient.invalidateQueries({ queryKey: ['leader-events'] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: cancelEvent,
    onSuccess: async () => {
      notifications.show({ color: 'orange', message: 'Мероприятие отменено' });
      await queryClient.invalidateQueries({ queryKey: ['leader-events'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: '',
      description: '',
      coverImageObjectKey: '',
      location: '',
      startDateTime: new Date(),
      estimatedDurationMinutes: 120,
      scope: 'University',
      direction: 'EnvironmentalProtection',
      rewardTags: [],
      requirements: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (event: EventItem) => {
    try {
      const full = await getLeaderEvent(event.id);
      setEditing(full);
      form.reset(eventToForm(full));
      setModalOpen(true);
    } catch {
      notifications.show({ color: 'red', message: 'Не удалось загрузить мероприятие для редактирования' });
    }
  };

  const tableRows = useMemo(() => listQuery.data?.items ?? [], [listQuery.data?.items]);

  if (listQuery.isLoading) return <LoadingState />;
  if (listQuery.isError) return <ErrorState message="Не удалось загрузить список мероприятий" />;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Управление мероприятиями</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
          Создать мероприятие
        </Button>
      </Group>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по названию, описанию, локации"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'createdDesc', label: 'Сначала новые' },
          { value: 'startAsc', label: 'По дате начала' },
          { value: 'titleAsc', label: 'По названию' },
        ]}
        page={page}
        totalPages={listQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <Select
            label="Статус"
            data={statusFilterOptions}
            value={status}
            onChange={(v) => {
              setStatus(v ?? '');
              setPage(1);
            }}
            style={{ flex: '0 1 200px' }}
          />
        }
      />

      {!tableRows.length ? (
        <EmptyState title="Мероприятия не найдены" />
      ) : (
        <Card withBorder>
          <Table withTableBorder striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Название</Table.Th>
                <Table.Th>Дата</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Действия</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tableRows.map((event) => (
                <Table.Tr key={event.id}>
                  <Table.Td>
                    <Text fw={600}>{event.title}</Text>
                    <Text size="xs" c="dimmed">{event.location}</Text>
                  </Table.Td>
                  <Table.Td>{new Date(event.startDateTime).toLocaleString()}</Table.Td>
                  <Table.Td>{formatEventStatus(event.status)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <ActionIcon variant="light" aria-label="Редактировать" onClick={() => openEdit(event)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      {String(event.status) === 'Draft' || event.status === 1 ? (
                        <Button size="xs" variant="light" loading={publishMutation.isPending} onClick={() => publishMutation.mutate(event.id)}>
                          Опубликовать
                        </Button>
                      ) : null}
                      {String(event.status) !== 'Cancelled' && String(event.status) !== 'Closed' && event.status !== 5 && event.status !== 4 ? (
                        <Button size="xs" variant="subtle" color="red" loading={cancelMutation.isPending} onClick={() => cancelMutation.mutate(event.id)}>
                          Отменить
                        </Button>
                      ) : null}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      <Modal
        opened={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Редактирование мероприятия' : 'Новое мероприятие'}
        size="lg"
      >
        <Stack component="form" onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}>
          <Controller control={form.control} name="title" render={({ field, fieldState }) => <TextInput label="Название" {...field} error={fieldState.error?.message} />} />
          <Controller control={form.control} name="description" render={({ field, fieldState }) => <Textarea label="Описание" minRows={3} {...field} error={fieldState.error?.message} />} />
          <Controller control={form.control} name="coverImageObjectKey" render={({ field, fieldState }) => <TextInput label="Ссылка на обложку (фото)" placeholder="https://..." {...field} value={field.value ?? ''} error={fieldState.error?.message} />} />
          <Controller control={form.control} name="location" render={({ field, fieldState }) => <TextInput label="Место проведения" {...field} error={fieldState.error?.message} />} />
          <Controller
            control={form.control}
            name="startDateTime"
            render={({ field, fieldState }) => (
              <DateTimePicker
                label="Дата и время начала"
                value={field.value}
                onChange={(v) => field.onChange(v ?? new Date())}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller control={form.control} name="estimatedDurationMinutes" render={({ field, fieldState }) => <NumberInput label="Длительность (мин.)" min={1} value={field.value} onChange={(v) => field.onChange(Number(v))} error={fieldState.error?.message} />} />
          <Group grow align="flex-start">
            <Controller
              control={form.control}
              name="scope"
              render={({ field, fieldState }) => (
                <Select
                  label="Уровень"
                  data={eventScopeOptions}
                  value={field.value}
                  onChange={(v) => field.onChange(v ?? 'University')}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="direction"
              render={({ field, fieldState }) => (
                <Select
                  label="Направление"
                  data={eventDirectionOptions}
                  value={field.value}
                  onChange={(v) => field.onChange(v ?? 'EnvironmentalProtection')}
                  error={fieldState.error?.message}
                  searchable
                  description={eventDirectionTitle(field.value)}
                />
              )}
            />
          </Group>
          <Controller
            control={form.control}
            name="rewardTags"
            render={({ field }) => (
              <MultiSelect
                label="Бонусы за участие"
                data={rewardOptions}
                value={field.value}
                onChange={field.onChange}
                placeholder="Выберите бонусы"
                searchable
                clearable
              />
            )}
          />

          <Text fw={600}>Требования и ресурсы</Text>
          {requirementsField.fields.map((field, index) => (
            <Group key={field.id} align="flex-end" grow>
              <Controller control={form.control} name={`requirements.${index}.name`} render={({ field: f, fieldState }) => <TextInput label="Название" {...f} error={fieldState.error?.message} />} />
              <Controller control={form.control} name={`requirements.${index}.requiredQuantity`} render={({ field: f, fieldState }) => <NumberInput label="Кол-во" min={1} value={f.value} onChange={(v) => f.onChange(Number(v))} error={fieldState.error?.message} />} />
              <ActionIcon color="red" variant="light" onClick={() => requirementsField.remove(index)} mb={4}>
                <IconTrash size={16} />
              </ActionIcon>
            </Group>
          ))}
          <Button type="button" variant="light" onClick={() => requirementsField.append({ name: '', requiredQuantity: 1 })}>
            Добавить требование
          </Button>

          {editing && parseRewards(editing.rewards).length > 0 && (
            <Text size="sm" c="dimmed">
              Текущие бонусы: {parseRewards(editing.rewards).map(formatRewardLabel).join(', ')}
            </Text>
          )}

          <Group justify="flex-end">
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Сохранить изменения' : 'Создать черновик'}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
