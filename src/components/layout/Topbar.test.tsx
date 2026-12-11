import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Topbar } from './Topbar';
import { useLocaleStore } from '../../store/localeStore';

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function mount() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Topbar collapsed={false} setCollapsed={vi.fn()} onOpenMobile={vi.fn()} />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => useLocaleStore.getState().setLocale('en'));
afterEach(cleanup);

it('Ctrl+K focuses the quick-jump search', () => {
  mount();
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  expect(screen.getByLabelText(/Ctrl\+K/)).toHaveFocus();
});

it('typing filters sections and Enter navigates to the first match', async () => {
  mount();
  const input = screen.getByLabelText(/Ctrl\+K/);
  await userEvent.type(input, 'pentest{Enter}');
  expect(screen.getByTestId('where')).toHaveTextContent('/pentest');
});

it('icon-only controls expose accessible names', () => {
  mount();
  expect(screen.getByRole('button', { name: 'Open navigation' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Alert Center/i })).toBeInTheDocument();
});
