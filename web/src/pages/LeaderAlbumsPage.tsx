import { Badge, Button, Card, Group, Modal, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getLeaderAlbums, updateAlbum } from '../features/albums/api';
import { formatEventStatus } from '../utils/labels';

type AlbumRow = {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  mediaCount: number;
  isEmpty?: boolean;
  coverImageObjectKey?: string | null;
  eventStatus?: string | number;
};

export function LeaderAlbumsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('dateDesc');
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<AlbumRow | null>(null);
  const [title, setTitle] = useState('');
  const [coverUrl, setCoverUrl] = useState('');

  const listQuery = useQuery({
    queryKey: ['leader-albums', page, debouncedSearch, sort],
    queryFn: () =>
      getLeaderAlbums({
        page,
        pageSize: 10,
        search: debouncedSearch || undefined,
        sort,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      updateAlbum(editing!.id, {
        eventTitle: title.trim(),
        coverImageObjectKey: coverUrl.trim() || null,
      }),
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Альбом обновлён' });
      setEditOpen(false);
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ['leader-albums'] });
      await queryClient.invalidateQueries({ queryKey: ['albums'] });
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось сохранить изменения' }),
  });

  const rows = useMemo(() => (listQuery.data?.items ?? []) as AlbumRow[], [listQuery.data?.items]);

  const openEdit = (row: AlbumRow) => {
    setEditing(row);
    setTitle(row.eventTitle);
    setCoverUrl(row.coverImageObjectKey ?? '');
    setEditOpen(true);
  };

  if (listQuery.isLoading) return <LoadingState />;
  if (listQuery.isError) return <ErrorState message="Не удалось загрузить альбомы" />;

  return (
    <>
      <Title order={2} mb="md">Управление альбомами</Title>
      <Text c="dimmed" mb="md">
        Альбомы создаются автоматически для мероприятий. Пустые альбомы не удаляются — они помечаются и остаются в списке.
      </Text>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по названию мероприятия"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'dateAsc', label: 'Сначала старые' },
          { value: 'titleAsc', label: 'По названию' },
          { value: 'mediaDesc', label: 'По количеству медиа' },
        ]}
        page={page}
        totalPages={listQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
      />

      {!rows.length ? (
        <EmptyState title="Альбомы не найдены" />
      ) : (
        <Card withBorder>
          <Table withTableBorder striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Мероприятие</Table.Th>
                <Table.Th>Дата</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Медиа</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>
                    <Group gap="xs">
                      <Text size="sm">{row.eventTitle}</Text>
                      {row.isEmpty && (
                        <Badge size="sm" color="gray" variant="light">
                          Пустой
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>{new Date(row.eventDate).toLocaleDateString()}</Table.Td>
                  <Table.Td>
                    <Badge variant="light">{formatEventStatus(row.eventStatus ?? '')}</Badge>
                  </Table.Td>
                  <Table.Td>{row.mediaCount}</Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end">
                      <Button size="xs" variant="outline" onClick={() => openEdit(row)}>
                        Редактировать
                      </Button>
                      <Button component={Link} to={`/albums/${row.id}`} size="xs" variant="light">
                        Открыть
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      <Modal opened={editOpen} onClose={() => setEditOpen(false)} title="Редактирование альбома">
        <Stack>
          <TextInput label="Название мероприятия" value={title} onChange={(e) => setTitle(e.currentTarget.value)} required />
          <TextInput
            label="Обложка (URL или путь)"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.currentTarget.value)}
            placeholder="https://... или /uploads/..."
          />
          <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            Сохранить
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
