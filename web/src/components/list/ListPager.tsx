'use client';

import { useId } from 'react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PAGE_SIZE_OPTIONS,
  pageSummaryText,
  type CountNoun,
} from '@/lib/list/paging';
import { cn } from '@/lib/utils';

interface ListPagerProps {
  totalCount: number;
  page: number;
  pageCount: number;
  pageSize: number;
  /** What the list holds, for the summary: "1–5 of 12 files". */
  noun: CountNoun;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  className?: string;
}

/**
 * The footer pager every list shows, even when one page holds every row: summary,
 * "Rows per page" (5 / 10 / 20 / 50), Previous / Next and "Page {p} of {pages}".
 */
export function ListPager({
  totalCount,
  page,
  pageCount,
  pageSize,
  noun,
  onPageChange,
  onPageSizeChange,
  className,
}: ListPagerProps) {
  const rowsPerPageLabelId = useId();

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm',
        className,
      )}
    >
      <p className="text-muted-foreground">
        {pageSummaryText(totalCount, page, pageSize, noun)}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <span id={rowsPerPageLabelId} className="text-muted-foreground">
            Rows per page
          </span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
          >
            <SelectTrigger
              size="sm"
              aria-labelledby={rowsPerPageLabelId}
              className="bg-background"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((pageSizeOption) => (
                <SelectItem key={pageSizeOption} value={String(pageSizeOption)}>
                  {pageSizeOption}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {page} of {pageCount}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
