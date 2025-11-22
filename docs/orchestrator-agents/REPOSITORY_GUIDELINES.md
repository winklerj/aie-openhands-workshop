# Repository Guidelines

- use `kebab-case` for all file names
- prefer `function` over `const` for functions

# FILE LENGTH
- we must keep all files under 500 LOC.
- files must be modular & single-purpose

## Coding Style & Naming Conventions
- Language: TypeScript + React function components; hooks-first.
- Naming: Components `PascalCase.tsx`; hooks `useThing.ts`; imports via `@/...`.
- Styling: Tailwind only; prefer primitives (`Button`, `Card`, `GlassPanel`, `Input`, `SectionHeader`, `Prose`, `Picture`).
- A11y: Visible focus, roles/labels, keep `data-testid` (e.g., `hero-h1`).
- Tokens: Update in `styles/globals.css`; avoid ad‑hoc inline styles.
- Always fully implement a feature, don't leave placeholders or unimplemented features. Don't be lazy.

## Testing Guidelines
- Tests in `server/tests/` folder
- Unit tests in `server/tests/unit/` folder
- Integration tests in `server/tests/integration/` folder
- Tests must be in the same folder and file as the code they are testing
- Tests must be named `*.test.ts`
- Use `bun test` to run tests
- For end-to-end tests, you can start the server (for server logs) with `bun run dev` and then use `chrome-devtools` to test the UI
- If you need help logging into the site with `chrome-devtools`, you can pause and ask for assistance. It is important to do this early so that you can use it while developing and testing.

## Commit & Pull Request Guidelines
- Commits: concise, imperative (e.g., “Refine NavBar glass threshold”).
- PRs: description, linked issue(s), UI screenshots from `chrome-devtools`, audit JSON/MD, notes on contrast/focus/motion.
- Design gate: overall polish ≥ 88 (no category < 80). For stricter gate (≥ 90), set `POLISH_STRICT=1`.
