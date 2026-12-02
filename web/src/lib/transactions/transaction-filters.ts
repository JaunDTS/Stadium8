import {
  rowsMatchingTextFilters,
  type ActiveTextFilter,
  type TextFilterField,
} from '@/lib/list/text-filters';
import type { TransactionRead } from '@/types/api-generated';

export type TransactionFilterKey = 'reference' | 'description' | 'fileName';

const REFERENCE_FILTER: TextFilterField<TransactionFilterKey> = {
  key: 'reference',
  label: 'Reference',
};
const DESCRIPTION_FILTER: TextFilterField<TransactionFilterKey> = {
  key: 'description',
  label: 'Description',
};
const FILE_NAME_FILTER: TextFilterField<TransactionFilterKey> = {
  key: 'fileName',
  label: 'File name',
};

const TRANSACTION_TEXT_OF: Record<
  TransactionFilterKey,
  (transaction: TransactionRead) => string | undefined
> = {
  reference: (transaction) => transaction.Reference,
  description: (transaction) => transaction.Description,
  fileName: (transaction) => transaction.FileName,
};

/**
 * The filter fields a transaction list shows, in order: Reference and Description
 * always, then File name when the screen offers it.
 */
export function transactionFilterFields({
  includesFileName,
}: {
  includesFileName: boolean;
}): TextFilterField<TransactionFilterKey>[] {
  return includesFileName
    ? [REFERENCE_FILTER, DESCRIPTION_FILTER, FILE_NAME_FILTER]
    : [REFERENCE_FILTER, DESCRIPTION_FILTER];
}

/** The transactions matching every active filter (case-insensitive "contains"). */
export function filterTransactions(
  transactions: readonly TransactionRead[],
  activeFilters: readonly ActiveTextFilter<TransactionFilterKey>[],
): readonly TransactionRead[] {
  return rowsMatchingTextFilters(
    transactions,
    activeFilters,
    TRANSACTION_TEXT_OF,
  );
}
