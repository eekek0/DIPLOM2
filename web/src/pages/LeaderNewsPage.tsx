import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  Select,
  Stack,
  Switch,
  Table,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import {
  createNews,
  deleteNews,
  getLeaderNews,
  getLeaderNewsItem,
  updateNews,
  type UpsertNewsPayload,
} from '../features/news/leaderApi';

const schema = z.object({
  title: z.string().min(3),
  shortDescription: z.string().min(5),
  coverImageObjectKey: z.string().url().optional().or(z.literal('')),
  externalUrl: z.string().url(),
  isPublished: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

type NewsRow = {
  id: string;
  title: string;
  shortDescription: string;
  externalUrl: string;
  isPublished: boolean;
  publishedAt: string;
};

function toPayload(values: FormValues): UpsertNewsPayload {
  return {
    title: values.title,
    shortDescription: values.shortDescription,
    coverImageObjectKey: values.coverImageObjectKey || null,
    externalUrl: values.externalUrl,
    isPublished: values.isPublished,
  };
}

export function LeaderNewsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [publishedFilter, setPublishedFilter] = useState('');
  const [sort, setSort] = useState('dateDesc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['leader-news', page, debouncedSearch, publishedFilter, sort],
    queryFn: () =>
      getLeaderNews({
        page,
        pageSize: 10,
        search: debouncedSearch || undefined,
        published: publishedFilter === '' ? undefined : publishedFilter === 'true',
        sort,
      }),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      shortDescription: '',
      coverImageObjectKey: '',
      externalUrl: 'https://example.com',
      isPublished: true,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = toPayload(values);
      if (editingId) await updateNews(editingId, payload);
      else await createNews(payload);
    },
    onSuccess: async () => {
      notifications.show({ color: 'green', message: editingId ? 'Новость обновлена' : 'Новость создана' });
      await queryClient.invalidateQueries({ queryKey: ['leader-news'] });
      await queryClient.invalidateQueries({ queryKey: ['news'] });
      setModalOpen(false);
      setEditingId(null);
      form.reset();
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось сохранить новость' }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNews,
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Новость удалена' });
      await queryClient.invalidateQueries({ queryKey: ['leader-news'] });
    },
  });

  const openCreate = () => {
    setEditingId(null);
    form.reset({
      title: '',
      shortDescription: '',
      coverImageObjectKey: '',
      externalUrl: 'https://example.com',
      isPublished: true,
    });
    setModalOpen(true);
  };

  const openEdit = async (row: NewsRow) => {
    try {
      const item = await getLeaderNewsItem(row.id);
      setEditingId(row.id);
      form.reset({
        title: item.title,
        shortDescription: item.shortDescription,
        coverImageObjectKey: item.coverImageObjectKey ?? '',
        externalUrl: item.externalUrl,
        isPublished: item.isPublished ?? true,
      });
      setModalOpen(true);
    } catch {
      notifications.show({ color: 'red', message: 'Не удалось загрузить новость' });
    }
  };

  const tableRows = useMemo(() => (listQuery.data?.items ?? []) as NewsRow[], [listQuery.data?.items]);

  if (listQuery.isLoading) return <LoadingState />;
  if (listQuery.isError) return <ErrorState message="Не удалось загрузить новости" />;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Управление новостями</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
          Создать новость
        </Button>
      </Group>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по заголовку и описанию"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'titleAsc', label: 'По названию' },
        ]}
        page={page}
        totalPages={listQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <Select
            label="Публикация"
            data={[
              { value: '', label: 'Все' },
              { value: 'true', label: 'Опубликованные' },
              { value: 'false', label: 'Черновики' },
            ]}
            value={publishedFilter}
            onChange={(v) => {
              setPublishedFilter(v ?? '');
              setPage(1);
            }}
            style={{ flex: '0 1 200px' }}
          />
        }
      />

      {!tableRows.length ? (
        <EmptyState title="Новости не найдены" />
      ) : (
        <Card withBorder>
          <Table withTableBorder striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Заголовок</Table.Th>
                <Table.Th>Описание</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Дата</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tableRows.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>{row.title}</Table.Td>
                  <Table.Td>{row.shortDescription}</Table.Td>
                  <Table.Td>
                    <Badge color={row.isPublished ? 'green' : 'gray'}>
                      {row.isPublished ? 'Опубликована' : 'Черновик'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{new Date(row.publishedAt).toLocaleDateString()}</Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end">
                      <ActionIcon variant="light" onClick={() => openEdit(row)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      <ActionIcon variant="light" color="red" onClick={() => deleteMutation.mutate(row.id)}>
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      <Modal opened={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Редактирование новости' : 'Новая новость'} size="lg">
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}>
          <Stack>
            <Controller control={form.control} name="title" render={({ field, fieldState }) => <TextInput label="Заголовок" {...field} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="shortDescription" render={({ field, fieldState }) => <TextInput label="Краткое описание" {...field} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="coverImageObjectKey" render={({ field, fieldState }) => <TextInput label="Ссылка на обложку" {...field} value={field.value ?? ''} error={fieldState.error?.message} />} />
            <Controller control={form.control} name="externalUrl" render={({ field, fieldState }) => <TextInput label="Внешняя ссылка" {...field} error={fieldState.error?.message} />} />
            <Controller
              control={form.control}
              name="isPublished"
              render={({ field }) => (
                <Switch
                  label="Опубликовать"
                  checked={field.value}
                  onChange={(event) => field.onChange(event.currentTarget?.checked ?? false)}
                />
              )}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setModalOpen(false)}>Отмена</Button>
              <Button type="submit" loading={saveMutation.isPending}>Сохранить</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
