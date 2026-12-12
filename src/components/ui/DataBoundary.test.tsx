import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataBoundary } from './DataBoundary';
import { useLocaleStore } from '../../store/localeStore';

beforeEach(() => useLocaleStore.getState().setLocale('en'));
afterEach(cleanup);

it('renders loading status while queries are pending in replace mode', () => {
  render(
    <DataBoundary queries={[{ isPending: true, isError: false, refetch: vi.fn() }]}>
      <div>Ready content</div>
    </DataBoundary>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Loading...');
  expect(screen.queryByText('Ready content')).not.toBeInTheDocument();
});

it('renders alert with error detail and triggers refetch on retry', async () => {
  const refetch = vi.fn().mockResolvedValue(undefined);
  render(
    <DataBoundary
      queries={[{ isPending: false, isError: true, error: new Error('Gateway 502'), refetch }]}
    >
      <div>Ready content</div>
    </DataBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Gateway 502');
  expect(screen.queryByText('Ready content')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

it('keeps children visible in banner mode when a query fails', () => {
  render(
    <DataBoundary
      mode="banner"
      queries={[{ isPending: false, isError: true, error: new Error('Partial failure'), refetch: vi.fn() }]}
    >
      <div>Partial dashboard</div>
    </DataBoundary>,
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByText('Partial dashboard')).toBeInTheDocument();
});

it('renders children normally when all queries succeed', () => {
  render(
    <DataBoundary queries={[{ isPending: false, isError: false, refetch: vi.fn() }]}>
      <div>Ready content</div>
    </DataBoundary>,
  );
  expect(screen.getByText('Ready content')).toBeInTheDocument();
});
