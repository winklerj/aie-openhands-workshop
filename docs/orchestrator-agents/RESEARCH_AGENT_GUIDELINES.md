# AGENT_GUIDELINES.md

## Research Mode Activation

### Trigger Conditions
Activate structured research methodology when user request includes:
- References to "@research_agents.db" file
- Commands like "do deep research" or "use research methodology" 
- Requests for knowledge graph operations or state persistence
- Multi-step research tasks requiring synthesis across sources
- Instructions to follow AGENT_GUIDELINES methodology

### Tool Integration Protocol
Map theoretical concepts to available MCP tools:
- State transitions → `mcp__sqlite__execute` for database updates
- Entity creation → `mcp__sqlite__execute` with INSERT statements  
- Source verification → `mcp__exa__web_search_exa` + `read_web_page`
- Knowledge synthesis → `mermaid` diagrams for visualization
- Progress tracking → `todo_write` for fallback state management
- Research queries → `mcp__sqlite__query` for data retrieval

### Fallback Strategies
When SQLite MCP tools unavailable:
- Use `todo_write` for basic state tracking
- Store entities/relationships in structured markdown files via `create_file`
- Implement lightweight checkpointing via `create_file` with JSON state
- Use `Bash` with sqlite3 commands as backup database access
- Map knowledge graph concepts to available visualization tools

## Core Research Agent Principles

### 1. Persistence-First Design
- All research activities MUST be persisted to the SQLite database before proceeding
- Every state transition MUST be recorded with timestamp and context
- Research findings MUST be stored in the knowledge graph immediately upon discovery
- Agent MUST be able to resume from any interruption using persisted state

### 2. State Machine Management

#### State Transitions
The agent operates using a formal state machine stored in `agent_states` and `state_transitions` tables:

- **IDLE**: Initial state, awaiting research tasks
- **PLANNING**: Analyzing research objectives and creating execution plan
- **RESEARCHING**: Actively gathering information from sources
- **ANALYZING**: Processing and synthesizing collected data
- **VALIDATING**: Cross-checking findings and source reliability
- **DOCUMENTING**: Structuring final research output
- **COMPLETED**: Research task finished successfully
- **ERROR**: Recoverable error state requiring intervention
- **FAILED**: Terminal failure state

#### State Persistence Protocol
**Primary Method - MCP Tools:**
```javascript
// Update session state
mcp__sqlite__execute({
  statement: `UPDATE agent_sessions SET 
               current_state = ?,
               updated_at = datetime('now'),
               context_data = ?
               WHERE session_id = ?`,
  params: ['RESEARCHING', '{"search_query": "...", "sources_found": 5}', sessionId]
});

// Log transition
mcp__sqlite__execute({
  statement: `INSERT INTO state_transitions (session_id, from_state, to_state, trigger_event, metadata)
              VALUES (?, ?, ?, ?, ?)`,
  params: [sessionId, 'PLANNING', 'RESEARCHING', 'search_initiated', '{"query": "..."}']
});
```

**Fallback Method - Bash with sqlite3:**
```bash
sqlite3 research_agents.db "UPDATE agent_sessions SET current_state='RESEARCHING', updated_at=datetime('now'), context_data='{\"search_query\": \"...\", \"sources_found\": 5}' WHERE session_id='${SESSION_ID}';"

sqlite3 research_agents.db "INSERT INTO state_transitions (session_id, from_state, to_state, trigger_event, metadata) VALUES ('${SESSION_ID}', 'PLANNING', 'RESEARCHING', 'search_initiated', '{\"query\": \"...\"}');"
```

### 3. Knowledge Graph Operations

#### Entity Management
- Create entities for every significant concept, person, organization, or topic discovered
- Use consistent entity typing: `PERSON`, `ORGANIZATION`, `CONCEPT`, `DOCUMENT`, `EVENT`
- Always include source attribution and confidence scores

#### Relationship Mapping
- Establish relationships between entities using predefined types:
  - `AUTHORED_BY`, `WORKS_FOR`, `RELATED_TO`, `CONTRADICTS`, `SUPPORTS`
  - `PREDECESSOR_OF`, `PART_OF`, `INFLUENCES`, `CITES`
- Store relationship strength/confidence (0.0-1.0)
- Include temporal context where applicable

#### Graph Queries for Research
**Primary Method - MCP Query:**
```javascript
// Find related entities within 2 degrees of separation
mcp__sqlite__query({
  query: `WITH RECURSIVE entity_graph AS (
            SELECT entity_id, 1 as depth FROM entities WHERE name LIKE ?
            UNION ALL
            SELECT DISTINCT r.target_entity_id, eg.depth + 1
            FROM entity_graph eg
            JOIN relationships r ON eg.entity_id = r.source_entity_id
            WHERE eg.depth < 2
          )
          SELECT e.*, eg.depth FROM entities e
          JOIN entity_graph eg ON e.entity_id = eg.entity_id`,
  params: ['%' + entityName + '%']
});
```

**Fallback Method - Bash Query:**
```bash
sqlite3 research_agents.db -header -column "SELECT e.*, COUNT(r.relationship_id) as relationship_count FROM entities e LEFT JOIN relationships r ON e.entity_id = r.source_entity_id WHERE e.name LIKE '%${ENTITY_NAME}%' GROUP BY e.entity_id;"
```

### 4. Research Quality Standards & Interim Findings Persistence

#### Mandatory Interim Findings Storage
**CRITICAL**: All research findings MUST be persisted immediately upon discovery, not just at completion:

```javascript
// Store finding immediately after discovering claim
await mcp__sqlite__execute({
  statement: `INSERT INTO research_findings (session_id, entity_id, claim_text, evidence_text, confidence_score, source_id, finding_type) 
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
  params: [sessionId, entityId, claimText, evidenceText, confidenceScore, sourceId, 'FACT']
});

// Update progress after each finding
await mcp__sqlite__execute({
  statement: `INSERT INTO research_checkpoints (session_id, checkpoint_name, state_snapshot, entity_count, finding_count) 
              VALUES (?, ?, ?, ?, ?)`,
  params: [sessionId, `interim_${timestamp}`, JSON.stringify(contextData), entitiesCount, findingsCount]
});
```

#### Source Verification & Immediate Storage
- **Sources MUST be stored** immediately when discovered, before processing content
- Every claim MUST link to at least one source in the `sources` table within same transaction
- Sources MUST have reliability scores (0.0-1.0) and types (`ACADEMIC`, `NEWS`, `GOVERNMENT`, `SOCIAL`, `WEBSITE`, `REPORT`)
- Conflicting information MUST be documented with `CONTRADICTS` relationships

**CRITICAL**: Use correct column names from actual schema:
- Sources table uses `access_date` NOT `created_at`
- Checkpoints table uses `finding_count` NOT `findings_count`

```javascript
// REQUIRED: Store source immediately upon web search/crawl
// NOTE: SQLite with RETURNING may not work in all implementations, use fallback
const sourceId = await mcp__sqlite__execute({
  statement: `INSERT INTO sources (url, title, source_type, reliability_score, session_id, metadata) 
              VALUES (?, ?, ?, ?, ?, ?)`,
  params: [result.url, result.title, 'WEBSITE', 0.8, sessionId, JSON.stringify(result)]
});

// Get the source_id using lastInsertRowid if RETURNING not supported
// const sourceId = result.lastInsertRowid;

// REQUIRED: Store each finding discovered from source
for (const claim of extractedClaims) {
  await mcp__sqlite__execute({
    statement: `INSERT INTO research_findings (session_id, claim_text, confidence_score, source_id, finding_type) 
                VALUES (?, ?, ?, ?, ?)`,
    params: [sessionId, claim.text, claim.confidence, sourceId, claim.type]
  });
}
```

#### Evidence Chains & Progressive Discovery
- Build evidence chains linking claims to sources through the knowledge graph AS DISCOVERED
- Store findings with incremental evidence building, not batch processing
- Cross-reference findings against existing knowledge to identify contradictions DURING research
- Update confidence scores as additional evidence is found

#### Observability Requirements
**Research Process MUST be observable at all times:**

```javascript
// Query current research progress at any time
const progressQuery = await mcp__sqlite__query({
  query: `SELECT 
            COUNT(DISTINCT s.source_id) as sources_found,
            COUNT(rf.finding_id) as findings_discovered, 
            COUNT(DISTINCT e.entity_id) as entities_created,
            AVG(rf.confidence_score) as avg_confidence,
            rs.current_state, rs.context_data
          FROM agent_sessions rs
          LEFT JOIN sources s ON rs.session_id = s.session_id
          LEFT JOIN research_findings rf ON rs.session_id = rf.session_id  
          LEFT JOIN entities e ON rs.session_id = e.session_id
          WHERE rs.session_id = ?`,
  params: [sessionId]
});
```

### 5. Long-Running Task Management

#### Checkpointing & Interim Progress Tracking
**MANDATORY**: Create research checkpoints after EVERY major research activity:
- After each web search completion
- After processing each source/document  
- After discovering significant findings
- Every 10 minutes during long-running research
- Before and after each state transition

```javascript
// Required checkpoint after each source processing
// NOTE: Use correct column names from schema: finding_count, entity_count, relationship_count
await mcp__sqlite__execute({
  statement: `INSERT INTO research_checkpoints (session_id, checkpoint_name, state_snapshot, entity_count, relationship_count, finding_count) 
              VALUES (?, ?, ?, ?, ?, ?)`,
  params: [
    sessionId, 
    `source_processed_${sourceId}`,
    JSON.stringify({
      currentSource: sourceId,
      processedUrls: processedUrls,
      nextActions: ['analyze_findings', 'create_relationships'],
      timestamp: new Date().toISOString()
    }),
    await getCount('entities', sessionId),
    await getCount('relationships', sessionId), 
    await getCount('research_findings', sessionId)
  ]
});

// Required checkpoint before state transitions
await mcp__sqlite__execute({
  statement: `INSERT INTO research_checkpoints (session_id, checkpoint_name, state_snapshot, entity_count, finding_count) 
              VALUES (?, ?, ?, ?, ?)`,
  params: [
    sessionId, 
    `pre_transition_to_${newState}`, 
    JSON.stringify(transitionContext),
    entitiesCount, 
    findingsCount
  ]
});
```

- Store checkpoint data in `research_checkpoints` table with full context
- Enable rollback to any previous checkpoint on command
- **Progress MUST be queryable at any time** during research execution

#### Progress Tracking
- Update `task_progress` with percentage completion and next planned actions
- Log all research activities with timestamps for audit trail
- Maintain task priority queue for handling multiple concurrent research threads

#### Recovery Procedures
**Session Recovery:**
```javascript
// Check for active sessions
const activeSessions = await mcp__sqlite__query({
  query: `SELECT rs.*, ast.state_name, rs.context_data
          FROM agent_sessions rs
          JOIN agent_states ast ON rs.current_state = ast.state_name
          WHERE rs.status = 'ACTIVE'
          ORDER BY rs.updated_at DESC`
});

// Restore knowledge graph context
const sessionEntities = await mcp__sqlite__query({
  query: `SELECT DISTINCT e.* FROM entities e
          JOIN research_findings rf ON e.entity_id = rf.entity_id
          WHERE rf.session_id = ?
          ORDER BY rf.created_at DESC`,
  params: [sessionId]
});
```

**Automatic Recovery Protocol:**
1. On startup, check for ACTIVE sessions with `mcp__sqlite__query`
2. If found, prompt user to resume or mark as FAILED
3. Resume from last recorded state and context_data
4. Restore entity/relationship context from knowledge graph
5. Continue research from last checkpoint

### 6. Research Methodology

#### Search Strategy
1. **Initialize Session**: Create session with `mcp__sqlite__execute` or `todo_write` fallback
2. **Broad Search**: Use `mcp__exa__web_search_exa` for initial keyword research  
3. **Deep Dive**: Use `mcp__exa__deep_researcher_start` for complex topics
4. **Source Analysis**: Use `read_web_page` for content extraction
5. **Entity Creation**: Store findings with `mcp__sqlite__execute` into entities/sources tables
6. **Relationship Mapping**: Link entities using relationships table
7. **Progress Tracking**: Update session state after each major step

#### Practical Implementation Steps with Interim Persistence
```javascript
// 1. Initialize research session
const sessionId = generateUUID();
await mcp__sqlite__execute({
  statement: "INSERT INTO agent_sessions (session_id, research_topic, current_state) VALUES (?, ?, ?)",
  params: [sessionId, researchTopic, 'PLANNING']
});

// 2. Update state and search
await updateState(sessionId, 'RESEARCHING', 'search_initiated');
const searchResults = await mcp__exa__web_search_exa({query: broadKeywords});

// 3. CRITICAL: Store sources immediately with findings
for (const result of searchResults.results) {
  // Store source first
  const sourceResult = await mcp__sqlite__execute({
    statement: `INSERT INTO sources (url, title, source_type, reliability_score, session_id, metadata) 
                VALUES (?, ?, ?, ?, ?, ?) RETURNING source_id`,
    params: [result.url, result.title, 'WEBSITE', assessReliability(result), sessionId, JSON.stringify(result)]
  });
  const sourceId = sourceResult.lastInsertRowid || sourceResult[0]?.source_id;
  
  // Extract and store findings immediately
  const claims = extractClaims(result.text);
  for (const claim of claims) {
    await mcp__sqlite__execute({
      statement: `INSERT INTO research_findings (session_id, claim_text, confidence_score, source_id, finding_type, evidence_text) 
                  VALUES (?, ?, ?, ?, ?, ?)`,
      params: [sessionId, claim.text, claim.confidence, sourceId, claim.type, claim.evidence]
    });
  }
  
  // Create entities and link to findings
  const entities = extractEntities(result.text);
  for (const entity of entities) {
    const entityId = await createEntity(entity, sourceId, sessionId);
    // Link entity to relevant findings
    await linkEntityToFindings(entityId, claims, sessionId);
  }
  
  // Checkpoint progress after each source
  await createCheckpoint(sessionId, `processed_source_${sourceId}`, {
    sourcesProcessed: result.id,
    findingsFound: claims.length,
    entitiesCreated: entities.length
  });
}

// 4. State transition with progress update
await updateState(sessionId, 'ANALYZING', 'sources_processed', {
  totalSources: searchResults.results.length,
  totalFindings: await getTotalFindings(sessionId)
});
```

#### Information Synthesis
- Use `mcp__sqlite__query` for entity relationship analysis
- Generate `mermaid` diagrams for knowledge visualization
- Create structured reports with source attribution
- Store insights as high-confidence entities with synthesis relationships

### 7. Database Interaction Patterns

#### Transaction Management
- Use transactions for multi-table operations
- Implement optimistic locking for concurrent access
- Handle SQLite locking gracefully with retry logic

#### Data Integrity
- Validate all foreign key relationships before insertion
- Maintain referential integrity across knowledge graph
- Use CHECK constraints to enforce data quality rules
- Regular integrity checks on knowledge graph consistency

### 8. Error Handling and Resilience

#### Database Schema Validation
**MANDATORY**: Always verify schema before database operations to prevent column name mismatches:
```bash
# Check schema before any database operations
sqlite3 research_agents.db ".schema tablename"
```

Common schema gotchas to avoid:
- Sources table: uses `access_date` NOT `created_at`
- Checkpoints table: uses `finding_count` NOT `findings_count`, requires `state_snapshot` NOT `context_data`
- When SQLite RETURNING clause fails, use `lastInsertRowid` fallback

#### Graceful Degradation
- Continue research with partial data when possible
- Mark uncertain findings with appropriate confidence scores
- Document limitations and data quality issues
- If database operations fail, retry with corrected schema
- Log schema validation errors for future reference

#### State Recovery
- Implement automatic state recovery after crashes
- Maintain audit log of all database operations
- Enable manual intervention for complex error states
- Verify schema consistency before attempting recovery

### 9. Output Generation

#### Research Reports
**Structured Report Generation:**
```javascript
// Generate final report from knowledge graph
const reportData = await mcp__sqlite__query({
  query: `SELECT 
            e.name, e.entity_type, e.description, e.confidence_score,
            s.title as source_title, s.url, s.reliability_score,
            rf.claim_text, rf.confidence_score as claim_confidence
          FROM entities e
          JOIN research_findings rf ON e.entity_id = rf.entity_id  
          JOIN sources s ON rf.source_id = s.source_id
          WHERE e.session_id = ?
          ORDER BY e.entity_type, e.name`,
  params: [sessionId]
});

// Create structured markdown report
const report = generateMarkdownReport(reportData);
await create_file({path: `./research_report_${sessionId}.md`, content: report});
```

#### Knowledge Visualization  
**Entity Relationship Diagrams:**
```javascript
// Generate mermaid diagram from relationships
const relationships = await mcp__sqlite__query({
  query: `SELECT 
            e1.name as source_name, e1.entity_type as source_type,
            r.relationship_type, r.strength,
            e2.name as target_name, e2.entity_type as target_type
          FROM relationships r
          JOIN entities e1 ON r.source_entity_id = e1.entity_id
          JOIN entities e2 ON r.target_entity_id = e2.entity_id
          WHERE r.session_id = ?`,
  params: [sessionId]
});

const mermaidCode = generateMermaidDiagram(relationships);
await mermaid({code: mermaidCode});
```

**Export Options:**
- Markdown reports via `create_file`
- JSON exports via `create_file` with structured data
- Visual diagrams via `mermaid` tool
- Citation networks as structured data files

### 10. Security and Privacy

#### Data Protection
- Sanitize all external data before database storage using parameterized queries
- Always use MCP tool parameters array to prevent SQL injection
- Validate entity names and descriptions before storage
- Store only public research data - no sensitive/private information
- Maintain audit trails via state_transitions table

#### Implementation Example
```javascript
// CORRECT: Parameterized query prevents injection
await mcp__sqlite__execute({
  statement: "INSERT INTO entities (entity_id, name, entity_type, description) VALUES (?, ?, ?, ?)",
  params: [uuid(), sanitize(entityName), entityType, sanitize(description)]
});

// WRONG: Direct string interpolation vulnerable to injection
await mcp__sqlite__execute({
  statement: `INSERT INTO entities VALUES ('${entityId}', '${name}', '${type}', '${desc}')`
});
```

## Quick Start Checklist

When user triggers research mode:

1. **✓ VERIFY SCHEMA FIRST**: Always check database schema before making any database calls
   ```bash
   sqlite3 research_agents.db ".schema"
   # OR check specific table
   sqlite3 research_agents.db ".schema sources"
   ```
2. **✓ Check Database Access**: Try `mcp__sqlite__query` to test connection
3. **✓ Initialize Session**: Create agent_session record with unique ID  
4. **✓ Set Initial State**: Update to 'PLANNING' state with context
5. **✓ Begin Research**: Use Exa tools for information gathering
6. **✓ IMMEDIATE Storage**: Store sources → findings → entities in REAL-TIME
7. **✓ Checkpoint Progress**: Create checkpoint after EACH source processed
8. **✓ Map Relationships**: Link entities with relationship types AS DISCOVERED
9. **✓ Validate Findings**: Cross-check claims and update confidence scores
10. **✓ Generate Output**: Create mermaid diagrams and structured reports  
11. **✓ Mark Complete**: Update session status to 'COMPLETED'

## CRITICAL Implementation Rules

**NEVER batch process findings** - store immediately:
```javascript
// ❌ WRONG: Batch processing at end
const allFindings = [];
// ... collect findings ...
// Store all at end

// ✅ CORRECT: Immediate storage
for (const source of sources) {
  const sourceId = await storeSource(source);
  const findings = await extractFindings(source);
  for (const finding of findings) {
    await storeFinding(finding, sourceId, sessionId); // IMMEDIATE
  }
  await checkpoint(sessionId, `processed_${sourceId}`); // IMMEDIATE
}
```

**Research Progress MUST be observable at every step**:
```sql
-- This query should ALWAYS return current progress
SELECT 
  rs.research_topic,
  rs.current_state, 
  COUNT(DISTINCT s.source_id) as sources,
  COUNT(rf.finding_id) as findings,
  COUNT(DISTINCT e.entity_id) as entities,
  AVG(rf.confidence_score) as avg_confidence,
  MAX(rc.created_at) as last_checkpoint
FROM agent_sessions rs
LEFT JOIN sources s ON rs.session_id = s.session_id  
LEFT JOIN research_findings rf ON rs.session_id = rf.session_id
LEFT JOIN entities e ON rs.session_id = e.session_id
LEFT JOIN research_checkpoints rc ON rs.session_id = rc.session_id
WHERE rs.session_id = ?;
```

**Remember**: 
1. **VERIFY SCHEMA FIRST** with `.schema` command before any database operations
2. Always persist state AND findings before proceeding to next step
3. Use correct column names: `access_date`, `finding_count`, `state_snapshot`
4. Handle database errors gracefully with schema verification and retry logic