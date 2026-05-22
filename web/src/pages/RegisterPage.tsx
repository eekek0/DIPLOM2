import { Anchor, Button, Card, Group, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { lookupStudent, registerEmployee, registerStudent, type UniversityStudent } from '../features/auth/api';

const passwordSchema = z.string().min(8, 'Минимум 8 символов');

function normalizeStudentBookNumber(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return digits.padStart(5, '0').slice(-5);
}

const studentSchema = z.object({
  studentBookNumber: z
    .string()
    .min(1, 'Введите номер зачётной книжки')
    .transform(normalizeStudentBookNumber)
    .refine((v) => /^\d{5}$/.test(v), 'Номер зачётной книжки — 5 цифр (например, 00001)'),
  email: z.string().email('Введите корректный email'),
  phone: z.string().min(5, 'Введите телефон'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((v) => v.password === v.confirmPassword, {
  message: 'Пароли не совпадают',
  path: ['confirmPassword'],
});

const employeeSchema = z.object({
  fullName: z.string().min(3, 'Введите ФИО'),
  position: z.string().min(2, 'Введите должность'),
  department: z.string().min(2, 'Введите подразделение'),
  email: z.string().email('Введите корректный email'),
  phone: z.string().min(5, 'Введите телефон'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((v) => v.password === v.confirmPassword, {
  message: 'Пароли не совпадают',
  path: ['confirmPassword'],
});

type StudentForm = z.infer<typeof studentSchema>;
type EmployeeForm = z.infer<typeof employeeSchema>;

function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;
  const data = error.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) return record.message;
    if (typeof record.title === 'string' && record.title.trim()) return record.title;
  }
  return fallback;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState<'student' | 'employee'>('student');
  const [lookedUpStudent, setLookedUpStudent] = useState<UniversityStudent | null>(null);

  const studentForm = useForm<StudentForm>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      studentBookNumber: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const employeeForm = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      fullName: '',
      position: '',
      department: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const lookupMutation = useMutation({
    mutationFn: lookupStudent,
    onSuccess: (data) => {
      setLookedUpStudent(data);
      studentForm.setValue('email', data.email);
      studentForm.clearErrors('email');
      notifications.show({
        color: 'green',
        message: 'Данные найдены. Укажите email из базы вуза для подтверждения личности.',
      });
    },
    onError: () => {
      setLookedUpStudent(null);
      studentForm.setValue('email', '');
      notifications.show({ color: 'red', message: 'Студент с таким номером зачётки не найден' });
    },
  });

  const registerStudentMutation = useMutation({
    mutationFn: registerStudent,
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Регистрация завершена. Войдите в систему.' });
      navigate('/login');
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(error, 'Не удалось зарегистрироваться'),
      });
    },
  });

  const registerEmployeeMutation = useMutation({
    mutationFn: registerEmployee,
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Регистрация завершена. Войдите в систему.' });
      navigate('/login');
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось зарегистрироваться' }),
  });

  const onStudentSubmit = (values: StudentForm) => {
    if (!lookedUpStudent) {
      notifications.show({ color: 'red', message: 'Сначала найдите студента по номеру зачётной книжки' });
      return;
    }
    if (values.email.trim().toLowerCase() !== lookedUpStudent.email.trim().toLowerCase()) {
      studentForm.setError('email', {
        message: 'Email должен совпадать с адресом в базе вуза',
      });
      return;
    }
    registerStudentMutation.mutate(values);
  };

  return (
    <Stack justify="center" align="center" py={40}>
      <Card withBorder shadow="sm" w={520}>
        <Stack>
          <Title order={2}>Регистрация</Title>
          <Text c="dimmed" size="sm">
            Студенты регистрируются по номеру зачётной книжки: данные и официальный email подтягиваются из базы вуза,
            затем email сверяется при регистрации.
          </Text>

          <SegmentedControl
            value={accountType}
            onChange={(v) => setAccountType(v as 'student' | 'employee')}
            data={[
              { label: 'Студент', value: 'student' },
              { label: 'Сотрудник', value: 'employee' },
            ]}
          />

          {accountType === 'student' ? (
            <form onSubmit={studentForm.handleSubmit(onStudentSubmit)}>
              <Stack>
                <Group align="flex-end">
                  <Controller
                    control={studentForm.control}
                    name="studentBookNumber"
                    render={({ field, fieldState }) => (
                      <TextInput
                        label="Номер зачётной книжки"
                        description="5 цифр, например 00001"
                        style={{ flex: 1 }}
                        maxLength={5}
                        inputMode="numeric"
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          if (lookedUpStudent) {
                            setLookedUpStudent(null);
                            studentForm.setValue('email', '');
                          }
                        }}
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                  <Button
                    type="button"
                    variant="light"
                    loading={lookupMutation.isPending}
                    onClick={() => {
                      const num = normalizeStudentBookNumber(studentForm.getValues('studentBookNumber'));
                      if (num.length === 5) {
                        studentForm.setValue('studentBookNumber', num);
                        lookupMutation.mutate(num);
                      } else {
                        notifications.show({ color: 'red', message: 'Введите номер зачётки из 5 цифр' });
                      }
                    }}
                  >
                    Найти
                  </Button>
                </Group>
                {lookedUpStudent && (
                  <Card withBorder padding="sm" bg="var(--mantine-color-teal-light)">
                    <Text size="sm" fw={600}>{lookedUpStudent.fullName}</Text>
                    <Text size="sm">
                      {lookedUpStudent.faculty}, группа {lookedUpStudent.group}, {lookedUpStudent.course} курс
                    </Text>
                    <Text size="sm" mt={4}>
                      Email в базе вуза: <Text span fw={600}>{lookedUpStudent.email}</Text>
                    </Text>
                  </Card>
                )}
                <Controller
                  control={studentForm.control}
                  name="email"
                  render={({ field, fieldState }) => (
                    <TextInput
                      label="Email"
                      description={
                        lookedUpStudent
                          ? 'Введите тот же адрес, что указан в базе вуза'
                          : 'Сначала найдите студента по номеру зачётки'
                      }
                      disabled={!lookedUpStudent}
                      {...field}
                      error={fieldState.error?.message}
                    />
                  )}
                />
                <Controller control={studentForm.control} name="phone" render={({ field, fieldState }) => <TextInput label="Телефон" {...field} error={fieldState.error?.message} />} />
                <Controller control={studentForm.control} name="password" render={({ field, fieldState }) => <PasswordInput label="Пароль" {...field} error={fieldState.error?.message} />} />
                <Controller control={studentForm.control} name="confirmPassword" render={({ field, fieldState }) => <PasswordInput label="Подтверждение пароля" {...field} error={fieldState.error?.message} />} />
                <Button type="submit" loading={registerStudentMutation.isPending} disabled={!lookedUpStudent}>
                  Зарегистрироваться
                </Button>
              </Stack>
            </form>
          ) : (
            <form onSubmit={employeeForm.handleSubmit((v) => registerEmployeeMutation.mutate(v))}>
              <Stack>
                <Controller control={employeeForm.control} name="fullName" render={({ field, fieldState }) => <TextInput label="ФИО" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="position" render={({ field, fieldState }) => <TextInput label="Должность" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="department" render={({ field, fieldState }) => <TextInput label="Подразделение" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="email" render={({ field, fieldState }) => <TextInput label="Email" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="phone" render={({ field, fieldState }) => <TextInput label="Телефон" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="password" render={({ field, fieldState }) => <PasswordInput label="Пароль" {...field} error={fieldState.error?.message} />} />
                <Controller control={employeeForm.control} name="confirmPassword" render={({ field, fieldState }) => <PasswordInput label="Подтверждение пароля" {...field} error={fieldState.error?.message} />} />
                <Button type="submit" loading={registerEmployeeMutation.isPending}>Зарегистрироваться</Button>
              </Stack>
            </form>
          )}

          <Text size="sm" ta="center">
            Уже есть аккаунт?{' '}
            <Anchor component={Link} to="/login">Войти</Anchor>
          </Text>
        </Stack>
      </Card>
    </Stack>
  );
}
