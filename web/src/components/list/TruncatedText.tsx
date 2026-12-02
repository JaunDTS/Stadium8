'use client';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface TruncatedTextProps {
  text: string | null | undefined;
  /** Width limit that makes long text truncate, e.g. "max-w-56". */
  className?: string;
}

/**
 * Text cut off with an ellipsis when too long, with its full value in a tooltip. The text
 * is focusable so keyboard users can open the tooltip too.
 */
export function TruncatedText({ text, className }: TruncatedTextProps) {
  if (!text) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            'block truncate rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
            className,
          )}
        >
          {text}
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
