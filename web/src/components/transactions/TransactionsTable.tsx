'use client';

import { SortableTableHead } from '@/components/list/SortableTableHead';
import { TruncatedText } from '@/components/list/TruncatedText';
import { StatusBadge } from '@/components/status/StatusBadge';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatAmount } from '@/lib/format/amount';
import { formatDateTime, parseBackendDateTime } from '@/lib/format/date-time';
import type { SortState, SortValue } from '@/lib/list/sorting';
import {
  isUndecidedTransaction,
  transactionStatusIntentOf,
} from '@/lib/transactions/transaction-status';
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

interface TransactionsTableProps {
  /** The id of the heading that names the table. */
  labelledBy: string;
  /** The rows on the current page, already filtered and sorted. */
  transactions: readonly TransactionRead[];
  sort: SortState<TransactionsColumn>;
  onSort: (column: TransactionsColumn) => void;
}

/**
 * The Approver's transactions table: every data column sortable, amounts with two
 * decimals and space-separated thousands, account numbers in full (R20), types as the
 * back-end sends them, status badges and the latest change on each row.
 */
export function TransactionsTable({
  labelledBy,
  transactions,
  sort,
  onSort,
}: TransactionsTableProps) {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table aria-labelledby={labelledBy} className="min-w-[1360px]">
        <TableHeader className="bg-muted">
          <TableRow className="hover:bg-transparent">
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
          {transactions.map((transaction, rowIndex) => (
            <TableRow
              key={transaction.Id ?? `row-${rowIndex}`}
              className="even:bg-muted"
            >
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
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
