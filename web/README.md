# Web Application

Next.js 16 frontend application with TypeScript, React 19, Tailwind CSS 4 and Shadcn UI.

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**
   Create a `.env.local` file:

   ```env
   AUTH_API_BASE_URL=http://localhost:10010
   TRANSACTIONS_API_BASE_URL=http://localhost:10005/transactions-api
   SESSION_IDLE_TIMEOUT_MINUTES=15
   SESSION_INACTIVITY_COUNTDOWN_SECONDS=60
   ```

   These are server-side only. `next.config.ts` rewrites the browser's same-origin
   `/v1/auth/*` and `/transactions-api/*` calls to the two base URLs, which are fixed
   at build time. The two session settings are read at request time (a restart applies
   them): minutes with no activity before automatic sign-out, and how many seconds the
   idle warning counts down before it. Missing or invalid values use the defaults shown.

3. **Run development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000)

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Project Structure

```
src/
├── app/            # Next.js App Router pages
├── components/     # Reusable React components
├── contexts/       # React Context providers
├── lib/
│   ├── api/       # API endpoint functions
│   └── utils/     # Helper functions and constants
└── types/         # TypeScript type definitions
```

## Key Features

- **API Client** - Production-ready fetch wrapper with error handling
- **Toast Notifications** - Complete notification system with variants
- **TypeScript** - Full type safety throughout the application
- **Tailwind CSS** - Utility-first styling with custom theme support
- **Shadcn UI**

See the main [README.md](../README.md) for more details.
