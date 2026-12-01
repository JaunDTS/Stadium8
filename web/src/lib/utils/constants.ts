/**
 * Application Constants Template
 *
 * Define your application-specific constants here
 * Examples include API configuration, UI settings, and business logic constants
 */

/**
 * Same-origin paths the browser uses to reach the two back-end services.
 * `next.config.ts` rewrites them to the real origins, which live only in server-side
 * env vars, so the browser never calls a backend directly and the HttpOnly `session`
 * cookie stays same-origin. Never point these at a backend origin.
 */
export const TRANSACTIONS_API_BASE_PATH = '/transactions-api';
export const AUTH_API_BASE_PATH = '';

/** Endpoint paths served by the sign-in (BffAuthentication) service rather than TransactionManagement. */
export const AUTH_SERVICE_ENDPOINT_PREFIXES = [
  '/v1/auth/',
  '/v1/health',
] as const;

/**
 * Default pagination settings
 * Customize based on your application's needs
 */
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 25,
  PAGE_SIZE_OPTIONS: [10, 25, 50, 100],
} as const;

/**
 * Toast notification settings
 */
export const TOAST_SETTINGS = {
  DEFAULT_DURATION: 5000, // 5 seconds
  SUCCESS_DURATION: 3000, // 3 seconds
  ERROR_DURATION: 7000, // 7 seconds
  MAX_TOASTS: 3,
} as const;

/**
 * Modal settings
 */
export const MODAL_SETTINGS = {
  ANIMATION_DURATION: 150, // 150ms for enter/exit animations
} as const;

// Add your application-specific constants below
// Example:
// export const DATE_FORMATS = {
//   DISPLAY: 'dd MMM yyyy',
//   API: 'yyyy-MM-dd',
// } as const;
