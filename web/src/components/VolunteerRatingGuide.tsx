import { Alert, List, Table, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { volunteerRatingGuide } from '../utils/volunteerRating';
import { VolunteerActivityStars } from './VolunteerActivityStars';

export function VolunteerRatingGuide() {
  return (
    <Alert variant="light" color="yellow" icon={<IconInfoCircle size={18} />} title={volunteerRatingGuide.title}>
      <Text size="sm" mb="sm">
        {volunteerRatingGuide.intro}
      </Text>
      <Table withTableBorder striped layout="fixed" fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={100}>Уровень</Table.Th>
            <Table.Th>Мероприятия (посещено)</Table.Th>
            <Table.Th>Волонтёрские часы</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {volunteerRatingGuide.rules.map((row) => (
            <Table.Tr key={row.stars}>
              <Table.Td>
                {row.stars === 0 ? (
                  <Text size="sm" c="dimmed">
                    {row.label}
                  </Text>
                ) : (
                  <VolunteerActivityStars stars={row.stars} />
                )}
              </Table.Td>
              <Table.Td>{row.events}</Table.Td>
              <Table.Td>{row.hours}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Text size="xs" c="dimmed" mt="sm">
        {volunteerRatingGuide.note}
      </Text>
    </Alert>
  );
}

export function VolunteerRatingGuideCompact() {
  return (
    <Alert variant="light" color="yellow" icon={<IconInfoCircle size={16} />} title="Как считаются звёзды">
      <List size="sm" spacing={4}>
        <List.Item>Без посещённых мероприятий звёзды не отображаются.</List.Item>
        <List.Item>От 1 до 5 звёзд — по числу мероприятий и часам (берётся лучший показатель).</List.Item>
        <List.Item>
          Подробная таблица — в разделе{' '}
          <Text span fw={600} component={Link} to="/me/profile">
            профиля
          </Text>
          .
        </List.Item>
      </List>
    </Alert>
  );
}
