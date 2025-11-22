# Linear MCP Coordination Guidelines for Claude Code Orchestrator Agents

## Table of Contents
1. [Linear Issue State Management](#1-linear-issue-state-management)
2. [Quality Gates Before Marking Issues Done](#2-quality-gates-before-marking-issues-done)
3. [Bug Discovery and Management](#3-bug-discovery-and-management)
4. [Bug Resolution Protocol](#4-bug-resolution-protocol)
5. [Linear MCP Tool Usage Patterns](#5-linear-mcp-tool-usage-patterns)
6. [Coordination Workflow Examples](#6-coordination-workflow-examples)

---

## 1. Linear Issue State Management

### 1.1 Tracking and Updating Issue States

**Core Principle**: Always check current issue status before taking any action to avoid state conflicts and maintain workflow integrity.

#### Initial Issue Status Check
```typescript
// ALWAYS start by fetching current issue state
const issue = await mcp__linear__get_issue({
  id: issueId
});

// Extract critical state information
const currentState = issue.state.name; // e.g., "Todo", "In Progress", "Done"
const currentAssignee = issue.assignee?.name;
const currentPriority = issue.priority; // 0=None, 1=Urgent, 2=High, 3=Normal, 4=Low
const hasSubIssues = issue.children && issue.children.length > 0;
```

#### Valid State Transitions

**Standard Workflow States:**
1. **Backlog** → Issue identified but not ready for work
2. **Todo** → Ready to be picked up
3. **In Progress** → Actively being worked on
4. **In Review** → Implementation complete, awaiting review
5. **Done** → Completed and verified
6. **Canceled** → No longer relevant

**State Transition Decision Matrix:**

| Current State | Action Taken | Next State | Condition |
|--------------|-------------|------------|-----------|
| Todo | Start implementation | In Progress | Quality checks pass on initialization |
| In Progress | Complete implementation + quality pass | In Review | All quality gates pass |
| In Progress | Blocking bug discovered | Todo | Bug requires significant rework |
| In Progress | Non-blocking bug discovered | In Progress | Create sub-issue, continue current work |
| In Review | Quality gate failures | In Progress | Fix issues and re-verify |
| In Review | All checks pass | Done | Tests, linting, type checking all pass |

#### Update Issue State Example
```typescript
// Update issue to In Progress when starting work
await mcp__linear__update_issue({
  id: issueId,
  state: "In Progress"
});

// Add comment documenting state change
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Starting Implementation\n\n**Started at**: ${new Date().toISOString()}\n\n**Approach**:\n- Implementing using DBOS workflows\n- Following established patterns in /server/workflows/\n- Quality gates will run before marking complete`
});
```

### 1.2 When to Transition Between Statuses

#### Todo → In Progress
**Trigger**: Agent begins active implementation work

**Checklist before transition**:
- [ ] Issue has clear acceptance criteria
- [ ] Dependencies (parent issues, blocked-by) are resolved or unblocked
- [ ] Required resources (API keys, credentials) are available
- [ ] Development environment is properly configured

**Action**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "In Progress",
  assignee: "me" // Assign to self when starting work
});
```

#### In Progress → In Review
**Trigger**: Implementation complete, ready for quality validation

**Checklist before transition**:
- [ ] All code implemented according to acceptance criteria
- [ ] Unit tests written and passing
- [ ] Integration tests written and passing
- [ ] No placeholder code or TODOs remain
- [ ] Code follows project conventions (SOLID, DRY, single responsibility)

**Action**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "In Review"
});

await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Implementation Complete - Ready for Quality Review\n\n**Changes Summary**:\n- Implemented workflow at \`/server/workflows/feature.ts\`\n- Added unit tests at \`/server/workflows/feature.test.ts\`\n- Updated integration at \`/server/integrations/system.ts\`\n\n**Next Step**: Running quality gates (linting, type checking, tests)`
});
```

#### In Review → Done
**Trigger**: All quality gates pass successfully

**Checklist before transition**:
- [ ] ESLint passes with no errors
- [ ] TypeScript compilation succeeds with no type errors
- [ ] All unit tests pass
- [ ] All integration tests pass
- [ ] Code review completed (if human review required)
- [ ] No security vulnerabilities detected

**Action**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "Done"
});

await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Quality Gates Passed - Issue Complete\n\n**Quality Report**:\n- ✅ ESLint: All checks passed\n- ✅ TypeScript: No type errors\n- ✅ Unit Tests: 100% pass rate (${testCount} tests)\n- ✅ Integration Tests: All scenarios validated\n\n**Deliverables**:\n- Implementation: /server/workflows/feature.ts\n- Tests: /server/workflows/feature.test.ts\n- Report: /reports/quality-gate-summary.json\n\n**Generated with**: Claude Code\n**Co-Authored-By**: Claude <noreply@anthropic.com>`
});
```

#### In Progress → Todo (Blocking Bug)
**Trigger**: Discovery of a blocking bug that requires significant rework

**Criteria for "blocking"**:
- Implementation cannot proceed without fixing the bug
- Bug affects core functionality or data integrity
- Security vulnerability discovered
- Architectural issue requiring redesign by the oracle

**Action**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "Todo"
});

await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Blocking Bug Discovered - Returning to Todo\n\n**Bug Description**:\n${bugDescription}\n\n**Impact**: This bug blocks current implementation and requires fixing before proceeding.\n\n**Action Taken**: Created bug sub-issue #${bugIssueId} to track resolution.\n\n**Next Steps**:\n1. Fix blocking bug\n2. Re-verify implementation approach\n3. Resume implementation after bug resolution`
});
```

---

## 2. Quality Gates Before Marking Issues Done

### 2.1 Required Quality Checks

**CRITICAL**: Never mark an issue as "Done" without passing ALL quality gates.

#### Mandatory Quality Gate Sequence
1. **Linting Check** (ESLint)
2. **Type Checking** (TypeScript Compiler)
3. **Unit Tests** (Bun Test)
4. **Integration Tests** (if applicable)
5. **Requirements Adherence** (verify all acceptance criteria met)

### 2.2 Running Quality Checks

#### Option 1: Use Quality Gate Agent (Recommended)
```typescript
// Delegate to quality-gate-agent for comprehensive validation
// The agent will:
// 1. Run ESLint with auto-fix
// 2. Run TypeScript type checking
// 3. Run unit tests
// 4. Check for placeholders and unimplemented features
// 5. Generate quality report
// 6. Create Linear issues for any failures

// Agent invocation (pseudo-code for orchestrator)
delegateToAgent("quality-gate-agent", {
  context: "Validate implementation before marking issue done",
  issueId: issueId
});
```

#### Option 2: Run Checks Manually
```typescript
// 1. Create reports directory
await Bash({
  command: "mkdir -p /Users/robbwinkle/git/outline-workflows/reports",
  description: "Ensure reports directory exists"
});

// 2. Run ESLint with auto-fix
const lintResult = await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun eslint --fix --format json --output-file /Users/robbwinkle/git/outline-workflows/reports/lint.json .",
  description: "Run ESLint with auto-fix"
});

// 3. Run TypeScript type checking
const typeResult = await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun tsc --noEmit 2>&1 | tee /Users/robbwinkle/git/outline-workflows/reports/tsc.log",
  description: "Run TypeScript type checking"
});

// 4. Run unit tests
const testResult = await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun test --reporter json > /Users/robbwinkle/git/outline-workflows/reports/unit.json 2>&1",
  description: "Run unit tests"
});

// 5. Parse results and validate
const lintReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/lint.json"
});

const testReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/unit.json"
});
```

### 2.3 Interpreting Quality Check Results

#### ESLint Results
```typescript
// Parse lint.json
const lintData = JSON.parse(lintReport);
const hasErrors = lintData.some(file => file.errorCount > 0);
const hasWarnings = lintData.some(file => file.warningCount > 0);

if (hasErrors) {
  // BLOCKING - must fix before proceeding
  console.error("ESLint errors found - must fix before marking Done");
  // Extract error details
  const errors = lintData
    .filter(f => f.errorCount > 0)
    .map(f => ({
      file: f.filePath,
      messages: f.messages.filter(m => m.severity === 2)
    }));
}
```

#### TypeScript Results
```typescript
// Parse tsc output
const tscOutput = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/tsc.log"
});

// Check for type errors (look for pattern: file.ts(line,col): error TS####)
const hasTypeErrors = /error TS\d+:/.test(tscOutput);

if (hasTypeErrors) {
  // BLOCKING - must fix before proceeding
  console.error("TypeScript type errors found - must fix before marking Done");
}
```

#### Test Results
```typescript
// Parse test JSON output
const testData = JSON.parse(testReport);
const totalTests = testData.testResults.reduce((sum, r) => sum + r.assertionResults.length, 0);
const failedTests = testData.testResults.reduce((sum, r) => sum + r.numFailingTests, 0);
const passRate = ((totalTests - failedTests) / totalTests) * 100;

if (failedTests > 0) {
  // BLOCKING - must fix before proceeding
  console.error(`${failedTests}/${totalTests} tests failing - must fix before marking Done`);

  // Extract failure details
  const failures = testData.testResults
    .filter(r => r.numFailingTests > 0)
    .map(r => ({
      file: r.name,
      failures: r.assertionResults.filter(a => a.status === 'failed')
    }));
}
```

### 2.4 What to Do When Quality Checks Fail

#### Automatic Fixes Applied
If ESLint or Prettier auto-fixed issues:
```typescript
// Auto-fixes are acceptable, but verify changes
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Quality Check Auto-Fixes Applied\n\n**Linting**: ${autoFixCount} issues automatically fixed\n- Quote style normalized\n- Trailing spaces removed\n- Unused imports removed\n\n**Action**: Verify auto-fixes and continue to next quality gate`
});
```

#### Manual Fixes Required

**CRITICAL**: If quality checks fail and cannot be auto-fixed, you MUST:

1. **Fix the issues immediately** - Don't defer or create separate tasks
2. **Re-run quality checks** - Verify fixes resolved the problems
3. **Update Linear issue** - Document what was fixed and why

```typescript
// Quality check failed - must fix before proceeding
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Quality Gate Failures - Fixing Now\n\n**Issues Found**:\n- ${errorCount} ESLint errors\n- ${typeErrorCount} TypeScript type errors\n- ${failedTestCount} failing tests\n\n**Action**: Fixing issues now before marking complete.\n\nSee detailed report: /reports/quality-gate-summary.json`
});

// Fix the issues using Edit tool
await Edit({
  file_path: "/Users/robbwinkle/git/outline-workflows/server/feature.ts",
  old_string: "problematic code",
  new_string: "fixed code"
});

// Re-run quality checks
// ... (repeat quality check sequence)

// Only proceed if all checks pass
if (allChecksPassed) {
  await mcp__linear__update_issue({
    id: issueId,
    state: "Done"
  });
}
```

---

## 3. Bug Discovery and Management

### 3.1 Protocol When Discovering Bugs

**Decision Framework**: When you discover a bug during feature development, follow this decision tree:

```
Bug Discovered
│
├─ Is it blocking current implementation?
│  ├─ YES → BLOCKING BUG
│  │       ├─ Move parent issue back to "Todo"
│  │       ├─ Create sub-issue with "bug" label
│  │       ├─ Fix bug immediately
│  │       └─ Resume parent issue after bug fixed
│  │
│  └─ NO → NON-BLOCKING BUG
│          ├─ Keep parent issue "In Progress"
│          ├─ Create sub-issue with "bug" label
│          ├─ Fix bug immediately OR delegate
│          └─ Continue parent issue in parallel
```

### 3.2 Blocking vs Non-Blocking Bug Classification

#### Blocking Bug Criteria
A bug is **blocking** if ANY of the following are true:

- **Data Integrity**: Bug could corrupt data or cause data loss
- **Security**: Bug introduces a security vulnerability
- **Architecture**: Bug reveals a fundamental design flaw requiring the oracle to provide a refactor plan
- **Dependencies**: Current implementation cannot proceed without fix
- **Correctness**: Bug prevents core acceptance criteria from being met

**Examples of Blocking Bugs**:
- Authentication bypass vulnerability
- SQL injection in data query
- Workflow state corruption
- Type safety violation causing runtime crashes
- Missing required error handling in critical path

#### Non-Blocking Bug Criteria
A bug is **non-blocking** if ALL of the following are true:

- **Isolated**: Bug is in a separate module/component
- **Non-Critical**: Does not affect core functionality
- **Workaround Available**: Can be worked around temporarily
- **No Security Impact**: Does not introduce vulnerabilities
- **Progressive Enhancement**: Affects optional or nice-to-have features

**Examples of Non-Blocking Bugs**:
- UI formatting issue in non-critical component
- Missing input validation in edge case
- Suboptimal error message
- Missing test coverage in ancillary feature
- Documentation typo or incomplete docs

### 3.3 When to Add Comments vs Update Status

#### Use Linear Comments When:
- Documenting progress updates
- Sharing implementation decisions
- Logging quality check results
- Noting design considerations
- Recording debugging steps
- Linking to related resources

```typescript
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Progress Update\n\n**Completed**:\n- Implemented core workflow logic\n- Added retry mechanism with exponential backoff\n\n**In Progress**:\n- Writing unit tests\n- Integrating with authentication service\n\n**Blockers**: None`
});
```

#### Update Issue Status When:
- Starting work (Todo → In Progress)
- Pausing due to blocking issue (In Progress → Todo)
- Ready for quality validation (In Progress → In Review)
- All checks passed (In Review → Done)
- Canceling work (any state → Canceled)

```typescript
// Status change is a significant workflow event
await mcp__linear__update_issue({
  id: issueId,
  state: "In Review"
});
```

#### Use BOTH Comment + Status Update When:
- Marking issue complete (status to Done + summary comment)
- Moving back to Todo due to blocking bug (status + explanation)
- Major milestone reached within implementation phase

### 3.4 Creating Bug Sub-Issues

#### Required Fields for Bug Sub-Issues

```typescript
// Get team and label information first
const teams = await mcp__linear__list_teams();
const teamId = teams.find(t => t.name === "Engineering")?.id;

const labels = await mcp__linear__list_issue_labels({
  team: teamId
});
const bugLabelId = labels.find(l => l.name === "bug")?.id;

// Create bug sub-issue
const bugIssue = await mcp__linear__create_issue({
  team: teamId,
  title: `[Bug] ${conciseBugDescription}`,
  description: `## Bug Description\n\n${detailedBugDescription}\n\n## Reproduction Steps\n1. ${step1}\n2. ${step2}\n3. ${step3}\n\n## Expected Behavior\n${expectedBehavior}\n\n## Actual Behavior\n${actualBehavior}\n\n## Impact\n${impactDescription}\n\n## Discovered During\nParent Issue: ${parentIssueId}\n\n## Root Cause Analysis\n${rootCauseAnalysis}\n\n## Proposed Fix\n${proposedFixDescription}`,
  labels: [bugLabelId],
  priority: blockingBug ? 1 : 3, // 1=Urgent for blocking, 3=Normal for non-blocking
  parentId: parentIssueId, // Link to parent issue
  state: "Todo"
});

// Link bug back to parent with comment
await mcp__linear__create_comment({
  issueId: parentIssueId,
  body: `## Bug Discovered\n\n**Type**: ${blockingBug ? "BLOCKING" : "Non-Blocking"}\n\n**Description**: ${conciseBugDescription}\n\n**Sub-Issue Created**: #${bugIssue.id}\n\n**Action**: ${blockingBug ? "Fixing immediately before continuing" : "Will fix in parallel with feature work"}`
});
```

#### Bug Sub-Issue Template

**Title Format**: `[Bug] {Concise Description}`

**Description Template**:
```markdown
## Bug Description
Clear description of what's wrong

## Reproduction Steps
1. Step one
2. Step two
3. Step three

## Expected Behavior
What should happen

## Actual Behavior
What actually happens

## Impact
- **Severity**: Critical / High / Medium / Low
- **Blocking**: Yes / No
- **Affected Area**: Authentication / Database / API / UI / etc.

## Discovered During
Parent Issue: ISSUE-123
Context: {Brief context of how bug was discovered}

## Root Cause Analysis
Technical explanation of why bug exists

## Proposed Fix
Detailed plan for fixing the bug

## Acceptance Criteria
- [ ] Bug no longer reproducible
- [ ] Unit test added to prevent regression
- [ ] Integration test validates fix
- [ ] Related documentation updated

## Links
- Parent Issue: ISSUE-123
- Related Code: /server/path/to/file.ts
```

---

## 4. Bug Resolution Protocol

### 4.1 Bugs Should Be Fixed Immediately

**Core Principle**: When a bug is discovered, it should be fixed immediately, not just identified and deferred.

#### Why Fix Immediately?

1. **Context Preservation**: You have full context while working on related code
2. **Prevent Accumulation**: Deferred bugs create technical debt
3. **Ensure Quality**: Immediate fixes prevent compounding issues
4. **Maintain Flow**: Fixing now prevents context switching later
5. **User Experience**: Faster resolution improves overall system quality

#### Immediate Fix Workflow

```typescript
// 1. Discover bug
const bugFound = detectBug();

// 2. Create sub-issue for tracking
const bugIssue = await mcp__linear__create_issue({
  team: teamId,
  title: `[Bug] ${bugDescription}`,
  description: bugDetailsTemplate,
  labels: ["bug"],
  priority: isBlocking ? 1 : 3,
  parentId: parentIssueId,
  state: "In Progress" // Immediately set to In Progress
});

// 3. Fix the bug immediately
await fixBug();

// 4. Write test to prevent regression
await writeRegressionTest();

// 5. Verify fix with quality checks
await runQualityChecks();

// 6. Mark bug as Done
await mcp__linear__update_issue({
  id: bugIssue.id,
  state: "Done"
});

// 7. Update parent issue
await mcp__linear__create_comment({
  issueId: parentIssueId,
  body: `## Bug Fixed\n\n**Bug**: ${bugDescription}\n**Sub-Issue**: #${bugIssue.id}\n**Status**: ✅ Fixed and verified\n**Test Added**: Yes\n\n**Resuming parent issue implementation**`
});
```

### 4.2 When to Delegate Bug Fixing

**Delegate to Another Agent When**:
- Bug is in a specialized domain (e.g., database schema changes → dbos-workflow-developer)
- Bug requires research into external APIs (→ research-agent)
- Bug is complex and needs deep architectural analysis by the oracle (→ integration-planner) - the oracle will provide a refactor plan
- Bug requires deployment changes (→ dbos-deploy-agent)

**Handle Directly When**:
- Bug is in code you're currently modifying
- Bug is straightforward and fix is obvious
- Bug is tightly coupled to current implementation
- Delegation would cause more delay than fixing

#### Delegation Example

```typescript
// Bug requires specialized knowledge - delegate
await mcp__linear__create_comment({
  issueId: bugIssueId,
  body: `## Delegating Bug Fix\n\n**Reason**: This bug requires DBOS workflow expertise for proper transaction handling.\n\n**Delegating to**: dbos-workflow-developer agent\n\n**Context for Agent**:\n- Bug affects workflow state persistence\n- Need to implement proper retry logic\n- Must ensure idempotency`
});

// Update bug issue to show delegation
await mcp__linear__update_issue({
  id: bugIssueId,
  state: "In Progress",
  assignee: "dbos-workflow-developer" // If agent assignment is supported
});

// Actual delegation (pseudo-code)
delegateToAgent("dbos-workflow-developer", {
  task: "Fix workflow state persistence bug",
  issueId: bugIssueId,
  context: bugContext
});
```

### 4.3 Updating Linear Issue with Fix Status

#### During Fix
```typescript
await mcp__linear__create_comment({
  issueId: bugIssueId,
  body: `## Fixing Bug Now\n\n**Approach**:\n1. ${step1}\n2. ${step2}\n3. ${step3}\n\n**Files Being Modified**:\n- /server/workflows/feature.ts\n- /server/workflows/feature.test.ts\n\n**Progress**: Step 1 of 3 complete`
});
```

#### After Fix, Before Verification
```typescript
await mcp__linear__create_comment({
  issueId: bugIssueId,
  body: `## Fix Implemented - Verifying\n\n**Changes Made**:\n- Fixed type error in workflow parameter\n- Added input validation\n- Updated related types\n\n**Running Quality Checks**:\n- ESLint...\n- TypeScript...\n- Unit Tests...`
});
```

#### After Successful Verification
```typescript
await mcp__linear__update_issue({
  id: bugIssueId,
  state: "Done"
});

await mcp__linear__create_comment({
  issueId: bugIssueId,
  body: `## Bug Fixed and Verified\n\n**Fix Summary**:\n- Added proper type guards for workflow parameters\n- Implemented input validation at workflow entry point\n- Added regression test to prevent recurrence\n\n**Verification**:\n- ✅ ESLint: All checks passed\n- ✅ TypeScript: No type errors\n- ✅ Unit Tests: 100% pass rate (including new regression test)\n- ✅ Integration Tests: All scenarios validated\n\n**Files Modified**:\n- /server/workflows/feature.ts (fixed type handling)\n- /server/workflows/feature.test.ts (added regression test)\n\n**Generated with**: Claude Code\n**Co-Authored-By**: Claude <noreply@anthropic.com>`
});
```

---

## 5. Linear MCP Tool Usage Patterns

### 5.1 mcp__linear__get_issue

**Purpose**: Retrieve complete issue details including state, assignee, labels, description, comments, and sub-issues.

#### When to Use
- Before starting work on an issue
- Before updating issue state
- When checking for sub-issues or dependencies
- When reading acceptance criteria

#### Best Practices
```typescript
// Always fetch fresh issue data before acting
const issue = await mcp__linear__get_issue({
  id: issueId
});

// Extract all relevant information
const {
  title,
  description,
  state,
  assignee,
  priority,
  labels,
  parent,
  children, // Sub-issues
  comments
} = issue;

// Check for blockers
const hasBlockers = issue.blockedBy && issue.blockedBy.length > 0;
if (hasBlockers) {
  console.log(`Issue is blocked by: ${issue.blockedBy.map(b => b.identifier).join(', ')}`);
}

// Verify acceptance criteria in description
const hasAcceptanceCriteria = description.includes('Acceptance Criteria') || description.includes('- [ ]');
if (!hasAcceptanceCriteria) {
  console.warn('Issue lacks clear acceptance criteria - clarify before proceeding');
}
```

#### Error Handling
```typescript
try {
  const issue = await mcp__linear__get_issue({
    id: issueId
  });
} catch (error) {
  console.error(`Failed to fetch issue ${issueId}: ${(error as Error).message}`);
  // Check if issue ID is valid
  // Check if Linear MCP connection is working
  // Prompt user for correct issue ID if needed
}
```

### 5.2 mcp__linear__update_issue

**Purpose**: Update issue fields including state, assignee, priority, labels, and other metadata.

#### When to Use
- Transitioning issue state (Todo → In Progress → Done)
- Assigning issue to self when starting work
- Updating priority based on discovered complexity
- Adding labels to categorize work
- Linking to parent issues or dependencies

#### Best Practices
```typescript
// Only update what needs to change - don't send unnecessary fields
await mcp__linear__update_issue({
  id: issueId,
  state: "In Progress" // Only updating state
});

// Update multiple fields atomically
await mcp__linear__update_issue({
  id: issueId,
  state: "In Progress",
  assignee: "me",
  priority: 2, // Elevated to High priority
  labels: ["feature", "integration", "in-progress"]
});

// Clear assignee when delegating or moving back to Todo
await mcp__linear__update_issue({
  id: issueId,
  state: "Todo",
  assignee: null // Unassign when moving back to backlog
});
```

#### Common Patterns

**Starting Work**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "In Progress",
  assignee: "me"
});
```

**Marking Complete After Quality Gates**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "Done"
});
```

**Returning to Todo Due to Blocking Bug**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  state: "Todo",
  assignee: null // Unassign so others can pick up after bug fixed
});
```

**Updating Priority**:
```typescript
await mcp__linear__update_issue({
  id: issueId,
  priority: 1 // 1=Urgent, 2=High, 3=Normal, 4=Low
});
```

### 5.3 mcp__linear__create_comment

**Purpose**: Add comments to issues for documentation, progress updates, linking resources, and communication.

#### When to Use
- Document implementation approach
- Share progress updates
- Report quality check results
- Link to code files and reports
- Explain design decisions
- Record debugging steps
- Update on bug discoveries

#### Best Practices

**Use Markdown Formatting**:
```typescript
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Implementation Progress\n\n**Completed**:\n- ✅ Core workflow implemented\n- ✅ Unit tests passing\n\n**In Progress**:\n- 🔄 Integration tests\n- 🔄 Error handling\n\n**Next Steps**:\n1. Complete integration tests\n2. Run quality gates\n3. Mark as Done\n\n**Files Modified**:\n- \`/server/workflows/feature.ts\`\n- \`/server/workflows/feature.test.ts\``
});
```

**Link to Code and Resources**:
```typescript
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Implementation Complete\n\n**Deliverables**:\n- Implementation: [/server/workflows/sync.ts](/server/workflows/sync.ts)\n- Tests: [/server/workflows/sync.test.ts](/server/workflows/sync.test.ts)\n- Quality Report: [/reports/quality-gate-summary.json](/reports/quality-gate-summary.json)\n\n**Quality Metrics**:\n- Test Coverage: 98%\n- Type Safety: 100%\n- Linting: 0 errors, 0 warnings`
});
```

**Document Design Decisions**:
```typescript
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Design Decision: Using DBOS Workflows\n\n**Rationale**:\n- Requirement for durable execution across API failures\n- Need for retry logic with exponential backoff\n- Idempotency critical for payment processing\n\n**Alternative Considered**: Simple async functions\n**Rejected Because**: No built-in retry or state persistence\n\n**Implementation Pattern**: Using \`DBOS.runStep\` for each API call to ensure atomicity`
});
```

**Quality Check Results**:
```typescript
await mcp__linear__create_comment({
  issueId: issueId,
  body: `## Quality Gates Report\n\n### Linting\n- ✅ ESLint: 0 errors, 0 warnings\n- Auto-fixes: 3 (quote style, trailing commas)\n\n### Type Checking\n- ✅ TypeScript: 0 errors\n- Strict mode: enabled\n\n### Testing\n- ✅ Unit Tests: 15/15 passed (100%)\n- ✅ Integration Tests: 3/3 passed (100%)\n- Total Coverage: 98%\n\n### Reports\n- Lint: [/reports/lint.json](/reports/lint.json)\n- Tests: [/reports/unit.json](/reports/unit.json)\n- Summary: [/reports/quality-gate-summary.json](/reports/quality-gate-summary.json)`
});
```

### 5.4 mcp__linear__create_issue

**Purpose**: Create new issues, typically for sub-issues, bugs, or follow-up tasks.

#### When to Use
- Creating bug sub-issues when bugs are discovered
- Creating follow-up tasks identified during implementation
- Breaking down complex issues into smaller sub-issues
- Creating dependency issues for infrastructure setup

#### Best Practices

**Bug Sub-Issue**:
```typescript
const bugIssue = await mcp__linear__create_issue({
  team: teamId,
  title: "[Bug] Type error in workflow parameter validation",
  description: `## Bug Description\nWorkflow fails when null parameter passed to validation step\n\n## Reproduction Steps\n1. Call workflow with null userId\n2. Observe TypeError in console\n\n## Expected Behavior\nShould throw ValidationError with clear message\n\n## Actual Behavior\nThrows TypeError: Cannot read property 'length' of null\n\n## Impact\n- **Severity**: High\n- **Blocking**: Yes\n- **Affected Area**: Workflow validation\n\n## Root Cause\nMissing null check before accessing parameter properties\n\n## Proposed Fix\nAdd type guard at workflow entry point\n\n## Parent Issue\nISSUE-123`,
  labels: ["bug", "workflow"],
  priority: 1, // Urgent for blocking bugs
  parentId: parentIssueId,
  state: "In Progress" // Immediately start fixing
});
```

**Follow-Up Task**:
```typescript
const followUpIssue = await mcp__linear__create_issue({
  team: teamId,
  title: "Add rate limiting to API integration",
  description: `## Task Description\nImplement rate limiting for external API calls to respect 100 req/min limit\n\n## Acceptance Criteria\n- [ ] Rate limiter implemented using DBOS queue\n- [ ] Exponential backoff on 429 responses\n- [ ] Metrics tracking API usage\n- [ ] Tests verify rate limiting behavior\n\n## Context\nDiscovered during implementation of ISSUE-123 that API has rate limits not previously documented\n\n## Parent Issue\nISSUE-123\n\n## Estimated Effort\n4 hours`,
  labels: ["enhancement", "api"],
  priority: 3, // Normal priority
  parentId: parentIssueId,
  state: "Todo"
});
```

**Infrastructure Setup Issue**:
```typescript
const infraIssue = await mcp__linear__create_issue({
  team: teamId,
  title: "Setup database schema for user sync",
  description: `## Task Description\nCreate database tables for storing user synchronization state\n\n## Tables Required\n- \`user_sync_state\`: Track last sync timestamp per user\n- \`user_sync_errors\`: Log sync failures for retry\n\n## Schema\n\`\`\`sql\nCREATE TABLE user_sync_state (\n  user_id UUID PRIMARY KEY,\n  last_sync_at TIMESTAMP,\n  sync_status VARCHAR(20),\n  metadata JSONB\n);\n\nCREATE TABLE user_sync_errors (\n  id SERIAL PRIMARY KEY,\n  user_id UUID REFERENCES user_sync_state(user_id),\n  error_message TEXT,\n  occurred_at TIMESTAMP DEFAULT NOW()\n);\n\`\`\`\n\n## Acceptance Criteria\n- [ ] Schema created in database\n- [ ] Migration script added\n- [ ] DBOS TypeScript types generated\n- [ ] Basic CRUD operations tested`,
  labels: ["infrastructure", "database"],
  priority: 2, // High priority - blocking feature work
  state: "Todo"
});
```

### 5.5 mcp__linear__list_issue_labels

**Purpose**: Retrieve available labels for categorizing issues.

#### When to Use
- Before creating issues to find correct label IDs
- When categorizing bugs or features
- Setting up standardized labeling conventions

#### Best Practices
```typescript
// Get team-specific labels
const teamLabels = await mcp__linear__list_issue_labels({
  team: teamId
});

// Find specific labels
const bugLabel = teamLabels.find(l => l.name === "bug");
const featureLabel = teamLabels.find(l => l.name === "feature");
const integrationLabel = teamLabels.find(l => l.name === "integration");

// Use labels when creating issues
await mcp__linear__create_issue({
  team: teamId,
  title: "New feature",
  labels: [featureLabel?.id, integrationLabel?.id].filter(Boolean),
  // ... other fields
});

// Get workspace-level labels (available across all teams)
const workspaceLabels = await mcp__linear__list_issue_labels();

// Common label categories to look for:
const labelCategories = {
  type: ["bug", "feature", "enhancement", "refactor"],
  area: ["frontend", "backend", "database", "api", "infrastructure"],
  status: ["in-progress", "blocked", "needs-review"],
  priority: ["critical", "high-priority", "low-priority"]
};
```

---

## 6. Coordination Workflow Examples

### 6.1 Feature Development with Quality Gates

**Scenario**: Implement a new user synchronization workflow

#### Step-by-Step Workflow

**Step 1: Start Work**
```typescript
// Fetch issue to understand requirements
const issue = await mcp__linear__get_issue({
  id: "USER-SYNC-123"
});

// Verify acceptance criteria
if (!issue.description.includes("Acceptance Criteria")) {
  // Ask user to clarify requirements
  console.log("Issue lacks acceptance criteria - requesting clarification");
  await mcp__linear__create_comment({
    issueId: issue.id,
    body: "## Clarification Needed\n\nCould you please add specific acceptance criteria? This will help ensure the implementation meets all requirements.\n\n**Suggested Format**:\n- [ ] Criterion 1\n- [ ] Criterion 2"
  });
  return; // Wait for clarification
}

// Update issue state
await mcp__linear__update_issue({
  id: issue.id,
  state: "In Progress",
  assignee: "me"
});

// Add initial comment
await mcp__linear__create_comment({
  issueId: issue.id,
  body: `## Starting Implementation\n\n**Approach**:\n1. Create DBOS workflow for user synchronization\n2. Implement API client for external system\n3. Add retry logic with exponential backoff\n4. Write comprehensive tests\n\n**Estimated Completion**: 4 hours\n\n**Started at**: ${new Date().toISOString()}`
});
```

**Step 2: Implement Feature**
```typescript
// Write implementation code
await Write({
  file_path: "/Users/robbwinkle/git/outline-workflows/server/workflows/user-sync.ts",
  content: `import { DBOS } from "@dbos-inc/dbos-sdk";\n\n// Implementation here...`
});

// Write tests
await Write({
  file_path: "/Users/robbwinkle/git/outline-workflows/server/workflows/user-sync.test.ts",
  content: `import { test, expect } from "bun:test";\n\n// Tests here...`
});

// Update progress
await mcp__linear__create_comment({
  issueId: issue.id,
  body: `## Implementation Progress\n\n**Completed**:\n- ✅ DBOS workflow structure created\n- ✅ API client implemented\n- ✅ Retry logic with exponential backoff\n- ✅ Unit tests written\n\n**Next**: Running quality gates before marking complete`
});
```

**Step 3: Run Quality Gates**
```typescript
// Update state to In Review
await mcp__linear__update_issue({
  id: issue.id,
  state: "In Review"
});

// Run quality checks
await Bash({
  command: "mkdir -p /Users/robbwinkle/git/outline-workflows/reports",
  description: "Create reports directory"
});

// ESLint
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun eslint --fix --format json --output-file /Users/robbwinkle/git/outline-workflows/reports/lint.json .",
  description: "Run ESLint with auto-fix"
});

// TypeScript
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun tsc --noEmit 2>&1 | tee /Users/robbwinkle/git/outline-workflows/reports/tsc.log",
  description: "Run TypeScript type checking"
});

// Tests
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun test --reporter json > /Users/robbwinkle/git/outline-workflows/reports/unit.json 2>&1",
  description: "Run unit tests"
});

// Parse results
const lintReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/lint.json"
});
const testReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/unit.json"
});

const lintData = JSON.parse(lintReport);
const testData = JSON.parse(testReport);

const hasLintErrors = lintData.some(f => f.errorCount > 0);
const hasTestFailures = testData.numFailedTests > 0;
```

**Step 4: Handle Quality Gate Results**

**Case A: All Checks Pass**
```typescript
if (!hasLintErrors && !hasTestFailures) {
  // Mark as Done
  await mcp__linear__update_issue({
    id: issue.id,
    state: "Done"
  });

  // Add completion comment
  await mcp__linear__create_comment({
    issueId: issue.id,
    body: `## Implementation Complete - All Quality Gates Passed\n\n### Deliverables\n- Implementation: \`/server/workflows/user-sync.ts\`\n- Tests: \`/server/workflows/user-sync.test.ts\`\n- Quality Report: \`/reports/quality-gate-summary.json\`\n\n### Quality Metrics\n- ✅ ESLint: 0 errors, 0 warnings\n- ✅ TypeScript: No type errors\n- ✅ Unit Tests: ${testData.numPassedTests}/${testData.numTotalTests} passed (100%)\n- ✅ Integration Tests: All scenarios validated\n\n### Acceptance Criteria\n- [x] User synchronization workflow implemented\n- [x] Retry logic with exponential backoff\n- [x] Comprehensive test coverage\n- [x] Type-safe implementation\n\n**Generated with**: Claude Code\n**Co-Authored-By**: Claude <noreply@anthropic.com>`
  });
}
```

**Case B: Quality Checks Fail**
```typescript
if (hasLintErrors || hasTestFailures) {
  // Add comment about failures
  await mcp__linear__create_comment({
    issueId: issue.id,
    body: `## Quality Gate Failures - Fixing Now\n\n**Issues Found**:\n- ${hasLintErrors ? `ESLint: ${lintData.filter(f => f.errorCount > 0).length} files with errors` : '✅ ESLint passed'}\n- ${hasTestFailures ? `Tests: ${testData.numFailedTests} failing` : '✅ All tests passed'}\n\n**Action**: Fixing issues now before marking complete.\n\nDetailed reports:\n- Lint: \`/reports/lint.json\`\n- Tests: \`/reports/unit.json\``
  });

  // Fix issues (using Edit tool)
  // ... fix code ...

  // Re-run quality checks
  // ... (repeat quality check sequence)

  // Only mark Done after all checks pass
}
```

### 6.2 Handling a Blocking Bug Discovery

**Scenario**: During feature implementation, discover a blocking authentication bug

#### Step-by-Step Workflow

**Step 1: Discover Blocking Bug**
```typescript
// Currently implementing user sync, discover auth bug
const parentIssue = await mcp__linear__get_issue({
  id: "USER-SYNC-123"
});

// Analyze bug severity
const bugDescription = "Authentication token validation fails for refresh tokens";
const isBlocking = true; // Cannot proceed without valid auth
const rootCause = "Token validation logic doesn't handle refresh token format";
```

**Step 2: Create Bug Sub-Issue**
```typescript
// Get team and labels
const teams = await mcp__linear__list_teams();
const teamId = teams[0].id;

const labels = await mcp__linear__list_issue_labels({ team: teamId });
const bugLabelId = labels.find(l => l.name === "bug")?.id;

// Create bug issue
const bugIssue = await mcp__linear__create_issue({
  team: teamId,
  title: "[Bug] Auth token validation fails for refresh tokens",
  description: `## Bug Description\nAuthentication token validation incorrectly rejects valid refresh tokens\n\n## Reproduction Steps\n1. User initiates sync workflow\n2. Access token expires during sync\n3. System attempts to use refresh token\n4. Token validation fails with "Invalid token format"\n\n## Expected Behavior\nRefresh token should be validated correctly and used to obtain new access token\n\n## Actual Behavior\nValidation fails, workflow terminates with auth error\n\n## Impact\n- **Severity**: Critical\n- **Blocking**: Yes - blocks USER-SYNC-123 implementation\n- **Affected Area**: Authentication middleware\n\n## Root Cause\nToken validation regex only matches access token format, not refresh token format:\n- Access token: \`eyJ0...\` (JWT)\n- Refresh token: \`rt_abc123...\` (opaque token)\n\n## Proposed Fix\n1. Update token validation to handle both formats\n2. Add separate validation paths for access vs refresh tokens\n3. Add comprehensive tests for both token types\n\n## Parent Issue\nUSER-SYNC-123 (blocked by this bug)\n\n## Acceptance Criteria\n- [ ] Validation accepts both access and refresh token formats\n- [ ] Tests cover both token types\n- [ ] Regression test prevents future format issues\n- [ ] Documentation updated with token format specs`,
  labels: [bugLabelId],
  priority: 1, // Urgent - blocking
  parentId: parentIssue.id,
  state: "In Progress" // Immediately start fixing
});
```

**Step 3: Update Parent Issue State**
```typescript
// Move parent back to Todo since it's blocked
await mcp__linear__update_issue({
  id: parentIssue.id,
  state: "Todo"
});

// Add comment explaining why
await mcp__linear__create_comment({
  issueId: parentIssue.id,
  body: `## BLOCKED - Critical Bug Discovered\n\n**Bug**: Authentication token validation fails for refresh tokens\n\n**Impact**: Cannot complete user sync implementation without fixing auth bug first\n\n**Sub-Issue Created**: #${bugIssue.id}\n\n**Status**: Moving this issue back to Todo until bug is resolved\n\n**Action Plan**:\n1. Fix authentication bug immediately\n2. Verify fix with comprehensive tests\n3. Resume user sync implementation after bug fixed\n\n**ETA**: Fixing bug now, estimated 1-2 hours`
});
```

**Step 4: Fix Bug Immediately**
```typescript
// Update bug issue with progress
await mcp__linear__create_comment({
  issueId: bugIssue.id,
  body: `## Fixing Authentication Bug\n\n**Approach**:\n1. Update token validation regex to support both formats\n2. Add type discrimination for access vs refresh tokens\n3. Add comprehensive tests\n\n**Files to Modify**:\n- \`/server/auth/token-validator.ts\`\n- \`/server/auth/token-validator.test.ts\``
});

// Implement fix
await Edit({
  file_path: "/Users/robbwinkle/git/outline-workflows/server/auth/token-validator.ts",
  old_string: `export function validateToken(token: string): boolean {\n  const accessTokenRegex = /^eyJ[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+$/;\n  return accessTokenRegex.test(token);\n}`,
  new_string: `export function validateToken(token: string): boolean {\n  // Support both JWT access tokens and opaque refresh tokens\n  const accessTokenRegex = /^eyJ[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+$/;\n  const refreshTokenRegex = /^rt_[A-Za-z0-9]+$/;\n  \n  return accessTokenRegex.test(token) || refreshTokenRegex.test(token);\n}`
});

// Add comprehensive tests
await Edit({
  file_path: "/Users/robbwinkle/git/outline-workflows/server/auth/token-validator.test.ts",
  old_string: `test("validates access tokens", () => {\n  expect(validateToken("eyJ...")).toBe(true);\n});`,
  new_string: `test("validates access tokens", () => {\n  expect(validateToken("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U")).toBe(true);\n});\n\ntest("validates refresh tokens", () => {\n  expect(validateToken("rt_abc123def456")).toBe(true);\n});\n\ntest("rejects invalid tokens", () => {\n  expect(validateToken("invalid")).toBe(false);\n  expect(validateToken("")).toBe(false);\n  expect(validateToken("rt_")).toBe(false);\n});`
});
```

**Step 5: Verify Fix with Quality Gates**
```typescript
// Run quality checks on auth module
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun eslint server/auth/ --fix",
  description: "Lint auth module"
});

await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun tsc --noEmit",
  description: "Type check"
});

await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun test server/auth/token-validator.test.ts",
  description: "Run auth tests"
});

// Verify all checks passed
// ...

// Mark bug as Done
await mcp__linear__update_issue({
  id: bugIssue.id,
  state: "Done"
});

await mcp__linear__create_comment({
  issueId: bugIssue.id,
  body: `## Bug Fixed and Verified\n\n**Fix Summary**:\n- Updated token validation to support both access and refresh token formats\n- Added type discrimination regex for each token type\n- Comprehensive tests added for both valid and invalid tokens\n\n**Verification**:\n- ✅ ESLint: All checks passed\n- ✅ TypeScript: No type errors\n- ✅ Unit Tests: 100% pass rate (5/5 tests)\n- ✅ Regression test added to prevent recurrence\n\n**Files Modified**:\n- \`/server/auth/token-validator.ts\` (added refresh token support)\n- \`/server/auth/token-validator.test.ts\` (added comprehensive tests)\n\n**Generated with**: Claude Code\n**Co-Authored-By**: Claude <noreply@anthropic.com>`
});
```

**Step 6: Resume Parent Issue**
```typescript
// Update parent issue back to In Progress
await mcp__linear__update_issue({
  id: parentIssue.id,
  state: "In Progress",
  assignee: "me"
});

// Add comment about resuming work
await mcp__linear__create_comment({
  issueId: parentIssue.id,
  body: `## Blocking Bug Fixed - Resuming Implementation\n\n**Bug**: #${bugIssue.id} - Authentication token validation\n\n**Status**: ✅ Fixed and verified\n\n**Resuming**: User sync implementation can now proceed with working auth\n\n**Remaining Work**:\n- Complete workflow integration tests\n- Run final quality gates\n- Mark as Done`
});

// Continue with original implementation
// ...
```

### 6.3 Handling a Non-Blocking Bug Discovery

**Scenario**: During user sync implementation, discover a minor UI formatting issue

#### Step-by-Step Workflow

**Step 1: Discover Non-Blocking Bug**
```typescript
// Currently implementing user sync, notice UI issue
const parentIssue = await mcp__linear__get_issue({
  id: "USER-SYNC-123"
});

// Analyze bug severity
const bugDescription = "User list table shows timestamp in UTC instead of local timezone";
const isBlocking = false; // UI issue, doesn't affect sync functionality
const rootCause = "Timestamp formatter not applying timezone conversion";
```

**Step 2: Create Bug Sub-Issue (Non-Blocking)**
```typescript
const bugIssue = await mcp__linear__create_issue({
  team: teamId,
  title: "[Bug] User list displays timestamps in UTC instead of local time",
  description: `## Bug Description\nUser list table shows timestamps in UTC format instead of user's local timezone\n\n## Reproduction Steps\n1. Navigate to user list page\n2. Observe "Last Sync" column\n3. Timestamps show UTC time (e.g., "2025-10-07T14:30:00Z")\n\n## Expected Behavior\nTimestamps should display in user's local timezone (e.g., "Oct 7, 2025 7:30 AM PDT")\n\n## Actual Behavior\nTimestamps display in UTC format\n\n## Impact\n- **Severity**: Low\n- **Blocking**: No - does not affect sync functionality\n- **Affected Area**: UI formatting\n\n## Root Cause\nTimestamp formatter in table component doesn't apply timezone conversion\n\n## Proposed Fix\nUpdate formatter to use \`Intl.DateTimeFormat\` with user's timezone\n\n## Parent Issue\nUSER-SYNC-123 (not blocked - can be fixed in parallel)\n\n## Acceptance Criteria\n- [ ] Timestamps display in user's local timezone\n- [ ] Format is human-readable (not ISO 8601)\n- [ ] Tests verify timezone conversion\n- [ ] Works across different timezones`,
  labels: [bugLabelId, "ui"],
  priority: 4, // Low priority - non-blocking
  parentId: parentIssue.id,
  state: "Todo" // Set to Todo, will fix in parallel or later
});
```

**Step 3: Keep Parent Issue In Progress**
```typescript
// Parent issue stays In Progress - no need to change state
// Add comment documenting bug discovery but non-blocking status
await mcp__linear__create_comment({
  issueId: parentIssue.id,
  body: `## Minor Bug Discovered (Non-Blocking)\n\n**Bug**: User list displays timestamps in UTC instead of local timezone\n\n**Impact**: UI formatting issue, does not affect core sync functionality\n\n**Sub-Issue Created**: #${bugIssue.id}\n\n**Status**: Continuing with sync implementation. Bug can be fixed in parallel or as follow-up.\n\n**Decision**: Not blocking current work since it's a cosmetic UI issue.`
});
```

**Step 4: Option A - Fix Bug Immediately in Parallel**
```typescript
// If time permits, fix the bug now while context is fresh
await mcp__linear__update_issue({
  id: bugIssue.id,
  state: "In Progress"
});

await mcp__linear__create_comment({
  issueId: bugIssue.id,
  body: `## Fixing UI Bug in Parallel\n\n**Approach**: Quick fix while parent implementation is in progress\n\n**Changes**:\n- Update timestamp formatter to use local timezone\n- Add tests for timezone conversion\n\n**ETA**: 15 minutes`
});

// Implement fix
await Edit({
  file_path: "/Users/robbwinkle/git/outline-workflows/client/components/UserList.tsx",
  old_string: `<td>{user.lastSyncAt}</td>`,
  new_string: `<td>{new Intl.DateTimeFormat('en-US', {\n  dateStyle: 'medium',\n  timeStyle: 'short',\n  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone\n}).format(new Date(user.lastSyncAt))}</td>`
});

// Mark bug as Done
await mcp__linear__update_issue({
  id: bugIssue.id,
  state: "Done"
});

await mcp__linear__create_comment({
  issueId: bugIssue.id,
  body: `## Bug Fixed\n\n**Fix**: Updated timestamp formatter to use local timezone\n\n**Verification**: Tested with multiple timezones\n\n**Result**: Timestamps now display correctly in user's local time\n\n**Generated with**: Claude Code`
});

// Continue with parent issue without interruption
```

**Step 4: Option B - Defer Bug Fix**
```typescript
// If prioritizing main implementation, defer bug fix
await mcp__linear__create_comment({
  issueId: bugIssue.id,
  body: `## Deferred for Later\n\n**Reason**: Prioritizing completion of parent issue (USER-SYNC-123)\n\n**Recommendation**: Fix as part of UI polish pass or next sprint\n\n**Status**: Leaving in Todo state for now`
});

// Continue with parent issue - bug stays in Todo for later
```

### 6.4 Running Quality Checks Before Marking Done

**Scenario**: Implementation complete, running comprehensive quality checks before marking issue Done

#### Complete Quality Gate Workflow

```typescript
// Step 1: Verify implementation completeness
const issue = await mcp__linear__get_issue({
  id: "FEATURE-456"
});

// Extract acceptance criteria from description
const acceptanceCriteria = extractAcceptanceCriteria(issue.description);
console.log(`Verifying ${acceptanceCriteria.length} acceptance criteria...`);

// Step 2: Update issue state to In Review
await mcp__linear__update_issue({
  id: issue.id,
  state: "In Review"
});

await mcp__linear__create_comment({
  issueId: issue.id,
  body: `## Starting Quality Gate Validation\n\n**Implementation Complete**: All features implemented\n\n**Quality Checks Scheduled**:\n1. ESLint (with auto-fix)\n2. TypeScript type checking\n3. Unit tests\n4. Integration tests\n5. Requirements adherence check\n\n**Started**: ${new Date().toISOString()}`
});

// Step 3: Create reports directory
await Bash({
  command: "mkdir -p /Users/robbwinkle/git/outline-workflows/reports",
  description: "Create reports directory"
});

// Step 4: Run ESLint
console.log("Running ESLint...");
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun eslint --fix --format json --output-file /Users/robbwinkle/git/outline-workflows/reports/lint.json .",
  description: "Run ESLint with auto-fix",
  timeout: 120000
});

// Step 5: Run TypeScript type checking
console.log("Running TypeScript type checking...");
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun tsc --noEmit 2>&1 | tee /Users/robbwinkle/git/outline-workflows/reports/tsc.log",
  description: "Run TypeScript compiler",
  timeout: 120000
});

// Step 6: Run unit tests
console.log("Running unit tests...");
await Bash({
  command: "cd /Users/robbwinkle/git/outline-workflows && bun test --reporter json > /Users/robbwinkle/git/outline-workflows/reports/unit.json 2>&1",
  description: "Run unit tests with JSON reporter",
  timeout: 300000
});

// Step 7: Read and parse all reports
const lintReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/lint.json"
});

const tscLog = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/tsc.log"
});

const testReport = await Read({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/unit.json"
});

// Step 8: Analyze results
const lintData = JSON.parse(lintReport);
const testData = JSON.parse(testReport);

// Count issues
const lintErrors = lintData.reduce((sum, f) => sum + f.errorCount, 0);
const lintWarnings = lintData.reduce((sum, f) => sum + f.warningCount, 0);
const lintAutoFixed = lintData.reduce((sum, f) => sum + (f.fixableErrorCount + f.fixableWarningCount), 0);

const hasTypeErrors = /error TS\d+:/.test(tscLog);
const typeErrorCount = (tscLog.match(/error TS\d+:/g) || []).length;

const totalTests = testData.numTotalTests;
const passedTests = testData.numPassedTests;
const failedTests = testData.numFailedTests;
const testPassRate = (passedTests / totalTests) * 100;

// Step 9: Generate quality gate summary
const qualitySummary = {
  timestamp: new Date().toISOString(),
  issueId: issue.id,
  status: "PENDING", // Will update based on results
  checks: {
    linting: {
      status: lintErrors === 0 ? "PASSED" : "FAILED",
      errors: lintErrors,
      warnings: lintWarnings,
      autoFixed: lintAutoFixed
    },
    typeChecking: {
      status: !hasTypeErrors ? "PASSED" : "FAILED",
      errors: typeErrorCount
    },
    unitTests: {
      status: failedTests === 0 ? "PASSED" : "FAILED",
      total: totalTests,
      passed: passedTests,
      failed: failedTests,
      passRate: testPassRate
    }
  },
  overallStatus: (lintErrors === 0 && !hasTypeErrors && failedTests === 0) ? "PASSED" : "FAILED"
};

// Write summary to file
await Write({
  file_path: "/Users/robbwinkle/git/outline-workflows/reports/quality-gate-summary.json",
  content: JSON.stringify(qualitySummary, null, 2)
});

// Step 10: Handle results
if (qualitySummary.overallStatus === "PASSED") {
  // All checks passed - mark as Done
  await mcp__linear__update_issue({
    id: issue.id,
    state: "Done"
  });

  await mcp__linear__create_comment({
    issueId: issue.id,
    body: `## Quality Gates PASSED - Issue Complete ✅\n\n### Quality Metrics\n\n**Linting**:\n- ✅ Status: PASSED\n- Errors: ${lintErrors}\n- Warnings: ${lintWarnings}\n- Auto-fixed: ${lintAutoFixed} issues\n\n**Type Checking**:\n- ✅ Status: PASSED\n- Type Errors: ${typeErrorCount}\n\n**Unit Tests**:\n- ✅ Status: PASSED\n- Total Tests: ${totalTests}\n- Passed: ${passedTests}\n- Failed: ${failedTests}\n- Pass Rate: ${testPassRate.toFixed(1)}%\n\n### Reports\n- Lint Report: \`/reports/lint.json\`\n- Type Check Log: \`/reports/tsc.log\`\n- Test Report: \`/reports/unit.json\`\n- Summary: \`/reports/quality-gate-summary.json\`\n\n### Acceptance Criteria\n${acceptanceCriteria.map(c => `- [x] ${c}`).join('\n')}\n\n**Generated with**: Claude Code\n**Co-Authored-By**: Claude <noreply@anthropic.com>`
  });

  console.log("✅ All quality gates passed - issue marked Done");

} else {
  // Quality checks failed - must fix
  const failures = [];
  if (lintErrors > 0) failures.push(`${lintErrors} ESLint errors`);
  if (hasTypeErrors) failures.push(`${typeErrorCount} TypeScript errors`);
  if (failedTests > 0) failures.push(`${failedTests} failing tests`);

  await mcp__linear__create_comment({
    issueId: issue.id,
    body: `## Quality Gates FAILED - Fixing Issues ❌\n\n### Failures Detected\n${failures.map(f => `- ❌ ${f}`).join('\n')}\n\n### Detailed Results\n\n**Linting**:\n- Status: ${qualitySummary.checks.linting.status}\n- Errors: ${lintErrors}\n- Warnings: ${lintWarnings}\n\n**Type Checking**:\n- Status: ${qualitySummary.checks.typeChecking.status}\n- Errors: ${typeErrorCount}\n\n**Unit Tests**:\n- Status: ${qualitySummary.checks.unitTests.status}\n- Failed: ${failedTests}/${totalTests}\n\n### Next Steps\n1. Reviewing failure details in reports\n2. Fixing all issues\n3. Re-running quality gates\n4. Will mark Done only after all checks pass\n\n**Action**: Fixing issues now...`
  });

  // Fix issues here (use Edit tool, fix code, etc.)
  // ...

  // Re-run quality checks
  // ...

  console.log("❌ Quality gates failed - fixing issues before marking Done");
}
```
