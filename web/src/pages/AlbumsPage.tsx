import { Badge, Button, Card, Checkbox, Group, Image, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveAssetUrl } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { CardGrid } from '../components/CardGrid';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getAlbums } from '../features/albums/api';

export function AlbumsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('VolunteerLeader', 'Administrator');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('dateDesc');
  const [hideEmpty, setHideEmpty] = useState(false);

  const query = useQuery({
    queryKey: ['albums', page, debouncedSearch, sort, hideEmpty],
    queryFn: () => getAlbums({ page, pageSize: 12, search: debouncedSearch || undefined, sort, hideEmpty }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить альбомы" />;

  const items = query.data?.items ?? [];

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={2}>Альбомы</Title>
        {canManage && <Button component={Link} to="/leader/albums">Управление альбомами</Button>}
      </Group>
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
          { value: 'mediaDesc', label: 'Больше медиа' },
        ]}
        page={page}
        totalPages={query.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <Checkbox
            label="Скрыть пустые альбомы"
            checked={hideEmpty}
            onChange={(e) => {
              setHideEmpty(e.currentTarget.checked);
              setPage(1);
            }}
          />
        }
      />

      {!items.length ? (
        <EmptyState title="Альбомы не найдены" />
      ) : (
        <CardGrid cols={{ base: 1, md: 3 }}>
          {items.map((album) => (
            <Card key={album.id} withBorder>
              <Image
                src={resolveAssetUrl(album.coverImageObjectKey)}
                h={180}
                radius="md"
                mb="sm"
                fallbackSrc="https://placehold.co/640x360?text=Альбом"
              />
              <Group gap="xs">
                <Text fw={600}>{album.eventTitle}</Text>
                {album.isEmpty && (
                  <Badge size="sm" color="gray" variant="light">
                    Пустой
                  </Badge>
                )}
              </Group>
              <Text size="sm" c="dimmed">Дата: {new Date(album.eventDate).toLocaleDateString()}</Text>
              <Text size="sm" c="dimmed">Медиафайлов: {album.mediaCount}</Text>
              <Group mt="md">
                <Button size="xs" component={Link} to={`/albums/${album.id}`}>Открыть</Button>
              </Group>
            </Card>
          ))}
        </CardGrid>
      )}
    </>
  );
}
