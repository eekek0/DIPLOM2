import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import {
  closeCampaign,
  createCampaign,
  getLeaderCampaign,
  getLeaderCampaigns,
  updateCampaign,
  type LeaderCampaign,
  type UpsertCampaignPayload,
} from '../features/donations/leaderApi';
import { formatDonationStatus } from '../utils/labels';

const emptyOrUrl = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s === '' || z.url().safeParse(s).success, 'Некорректный URL');

const needSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Укажите название'),
  requiredQuantity: z.number().int().positive(),
  comment: z.string().max(500).optional(),
});

const draftNeedSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  requiredQuantity: z.number().int().positive(),
  comment: z.string().max(500).optional(),
});

const schema = z
  .object({
    title: z.string().min(3, 'Минимум 3 символа'),
    description: z.string().min(5, 'Минимум 5 символов'),
    coverImageObjectKey: emptyOrUrl,
    campaignType: z.enum(['Money', 'InKind', 'Mixed']),
    startDate: z.date({ error: 'Укажите дату начала' }),
    endDate: z.date({ error: 'Укажите дату окончания' }),
    moneyTargetAmount: z.number().nonnegative().optional(),
    externalMoneyUrl: emptyOrUrl,
    paymentDetails: z.string().max(1000).optional(),
    needs: z.array(draftNeedSchema),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({ code: 'custom', message: 'Окончание не может быть раньше начала', path: ['endDate'] });
    }
    data.needs.forEach((need, index) => {
      if (!need.name.trim()) return;
      const parsed = needSchema.safeParse(need);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: ['needs', index, ...(issue.path ?? [])] }));
      }
    });
  });

type FormValues = z.infer<typeof schema>;

const typeOptions = [
  { value: 'Money', label: 'Денежная' },
  { value: 'InKind', label: 'Вещевые' },
  { value: 'Mixed', label: 'Смешанная' },
];

const statusOptions = [
  { value: '', label: 'Все статусы' },
  { value: 'Active', label: 'Активные' },
  { value: 'Closed', label: 'Закрытые' },
];

function mapCampaignType(value: string | number): FormValues['campaignType'] {
  const v = String(value);
  if (v === '1' || v === 'Money') return 'Money';
  if (v === '2' || v === 'InKind') return 'InKind';
  return 'Mixed';
}

function toPayload(values: FormValues): UpsertCampaignPayload {
  return {
    title: values.title,
    description: values.description,
    coverImageObjectKey: values.coverImageObjectKey || null,
    campaignType: values.campaignType,
    startDate: values.startDate.toISOString().slice(0, 10),
    endDate: values.endDate.toISOString().slice(0, 10),
    moneyTargetAmount: values.moneyTargetAmount ?? null,
    externalMoneyUrl: values.externalMoneyUrl || null,
    paymentDetails: values.paymentDetails || null,
    needs: values.needs
      .filter((n) => n.name.trim())
      .map((n) => ({
        id: n.id,
        name: n.name.trim(),
        requiredQuantity: n.requiredQuantity,
        comment: n.comment?.trim() || undefined,
      })),
  };
}

export function LeaderDonationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('dateDesc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['leader-donations', page, debouncedSearch, status, sort],
    queryFn: () =>
      getLeaderCampaigns({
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
      campaignType: 'Mixed',
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 3600 * 1000),
      moneyTargetAmount: 0,
      externalMoneyUrl: '',
      paymentDetails: '',
      needs: [],
    },
  });

  const needsField = useFieldArray({ control: form.control, name: 'needs' });

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = toPayload(values);
      if (editingId) await updateCampaign(editingId, payload);
      else await createCampaign(payload);
    },
    onSuccess: async () => {
      notifications.show({ color: 'green', message: editingId ? 'Кампания обновлена' : 'Кампания создана' });
      await queryClient.invalidateQueries({ queryKey: ['leader-donations'] });
      await queryClient.invalidateQueries({ queryKey: ['donation-campaigns'] });
      setModalOpen(false);
      setEditingId(null);
      form.reset();
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string; title?: string } } })?.response?.data?.message ??
        (err as { response?: { data?: { title?: string } } })?.response?.data?.title ??
        'Не удалось сохранить кампанию';
      notifications.show({ color: 'red', message });
    },
  });

  const closeMutation = useMutation({
    mutationFn: closeCampaign,
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Кампания закрыта' });
      await queryClient.invalidateQueries({ queryKey: ['leader-donations'] });
    },
  });

  const openCreate = () => {
    setEditingId(null);
    form.reset({
      title: '',
      description: '',
      coverImageObjectKey: '',
      campaignType: 'Mixed',
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 3600 * 1000),
      moneyTargetAmount: 0,
      externalMoneyUrl: '',
      paymentDetails: '',
      needs: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (row: LeaderCampaign) => {
    try {
      const { campaign, needs } = await getLeaderCampaign(row.id);
      setEditingId(row.id);
      form.reset({
        title: campaign.title,
        description: campaign.description,
        coverImageObjectKey: campaign.coverImageObjectKey ?? '',
        campaignType: mapCampaignType(campaign.campaignType),
        startDate: new Date(campaign.startDate),
        endDate: new Date(campaign.endDate),
        moneyTargetAmount: campaign.moneyTargetAmount ?? 0,
        externalMoneyUrl: campaign.externalMoneyUrl ?? '',
        paymentDetails: campaign.paymentDetails ?? '',
        needs: needs.map((n) => ({
          id: n.id,
          name: n.name,
          requiredQuantity: n.requiredQuantity,
          comment: n.comment ?? '',
        })),
      });
      setModalOpen(true);
    } catch {
      notifications.show({ color: 'red', message: 'Не удалось загрузить кампанию' });
    }
  };

  const tableRows = useMemo(() => listQuery.data?.items ?? [], [listQuery.data?.items]);

  if (listQuery.isLoading) return <LoadingState />;
  if (listQuery.isError) return <ErrorState message="Не удалось загрузить кампании" />;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Управление пожертвованиями</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
          Создать кампанию
        </Button>
      </Group>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по названию и описанию"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'titleAsc', label: 'По названию' },
          { value: 'endAsc', label: 'По дате окончания' },
        ]}
        page={page}
        totalPages={listQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <Select
            label="Статус"
            data={statusOptions}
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
        <EmptyState title="Кампании не найдены" />
      ) : (
        <Card withBorder>
          <Table withTableBorder striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Название</Table.Th>
                <Table.Th>Тип</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Период</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tableRows.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>{row.title}</Table.Td>
                  <Table.Td>{String(row.campaignType)}</Table.Td>
                  <Table.Td>
                    <Badge>{formatDonationStatus(row.status)}</Badge>
                  </Table.Td>
                  <Table.Td>
                    {new Date(row.startDate).toLocaleDateString()} — {new Date(row.endDate).toLocaleDateString()}
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end">
                      <ActionIcon variant="light" onClick={() => openEdit(row)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      {String(row.status) !== 'Closed' && String(row.status) !== '3' && (
                        <Button size="xs" variant="light" onClick={() => closeMutation.mutate(row.id)}>
                          Закрыть
                        </Button>
                      )}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      <Modal opened={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Редактирование кампании' : 'Новая кампания'} size="lg">
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}>
          <Stack>
            <Controller control={form.control} name="title" render={({ field, fieldState }) => <TextInput label="Название" {...field} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="description" render={({ field, fieldState }) => <Textarea label="Описание" minRows={3} {...field} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="coverImageObjectKey" render={({ field, fieldState }) => <TextInput label="Ссылка на обложку" {...field} value={field.value ?? ''} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="campaignType" render={({ field, fieldState }) => <Select label="Тип" data={typeOptions} value={field.value} onChange={(v) => field.onChange(v ?? 'Mixed')} error={fieldState.error?.message} />} />
            <Group grow>
              <Controller control={form.control} name="startDate" render={({ field, fieldState }) => <DateInput label="Начало" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
              <Controller control={form.control} name="endDate" render={({ field, fieldState }) => <DateInput label="Окончание" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
            </Group>
            <Controller control={form.control} name="moneyTargetAmount" render={({ field, fieldState }) => <NumberInput label="Целевая сумма (₽)" value={field.value ?? 0} onChange={(v) => field.onChange(Number(v))} min={0} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="externalMoneyUrl" render={({ field, fieldState }) => <TextInput label="Ссылка на оплату" value={field.value ?? ''} onChange={field.onChange} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="paymentDetails" render={({ field, fieldState }) => <TextInput label="Реквизиты" value={field.value ?? ''} onChange={field.onChange} error={fieldState.error?.message} />} />

            <Text fw={600}>Нужды</Text>
            {needsField.fields.map((field, index) => (
              <Card key={field.id} withBorder p="sm">
                <Group align="flex-end">
                  <Controller control={form.control} name={`needs.${index}.name`} render={({ field: f, fieldState }) => <TextInput label="Название" style={{ flex: 1 }} {...f} error={fieldState.error?.message} />} />
                  <Controller control={form.control} name={`needs.${index}.requiredQuantity`} render={({ field: f, fieldState }) => <NumberInput label="Кол-во" w={120} value={f.value} onChange={(v) => f.onChange(Number(v))} min={1} error={fieldState.error?.message} />} />
                  <ActionIcon color="red" variant="light" onClick={() => needsField.remove(index)}><IconTrash size={16} /></ActionIcon>
                </Group>
              </Card>
            ))}
            <Button type="button" variant="light" onClick={() => needsField.append({ name: '', requiredQuantity: 1, comment: '' })}>
              Добавить нужду
            </Button>

            <Group justify="flex-end">
              <Button type="button" variant="default" onClick={() => setModalOpen(false)}>Отмена</Button>
              <Button type="submit" loading={saveMutation.isPending}>Сохранить</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
