import { Group, Text, Tooltip } from '@mantine/core';
import { IconStar, IconStarFilled } from '@tabler/icons-react';

type Props = {
  stars: number;
  size?: number;
  showEmptyHint?: boolean;
};

export function VolunteerActivityStars({ stars, size = 16, showEmptyHint = false }: Props) {
  const level = Math.max(0, Math.min(5, Math.round(stars)));

  if (level === 0) {
    if (!showEmptyHint) return null;
    return (
      <Text size="xs" c="dimmed">
        Без звёзд
      </Text>
    );
  }

  return (
    <Tooltip label={`Активность: ${level} из 5`} withArrow>
      <Group gap={2} wrap="nowrap" aria-label={`Рейтинг ${level} из 5`}>
        {Array.from({ length: 5 }, (_, index) =>
          index < level ? (
            <IconStarFilled key={index} size={size} color="var(--mantine-color-yellow-6)" />
          ) : (
            <IconStar key={index} size={size} color="var(--mantine-color-gray-4)" stroke={1.5} />
          ),
        )}
      </Group>
    </Tooltip>
  );
}

type NameProps = {
  name: string;
  stars: number;
  nameSize?: 'sm' | 'md' | 'lg';
  fw?: number;
};

export function VolunteerNameWithStars({ name, stars, nameSize = 'sm', fw = 600 }: NameProps) {
  return (
    <Group gap="xs" wrap="wrap" align="center">
      <Text size={nameSize} fw={fw} style={{ lineHeight: 1.35 }}>
        {name}
      </Text>
      <VolunteerActivityStars stars={stars} size={nameSize === 'lg' ? 18 : 16} />
    </Group>
  );
}
