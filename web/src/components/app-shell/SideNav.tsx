'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Eye, FileText, ListChecks, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  appRoleOf,
  isPathOfScreen,
  pathOfScreen,
  screensFor,
  type ScreenName,
} from '@/lib/auth/signed-in-user';
import type { UserInfoRead } from '@/types/api-generated';

const SCREEN_ICONS: Record<ScreenName, LucideIcon> = {
  Files: FileText,
  'File log': FileText,
  Transactions: ListChecks,
  'Transaction records': Eye,
};

/**
 * The side navigation: the user's role label, then one link per screen their role can
 * use (BR3). The link for the screen being shown is marked as the current page.
 */
export function SideNav({ user }: { user: UserInfoRead }) {
  const pathname = usePathname();
  const appRole = appRoleOf(user);
  if (!appRole) return null;

  return (
    <nav
      aria-label="Main"
      className="bg-sidebar text-sidebar-foreground border-sidebar-border w-full shrink-0 border-b py-4 md:w-55 md:border-r md:border-b-0"
    >
      <p className="text-muted-foreground px-4 pb-2 text-xs font-semibold tracking-wider uppercase">
        {appRole}
      </p>
      <ul>
        {screensFor(appRole).map((screenName) => {
          const ScreenIcon = SCREEN_ICONS[screenName];
          const isCurrentScreen = isPathOfScreen(pathname, screenName);
          return (
            <li key={screenName}>
              <Link
                href={pathOfScreen(screenName)}
                aria-current={isCurrentScreen ? 'page' : undefined}
                className={cn(
                  'focus-visible:outline-ring flex items-center gap-2 border-l-3 px-4 py-2 transition-colors duration-160 focus-visible:outline-2 focus-visible:-outline-offset-2',
                  isCurrentScreen
                    ? 'border-primary bg-primary/14 font-semibold'
                    : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground border-transparent',
                )}
              >
                <ScreenIcon aria-hidden="true" className="size-4 shrink-0" />
                {/* flex-1 leaves room on the right for the Transactions awaiting-decision badge. */}
                <span className="flex-1">{screenName}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
