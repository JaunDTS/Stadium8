'use client';

import { useId, useMemo } from 'react';
import { CircleAlert, Inbox, SearchX } from 'lucide-react';

import { FilterChips } from '@/components/list/FilterChips';
import { FilterRow } from '@/components/list/FilterRow';
import { ListPager } from '@/components/list/ListPager';
import { TimedLoadingPlaceholder } from '@/components/list/TimedLoadingPlaceholder';
import { useListView } from '@/components/list/useListView';
import { useTextFilters } from '@/components/list/useTextFilters';
import {
  TRANSACTION_RECORDS_DEFAULT_SORT,
  TRANSACTION_RECORDS_SORT_VALUE_OF,
  TransactionRecordsTable,
} from '@/components/transaction-records/TransactionRecordsTable';
import { useTransactions } from '@/components/transactions/useTransactions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isAPIError } from '@/lib/api/error-messages';
import type { CountNoun } from '@/lib/list/paging';
import {
  filterTransactions,
  transactionFilterFields,
  type TransactionFilterKey,
} from '@/lib/transactions/transaction-filters';

const RECORD_NOUN: CountNoun = { singular: 'record', plural: 'records' };

const FILTER_FIELDS = transactionFilterFields({ includesFileName: false });

/**
 * The Approver's view-only Transaction records screen (R1–R3): every transaction from
 * every file with its latest decision details, filtered by Reference and Description as
 * the user types, sorted (newest first by default) and paged in the browser. It offers
 * no approve, reject or edit control (BR1), and the page itself scrolls sideways to the
 * table's last columns.
 */
export function TransactionRecordsScreen() {
  const headingId = useId();
  const { state, transactions, reload } = useTransactions();
  const filters = useTextFilters(FILTER_FIELDS);
  const matchingTransactions = useMemo(
    () => filterTransactions(transactions, filters.activeFilters),
    [transactions, filters.activeFilters],
  );
  const listView = useListView({
    listId: 'transaction-records',
    rows: matchingTransactions,
    sortValueOf: TRANSACTION_RECORDS_SORT_VALUE_OF,
    defaultSort: TRANSACTION_RECORDS_DEFAULT_SORT,
  });

  // BR3: changing any filter returns the list to page 1.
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
        <div className="flex flex-wrap items-center gap-3">
          <h1 id={headingId} className="text-3xl">
            Transaction records
          </h1>
          <Badge variant="secondary">View only</Badge>
        </div>
        <p className="text-muted-foreground">
          Look up transactions and their decision details. No decisions can be
          made here.
        </p>
      </div>

      <FilterRow
        label="Filter transaction records"
        fields={FILTER_FIELDS}
        values={filters.values}
        onValueChange={changeFilter}
        onClearAll={clearAllFilters}
      />

      <div className="space-y-3">
        {state.status === 'loading' && (
          <TimedLoadingPlaceholder
            label="Loading transaction records"
            stillLoadingText="Still loading transaction records…"
          />
        )}

        {state.status === 'failed' && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>
              <p className="font-semibold">
                Couldn&apos;t load transaction records.
              </p>
              {isAPIError(state.error) && <p>{state.error.message}</p>}
              <Button variant="secondary" size="sm" onClick={reload}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {state.status === 'loaded' && !hasTransactions && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
            <Inbox
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="font-semibold">No transaction records yet.</p>
            <p className="text-muted-foreground">
              Records appear here once a file is imported successfully.
            </p>
          </div>
        )}

        {state.status === 'loaded' && hasTransactions && !hasMatches && (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
            <SearchX
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="font-semibold">
              No transaction records match the filters.
            </p>
            <FilterChips
              activeFilters={filters.activeFilters}
              onRemove={(key) => changeFilter(key, '')}
              onClearAll={clearAllFilters}
            />
          </div>
        )}

        {state.status === 'loaded' && hasMatches && (
          <TransactionRecordsTable
            labelledBy={headingId}
            transactions={listView.visibleRows}
            sort={listView.sort}
            onSort={listView.sortBy}
          />
        )}

        {state.status === 'loaded' && (
          <ListPager
            totalCount={listView.totalCount}
            page={listView.page}
            pageCount={listView.pageCount}
            pageSize={listView.pageSize}
            noun={RECORD_NOUN}
            onPageChange={listView.goToPage}
            onPageSizeChange={listView.changePageSize}
          />
        )}
      </div>
    </div>
  );
}
