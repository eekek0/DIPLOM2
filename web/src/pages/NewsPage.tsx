import { Anchor, Button, Card, Group, Image, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { resolveAssetUrl } from '../api/apiClient';
import { CardGrid } from '../components/CardGrid';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getNews } from '../features/news/api';

export function NewsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('VolunteerLeader', 'Administrator');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('dateDesc');

  const query = useQuery({
    queryKey: ['news', page, debouncedSearch, sort],
    queryFn: () => getNews({ page, pageSize: 12, search: debouncedSearch || undefined, sort }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить новости" />;

  const items = query.data?.items ?? [];

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={2}>Новости</Title>
        {canManage && <Button component={Link} to="/leader/news">Управление новостями</Button>}
      </Group>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по заголовку или описанию"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'titleAsc', label: 'По названию' },
        ]}
        page={page}
        totalPages={query.data?.totalPages ?? 1}
        onPageChange={setPage}
      />

      {!items.length ? (
        <EmptyState title="Новости не найдены" />
      ) : (
        <CardGrid cols={{ base: 1, md: 2 }}>
          {items.map((item) => (
            <Card key={item.id} withBorder>
              <Image
                src={resolveAssetUrl(item.coverImageObjectKey)}
                h={180}
                radius="md"
                mb="sm"
                fallbackSrc="https://placehold.co/640x360?text=Новость"
              />
              <Text fw={600}>{item.title}</Text>
              <Text c="dimmed" size="sm">{item.shortDescription}</Text>
              <Text size="xs" c="dimmed" mt="xs">{new Date(item.publishedAt).toLocaleDateString()}</Text>
              <Anchor href={item.externalUrl} target="_blank" mt="sm">Читать статью</Anchor>
            </Card>
          ))}
        </CardGrid>
      )}
    </>
  );
}
