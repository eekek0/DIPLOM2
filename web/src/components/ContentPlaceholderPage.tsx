import { Card, Stack, Text, Title } from '@mantine/core';

type Props = {
  title: string;
  description?: string;
};

export function ContentPlaceholderPage({ title, description }: Props) {
  return (
    <Stack gap="md">
      <Title order={2}>{title}</Title>
      {description && (
        <Text c="dimmed" size="sm">
          {description}
        </Text>
      )}
      <Card withBorder padding="xl" radius="md">
        <Text c="dimmed" ta="center" size="sm">
          Раздел пока пуст. Содержимое будет добавлено позже.
        </Text>
      </Card>
    </Stack>
  );
}
