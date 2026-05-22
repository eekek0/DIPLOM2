import { Badge, Button, Card, Group, Image, Select, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveAssetUrl } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { CardGrid } from '../components/CardGrid';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getCampaigns } from '../features/donations/api';
import { formatDonationStatus } from '../utils/labels';

const statusOptions = [
  { value: '', label: 'Все статусы' },
  { value: 'Active', label: 'Активные' },
  { value: 'Closed', label: 'Закрытые' },
  { value: 'Draft', label: 'Черновики' },
];

const typeOptions = [
  { value: '', label: 'Все типы' },
  { value: 'Money', label: 'Денежные' },
  { value: 'InKind', label: 'Вещевые' },
  { value: 'Mixed', label: 'Смешанные' },
];

export function DonationsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole('VolunteerLeader', 'Administrator');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('dateDesc');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');

  const query = useQuery({
    queryKey: ['donation-campaigns', page, debouncedSearch, sort, status, type],
    queryFn: () =>
      getCampaigns({
        page,
        pageSize: 12,
        search: debouncedSearch || undefined,
        sort,
        status: status || undefined,
        type: type || undefined,
      }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить кампании" />;

  const items = query.data?.items ?? [];

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={2}>Пожертвования</Title>
        {canManage && <Button component={Link} to="/leader/donations">Управление пожертвованиями</Button>}
      </Group>
      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по названию или описанию"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'titleAsc', label: 'По названию' },
          { value: 'endAsc', label: 'По сроку окончания' },
        ]}
        page={page}
        totalPages={query.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <>
            <Select label="Статус" data={statusOptions} value={status} onChange={(v) => { setStatus(v ?? ''); setPage(1); }} style={{ flex: '0 1 170px' }} />
            <Select label="Тип" data={typeOptions} value={type} onChange={(v) => { setType(v ?? ''); setPage(1); }} style={{ flex: '0 1 170px' }} />
          </>
        }
      />

      {!items.length ? (
        <EmptyState title="Кампании не найдены" />
      ) : (
        <CardGrid cols={{ base: 1, md: 2 }}>
          {items.map((item) => (
            <Card key={item.id} withBorder>
              <Image
                src={resolveAssetUrl(item.coverImageObjectKey)}
                h={180}
                radius="md"
                mb="sm"
                fallbackSrc="https://placehold.co/640x360?text=Кампания"
              />
              <Text fw={600}>{item.title}</Text>
              <Badge mt="xs" variant="light">{formatDonationStatus(item.status)}</Badge>
              <Text size="sm" c="dimmed" mt="sm">{item.description}</Text>
              <Button mt="md" component={Link} to={`/donations/${item.id}`}>Открыть</Button>
            </Card>
          ))}
        </CardGrid>
      )}
    </>
  );
}
