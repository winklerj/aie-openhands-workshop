# GitHub CLI Checkpoint Guidelines

## Overview

This document defines a structured process for Claude Code to interact with the GitHub CLI (`gh`) and `git` CLI to create meaningful, traceable commits at validation checkpoints. Each commit represents a verified milestone where the code has passed quality gates, making the development history transparent and reviewable.

**CRITICAL - Read This First**:
- **Worktrees are managed by hooks**: SessionStart hook creates your worktree automatically. SessionEnd hook cleans up. DO NOT create worktrees yourself.
- **Your job**: Create validated checkpoint commits in your current working directory. The hooks handle everything else.
- **This document**: Provides context about the environment you're working in, not instructions to create worktrees.
- **If you're a subagent**: You work in the SAME worktree as the parent. No separate worktree for subagents. Coordinate with parent on commits.

## Core Principles

### 1. Checkpoint-Driven Development
- **Commits are milestones, not snapshots**: Only commit when code reaches a validated state
- **Quality gates are mandatory**: Code must pass validation before committing
- **Traceability first**: Every commit should tell a clear story of what changed and why
- **Progressive validation**: Build on verified foundations, never commit broken code

### 2. Validation Gates

Code MUST pass all applicable quality gates before creating a checkpoint commit:

#### Standard Quality Gates
1. **Lint Check** (`bun run lint` or equivalent)
   - No linting errors
   - Code style conventions followed
   - Warnings documented if acceptable

2. **Type Check** (`bun run typecheck` or `tsc --noEmit`)
   - No TypeScript errors
   - All types properly defined
   - No `any` types without justification

3. **Unit Tests** (`bun test`)
   - All existing tests pass
   - New tests added for new functionality
   - Test coverage maintained or improved

4. **Integration Tests** (when applicable)
   - End-to-end workflows validated
   - API integrations tested
   - UI interactions verified via `chrome-devtools`

5. **Build Verification** (`bun build` or `bun run build`)
   - Clean build with no errors
   - No breaking changes to public APIs
   - Build artifacts generated successfully

#### Validation Gate Protocol
```bash
# Standard validation sequence
bun run lint
bun run typecheck
bun test
bun run build  # if applicable

# Only proceed to commit if ALL pass
```

### 3. Commit Message Structure

Follow a structured format for maximum clarity and traceability:

#### Format Template
```
<type>: <concise imperative summary>

<detailed description>
- Key change 1
- Key change 2
- Key change 3

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (X new, Y total)
✓ Build successful

[Optional sections:]
Breaking Changes:
- Description of any breaking changes

Related Issues:
- Fixes #123
- Relates to #456

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
```

#### Commit Types
- `feat`: New feature or significant enhancement
- `fix`: Bug fix
- `refactor`: Code restructuring without behavior change
- `test`: Adding or updating tests
- `docs`: Documentation changes
- `style`: Code style/formatting changes
- `perf`: Performance improvements
- `chore`: Maintenance tasks (deps, config, etc.)

#### Examples

**Feature Commit:**
```
feat: Add user authentication with JWT tokens

Implement complete authentication flow including:
- JWT token generation and validation
- Login endpoint with credential verification
- Middleware for protected routes
- Refresh token rotation mechanism

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (12 new, 89 total)
✓ Integration tests passed
✓ Build successful

Files changed:
- server/auth/jwt.ts (new)
- server/middleware/auth-guard.ts (new)
- server/routes/auth.ts (modified)
- server/tests/integration/auth.test.ts (new)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
```

**Refactor Commit:**
```
refactor: Extract database connection logic into separate module

Break down monolithic database file into focused modules:
- Connection pooling in db/connection.ts
- Query builders in db/queries.ts
- Migration utilities in db/migrations.ts

No functional changes, purely organizational.

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (0 new, 89 total)
✓ Build successful

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
```

**Fix Commit:**
```
fix: Prevent race condition in concurrent user sessions

Resolved issue where simultaneous requests could corrupt session state:
- Add mutex locking to session store
- Implement optimistic concurrency control
- Add retry logic with exponential backoff

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (3 new, 92 total)
✓ Integration tests passed
✓ Build successful

Fixes #234

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
```

## Implementation Protocol

### Phase 1: Pre-Development Setup

**Important**: If a SessionStart hook is configured, setup is automatic. Skip to Phase 2.

#### With SessionStart Hook (Automatic)

The SessionStart hook has already:
- Created an isolated worktree for you
- Created a unique task branch
- Installed dependencies
- Prepared your working environment

You can verify with:
```bash
git branch --show-current  # Shows your task branch
git worktree list          # Shows all worktrees
pwd                        # Shows you're in a worktree directory
```

#### Without Hooks (Manual Setup)

If no SessionStart hook is configured, set up manually:

```bash
# 1. Verify clean working directory
git status

# 2. Create feature branch
git checkout -b feature/descriptive-name

# 3. Verify baseline validation
bun run lint
bun run typecheck
bun test
```

### Phase 2: Development with Checkpoint Planning

Before starting development, identify logical checkpoints:

**Example Planning:**
Task: "Add real-time notification system"

Checkpoints:
1. **Checkpoint 1**: WebSocket server setup and connection handling
2. **Checkpoint 2**: Notification data models and database schema
3. **Checkpoint 3**: Server-to-client notification broadcasting
4. **Checkpoint 4**: Client-side notification UI components
5. **Checkpoint 5**: Integration tests and end-to-end flow

Each checkpoint represents a working, validated increment.

### Phase 3: Development Cycle (Per Checkpoint)

```bash
# 1. Implement changes for current checkpoint
# ... write code ...

# 2. Run validation gates in sequence
echo "Running lint check..."
bun run lint
if [ $? -ne 0 ]; then
  echo "❌ Lint failed - fix errors before proceeding"
  exit 1
fi

echo "Running TypeScript check..."
bun run typecheck
if [ $? -ne 0 ]; then
  echo "❌ TypeScript check failed - fix errors before proceeding"
  exit 1
fi

echo "Running tests..."
bun test
if [ $? -ne 0 ]; then
  echo "❌ Tests failed - fix errors before proceeding"
  exit 1
fi

# 3. Optional: Run build if applicable
if [ -f "package.json" ] && grep -q "\"build\"" package.json; then
  echo "Running build..."
  bun run build
  if [ $? -ne 0 ]; then
    echo "❌ Build failed - fix errors before proceeding"
    exit 1
  fi
fi

# 4. Stage changes
git add -A

# 5. Create checkpoint commit
git commit -m "$(cat <<'EOF'
feat: Implement WebSocket server for real-time notifications

Set up WebSocket server infrastructure:
- Configure WebSocket handler in Bun.serve()
- Implement connection lifecycle management
- Add heartbeat mechanism for connection health
- Create connection registry for broadcast targeting

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (5 new, 94 total)
✓ Build successful

Files changed:
- server/websocket/handler.ts (new)
- server/websocket/connection-registry.ts (new)
- server/index.ts (modified)
- server/tests/websocket.test.ts (new)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
EOF
)"
```

### Phase 4: Validation Gate Failure Handling

If any validation gate fails:

```bash
# 1. Document the failure
echo "Validation gate failed at: $(date)" >> .validation-log

# 2. Analyze the failure
# - Review error messages
# - Identify root cause
# - Determine fix strategy

# 3. Fix the issues
# ... make corrections ...

# 4. Re-run validation gates
bun run lint && bun run typecheck && bun test

# 5. Only proceed when all gates pass
```

**Important**: NEVER skip validation gates or commit failing code, even temporarily.

### Phase 5: Push and Pull Request

```bash
# 1. Push checkpoint commits to remote
git push -u origin feature/descriptive-name

# 2. Create pull request with gh CLI
gh pr create \
  --title "Implement real-time notification system" \
  --body "$(cat <<'EOF'
## Summary
Implements complete real-time notification system using WebSockets.

## Changes
- WebSocket server infrastructure
- Notification data models and persistence
- Server-to-client broadcasting
- Client-side notification UI
- Comprehensive test coverage

## Checkpoint History
Each commit represents a validated milestone:
1. ✓ WebSocket server setup (5 tests)
2. ✓ Data models and schema (8 tests)
3. ✓ Broadcasting logic (6 tests)
4. ✓ UI components (12 tests)
5. ✓ Integration tests (4 e2e tests)

## Testing
- 35 new tests added
- All tests passing
- Integration tests cover end-to-end flow
- Manual testing completed with chrome-devtools

## Validation
All commits passed:
- Lint checks
- TypeScript compilation
- Unit tests
- Integration tests
- Build verification

Fixes #789
EOF
)"

# 3. View PR
gh pr view --web
```

## Git Workflow Integration

### Working with Linear Issues

When working on Linear issues, include issue references in commits:

```bash
# 1. Get issue details
gh issue view 123  # or linear CLI

# 2. Reference in commit
git commit -m "feat: Add export functionality

Implements CSV export for user data.

Closes #123

Validation Gates:
✓ All passed

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

### Branch Strategy

- **main**: Production-ready code only
- **feature/***: Feature development with checkpoint commits
- **fix/***: Bug fixes with validation
- **refactor/***: Code improvements

Never commit directly to `main` without PR review.

## Git Worktree Integration

**IMPORTANT**: Worktrees are automatically managed by Claude Code hooks (SessionStart/SessionEnd). You will likely already be working in a worktree when you start. This section is for your awareness, not for you to act on.

Git worktrees enable parallel development by allowing multiple branches to be checked out simultaneously in separate directories. If a SessionStart hook is configured, you are already working in an isolated worktree with its own branch.

### What This Means for You

1. **You're Already Isolated**: Your work is in a dedicated directory - commits won't affect the main worktree
2. **No Setup Needed**: The SessionStart hook already created your branch and worktree
3. **Focus on Checkpoints**: Your job is to create validated checkpoint commits as usual
4. **Cleanup is Automatic**: SessionEnd hook handles pushing and optionally creating PRs

### When You Might Need to Know About Worktrees

- **Checking Current Location**: `git worktree list` shows all active worktrees
- **Understanding Branch Context**: You're on a task-specific branch (e.g., `task/a3f9b2c1-feature-name`)
- **Intermediate PRs**: If you need to create a PR before SessionEnd, use `gh pr create` normally
- **Manual Cleanup**: Only if hooks fail and you need to manually clean up

### Reference: How Worktrees Work (For Context Only)

**Note**: These operations are handled by hooks. This is reference material so you understand the environment.

#### Your Current Environment

You are now working in:
- **Directory**: `../worktrees/{task-id}` (isolated from main repo)
- **Branch**: `task/{task-id}-{description}` (unique to your session)
- **Dependencies**: Installed and ready (if applicable)

#### Your Workflow (What You Should Do)

```bash
# 1. Write code as usual

# 2. Run validation gates
bun run lint
bun run typecheck
bun test

# 3. Create checkpoint commits (this is your primary job)
git add -A
git commit -m "feat: Add authentication

Implement JWT authentication flow.

Validation Gates:
✓ Lint passed
✓ TypeScript check passed
✓ Tests passed (5 new, 89 total)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"

# 4. Push commits (optional - SessionEnd hook will do this)
git push -u origin HEAD
```

#### Checking Your Worktree Status

```bash
# See all active worktrees (informational only)
git worktree list

# Check your current branch
git branch --show-current  # e.g., "task/a3f9b2c1-add-auth"

# See tracking files (created by SessionStart hook)
cat .claude-worktree  # Shows worktree path
cat .claude-branch    # Shows branch name
```

#### What SessionEnd Hook Will Do

When your session ends, the hook automatically:
1. Runs final validation (lint, typecheck, test)
2. Creates final commit if there are uncommitted changes
3. Pushes all commits to remote
4. Optionally creates a pull request
5. Optionally cleans up the worktree

### Worktree Troubleshooting (For Manual Recovery Only)

These issues should not occur in normal operation since hooks manage worktrees. Use only if hooks fail.

**Issue**: "fatal: 'path' is already checked out"
```bash
# The SessionStart hook may have already created your worktree
git worktree list  # Check existing worktrees
# If your worktree exists, just cd to it
```

**Issue**: Worktree directory removed manually but git still tracks it
```bash
# Clean up stale worktree records
git worktree prune
```

**Issue**: Hook failed and left partial worktree
```bash
# Manual cleanup if SessionStart hook failed
WORKTREE_PATH=$(cat .claude-worktree 2>/dev/null)
if [ -n "$WORKTREE_PATH" ]; then
  git worktree remove "$WORKTREE_PATH" --force
  rm -f .claude-worktree .claude-branch
fi
```
