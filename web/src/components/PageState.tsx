import { Alert, Center, Loader, Stack, Text } from '@mantine/core';

export function LoadingState() {
  return (
    <Center py="xl">
      <Stack align="center" gap="xs">
        <Loader />
        <Text c="dimmed">Загрузка...</Text>
      </Stack>
    </Center>
  );
}

export function ErrorState({ message }: { message: string }) {
  return <Alert color="red" title="Ошибка">{message}</Alert>;
}

export function EmptyState({ title }: { title: string }) {
  return (
    <Center py="xl">
      <Text c="dimmed">{title}</Text>
    </Center>
  );
}
