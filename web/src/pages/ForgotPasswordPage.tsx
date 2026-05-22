import { Anchor, Button, Card, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { forgotPassword, resetPassword } from '../features/auth/api';

const emailSchema = z.object({
  email: z.string().email('Введите корректный email'),
});

const resetSchema = z.object({
  email: z.string().email(),
  token: z.string().min(1, 'Введите код сброса'),
  newPassword: z.string().min(8, 'Минимум 8 символов'),
  confirmPassword: z.string(),
}).refine((v) => v.newPassword === v.confirmPassword, {
  message: 'Пароли не совпадают',
  path: ['confirmPassword'],
});

type EmailForm = z.infer<typeof emailSchema>;
type ResetForm = z.infer<typeof resetSchema>;

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [resetEmail, setResetEmail] = useState('');

  const emailForm = useForm<EmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });

  const resetForm = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: '', token: '', newPassword: '', confirmPassword: '' },
  });

  const requestMutation = useMutation({
    mutationFn: (values: EmailForm) => forgotPassword(values.email),
    onSuccess: (token, variables) => {
      setResetEmail(variables.email);
      resetForm.setValue('email', variables.email);
      if (token) resetForm.setValue('token', token);
      setStep('reset');
      notifications.show({
        color: 'blue',
        message: token
          ? 'Код сброса получен (в учебной среде он показывается на экране вместо email).'
          : 'Если email зарегистрирован, вы получите инструкции по сбросу.',
      });
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось отправить запрос' }),
  });

  const resetMutation = useMutation({
    mutationFn: (values: ResetForm) =>
      resetPassword({ email: values.email, token: values.token, newPassword: values.newPassword }),
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Пароль изменён. Войдите с новым паролем.' });
      window.location.href = '/login';
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось сменить пароль. Проверьте код.' }),
  });

  return (
    <Stack justify="center" align="center" py={60}>
      <Card withBorder shadow="sm" w={460}>
        <Stack>
          <Title order={2}>Восстановление пароля</Title>

          {step === 'request' ? (
            <form onSubmit={emailForm.handleSubmit((v) => requestMutation.mutate(v))}>
              <Stack>
                <Text c="dimmed" size="sm">
                  Укажите email, указанный при регистрации. Мы отправим код для сброса пароля.
                </Text>
                <Controller
                  control={emailForm.control}
                  name="email"
                  render={({ field, fieldState }) => (
                    <TextInput label="Email" {...field} error={fieldState.error?.message} />
                  )}
                />
                <Button type="submit" loading={requestMutation.isPending}>Получить код</Button>
              </Stack>
            </form>
          ) : (
            <form onSubmit={resetForm.handleSubmit((v) => resetMutation.mutate(v))}>
              <Stack>
                <Text c="dimmed" size="sm">
                  Введите код сброса и новый пароль для {resetEmail}.
                </Text>
                <Controller control={resetForm.control} name="token" render={({ field, fieldState }) => <TextInput label="Код сброса" {...field} error={fieldState.error?.message} />} />
                <Controller control={resetForm.control} name="newPassword" render={({ field, fieldState }) => <PasswordInput label="Новый пароль" {...field} error={fieldState.error?.message} />} />
                <Controller control={resetForm.control} name="confirmPassword" render={({ field, fieldState }) => <PasswordInput label="Подтверждение" {...field} error={fieldState.error?.message} />} />
                <Button type="submit" loading={resetMutation.isPending}>Сменить пароль</Button>
                <Button variant="subtle" type="button" onClick={() => setStep('request')}>
                  Запросить код заново
                </Button>
              </Stack>
            </form>
          )}

          <Text size="sm" ta="center">
            <Anchor component={Link} to="/login">Вернуться ко входу</Anchor>
          </Text>
        </Stack>
      </Card>
    </Stack>
  );
}
