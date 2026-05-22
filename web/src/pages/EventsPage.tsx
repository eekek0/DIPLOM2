import { Badge, Button, Card, Group, Image, Select, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { resolveAssetUrl } from '../api/apiClient';
import { CardGrid } from '../components/CardGrid';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getEvents } from '../features/events/api';
import {
  eventDirectionOptions,
  eventScopeOptions,
  eventDirectionTitle,
  formatEventDirection,
  formatEventScope,
  formatEventStatus,
  formatRewardLabel,
  parseRewards,
} from '../utils/labels';

const statusOptions = [
  { value: '', label: 'Все статусы' },
  { value: 'Published', label: 'Опубликовано' },
  { value: 'InProgress', label: 'В процессе' },
  { value: 'Closed', label: 'Завершено' },
];

export function EventsPage() {
  const { hasAnyRole } = useAuth();
  const canManageEvents = hasAnyRole('VolunteerLeader', 'Administrator');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('activeFirst');
  const [hasRewards, setHasRewards] = useState<string>('');
  const [scope, setScope] = useState('');
  const [direction, setDirection] = useState('');

  const query = useQuery({
    queryKey: ['events', page, debouncedSearch, status, sort, hasRewards, scope, direction],
    queryFn: () =>
      getEvents({
        page,
        pageSize: 9,
        search: debouncedSearch || undefined,
        status: status || undefined,
        sort,
        hasRewards: hasRewards === 'yes' ? true : hasRewards === 'no' ? false : undefined,
        scope: scope || undefined,
        direction: direction || undefined,
      }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить мероприятия" />;

  const items = query.data?.items ?? [];

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={2}>Мероприятия</Title>
        {canManageEvents && <Button component={Link} to="/leader/events">Управление мероприятиями</Button>}
      </Group>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по названию, описанию, месту"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'activeFirst', label: 'Активные сначала' },
          { value: 'startAsc', label: 'Ближайшие по дате' },
          { value: 'startDesc', label: 'Поздние по дате' },
          { value: 'titleAsc', label: 'По названию' },
        ]}
        page={page}
        totalPages={query.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <>
            <Select
              label="Статус"
              data={statusOptions}
              value={status}
              onChange={(v) => {
                setStatus(v ?? '');
                setPage(1);
              }}
              style={{ flex: '0 1 180px' }}
            />
            <Select
              label="Бонусы"
              data={[
                { value: '', label: 'Все' },
                { value: 'yes', label: 'С бонусами' },
                { value: 'no', label: 'Без бонусов' },
              ]}
              value={hasRewards}
              onChange={(v) => {
                setHasRewards(v ?? '');
                setPage(1);
              }}
              style={{ flex: '0 1 160px' }}
            />
            <Select
              label="Уровень"
              data={[{ value: '', label: 'Все уровни' }, ...eventScopeOptions]}
              value={scope}
              onChange={(v) => {
                setScope(v ?? '');
                setPage(1);
              }}
              style={{ flex: '0 1 180px' }}
            />
            <Select
              label="Направление"
              data={[{ value: '', label: 'Все направления' }, ...eventDirectionOptions]}
              value={direction}
              onChange={(v) => {
                setDirection(v ?? '');
                setPage(1);
              }}
              searchable
              style={{ flex: '0 1 220px' }}
            />
          </>
        }
      />

      {!items.length ? (
        <EmptyState title="Мероприятия не найдены" />
      ) : (
        <CardGrid cols={{ base: 1, md: 2, lg: 3 }}>
          {items.map((item) => {
            const rewards = parseRewards(item.rewards);
            return (
              <Card key={item.id} shadow="sm" radius="md" withBorder>
                <Image
                  src={resolveAssetUrl(item.coverImageObjectKey)}
                  h={180}
                  radius="md"
                  mb="sm"
                  fallbackSrc="https://placehold.co/640x360?text=Мероприятие"
                />
                <Group justify="space-between" mb="xs" wrap="wrap">
                  <Text fw={600} lineClamp={2}>{item.title}</Text>
                  <Group gap={6}>
                    {item.direction != null && item.direction !== '' && (
                      <Badge variant="light" color="violet" title={eventDirectionTitle(item.direction)}>
                        {formatEventDirection(item.direction)}
                      </Badge>
                    )}
                    {item.scope != null && item.scope !== '' && (
                      <Badge variant="outline">{formatEventScope(item.scope)}</Badge>
                    )}
                    <Badge>{formatEventStatus(item.status)}</Badge>
                  </Group>
                </Group>
                <Text size="sm" c="dimmed" lineClamp={3}>{item.description}</Text>
                <Text size="sm" mt="sm">{new Date(item.startDateTime).toLocaleString()}</Text>
                <Text size="sm" c="dimmed">Длительность: {item.estimatedDurationMinutes} мин.</Text>
                <Text size="sm" c="dimmed">{item.location}</Text>
                {item.leaderName && <Text size="sm" mt="xs">Руководитель: {item.leaderName}</Text>}
                {rewards.length > 0 && (
                  <Group mt="xs" gap={4}>
                    {rewards.map((r) => (
                      <Badge key={r} size="sm" variant="light">{formatRewardLabel(r)}</Badge>
                    ))}
                  </Group>
                )}
                <Button mt="md" variant="light" component={Link} to={`/events/${item.id}`}>Открыть</Button>
              </Card>
            );
          })}
        </CardGrid>
      )}
    </>
  );
}
