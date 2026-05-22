import { SimpleGrid, type SimpleGridProps } from '@mantine/core';
import type { ReactNode } from 'react';

export function CardGrid({ children, style, ...props }: SimpleGridProps & { children: ReactNode }) {
  return (
    <SimpleGrid {...props} style={{ alignItems: 'start', ...style }}>
      {children}
    </SimpleGrid>
  );
}
