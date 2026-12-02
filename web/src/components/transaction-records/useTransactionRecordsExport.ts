'use client';

import { useRef, useState } from 'react';

import { useToast } from '@/contexts/ToastContext';
import { downloadTextFile } from '@/lib/browser/download-file';
import { countText, type CountNoun } from '@/lib/list/paging';
import {
  transactionRecordsCsvText,
  transactionRecordsExportFileName,
} from '@/lib/transactions/transaction-records-csv';
import type { TransactionRead } from '@/types/api-generated';

const TRANSACTION_NOUN: CountNoun = {
  singular: 'transaction',
  plural: 'transactions',
};

const UNKNOWN_FAILURE_REASON = 'the file could not be saved.';

function failureReasonOf(error: unknown): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : UNKNOWN_FAILURE_REASON;
}

/** Lets the busy button paint before the file is built, which can take a moment for a long list. */
const afterBusyStateShows = () =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 0);
  });

/**
 * Exports transaction records to one CSV file built in the browser (no back-end call):
 * `isExporting` while it runs, then a toast — "{N} transaction(s) exported to {filename}."
 * or "Export failed: {reason}". `exportRecords` resolves to whether the file was saved,
 * and ignores a second request while one is running.
 */
export function useTransactionRecordsExport() {
  const { showToast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const isExportingRef = useRef(false);

  /** `records` in the order the file should list them (the list's current sort order). */
  const exportRecords = async (
    records: readonly TransactionRead[],
  ): Promise<boolean> => {
    if (isExportingRef.current) return false;
    isExportingRef.current = true;
    setIsExporting(true);
    try {
      await afterBusyStateShows();
      const fileName = transactionRecordsExportFileName(new Date());
      downloadTextFile({
        fileName,
        text: transactionRecordsCsvText(records),
        mediaType: 'text/csv',
      });
      showToast({
        variant: 'success',
        title: `${countText(records.length, TRANSACTION_NOUN)} exported to ${fileName}.`,
      });
      return true;
    } catch (error) {
      showToast({
        variant: 'error',
        title: `Export failed: ${failureReasonOf(error)}`,
        persistent: true,
      });
      return false;
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
    }
  };

  return { isExporting, exportRecords };
}
