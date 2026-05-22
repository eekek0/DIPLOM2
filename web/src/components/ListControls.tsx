import { Group, Pagination, Select, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import type { ReactNode } from 'react';

type SortOption = { value: string; label: string };

type ListControlsProps = {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  sort: string;
  onSortChange: (value: string) => void;
  onPageReset?: () => void;
  sortOptions: SortOption[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  filters?: ReactNode;
};

export function ListControls({
  search,
  onSearchChange,
  searchPlaceholder = 'Поиск',
  sort,
  onSortChange,
  sortOptions,
  page,
  totalPages,
  onPageChange,
  filters,
  onPageReset,
}: ListControlsProps) {
  return (
    <>
      <Group align="flex-end" mb="md" grow preventGrowOverflow={false} wrap="wrap">
        <TextInput
          leftSection={<IconSearch size={16} />}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.currentTarget.value)}
          style={{ flex: '1 1 220px' }}
        />
        {filters}
        <Select
          label="Сортировка"
          data={sortOptions}
          value={sort}
          onChange={(value) => {
            onSortChange(value ?? sortOptions[0]?.value ?? '');
            onPageReset?.();
          }}
          style={{ flex: '0 1 220px' }}
          allowDeselect={false}
        />
      </Group>
      {totalPages > 1 && (
        <Group justify="center" mb="md">
          <Pagination total={totalPages} value={page} onChange={onPageChange} />
        </Group>
      )}
    </>
  );
}
