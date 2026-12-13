// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FinanceStoreProvider, useFinanceStore } from '../src/hooks/useFinanceStore.tsx';
import { TransactionDrawer } from '../src/features/ledger/TransactionDrawer.tsx';
import { PinLockScreen } from '../src/components/ui/PinLockScreen.tsx';
import { CommandPalette } from '../src/components/ui/CommandPalette.tsx';
import { CalculatorsModal } from '../src/components/ui/CalculatorsModal.tsx';
import { MonthStepper } from '../src/components/ui/MonthStepper.tsx';
import { SettingsView } from '../src/features/settings/SettingsView.tsx';
import { LedgerView } from '../src/features/ledger/LedgerView.tsx';
import { CsvMapperModal } from '../src/features/backup/CsvMapperModal.tsx';
import { hashPinCode } from '../src/core/storage.ts';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false
    })
  });
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => {};
  window.HTMLElement.prototype.setPointerCapture = () => {};
  window.HTMLElement.prototype.releasePointerCapture = () => {};
});

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

const DrawerTestHarness: React.FC = () => {
  const { state } = useFinanceStore();
  const [open, setOpen] = React.useState(true);
  return (
    <>
      <div data-testid="tx-count">{state.transactions.length}</div>
      <div data-testid="tx-first-splits">{JSON.stringify(state.transactions[0]?.splits ?? null)}</div>
      <div data-testid="tx-first-tags">{JSON.stringify(state.transactions[0]?.tags ?? null)}</div>
      <TransactionDrawer
        open={open}
        onOpenChange={setOpen}
        editingTx={null}
        editingRule={null}
        draftPreset={null}
      />
    </>
  );
};

test('TransactionDrawer evaluates inline math, validates split totals, and saves splits + tags', async () => {
  render(
    <FinanceStoreProvider>
      <DrawerTestHarness />
    </FinanceStoreProvider>
  );

  fireEvent.change(screen.getByLabelText(/Description/i), { target: { value: 'Market Basket' } });
  fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '300+200' } });
  fireEvent.change(screen.getByLabelText(/Tags/i), { target: { value: '#weekly #home' } });

  fireEvent.click(screen.getByRole('button', { name: /Enable Split/i }));

  const splitAmounts = screen.getAllByPlaceholderText('0.00');
  expect(splitAmounts.length).toBe(2);
  fireEvent.change(splitAmounts[0], { target: { value: '100' } });
  fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }));

  expect(screen.getByText(/Split allocations need at least 2 rows/i)).toBeInTheDocument();

  fireEvent.change(splitAmounts[0], { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }));

  await waitFor(() => {
    expect(screen.getByTestId('tx-count')).toHaveTextContent('1');
  });
  expect(screen.getByTestId('tx-first-splits')).toHaveTextContent(
    '[{"category":"Education","amount":250},{"category":"Entertainment","amount":250}]'
  );
  expect(screen.getByTestId('tx-first-tags')).toHaveTextContent('["weekly","home"]');
});

const LockTestHarness: React.FC = () => {
  const { isLocked } = useFinanceStore();
  return isLocked ? <PinLockScreen /> : <div data-testid="unlocked-marker">Unlocked Workspace</div>;
};

test('PinLockScreen rejects invalid PINs and unlocks with matching salted PIN hash', async () => {
  const saltedHash = await hashPinCode('4321');
  localStorage.setItem(
    'expensepro_settings',
    JSON.stringify({ currency: 'INR', themeAccent: 'jade', darkMode: false, privacyMode: false, lang: 'en', pinHash: saltedHash })
  );

  render(
    <FinanceStoreProvider>
      <LockTestHarness />
    </FinanceStoreProvider>
  );

  const pinInput = screen.getByLabelText(/4-Digit PIN/i);
  const unlockBtn = screen.getByRole('button', { name: /Unlock/i });

  fireEvent.change(pinInput, { target: { value: '12' } });
  fireEvent.click(unlockBtn);
  expect(await screen.findByText(/enter a 4-digit numeric PIN/i)).toBeInTheDocument();

  fireEvent.change(pinInput, { target: { value: '9999' } });
  fireEvent.click(unlockBtn);
  expect(await screen.findByText(/Incorrect PIN/i)).toBeInTheDocument();

  fireEvent.change(pinInput, { target: { value: '4321' } });
  fireEvent.click(unlockBtn);
  expect(await screen.findByTestId('unlocked-marker')).toBeInTheDocument();
});

test('CommandPalette filters and runs selected commands', () => {
  const onOpenChange = vi.fn();
  const runBudgets = vi.fn();
  const runCsv = vi.fn();

  render(
    <FinanceStoreProvider>
      <CommandPalette
        open
        onOpenChange={onOpenChange}
        commands={[
          { id: 'budgets', label: 'Go to Monthly Budgets', hint: 'View', run: runBudgets },
          { id: 'csv', label: 'Export All CSV', hint: 'CSV', run: runCsv }
        ]}
      />
    </FinanceStoreProvider>
  );

  fireEvent.click(screen.getByText('Go to Monthly Budgets'));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(runBudgets).toHaveBeenCalledTimes(1);
  expect(runCsv).not.toHaveBeenCalled();
});

const CalcTestHarness: React.FC = () => {
  const { state } = useFinanceStore();
  const [open, setOpen] = React.useState(true);
  return (
    <>
      <div data-testid="goal-count">{state.goals.length}</div>
      <CalculatorsModal open={open} onOpenChange={setOpen} />
    </>
  );
};

test('MonthStepper steps forward and backward across year boundaries', () => {
  const onMonthChange = vi.fn();
  render(<MonthStepper id="m-step" label="Month" month="2026-12" onChange={onMonthChange} />);

  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(onMonthChange).toHaveBeenCalledWith('2026-11');
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(onMonthChange).toHaveBeenCalledWith('2027-01');
});

test('CalculatorsModal creates a SavingsGoal from SIP plan', () => {
  render(
    <FinanceStoreProvider>
      <CalcTestHarness />
    </FinanceStoreProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: /Create Savings Goal from Plan/i }));
  expect(screen.getByTestId('goal-count')).toHaveTextContent('1');
});

test('SettingsView Theme Studio cards apply fintech surface theme to document body', () => {
  render(
    <FinanceStoreProvider>
      <SettingsView onEditRule={() => {}} />
    </FinanceStoreProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: /Mercury Slate/i }));
  expect(document.body.dataset.surface).toBe('mercury');
  expect(document.body.classList.contains('dark-mode')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: /Warm Paper/i }));
  expect(document.body.dataset.surface).toBe('paper');
  expect(document.body.classList.contains('dark-mode')).toBe(false);
});

test('CsvMapperModal auto-detects Withdrawal/Deposit columns and ISO date format', () => {
  render(
    <FinanceStoreProvider>
      <CsvMapperModal
        open
        onOpenChange={() => {}}
        rows={[
          ['Posting Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.'],
          ['2026-12-10', 'Swiggy Lunch', '450', '']
        ]}
      />
    </FinanceStoreProvider>
  );

  expect(screen.getByRole('checkbox', { name: /Separate Debit & Credit/i })).toBeChecked();
  expect(screen.getByLabelText(/Date Format/i)).toHaveValue('YYYY-MM-DD');
});

const DeleteAccountHarness: React.FC = () => {
  const { state, deleteAccount } = useFinanceStore();
  return (
    <>
      <div data-testid="acc-count">{state.accounts.length}</div>
      <div data-testid="tx-to-acc">{state.transactions[0]?.toAccountId ?? 'none'}</div>
      <button type="button" onClick={() => deleteAccount('acc-cash')}>
        Remove Cash
      </button>
    </>
  );
};

test('deleteAccount preserves transfer destination onto fallback account cleanly', () => {
  localStorage.setItem(
    'expensepro_accounts',
    JSON.stringify([
      { id: 'acc-bank', name: 'Bank', type: 'bank', openingBalance: 10000 },
      { id: 'acc-cash', name: 'Cash', type: 'cash', openingBalance: 0 }
    ])
  );
  localStorage.setItem(
    'transactions',
    JSON.stringify([
      { id: 1, text: 'ATM', amount: 3000, type: 'transfer', date: '2026-12-10', category: 'Transfer', accountId: 'acc-bank', toAccountId: 'acc-cash' }
    ])
  );

  render(
    <FinanceStoreProvider>
      <DeleteAccountHarness />
    </FinanceStoreProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Remove Cash' }));
  expect(screen.getByTestId('acc-count')).toHaveTextContent('1');
  expect(screen.getByTestId('tx-to-acc')).toHaveTextContent('acc-bank');
});

test('LedgerView paginates large lists at 60 rows and loads more on demand', () => {
  const manyTxs = Array.from({ length: 75 }, (_, i) => ({
    id: i + 1,
    text: `Entry ${i + 1}`,
    amount: -100,
    type: 'expense',
    date: '2026-12-01',
    category: 'Food',
    accountId: 'acc-bank'
  }));
  localStorage.setItem('transactions', JSON.stringify(manyTxs));

  render(
    <FinanceStoreProvider>
      <LedgerView
        searchInputRef={React.createRef<HTMLInputElement | null>()}
        initialCategoryFilter=""
        initialTagFilter=""
        initialDateFilter=""
        initialSearchSeed=""
        onClearExternalFilters={() => {}}
        onEditTransaction={() => {}}
        onNewWithPreset={() => {}}
        onOpenNew={() => {}}
      />
    </FinanceStoreProvider>
  );

  expect(screen.getAllByRole('article')).toHaveLength(60);
  const moreBtn = screen.getByRole('button', { name: /Show more \(15 remaining\)/i });
  fireEvent.click(moreBtn);
  expect(screen.getAllByRole('article')).toHaveLength(75);
});
