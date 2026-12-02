'use client';

import { SortableTableHead } from '@/components/list/SortableTableHead';
import { TruncatedText } from '@/components/list/TruncatedText';
import type { PageSelectionState } from '@/components/list/useRowSelection';
import { StatusBadge } from '@/components/status/StatusBadge';
import { TRANSACTIONS_SORT_VALUE_OF } from '@/components/transactions/TransactionsTable';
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
import { hasTransactionId } from '@/lib/transactions/transaction-list';
import { transactionStatusIntentOf } from '@/lib/transactions/transaction-status';
import { cn } from '@/lib/utils';
import type { TransactionRead } from '@/types/api-generated';

export type TransactionRecordsColumn =
  | 'reference'
  | 'date'
  | 'file'
  | 'account'
  | 'description'
  | 'type'
  | 'currency'
  | 'amount'
  | 'status'
  | 'rejectionReason'
  | 'changedBy'
  | 'changedOn';

/** BR9: what an empty Rejection reason, Changed by or Changed on cell shows. */
export const EMPTY_DECISION_CELL_TEXT = '—';

const textOrUndefined = (text: string | null | undefined) =>
  text?.trim() ? text : undefined;

export const TRANSACTION_RECORDS_SORT_VALUE_OF: Record<
  TransactionRecordsColumn,
  (transaction: TransactionRead) => SortValue
> = {
  reference: TRANSACTIONS_SORT_VALUE_OF.reference,
  date: TRANSACTIONS_SORT_VALUE_OF.date,
  file: TRANSACTIONS_SORT_VALUE_OF.file,
  account: TRANSACTIONS_SORT_VALUE_OF.account,
  description: TRANSACTIONS_SORT_VALUE_OF.description,
  type: TRANSACTIONS_SORT_VALUE_OF.type,
  currency: TRANSACTIONS_SORT_VALUE_OF.currency,
  amount: TRANSACTIONS_SORT_VALUE_OF.amount,
  status: TRANSACTIONS_SORT_VALUE_OF.status,
  rejectionReason: (transaction) => textOrUndefined(transaction.UserNote),
  changedBy: (transaction) => textOrUndefined(transaction.LastChangedUser),
  changedOn: (transaction) =>
    parseBackendDateTime(
      textOrUndefined(transaction.LastChangedDate),
    )?.getTime(),
};

/** BR4: newest transaction date first. */
export const TRANSACTION_RECORDS_DEFAULT_SORT: SortState<TransactionRecordsColumn> =
  { column: 'date', direction: 'descending' };

const COLUMNS: {
  key: TransactionRecordsColumn;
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
  { key: 'rejectionReason', label: 'Rejection reason' },
  { key: 'changedBy', label: 'Changed by' },
  { key: 'changedOn', label: 'Changed on' },
];

/** A decision detail as returned, or "—" when it is empty (BR9). */
function DecisionDetail({ text }: { text: string | undefined }) {
  return text === undefined ? (
    <span className="text-muted-foreground">{EMPTY_DECISION_CELL_TEXT}</span>
  ) : (
    <>{text}</>
  );
}

const rowCheckboxLabelOf = (transaction: TransactionRead) => {
  const rowName =
    transaction.Reference?.trim() ||
    `transaction ${transaction.Id ?? ''}`.trim();
  return `Select ${rowName} for export`;
};

interface TransactionRecordsTableProps {
  /** The id of the heading that names the table. */
  labelledBy: string;
  /** The rows on the current page, already filtered and sorted. */
  transactions: readonly TransactionRead[];
  sort: SortState<TransactionRecordsColumn>;
  onSort: (column: TransactionRecordsColumn) => void;
  isSelected: (transactionId: number) => boolean;
  onSelectedChange: (transactionId: number, selected: boolean) => void;
  /** The header checkbox's state for the rows on this page. */
  pageSelectionState: PageSelectionState;
  /** Selects or clears every row on this page. */
  onTogglePage: () => void;
}

/**
 * The view-only transaction records table (R1, BR1): a checkbox on every row for
 * export, whatever its status (BR2), every data column sortable, amounts with two
 * decimals and space-separated thousands, account numbers in full, status badges, and
 * each record's latest decision details in their own columns ("—" when empty). It is at
 * least ~1570px wide and has no scroller of its own: the page scrolls sideways instead
 * (R3), so its container must not clip it.
 */
export function TransactionRecordsTable({
  labelledBy,
  transactions,
  sort,
  onSort,
  isSelected,
  onSelectedChange,
  pageSelectionState,
  onTogglePage,
}: TransactionRecordsTableProps) {
  const pageHasSelectableRows = transactions.some(hasTransactionId);

  return (
    <div className="w-fit min-w-full rounded-md border">
      <Table
        aria-labelledby={labelledBy}
        containerClassName="overflow-x-visible"
        className="min-w-[1570px]"
      >
        <TableHeader className="bg-muted">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10">
              <Checkbox
                aria-label="Select all transaction records on this page"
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
            const changedOn = textOrUndefined(transaction.LastChangedDate);
            const isSelectable = hasTransactionId(transaction);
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
                <TableCell className="min-w-56 whitespace-normal break-words">
                  <DecisionDetail
                    text={textOrUndefined(transaction.UserNote)}
                  />
                </TableCell>
                <TableCell>
                  <DecisionDetail
                    text={textOrUndefined(transaction.LastChangedUser)}
                  />
                </TableCell>
                <TableCell className="tabular-nums">
                  <DecisionDetail
                    text={changedOn && formatDateTime(changedOn)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
