---
description: Use Bun instead of Node.js, npm, pnpm, or vite.
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Bun automatically loads .env, so don't use dotenv.

## General Guidelines

- use `kebab-case` for all file names
- prefer `function` over `const` for functions


## FILE LENGTH
- we must keep all files under 500 LOC.
- files must be modular & single-purpose

### Coding Style & Naming Conventions
- Language: TypeScript + React function components; hooks-first.
- Prefer using async/await over Promise, unless using Promise.allSettled to run in parallel
- Naming: Components `PascalCase.tsx`; hooks `useThing.ts`; imports via `@/...`.
- Styling: Tailwind only; prefer primitives (`Button`, `Card`, `GlassPanel`, `Input`, `SectionHeader`, `Prose`, `Picture`).
- A11y: Visible focus, roles/labels, keep `data-testid` (e.g., `hero-h1`).
- Tokens: Update in `styles/globals.css`; avoid ad‑hoc inline styles.
- Always fully implement a feature, don't leave placeholders or unimplemented features. Don't be lazy.

### Testing Guidelines
- Tests in `server/tests/` folder
- Unit tests in `server/tests/unit/` folder
- Integration tests in `server/tests/integration/` folder
- Tests must be in the same folder and file as the code they are testing
- Tests must be named `*.test.ts`
- Use `bun test` to run tests
- For end-to-end tests, you can start the server (for server logs) with `bun run dev` and then use `chrome-devtools` to test the UI
- If you need help logging into the site with `chrome-devtools`, you can pause and ask for assistance. It is important to do this early so that you can use it while developing and testing.

### Commit & Pull Request Guidelines
- Commits: concise, imperative (e.g., “Refine NavBar glass threshold”).
- PRs: description, linked issue(s), UI screenshots from `chrome-devtools`, audit JSON/MD, notes on contrast/focus/motion.
- Design gate: overall polish ≥ 88 (no category < 80). For stricter gate (≥ 90), set `POLISH_STRICT=1`.


## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";

// import .css files directly and it works
import './index.css';

import { createRoot } from "react-dom/client";

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.md`.
