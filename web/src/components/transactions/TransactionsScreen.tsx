'use client';

import { useId, useMemo } from 'react';
import { Check, CircleAlert, ListChecks, SearchX, X } from 'lucide-react';

import { FilterChips } from '@/components/list/FilterChips';
import { FilterRow } from '@/components/list/FilterRow';
import { ListPager } from '@/components/list/ListPager';
import { SelectionBar } from '@/components/list/SelectionBar';
import { TimedLoadingPlaceholder } from '@/components/list/TimedLoadingPlaceholder';
import { useListView } from '@/components/list/useListView';
import { useRowSelection } from '@/components/list/useRowSelection';
import { useTextFilters } from '@/components/list/useTextFilters';
import {
  TRANSACTIONS_DEFAULT_SORT,
  TRANSACTIONS_SORT_VALUE_OF,
  TransactionsTable,
} from '@/components/transactions/TransactionsTable';
import { useTransactions } from '@/components/transactions/useTransactions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { isAPIError } from '@/lib/api/error-messages';
import type { CountNoun } from '@/lib/list/paging';
import {
  filterTransactions,
  transactionFilterFields,
  type TransactionFilterKey,
} from '@/lib/transactions/transaction-filters';
import { isSelectableTransaction } from '@/lib/transactions/transaction-status';

const TRANSACTION_NOUN: CountNoun = {
  singular: 'transaction',
  plural: 'transactions',
};

const FILTER_FIELDS = transactionFilterFields({ includesFileName: true });

/**
 * The Approver's Transactions screen: every transaction from every file, filtered by
 * Reference, Description and File name as the user types, sorted (newest first by
 * default) and paged in the browser.
 */
export function TransactionsScreen() {
  const headingId = useId();
  const { state, transactions, reload } = useTransactions();
  const filters = useTextFilters(FILTER_FIELDS);
  const matchingTransactions = useMemo(
    () => filterTransactions(transactions, filters.activeFilters),
    [transactions, filters.activeFilters],
  );
  const listView = useListView({
    listId: 'transactions',
    rows: matchingTransactions,
    sortValueOf: TRANSACTIONS_SORT_VALUE_OF,
    defaultSort: TRANSACTIONS_DEFAULT_SORT,
  });

  const selection = useRowSelection<number>();
  // Only transactions still listed and still undecided count, so a stale key never does.
  const selectedTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) =>
          isSelectableTransaction(transaction) &&
          selection.selectedKeys.has(transaction.Id),
      ),
    [transactions, selection.selectedKeys],
  );
  const selectableIdsOnPage = listView.visibleRows
    .filter(isSelectableTransaction)
    .map((transaction) => transaction.Id);
  const selectedCount = selectedTransactions.length;

  // Changing any filter returns the list to page 1.
  const changeFilter = (key: TransactionFilterKey, value: string) => {
    filters.setValue(key, value);
    listView.goToPage(1);
  };

  const clearAllFilters = () => {
    filters.clearAll();
    listView.goToPage(1);
  };

  const hasTransactions = transactions.length > 0;
  const hasMatches = matchingTransactions.length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 id={headingId} className="text-3xl">
          Transactions
        </h1>
        <p className="text-muted-foreground">
          Transactions from all imported files. Select one or many, then approve
          or reject them in one action. A decision is final.
        </p>
      </div>

      <FilterRow
        label="Filter transactions"
        fields={FILTER_FIELDS}
        values={filters.values}
        onValueChange={changeFilter}
        onClearAll={clearAllFilters}
      />

      {state.status === 'loaded' && hasTransactions && (
        <SelectionBar
          selectedCount={selectedCount}
          noun={TRANSACTION_NOUN}
          nothingSelectedText="Select transactions to approve or reject them."
          onClearSelection={selection.clearSelection}
        >
          <Button disabled={selectedCount === 0}>
            <Check aria-hidden="true" />
            {selectedCount === 0 ? 'Approve' : `Approve ${selectedCount}`}
          </Button>
          <Button variant="destructive" disabled={selectedCount === 0}>
            <X aria-hidden="true" />
            {selectedCount === 0 ? 'Reject' : `Reject ${selectedCount}`}
          </Button>
        </SelectionBar>
      )}

      <div className="space-y-3">
        {state.status === 'loading' && (
          <TimedLoadingPlaceholder
            label="Loading transactions"
            stillLoadingText="Still loading transactions…"
          />
        )}

        {state.status === 'failed' && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>
              <p className="font-semibold">Couldn&apos;t load transactions.</p>
              {isAPIError(state.error) && <p>{state.error.message}</p>}
              <Button variant="secondary" size="sm" onClick={reload}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {state.status === 'loaded' && !hasTransactions && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
            <ListChecks
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="font-semibold">No transactions yet.</p>
            <p className="text-muted-foreground">
              Transactions appear here once a file is imported successfully.
            </p>
          </div>
        )}

        {state.status === 'loaded' && hasTransactions && !hasMatches && (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
            <SearchX
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="font-semibold">No transactions match the filters.</p>
            <FilterChips
              activeFilters={filters.activeFilters}
              onRemove={(key) => changeFilter(key, '')}
              onClearAll={clearAllFilters}
            />
          </div>
        )}

        {state.status === 'loaded' && hasMatches && (
          <TransactionsTable
            labelledBy={headingId}
            transactions={listView.visibleRows}
            sort={listView.sort}
            onSort={listView.sortBy}
            isSelected={selection.isSelected}
            onSelectedChange={selection.setSelected}
            pageSelectionState={selection.pageSelectionStateOf(
              selectableIdsOnPage,
            )}
            onTogglePage={() => selection.togglePage(selectableIdsOnPage)}
          />
        )}

        {state.status === 'loaded' && (
          <ListPager
            totalCount={listView.totalCount}
            page={listView.page}
            pageCount={listView.pageCount}
            pageSize={listView.pageSize}
            noun={TRANSACTION_NOUN}
            onPageChange={listView.goToPage}
            onPageSizeChange={listView.changePageSize}
          />
        )}
      </div>
    </div>
  );
}
