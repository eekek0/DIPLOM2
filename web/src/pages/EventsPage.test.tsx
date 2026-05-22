import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPage } from './EventsPage';

vi.mock('../features/events/api', () => ({
  getEvents: vi.fn().mockResolvedValue({
    items: [{
      id: '1',
      title: 'Event',
      description: 'Desc',
      location: 'Campus',
      startDateTime: new Date().toISOString(),
      estimatedDurationMinutes: 120,
      status: 'Published',
    }],
    page: 1,
    pageSize: 9,
    totalCount: 1,
    totalPages: 1,
  }),
}));

describe('EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders event cards', async () => {
    render(
      <MemoryRouter>
        <MantineProvider>
          <QueryClientProvider client={new QueryClient()}>
            <EventsPage />
          </QueryClientProvider>
        </MantineProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Event')).toBeInTheDocument();
  });
});
