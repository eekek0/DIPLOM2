import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Indicator,
  Menu,
  ScrollArea,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconBell, IconLogout, IconUser } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotificationItem,
} from '../features/notifications/api';

function NotificationRow({
  item,
  onOpen,
}: {
  item: AppNotificationItem;
  onOpen: (item: AppNotificationItem) => void;
}) {
  return (
    <UnstyledButton
      onClick={() => onOpen(item)}
      p="xs"
      w="100%"
      style={{
        borderRadius: 8,
        backgroundColor: item.isRead ? 'transparent' : '#E7F5FF',
      }}
    >
      <Stack gap={2}>
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="sm" fw={600} lineClamp={1}>
            {item.title}
          </Text>
          {!item.isRead && <Badge size="xs" color="blue">Новое</Badge>}
        </Group>
        <Text size="xs" c="dimmed" lineClamp={2}>
          {item.message}
        </Text>
        <Text size="xs" c="dimmed">
          {new Date(item.createdAt).toLocaleString()}
        </Text>
      </Stack>
    </UnstyledButton>
  );
}

export function UserAccountMenu() {
  const { isAuthenticated, userId, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread', userId],
    queryFn: getUnreadNotificationCount,
    enabled: isAuthenticated && Boolean(userId),
    refetchInterval: 30_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => getNotifications(1, 30),
    enabled: isAuthenticated && Boolean(userId) && notificationsOpen,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const handleLogout = async () => {
    await logout();
    navigate('/events');
  };

  const handleNotificationOpen = async (item: AppNotificationItem) => {
    if (!item.isRead) {
      await markReadMutation.mutateAsync(item.id);
    }
    setNotificationsOpen(false);
    if (item.linkUrl) {
      navigate(item.linkUrl);
    }
  };

  if (!isAuthenticated) {
    return (
      <Button variant="light" leftSection={<IconUser size={16} />} component={Link} to="/login">
        Войти
      </Button>
    );
  }

  const unreadCount = unreadQuery.data ?? 0;

  return (
    <Group gap="xs">
      <Menu
        opened={notificationsOpen}
        onChange={setNotificationsOpen}
        position="bottom-end"
        width={360}
        shadow="md"
      >
        <Menu.Target>
          <Indicator inline disabled={unreadCount === 0} label={unreadCount > 9 ? '9+' : unreadCount} size={16}>
            <ActionIcon variant="light" size="lg" aria-label="Уведомления">
              <IconBell size={18} />
            </ActionIcon>
          </Indicator>
        </Menu.Target>
        <Menu.Dropdown p="sm">
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Уведомления</Text>
            {unreadCount > 0 && (
              <Button
                variant="subtle"
                size="xs"
                loading={markAllReadMutation.isPending}
                onClick={() => markAllReadMutation.mutate()}
              >
                Прочитать все
              </Button>
            )}
          </Group>
          <ScrollArea.Autosize mah={320} type="auto">
            {notificationsQuery.isLoading ? (
              <Text size="sm" c="dimmed" py="md" ta="center">
                Загрузка…
              </Text>
            ) : notificationsQuery.data?.items?.length ? (
              <Stack gap="xs">
                {notificationsQuery.data.items.map((item) => (
                  <NotificationRow key={item.id} item={item} onOpen={handleNotificationOpen} />
                ))}
              </Stack>
            ) : (
              <Text size="sm" c="dimmed" py="md" ta="center">
                Уведомлений пока нет
              </Text>
            )}
          </ScrollArea.Autosize>
        </Menu.Dropdown>
      </Menu>

      <Menu position="bottom-end" shadow="md">
        <Menu.Target>
          <ActionIcon variant="light" size="lg" aria-label="Меню профиля">
            <IconUser size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item component={Link} to="/me/profile" leftSection={<IconUser size={16} />}>
            Профиль
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={handleLogout}>
            Выйти
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}
