import { Badge, Card, Select, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { CardGrid } from '../components/CardGrid';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { facultyFilterOptions } from '../constants/faculties';
import { VolunteerNameWithStars } from '../components/VolunteerActivityStars';
import { VolunteerRatingGuideCompact } from '../components/VolunteerRatingGuide';
import { getVolunteers } from '../features/volunteers/api';

export function VolunteersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [faculty, setFaculty] = useState('');
  const [sort, setSort] = useState('nameAsc');

  const query = useQuery({
    queryKey: ['volunteers', page, debouncedSearch, faculty, sort],
    queryFn: () =>
      getVolunteers({
        page,
        pageSize: 12,
        search: debouncedSearch || undefined,
        faculty: faculty || undefined,
        sort,
      }),
  });

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить справочник" />;

  return (
    <>
      <Title order={2} mb="md">Наши волонтёры</Title>
      <VolunteerRatingGuideCompact />
      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по ФИО"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'nameAsc', label: 'По ФИО' },
          { value: 'facultyAsc', label: 'По факультету' },
        ]}
        page={page}
        totalPages={query.data?.totalPages ?? 1}
        onPageChange={setPage}
        filters={
          <Select
            label="Факультет"
            data={facultyFilterOptions}
            value={faculty}
            onChange={(v) => {
              setFaculty(v ?? '');
              setPage(1);
            }}
            style={{ flex: '0 1 220px' }}
          />
        }
      />

      {!items.length ? (
        <EmptyState title="Волонтёры не найдены" />
      ) : (
        <CardGrid cols={{ base: 1, md: 2, lg: 3 }}>
          {items.map((item) => (
            <Card key={item.id} withBorder>
              <VolunteerNameWithStars name={item.fullName} stars={item.activityStars ?? 0} />
              <Text size="sm" c="dimmed">{item.faculty ?? item.department ?? 'Без подразделения'}</Text>
              {item.group && <Text size="sm" c="dimmed">Группа: {item.group}</Text>}
              {String(item.volunteerActivityState) === 'Inactive' || item.volunteerActivityState === 2 ? (
                <Badge mt="xs" color="gray" variant="light">Временно не активен</Badge>
              ) : (
                <Badge mt="xs" color="green" variant="light">Активен</Badge>
              )}
            </Card>
          ))}
        </CardGrid>
      )}
    </>
  );
}
