'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, ListChecks, SearchX, X } from 'lucide-react';

import { useAwaitingDecisionCountFromScreen } from '@/components/app-shell/AwaitingDecisionCountContext';
import { useSignedInUser } from '@/components/app-shell/SignedInUserContext';
import { FilterChips } from '@/components/list/FilterChips';
import { FilterRow } from '@/components/list/FilterRow';
import { ListPager } from '@/components/list/ListPager';
import { SelectionBar } from '@/components/list/SelectionBar';
import { TimedLoadingPlaceholder } from '@/components/list/TimedLoadingPlaceholder';
import { useListView } from '@/components/list/useListView';
import { useRowSelection } from '@/components/list/useRowSelection';
import { useTextFilters } from '@/components/list/useTextFilters';
import { DecisionConfirmDialog } from '@/components/transactions/DecisionConfirmDialog';
import { DecisionResultsAlert } from '@/components/transactions/DecisionResultsAlert';
import {
  RejectionReasonField,
  rejectionReasonErrorOf,
} from '@/components/transactions/RejectionReasonField';
import {
  TRANSACTIONS_DEFAULT_SORT,
  TRANSACTIONS_SORT_VALUE_OF,
  TransactionsTable,
} from '@/components/transactions/TransactionsTable';
import { useJustDecidedTransactions } from '@/components/transactions/useJustDecidedTransactions';
import {
  useTransactionDecision,
  type FinishedDecision,
} from '@/components/transactions/useTransactionDecision';
import { useTransactions } from '@/components/transactions/useTransactions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { approveTransaction, rejectTransaction } from '@/lib/api/endpoints';
import { isAPIError } from '@/lib/api/error-messages';
import { displayNameOf } from '@/lib/auth/signed-in-user';
import { countText, type CountNoun } from '@/lib/list/paging';
import type {
  DecisionKind,
  DecisionTarget,
} from '@/lib/transactions/transaction-decisions';
import {
  filterTransactions,
  transactionFilterFields,
  type TransactionFilterKey,
} from '@/lib/transactions/transaction-filters';
import {
  isSelectableTransaction,
  isUndecidedTransaction,
} from '@/lib/transactions/transaction-status';
import type { TransactionRead } from '@/types/api-generated';

const TRANSACTION_NOUN: CountNoun = {
  singular: 'transaction',
  plural: 'transactions',
};

const FILTER_FIELDS = transactionFilterFields({ includesFileName: true });

type DecidableTransaction = TransactionRead & { Id: number };

interface DecisionDialogCopy {
  /** Starts the title and the confirm button, e.g. "Approve 2 transactions". */
  verb: string;
  explanation: string;
  applyingLabel: string;
}

const DECISION_DIALOG_COPY: Record<DecisionKind, DecisionDialogCopy> = {
  approve: {
    verb: 'Approve',
    explanation:
      'Each transaction is approved individually. The decision is final and cannot be changed.',
    applyingLabel: 'Approving…',
  },
  reject: {
    verb: 'Reject',
    explanation:
      'Each transaction is rejected individually. The decision is final and cannot be changed.',
    applyingLabel: 'Rejecting…',
  },
};

function decisionTargetsOf(
  transactions: readonly DecidableTransaction[],
): DecisionTarget[] {
  return transactions.map((transaction) => ({
    id: transaction.Id,
    reference: transaction.Reference ?? String(transaction.Id),
  }));
}

/** "transaction" for one, "transactions" otherwise. */
function transactionNounFor(count: number): string {
  return count === 1 ? TRANSACTION_NOUN.singular : TRANSACTION_NOUN.plural;
}

/**
 * The Approver's Transactions screen: every transaction from every file, filtered by
 * Reference, Description and File name as the user types, sorted (newest first by
 * default) and paged in the browser.
 */
export function TransactionsScreen() {
  const headingId = useId();
  const actingUserName = displayNameOf(useSignedInUser());
  const {
    state,
    transactions: loadedTransactions,
    reload,
    refresh,
  } = useTransactions();
  const { transactions, markDecided } =
    useJustDecidedTransactions(loadedTransactions);
  const awaitingDecisionCount = useMemo(
    () => transactions.filter(isUndecidedTransaction).length,
    [transactions],
  );
  useAwaitingDecisionCountFromScreen({
    isLoading: state.status === 'loading',
    count: state.status === 'loaded' ? awaitingDecisionCount : undefined,
  });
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
      transactions
        .filter(isSelectableTransaction)
        .filter((transaction) => selection.selectedKeys.has(transaction.Id)),
    [transactions, selection.selectedKeys],
  );
  const selectableIdsOnPage = listView.visibleRows
    .filter(isSelectableTransaction)
    .map((transaction) => transaction.Id);
  const selectedCount = selectedTransactions.length;

  // The decision and transactions in the confirmation dialog, fixed when it opens so its
  // content doesn't change while it is open or closing.
  const [dialogKind, setDialogKind] = useState<DecisionKind>('approve');
  const [dialogTransactions, setDialogTransactions] = useState<
    DecidableTransaction[]
  >([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionReasonError, setRejectionReasonError] = useState<
    string | null
  >(null);
  const rejectionReasonRef = useRef<HTMLTextAreaElement>(null);
  const resultsAlertRef = useRef<HTMLDivElement>(null);
  const closedByDecisionRef = useRef(false);

  // Every transaction has had its answer: close the dialog, start a fresh selection,
  // show the decided ones as decided straight away and re-read the list so the
  // back-end's statuses and last-change details replace them.
  const finishDecision = ({ kind, decidedIds }: FinishedDecision) => {
    closedByDecisionRef.current = true;
    setIsDialogOpen(false);
    selection.clearSelection();
    markDecided({
      kind,
      transactionIds: decidedIds,
      decidedBy: actingUserName,
      // The reason field is disabled while a run applies, so this is the reason sent.
      userNote: kind === 'reject' ? rejectionReason.trim() : undefined,
    });
    refresh();
  };

  const decision = useTransactionDecision({ onFinished: finishDecision });

  const openDecisionDialog = (kind: DecisionKind) => {
    setDialogKind(kind);
    setDialogTransactions(selectedTransactions);
    setRejectionReason('');
    setRejectionReasonError(null);
    setIsDialogOpen(true);
  };

  const changeRejectionReason = (reason: string) => {
    setRejectionReason(reason);
    // Once an error shows, it clears as soon as the reason is valid again.
    if (rejectionReasonError !== null) {
      setRejectionReasonError(rejectionReasonErrorOf(reason));
    }
  };

  const confirmApproval = () => {
    void decision.applyDecision(
      'approve',
      decisionTargetsOf(dialogTransactions),
      (transactionId) => approveTransaction(transactionId, actingUserName),
    );
  };

  const confirmRejection = () => {
    const reasonError = rejectionReasonErrorOf(rejectionReason);
    setRejectionReasonError(reasonError);
    if (reasonError !== null) {
      rejectionReasonRef.current?.focus();
      return;
    }
    const rejectionBody = { UserNote: rejectionReason.trim() };
    void decision.applyDecision(
      'reject',
      decisionTargetsOf(dialogTransactions),
      (transactionId) =>
        rejectTransaction(transactionId, rejectionBody, actingUserName),
    );
  };

  // After a decision the Approve button that opened the dialog is disabled, so focus
  // moves to the results instead of being lost.
  const focusResultsAfterDecision = (event: Event) => {
    const closedByDecision = closedByDecisionRef.current;
    closedByDecisionRef.current = false;
    if (!closedByDecision || !resultsAlertRef.current) return;
    event.preventDefault();
    resultsAlertRef.current.focus();
  };

  const dialogCount = dialogTransactions.length;
  const dialogCopy = DECISION_DIALOG_COPY[dialogKind];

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
          <Button
            disabled={selectedCount === 0}
            onClick={() => openDecisionDialog('approve')}
          >
            <Check aria-hidden="true" />
            {selectedCount === 0 ? 'Approve' : `Approve ${selectedCount}`}
          </Button>
          <Button
            variant="destructive"
            disabled={selectedCount === 0}
            onClick={() => openDecisionDialog('reject')}
          >
            <X aria-hidden="true" />
            {selectedCount === 0 ? 'Reject' : `Reject ${selectedCount}`}
          </Button>
        </SelectionBar>
      )}

      {decision.results && (
        <DecisionResultsAlert
          ref={resultsAlertRef}
          results={decision.results}
          onDismiss={decision.dismissResults}
        />
      )}

      <DecisionConfirmDialog
        open={isDialogOpen}
        title={`${dialogCopy.verb} ${dialogCount} selected ${transactionNounFor(dialogCount)}?`}
        explanation={dialogCopy.explanation}
        transactions={dialogTransactions}
        confirmLabel={`${dialogCopy.verb} ${countText(dialogCount, TRANSACTION_NOUN)}`}
        applyingLabel={dialogCopy.applyingLabel}
        confirmVariant={dialogKind === 'reject' ? 'destructive' : 'default'}
        isApplying={decision.isApplying}
        onCancel={() => setIsDialogOpen(false)}
        onConfirm={dialogKind === 'reject' ? confirmRejection : confirmApproval}
        onCloseAutoFocus={focusResultsAfterDecision}
      >
        {dialogKind === 'reject' && (
          <RejectionReasonField
            ref={rejectionReasonRef}
            value={rejectionReason}
            transactionCount={dialogCount}
            error={rejectionReasonError}
            disabled={decision.isApplying}
            onValueChange={changeRejectionReason}
            onBlur={() =>
              setRejectionReasonError(rejectionReasonErrorOf(rejectionReason))
            }
          />
        )}
      </DecisionConfirmDialog>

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
