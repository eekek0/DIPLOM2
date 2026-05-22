import {
  Badge,
  Button,
  Card,
  Group,
  MultiSelect,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { ListControls } from '../components/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { VolunteerNameWithStars } from '../components/VolunteerActivityStars';
import {
  getAdminUsers,
  updateUserBlocked,
  updateUserRoles,
  type AdminUser,
} from '../features/admin/api';

const roleOptions = [
  { value: 'Volunteer', label: 'Волонтёр' },
  { value: 'VolunteerLeader', label: 'Руководитель' },
  { value: 'AcademicSupervisor', label: 'Деканат' },
  { value: 'Administrator', label: 'Администратор' },
];

const roleLabel = (role: string) => roleOptions.find((x) => x.value === role)?.label ?? role;

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [sort, setSort] = useState('nameAsc');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string[]>>({});

  const usersQuery = useQuery({
    queryKey: ['admin-users', page, debouncedSearch, sort],
    queryFn: () =>
      getAdminUsers({
        page,
        pageSize: 20,
        search: debouncedSearch || undefined,
        sort,
      }),
  });

  useEffect(() => {
    if (!usersQuery.data?.items) return;
    const next: Record<string, string[]> = {};
    for (const user of usersQuery.data.items) {
      next[user.id] = [...user.roles];
    }
    setRoleDrafts(next);
  }, [usersQuery.data?.items]);

  const roleMutation = useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: string[] }) => updateUserRoles(id, roles),
    onSuccess: (data, variables) => {
      notifications.show({ color: 'green', message: 'Роли обновлены' });
      setRoleDrafts((prev) => ({ ...prev, [variables.id]: data.roles }));
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    },
    onError: (error: unknown) => {
      let message = 'Не удалось обновить роли';
      if (axios.isAxiosError(error)) {
        const data = error.response?.data;
        if (typeof data === 'string') message = data;
        else if (data && typeof data === 'object' && 'title' in data) {
          message = String((data as { title?: string }).title);
        }
      }
      notifications.show({ color: 'red', message });
    },
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, isBlocked }: { id: string; isBlocked: boolean }) => updateUserBlocked(id, isBlocked),
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Статус пользователя обновлён' });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось изменить статус' }),
  });

  if (usersQuery.isLoading) return <LoadingState />;
  if (usersQuery.isError) return <ErrorState message="Не удалось загрузить пользователей" />;

  const items = usersQuery.data?.items ?? [];

  return (
    <>
      <Title order={2} mb="md">Управление пользователями</Title>

      <ListControls
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по ФИО или email"
        sort={sort}
        onSortChange={setSort}
        onPageReset={() => setPage(1)}
        sortOptions={[
          { value: 'nameAsc', label: 'ФИО (А–Я)' },
          { value: 'nameDesc', label: 'ФИО (Я–А)' },
          { value: 'emailAsc', label: 'Email (А–Я)' },
          { value: 'emailDesc', label: 'Email (Я–А)' },
          { value: 'blockedFirst', label: 'Сначала заблокированные' },
          { value: 'blockedLast', label: 'Сначала активные' },
        ]}
        page={page}
        totalPages={usersQuery.data?.totalPages ?? 1}
        onPageChange={setPage}
      />

      {!items.length ? (
        <EmptyState title="Пользователи не найдены" />
      ) : (
        <Card withBorder p={0}>
          <Table.ScrollContainer minWidth={720}>
            <Table withTableBorder striped layout="fixed">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th style={{ width: '28%' }}>Пользователь</Table.Th>
                  <Table.Th style={{ width: '42%' }}>Роли</Table.Th>
                  <Table.Th style={{ width: '30%' }}>Статус и действия</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((user: AdminUser) => {
                  const draftRoles = roleDrafts[user.id] ?? user.roles;
                  const rolesChanged =
                    draftRoles.length !== user.roles.length
                    || draftRoles.some((r) => !user.roles.includes(r));

                  return (
                    <Table.Tr key={user.id}>
                      <Table.Td style={{ verticalAlign: 'top' }}>
                        <VolunteerNameWithStars
                          name={user.fullName}
                          stars={user.roles.includes('Volunteer') ? (user.activityStars ?? 0) : 0}
                          fw={600}
                        />
                        <Text size="xs" c="dimmed" mt={4}>
                          {user.email}
                        </Text>
                        <Badge size="xs" variant="outline" mt={6}>
                          {user.userType === 1 ? 'Студент' : 'Сотрудник'}
                        </Badge>
                      </Table.Td>

                      <Table.Td style={{ verticalAlign: 'top' }}>
                        <Stack gap="xs">
                          <MultiSelect
                            data={roleOptions}
                            value={draftRoles}
                            onChange={(value) =>
                              setRoleDrafts((prev) => ({ ...prev, [user.id]: value }))
                            }
                            placeholder="Выберите роли"
                            searchable
                            clearable
                            maxDropdownHeight={280}
                            comboboxProps={{ withinPortal: true }}
                          />
                          {user.roles.length > 0 && (
                            <Group gap={4}>
                              {user.roles.map((role) => (
                                <Badge key={role} size="xs" variant="light">
                                  {roleLabel(role)}
                                </Badge>
                              ))}
                            </Group>
                          )}
                          <Button
                            size="xs"
                            disabled={!draftRoles.length}
                            loading={roleMutation.isPending && roleMutation.variables?.id === user.id}
                            onClick={() => roleMutation.mutate({ id: user.id, roles: draftRoles })}
                          >
                            {rolesChanged ? 'Сохранить роли' : 'Применить роли'}
                          </Button>
                        </Stack>
                      </Table.Td>

                      <Table.Td style={{ verticalAlign: 'top' }}>
                        <Stack gap="sm">
                          <Badge color={user.isBlocked ? 'red' : 'green'} w="fit-content">
                            {user.isBlocked ? 'Заблокирован' : 'Активен'}
                          </Badge>
                          <Button
                            size="xs"
                            color={user.isBlocked ? 'green' : 'red'}
                            variant={user.isBlocked ? 'light' : 'filled'}
                            loading={blockMutation.isPending && blockMutation.variables?.id === user.id}
                            onClick={() =>
                              blockMutation.mutate({ id: user.id, isBlocked: !user.isBlocked })
                            }
                          >
                            {user.isBlocked ? 'Разблокировать' : 'Заблокировать'}
                          </Button>
                        </Stack>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      )}
    </>
  );
}
