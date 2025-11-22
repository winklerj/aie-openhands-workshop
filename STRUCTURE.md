# Project Structure

This project uses a clean separation between frontend and backend with Bun + Hono + React.

## Directory Layout

```
project/
├── index.ts                 # Main entry point
├── server/                  # Backend (Hono API)
│   ├── index.ts            # Hono app configuration
│   └── routes/             # API endpoints
│       └── api.ts          # Example API routes
├── frontend/               # React app
│   ├── index.html          # Entry HTML
│   ├── public/             # Static assets
│   └── src/                # React source code
│       ├── app.tsx         # Root component
│       ├── frontend.tsx    # React entry point
│       ├── components/     # React components & UI library
│       └── lib/            # Frontend utilities
└── shared/                 # Shared types/utils
    └── types.ts            # Type definitions for frontend/backend
```

## Path Aliases

TypeScript path aliases are configured in `tsconfig.json`:

- `@/*` → `./frontend/src/*` (default for frontend imports)
- `@server/*` → `./server/*`
- `@frontend/*` → `./frontend/src/*`
- `@shared/*` → `./shared/*`

## Usage

### Development
```bash
bun run dev
```

This starts the server with hot module reloading for both frontend and backend.

### Adding API Routes

1. Create route files in `server/routes/`
2. Mount them in `server/index.ts`
3. Use shared types from `shared/types.ts` for type safety

### Adding Components

1. Create components in `frontend/src/components/`
2. Import using `@/` alias: `import { Component } from '@/components/Component'`

## Benefits

- **Type Safety**: Share types between frontend/backend via `shared/`
- **Clean Separation**: Backend and frontend are distinct
- **Scalable**: Easy to add routes, services, components
- **DRY**: No code duplication across stack
- **Fast**: Bun handles bundling and serving with minimal config

