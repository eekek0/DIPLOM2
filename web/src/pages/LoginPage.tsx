import { Anchor, Button, Card, Group, Menu, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconChevronDown, IconFlask } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { notifications } from '@mantine/notifications';
import { Controller, useForm } from 'react-hook-form';
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../auth/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Введите корректный email'),
  password: z.string().min(1, 'Введите пароль'),
});

type LoginForm = z.infer<typeof loginSchema>;

const testAccounts = [
  { label: 'Администратор', email: 'admin@portal.local', password: 'Pass123$' },
  { label: 'Руководитель 1', email: 'leader1@portal.local', password: 'Pass123$' },
  { label: 'Руководитель 2', email: 'leader2@portal.local', password: 'Pass123$' },
  { label: 'Куратор', email: 'supervisor@portal.local', password: 'Pass123$' },
  ...Array.from({ length: 20 }, (_, i) => ({
    label: `Студент ${i + 1}`,
    email: `student${i + 1}@portal.local`,
    password: 'Pass123$',
  })),
];

export function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, login } = useAuth();

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/events');
    }
  }, [isAuthenticated, navigate]);

  const doLogin = async (values: LoginForm) => {
    try {
      await login(values.email, values.password);
      notifications.show({ color: 'green', message: 'Вход выполнен' });
      navigate('/events');
    } catch {
      notifications.show({ color: 'red', message: 'Не удалось выполнить вход' });
    }
  };

  const quickLogin = async (email: string, password: string) => {
    form.setValue('email', email);
    form.setValue('password', password);
    await doLogin({ email, password });
  };

  return (
    <Stack justify="center" align="center" py={60}>
      <Card withBorder shadow="sm" w={460}>
        <Stack>
          <Group justify="space-between" align="flex-start">
            <div>
              <Title order={2}>Вход в систему</Title>
              <Text c="dimmed" size="sm">
                Введите email и пароль или воспользуйтесь тестовым входом.
              </Text>
            </div>
            <Menu shadow="md" width={260}>
              <Menu.Target>
                <Button variant="light" leftSection={<IconFlask size={16} />} rightSection={<IconChevronDown size={16} />}>
                  Тестовое
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                {testAccounts.map((account) => (
                  <Menu.Item key={account.email} onClick={() => quickLogin(account.email, account.password)}>
                    {account.label}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          </Group>

          <form onSubmit={form.handleSubmit(doLogin)}>
            <Stack>
              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Email"
                    placeholder="name@portal.local"
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="password"
                render={({ field, fieldState }) => (
                  <PasswordInput
                    label="Пароль"
                    placeholder="Введите пароль"
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Group justify="space-between">
                <Anchor component={Link} to="/forgot-password" size="sm">
                  Забыли пароль?
                </Anchor>
                <Anchor component={Link} to="/register" size="sm">
                  Регистрация
                </Anchor>
              </Group>
              <Button type="submit">Войти</Button>
              <Button variant="subtle" type="button" onClick={() => navigate('/events')}>
                Продолжить без входа (гость)
              </Button>
            </Stack>
          </form>
        </Stack>
      </Card>
    </Stack>
  );
}

