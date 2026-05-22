import { Badge, Card, Table, Text, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getAuditLogs, type AdminAuditLog } from '../features/admin/api';

const actionLabels: Record<string, string> = {
  RolesUpdated: 'Изменение ролей',
  UserBlocked: 'Блокировка',
  UserUnblocked: 'Разблокировка',
  SettingsUpdated: 'Настройки',
};

export function AdminAuditPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('dateDesc');

  const logsQuery = useQuery({
    queryKey: ['admin-audit', page, debouncedSearch, sort],
    queryFn: () =>
      getAuditLogs({
        page,
        pageSize: 20,
        search: debouncedSearch || undefined,
        sort,
      }),
  });

  if (logsQuery.isLoading) return <LoadingState />;
  if (logsQuery.isError) return <ErrorState message="Не удалось загрузить аудит" />;

  const items = logsQuery.data?.items ?? [];

  return (
    <>
      <Title order={2} mb="md">Журнал аудита</Title>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по действию, сущности, деталям"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'dateDesc', label: 'Сначала новые' },
          { value: 'dateAsc', label: 'Сначала старые' },
        ]}
        page={page}
        totalPages={logsQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
      />

      {!items.length ? (
        <EmptyState title="Записи аудита отсутствуют" />
      ) : (
        <Card withBorder>
          <Table withTableBorder striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Дата</Table.Th>
                <Table.Th>Кто</Table.Th>
                <Table.Th>Действие</Table.Th>
                <Table.Th>Сущность</Table.Th>
                <Table.Th>Детали</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((row: AdminAuditLog) => (
                <Table.Tr key={row.id}>
                  <Table.Td>{new Date(row.createdAt).toLocaleString()}</Table.Td>
                  <Table.Td>{row.actorName ?? '—'}</Table.Td>
                  <Table.Td>
                    <Badge variant="light">{actionLabels[row.action] ?? row.action}</Badge>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{row.entityType}</Text>
                    <Text size="xs" c="dimmed">{row.entityId}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" style={{ whiteSpace: 'normal', lineHeight: 1.4 }}>
                      {row.details}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
