import { Button, Card, Group, Select, Stack, Table, Text, Title } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { downloadReport, generateEventReport, generatePeriodReport, getReportEvents, getReports } from '../features/reports/api';

export function ReportsPage() {
  const [eventId, setEventId] = useState('');
  const [format, setFormat] = useState<'Excel' | 'Pdf'>('Excel');
  const [periodStart, setPeriodStart] = useState<Date | null>(new Date(Date.now() - 90 * 24 * 3600 * 1000));
  const [periodEnd, setPeriodEnd] = useState<Date | null>(new Date());
  const query = useQuery({ queryKey: ['reports'], queryFn: getReports });
  const eventsQuery = useQuery({
    queryKey: ['events-for-reports'],
    queryFn: getReportEvents,
  });

  const generateMutation = useMutation({
    mutationFn: async () => generateEventReport(eventId, format),
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Отчёт сформирован и скачан' });
      query.refetch();
    },
    onError: (error) =>
      notifications.show({
        color: 'red',
        message: error instanceof Error ? error.message : 'Не удалось сформировать отчёт',
      }),
  });

  const periodMutation = useMutation({
    mutationFn: async () => {
      if (!periodStart || !periodEnd) throw new Error('dates');
      const start = periodStart.toISOString().slice(0, 10);
      const end = periodEnd.toISOString().slice(0, 10);
      return generatePeriodReport(start, end);
    },
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Сводный отчёт скачан' });
      query.refetch();
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось сформировать сводный отчёт' }),
  });

  const downloadMutation = useMutation({
    mutationFn: downloadReport,
    onError: () => notifications.show({ color: 'red', message: 'Не удалось скачать отчёт' }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить отчёты" />;
  if (eventsQuery.isLoading) return <LoadingState />;
  if (eventsQuery.isError) return <ErrorState message="Не удалось загрузить список мероприятий" />;

  const eventOptions = (eventsQuery.data ?? []).map((event) => ({
    value: event.id,
    label: `${event.title} · ${new Date(event.startDateTime).toLocaleDateString()}`,
  }));

  return (
    <>
      <Title order={2} mb="md">Отчёты</Title>
      <Card withBorder mb="md">
        <Group align="flex-end" wrap="wrap">
          <Select
            label="Мероприятие"
            searchable
            clearable
            value={eventId}
            onChange={(value) => setEventId(value ?? '')}
            data={eventOptions}
            placeholder="Выберите мероприятие"
            size="md"
            maxDropdownHeight={420}
            nothingFoundMessage="Мероприятия не найдены"
            comboboxProps={{ withinPortal: true }}
            renderOption={({ option }) => {
              const [title, date] = option.label.split(' · ');
              return (
                <Stack gap={2} py={4}>
                  <Text size="sm" fw={500} style={{ whiteSpace: 'normal', lineHeight: 1.4 }}>
                    {title}
                  </Text>
                  {date ? (
                    <Text size="xs" c="dimmed">
                      {date}
                    </Text>
                  ) : null}
                </Stack>
              );
            }}
            styles={{
              option: { height: 'auto', minHeight: 44, alignItems: 'flex-start', paddingBlock: 8 },
              dropdown: { minWidth: 420 },
            }}
            style={{ flex: '1 1 420px', minWidth: 320 }}
          />
          <Select
            label="Формат"
            data={['Excel', 'Pdf']}
            value={format}
            onChange={(v) => setFormat((v as 'Excel' | 'Pdf') ?? 'Excel')}
            size="md"
            style={{ flex: '0 1 140px' }}
          />
          <Button
            size="md"
            loading={generateMutation.isPending}
            onClick={() => generateMutation.mutate()}
            disabled={!eventId}
          >
            Сформировать
          </Button>
        </Group>
      </Card>
      <Card withBorder mb="md">
        <Text fw={600} mb="sm">Сводный отчёт за период</Text>
        <Group align="flex-end">
          <DateInput label="Начало" value={periodStart} onChange={setPeriodStart} />
          <DateInput label="Окончание" value={periodEnd} onChange={setPeriodEnd} />
          <Button loading={periodMutation.isPending} onClick={() => periodMutation.mutate()} disabled={!periodStart || !periodEnd}>
            Сформировать Excel
          </Button>
        </Group>
      </Card>
      {!query.data?.items?.length ? (
        <EmptyState title="Отчётов пока нет" />
      ) : (
        <Table withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Тип</Table.Th>
              <Table.Th>Формат</Table.Th>
              <Table.Th>Дата</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {query.data.items.map((report: any) => (
              <Table.Tr key={report.id}>
                <Table.Td>{report.reportType}</Table.Td>
                <Table.Td>{report.format}</Table.Td>
                <Table.Td>{new Date(report.generatedAt).toLocaleString()}</Table.Td>
                <Table.Td>
                  <Button size="xs" variant="light" loading={downloadMutation.isPending} onClick={() => downloadMutation.mutate(report.id)}>
                    Скачать
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </>
  );
}
