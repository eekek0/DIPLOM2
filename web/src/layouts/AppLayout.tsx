import type { ReactNode } from 'react';
import { AppShell, Burger, Group, NavLink, Text } from '@mantine/core';
import {
  IconBook2,
  IconChartBar,
  IconHeartHandshake,
  IconHome2,
  IconLink,
  IconMessageCircle,
  IconNews,
  IconPhoto,
  IconReport,
  IconSettings,
  IconUsers,
  IconVideo,
} from '@tabler/icons-react';
import { useDisclosure } from '@mantine/hooks';
import { Link, useLocation } from 'react-router-dom';
import type { AppRole } from '../auth/AuthContext';
import { useAuth } from '../auth/AuthContext';
import { UserAccountMenu } from '../components/UserAccountMenu';

type NavItem = {
  to: string;
  label: string;
  icon: typeof IconHome2;
  allowedRoles?: AppRole[];
};

const links: NavItem[] = [
  { to: '/events', label: 'Мероприятия', icon: IconHome2 },
  { to: '/albums', label: 'Альбомы', icon: IconPhoto },
  { to: '/news', label: 'Новости', icon: IconNews },
  { to: '/donations', label: 'Пожертвования', icon: IconHeartHandshake },
  { to: '/volunteers', label: 'Наши волонтёры', icon: IconUsers },
  { to: '/links', label: 'Полезные ссылки и материалы', icon: IconLink },
  { to: '/media', label: 'Масс медиа', icon: IconVideo },
  { to: '/feedback', label: 'Ваши вопросы и предложения', icon: IconMessageCircle },
  { to: '/documentation', label: 'Документация', icon: IconBook2 },
  {
    to: '/statistics',
    label: 'Статистика и аналитика',
    icon: IconChartBar,
    allowedRoles: ['VolunteerLeader', 'AcademicSupervisor', 'Administrator'],
  },
  {
    to: '/reports',
    label: 'Отчёты',
    icon: IconReport,
    allowedRoles: ['VolunteerLeader', 'AcademicSupervisor', 'Administrator'],
  },
  { to: '/admin/users', label: 'Пользователи', icon: IconUsers, allowedRoles: ['Administrator'] },
  { to: '/admin/audit', label: 'Аудит', icon: IconSettings, allowedRoles: ['Administrator'] },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const [opened, { toggle }] = useDisclosure();
  const location = useLocation();
  const { roles } = useAuth();

  const visibleLinks = links.filter((item) => {
    if (!item.allowedRoles?.length) return true;
    return roles.some((role) => item.allowedRoles?.includes(role));
  });

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
      styles={{
        main: { backgroundColor: '#F0F9FF' },
        header: { backgroundColor: '#FFFFFF', borderColor: '#D0EBFF' },
        navbar: { backgroundColor: '#FFFFFF', borderColor: '#D0EBFF' },
      }}
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Text fw={700} c="#212529">Волонтёрский портал</Text>
          </Group>
          <UserAccountMenu />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        {visibleLinks.map((item) => (
          <NavLink
            key={item.to}
            component={Link}
            to={item.to}
            label={item.label}
            leftSection={<item.icon size={18} />}
            active={location.pathname.startsWith(item.to)}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}
