import type { NextConfig } from 'next';

// Real back-end origins: server-side only (never NEXT_PUBLIC_*), so they stay out of the
// browser bundle. The browser calls same-origin paths and these rewrites proxy them, which
// keeps the HttpOnly `session` cookie same-origin and needs no CORS.
// Rewrites are compiled at `next build`, so these must be set when building (see the
// Dockerfile's build args); changing them on a built server has no effect.
// `||`, not `??`: an empty value would make the destinations same-origin paths that
// rewrite to themselves. A trailing slash is dropped so destinations don't get `//`.
const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, '');
const authApiBaseUrl = withoutTrailingSlash(
  process.env.AUTH_API_BASE_URL || 'http://localhost:10010',
);
const transactionsApiBaseUrl = withoutTrailingSlash(
  process.env.TRANSACTIONS_API_BASE_URL ||
    'http://localhost:10005/transactions-api',
);

const nextConfig: NextConfig = {
  // Emit a minimal, self-contained server bundle in `.next/standalone`
  // so the Docker runtime image only needs Node + the traced dependencies.
  output: 'standalone',
  // Stop `next dev` writing web/AGENTS.md; the "Check Next.js APIs in the Installed Docs"
  // rule in CLAUDE.md points agents at the bundled Next.js docs instead.
  agentRules: false,
  async rewrites() {
    return [
      {
        source: '/v1/auth/:path*',
        destination: `${authApiBaseUrl}/v1/auth/:path*`,
      },
      { source: '/v1/health', destination: `${authApiBaseUrl}/v1/health` },
      {
        source: '/transactions-api/:path*',
        destination: `${transactionsApiBaseUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
