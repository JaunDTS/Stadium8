'use client';

import { SortableTableHead } from '@/components/list/SortableTableHead';
import { TruncatedText } from '@/components/list/TruncatedText';
import type { PageSelectionState } from '@/components/list/useRowSelection';
import { StatusBadge } from '@/components/status/StatusBadge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatAmount } from '@/lib/format/amount';
import { formatDateTime, parseBackendDateTime } from '@/lib/format/date-time';
import type { SortState, SortValue } from '@/lib/list/sorting';
import {
  isSelectableTransaction,
  isUndecidedTransaction,
  transactionStatusIntentOf,
} from '@/lib/transactions/transaction-status';
import { cn } from '@/lib/utils';
import type { TransactionRead } from '@/types/api-generated';

export type TransactionsColumn =
  | 'reference'
  | 'date'
  | 'file'
  | 'account'
  | 'description'
  | 'type'
  | 'currency'
  | 'amount'
  | 'status'
  | 'lastChange';

const timeOf = (dateText: string | undefined) =>
  parseBackendDateTime(dateText)?.getTime();

export const TRANSACTIONS_SORT_VALUE_OF: Record<
  TransactionsColumn,
  (transaction: TransactionRead) => SortValue
> = {
  reference: (transaction) => transaction.Reference,
  date: (transaction) => timeOf(transaction.TransactionDate),
  file: (transaction) => transaction.FileName,
  account: (transaction) => transaction.AccountNumber,
  description: (transaction) => transaction.Description,
  type: (transaction) => transaction.TransactionType,
  currency: (transaction) => transaction.Currency,
  amount: (transaction) => transaction.Amount,
  status: (transaction) => transaction.Status,
  // An undecided transaction shows "Awaiting decision", so it has no change to sort on.
  lastChange: (transaction) =>
    isUndecidedTransaction(transaction)
      ? undefined
      : timeOf(transaction.LastChangedDate),
};

/** Newest transaction date first. */
export const TRANSACTIONS_DEFAULT_SORT: SortState<TransactionsColumn> = {
  column: 'date',
  direction: 'descending',
};

const COLUMNS: {
  key: TransactionsColumn;
  label: string;
  align?: 'right';
}[] = [
  { key: 'reference', label: 'Reference' },
  { key: 'date', label: 'Date' },
  { key: 'file', label: 'File' },
  { key: 'account', label: 'Account' },
  { key: 'description', label: 'Description' },
  { key: 'type', label: 'Type' },
  { key: 'currency', label: 'Ccy' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'lastChange', label: 'Last change' },
];

/** R17: who made the latest change, when, and the rejection reason if there is one. */
function LastChangeDetails({ transaction }: { transaction: TransactionRead }) {
  if (isUndecidedTransaction(transaction)) {
    return <span className="text-muted-foreground">Awaiting decision</span>;
  }
  const reason = transaction.UserNote?.trim();
  return (
    <div className="space-y-0.5">
      {transaction.LastChangedUser && (
        <p className="font-semibold">{transaction.LastChangedUser}</p>
      )}
      {transaction.LastChangedDate && (
        <p className="text-muted-foreground tabular-nums">
          {formatDateTime(transaction.LastChangedDate)}
        </p>
      )}
      {reason && <p className="break-words">{`Reason: ${reason}`}</p>}
    </div>
  );
}

const rowCheckboxLabelOf = (transaction: TransactionRead) => {
  const rowName =
    transaction.Reference ?? `transaction ${transaction.Id ?? ''}`.trim();
  return transaction.Status && !isUndecidedTransaction(transaction)
    ? `${rowName} is ${transaction.Status} and cannot be decided again`
    : `Select ${rowName}`;
};

interface TransactionsTableProps {
  /** The id of the heading that names the table. */
  labelledBy: string;
  /** The rows on the current page, already filtered and sorted. */
  transactions: readonly TransactionRead[];
  sort: SortState<TransactionsColumn>;
  onSort: (column: TransactionsColumn) => void;
  isSelected: (transactionId: number) => boolean;
  onSelectedChange: (transactionId: number, selected: boolean) => void;
  /** The header checkbox's state for the selectable rows on this page. */
  pageSelectionState: PageSelectionState;
  /** Selects or clears every selectable row on this page. */
  onTogglePage: () => void;
}

/**
 * The Approver's transactions table: a selection checkbox on every row (undecided rows
 * only), every data column sortable, amounts with two decimals and space-separated
 * thousands, account numbers in full (R20), types as the back-end sends them, status
 * badges and the latest change on each row.
 */
export function TransactionsTable({
  labelledBy,
  transactions,
  sort,
  onSort,
  isSelected,
  onSelectedChange,
  pageSelectionState,
  onTogglePage,
}: TransactionsTableProps) {
  const pageHasSelectableRows = transactions.some(isSelectableTransaction);

  return (
    <div className="overflow-hidden rounded-md border">
      <Table aria-labelledby={labelledBy} className="min-w-[1360px]">
        <TableHeader className="bg-muted">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10">
              <Checkbox
                aria-label="Select all undecided transactions on this page"
                checked={pageSelectionState}
                disabled={!pageHasSelectableRows}
                onCheckedChange={onTogglePage}
              />
            </TableHead>
            {COLUMNS.map((column) => (
              <SortableTableHead
                key={column.key}
                label={column.label}
                align={column.align}
                activeDirection={
                  sort.column === column.key ? sort.direction : undefined
                }
                onSort={() => onSort(column.key)}
              />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction, rowIndex) => {
            const isSelectable = isSelectableTransaction(transaction);
            const isRowSelected = isSelectable && isSelected(transaction.Id);
            return (
              <TableRow
                key={transaction.Id ?? `row-${rowIndex}`}
                className={
                  isRowSelected
                    ? 'bg-primary/12 hover:bg-primary/12'
                    : 'even:bg-muted'
                }
              >
                <TableCell
                  className={cn(
                    isRowSelected && 'shadow-[inset_3px_0_0_0_var(--primary)]',
                  )}
                >
                  <Checkbox
                    aria-label={rowCheckboxLabelOf(transaction)}
                    checked={isRowSelected}
                    disabled={!isSelectable}
                    onCheckedChange={(checked) => {
                      if (isSelectable) {
                        onSelectedChange(transaction.Id, checked === true);
                      }
                    }}
                  />
                </TableCell>
                <TableCell className="font-semibold tabular-nums">
                  {transaction.Reference}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatDateTime(transaction.TransactionDate)}
                </TableCell>
                <TableCell>
                  <TruncatedText
                    text={transaction.FileName}
                    className="max-w-48"
                  />
                </TableCell>
                <TableCell className="tabular-nums">
                  {transaction.AccountNumber}
                </TableCell>
                <TableCell>
                  <TruncatedText
                    text={transaction.Description}
                    className="max-w-60"
                  />
                </TableCell>
                <TableCell>{transaction.TransactionType}</TableCell>
                <TableCell>{transaction.Currency}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatAmount(transaction.Amount)}
                </TableCell>
                <TableCell>
                  {transaction.Status && (
                    <StatusBadge
                      intent={transactionStatusIntentOf(transaction.Status)}
                    >
                      {transaction.Status}
                    </StatusBadge>
                  )}
                </TableCell>
                <TableCell className="min-w-56 whitespace-normal">
                  <LastChangeDetails transaction={transaction} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
