# US-FE-POSITION-002: Kanban Board — Columns and Candidate Cards

> **Source:** Local user story file (no Jira ticket linked). Jira update skipped per `enrich-us` rule for local files.

---

## [original]

### User Story

**As a** recruiter,  
**I want** to see all candidates for a position organized in Kanban columns by interview stage, with each card showing the candidate's name and average score,  
**So that** I can quickly understand the pipeline status for that position.

### Description

Build the Kanban board content inside the Position page. Each column represents an interview step from the hiring process. Each candidate appears as a card in the column matching their current stage.

Visual reference: `frontend/img/ejemplo1.avif`

This story covers **read-only display** of the board. Drag-and-drop is covered in US-FE-POSITION-003.

### Acceptance Criteria

- [ ] The board renders one column per interview step, ordered by `orderIndex`.
- [ ] Each column header displays the step name (e.g., "Initial Screening", "Technical Interview").
- [ ] Candidate cards are placed in the column whose step name matches `currentInterviewStep`.
- [ ] Each candidate card displays:
  - Full name (`fullName`)
  - Average score (`averageScore`), formatted clearly (e.g., "Score: 4" or a star/rating display)
- [ ] Candidates with `averageScore` of `0` are still displayed (no interviews yet).
- [ ] An empty column shows an appropriate empty state (e.g., placeholder text or dashed area).
- [ ] Data is fetched on page load using both required endpoints in parallel or sequence.
- [ ] If a candidate's `currentInterviewStep` does not match any column, the card is shown in a fallback area or the first column with a visual warning (document the chosen behavior in code).
- [ ] Interview steps and candidates are mapped using step `id` and `name` consistently for later drag-and-drop integration.

### Technical Context

#### API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/position/:id/interviewflow` | Interview steps (columns) and position name |
| GET | `/position/:id/candidates` | Candidates and their current stage |

#### Files to Create / Modify

| Action | File |
|--------|------|
| Modify | `frontend/src/components/PositionKanban.tsx` |
| Modify | `frontend/src/services/positionService.js` |
| Create (optional) | `frontend/src/components/CandidateCard.tsx` |
| Create (optional) | `frontend/src/components/KanbanColumn.tsx` |

### Dependencies

- **Depends on:** US-FE-POSITION-001
- **Blocks:** US-FE-POSITION-003, US-FE-POSITION-004

---

## [enhanced]

### User Story

**As a** recruiter,  
**I want** to see all candidates for a position organized in Kanban columns by interview stage, with each card showing the candidate's name and average score,  
**So that** I can quickly understand the pipeline status for that position.

### Description

Extend `PositionKanban.tsx` (created in US-FE-POSITION-001) with a **read-only Kanban board** below the page header. Each column maps to an interview step; each candidate renders as a card in the matching column.

**In scope:** Board layout, column/card components, candidates API integration, data grouping, empty states, score formatting, DnD-ready structure.

**Out of scope:** Drag-and-drop (US-FE-POSITION-003), mobile vertical layout (US-FE-POSITION-004), header/routing (US-FE-POSITION-001).

**Visual reference:** `frontend/img/ejemplo1.avif`

### Acceptance Criteria

#### Data Fetching and State

- [ ] Reuse `interviewSteps` already loaded by US-FE-POSITION-001 — do **not** re-fetch interview flow unless not yet available.
- [ ] Add `getCandidatesByPosition(positionId)` to `positionService.js`.
- [ ] Fetch candidates on mount (can run in parallel with interview flow via `Promise.all` if both are fetched in one effect).
- [ ] Unified loading state: board area shows `Spinner` until **both** interview steps and candidates requests complete.
- [ ] If candidates fetch fails (500/network): show `Alert variant="danger"` with *"Unable to load candidates. Please try again."* below the header; header from US-001 remains visible.
- [ ] Empty candidates array `[]` is valid — render all columns with empty states (not an error).

#### Kanban Columns

- [ ] Render one column per `interviewStep`, sorted by `orderIndex` ascending; ties broken by `id` ascending.
- [ ] Column header shows step `name` (e.g., "Initial Screening").
- [ ] Column shows candidate count badge (e.g., `Badge bg-secondary` with count).
- [ ] Empty column displays dashed border area with text *"No candidates in this stage"*.
- [ ] Board container uses horizontal layout with `overflow-x: auto` when columns exceed viewport width.

#### Candidate Cards

- [ ] Card placed in column where `step.name === candidate.currentInterviewStep` (case-sensitive string match).
- [ ] Card displays:
  - **Full name:** `fullName`
  - **Average score:** formatted per Score Display Rules below
- [ ] Cards with `averageScore === 0` still render (show *"No score yet"* instead of `0`).
- [ ] Each card retains hidden/available metadata for US-FE-POSITION-003:
  - `id` (candidate id)
  - `applicationId`
  - `currentInterviewStep` (step name)
  - `interviewStepId` (resolved step `id` from column)

#### Unmatched Candidates (fallback)

- [ ] If `currentInterviewStep` does not match any column name: render card in a separate **"Unassigned"** column at the end with `Alert variant="warning"` styling on the card.
- [ ] Log `console.warn` with candidate name and unmatched step name.

#### Component Architecture (required, not optional)

- [ ] **`KanbanColumn.tsx`** — receives `step`, `candidates[]`, renders header + card list + empty state.
- [ ] **`CandidateCard.tsx`** — receives candidate props, renders read-only card (no drag handlers yet).
- [ ] **`PositionKanban.tsx`** — orchestrates data grouping and renders board row.
- [ ] Use stable React `key` props: column `key={step.id}`, card `key={applicationId}`.

#### DnD Preparation (for US-FE-POSITION-003)

- [ ] Column DOM structure allows wrapping with `Droppable` (e.g., outer `div` with `data-step-id={step.id}`).
- [ ] Card DOM structure allows wrapping with `Draggable` (e.g., outer `div` with `data-candidate-id={id}`).
- [ ] Do **not** install `react-beautiful-dnd` in this story.

### Score Display Rules

| `averageScore` value | Display |
|----------------------|---------|
| `0` | `"No score yet"` (muted text) |
| Integer (e.g., `4`, `5`) | `"Score: 4"` |
| Decimal (e.g., `4.5`) | `"Score: 4.5"` (one decimal place, `toFixed(1)`) |

Use React Bootstrap `Badge` or `small` muted text — no external rating library.

### API Contracts

#### GET `/position/:id/candidates`

**Request:**

```
GET {API_BASE_URL}/position/:id/candidates
```

**Success (200)** — array at root (not wrapped):

```json
[
  {
    "fullName": "John Doe",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 5,
    "id": 1,
    "applicationId": 1
  },
  {
    "fullName": "Jane Smith",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 4,
    "id": 2,
    "applicationId": 3
  },
  {
    "fullName": "Carlos García",
    "currentInterviewStep": "Initial Screening",
    "averageScore": 0,
    "id": 3,
    "applicationId": 4
  }
]
```

**Errors:**

| Status | Body | UI behavior |
|--------|------|-------------|
| 500 | `{ message, error }` | Danger alert in board area |
| Network | — | Danger alert in board area |

#### GET `/position/:id/interviewflow` (from US-FE-POSITION-001)

Reuse parsed steps:

```typescript
const steps = data.interviewFlow.interviewFlow.interviewSteps;
// Sort: orderIndex ASC, then id ASC
```

### Data Grouping Algorithm

```typescript
type CandidateInPosition = {
  fullName: string;
  currentInterviewStep: string;
  averageScore: number;
  id: number;
  applicationId: number;
};

type ColumnData = {
  step: InterviewStep;
  candidates: CandidateInPosition[];
};

function buildKanbanColumns(
  steps: InterviewStep[],
  candidates: CandidateInPosition[]
): { columns: ColumnData[]; unassigned: CandidateInPosition[] } {
  const sortedSteps = [...steps].sort(
    (a, b) => a.orderIndex - b.orderIndex || a.id - b.id
  );

  const stepNames = new Set(sortedSteps.map((s) => s.name));
  const unassigned: CandidateInPosition[] = [];

  const columns = sortedSteps.map((step) => ({
    step,
    candidates: candidates.filter((c) => {
      if (c.currentInterviewStep === step.name) return true;
      return false;
    }),
  }));

  candidates.forEach((c) => {
    if (!stepNames.has(c.currentInterviewStep)) {
      unassigned.push(c);
    }
  });

  return { columns, unassigned };
}
```

### TypeScript Types (extend from US-FE-POSITION-001)

```typescript
type CandidateInPosition = {
  fullName: string;
  currentInterviewStep: string;
  averageScore: number;
  id: number;
  applicationId: number;
};

type CandidateCardProps = {
  candidate: CandidateInPosition;
  interviewStepId: number;
};

type KanbanColumnProps = {
  step: InterviewStep;
  candidates: CandidateInPosition[];
};
```

### Service Layer Addition

Add to `frontend/src/services/positionService.js`:

```javascript
getCandidatesByPosition: async (positionId) => {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/position/${positionId}/candidates`
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching candidates by position:', error);
    throw error;
  }
},
```

> **Note:** `axios` is already used in `candidateService.js`. If missing from `package.json`, run `npm install axios` in `frontend/`.

### Files to Create / Modify

| Action | File | Details |
|--------|------|---------|
| **Modify** | `frontend/src/components/PositionKanban.tsx` | Add candidates fetch, grouping logic, render board |
| **Modify** | `frontend/src/services/positionService.js` | Add `getCandidatesByPosition` |
| **Create** | `frontend/src/components/KanbanColumn.tsx` | Column header, count badge, cards, empty state |
| **Create** | `frontend/src/components/CandidateCard.tsx` | Name + score display, DnD-ready wrapper |
| **Create (optional)** | `frontend/src/types/position.ts` | Shared types if file grows |

### UI Specification

```
┌─────────────────────────────────────────────────────────────┐
│  ← Back    Senior Full-Stack Engineer                       │  ← US-001 header
├─────────────────────────────────────────────────────────────┤
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐         │
│ │ Initial      │ │ Technical    │ │ Manager      │  →scroll│
│ │ Screening [1]│ │ Interview [2]│ │ Interview [0]│         │
│ ├──────────────┤ ├──────────────┤ ├──────────────┤         │
│ │ Carlos García│ │ John Doe     │ │ No candidates│         │
│ │ No score yet │ │ Score: 5     │ │ in this stage│         │
│ │              │ │ Jane Smith   │ │              │         │
│ │              │ │ Score: 4     │ │              │         │
│ └──────────────┘ └──────────────┘ └──────────────┘         │
└─────────────────────────────────────────────────────────────┘
```

**Bootstrap classes (suggested):**

- Board row: `d-flex flex-row gap-3 overflow-auto pb-3`
- Column: `Card` with `minWidth: 280px`, `flexShrink: 0`
- Card body: `Card` inside column with `shadow-sm mb-2`

Colors from `frontend/src/index.css`; icons optional via `react-bootstrap-icons`.

### Implementation Steps (developer checklist)

1. Branch: `feature/US-FE-POSITION-002-frontend`
2. Add `getCandidatesByPosition` to `positionService.js`
3. Create `CandidateCard.tsx` and `KanbanColumn.tsx`
4. In `PositionKanban.tsx`:
   - Fetch candidates (parallel with flow if consolidating effects)
   - Implement `buildKanbanColumns`
   - Replace placeholder with board UI
5. Manual test at `/positions/1` with seeded DB
6. Verify empty column (Manager Interview) and zero-score candidate (Carlos García)

### Expected Seed Data (position ID `1`)

After `npx prisma db seed`:

| Column | Expected candidates |
|--------|----------------------|
| Initial Screening | Carlos García (score: No score yet) |
| Technical Interview | John Doe (Score: 5), Jane Smith (Score: 4) |
| Manager Interview | Empty |

**Verify APIs:**

```bash
curl http://localhost:3010/position/1/candidates
curl http://localhost:3010/position/1/interviewflow
```

### Testing

| Type | Scope | Pass criteria |
|------|-------|---------------|
| Manual | `/positions/1` | 3 columns, 3 cards in correct columns |
| Manual | `/positions/999` | Header 404 from US-001 (no board) |
| Manual | Backend stopped | Error alert for failed fetch |
| Optional Cypress | `positions-kanban.cy.ts` | Visit `/positions/1`, assert "John Doe" and "Initial Screening" visible |

**Optional Cypress skeleton:**

```typescript
describe('Position Kanban Board', () => {
  it('displays candidates in correct columns', () => {
    cy.visit('/positions/1');
    cy.contains('John Doe').should('be.visible');
    cy.contains('Initial Screening').should('be.visible');
    cy.contains('Technical Interview').should('be.visible');
  });
});
```

### Documentation Updates

No backend or API changes. No documentation file updates required.

### Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Language | English for all new UI strings, code, comments |
| Performance | Single candidates fetch per page load; memoize grouping with `useMemo` |
| Accessibility | Column headers use semantic headings (`h3`/`h4`); cards are readable by screen readers |
| Maintainability | Extract grouping logic to pure function (testable) |
| Dependencies | No new npm packages |

### Definition of Done

- [ ] All acceptance criteria met
- [ ] Board renders with live API data for seeded position `1`
- [ ] `CandidateCard` and `KanbanColumn` components created
- [ ] Grouping logic handles empty, partial, and unmatched data
- [ ] US-FE-POSITION-001 header/navigation still works unchanged
- [ ] TypeScript compiles without errors
- [ ] Component structure ready for drag-and-drop in US-FE-POSITION-003

### Dependencies

| Relationship | Story / System |
|--------------|----------------|
| Depends on | US-FE-POSITION-001 (route, header, interview flow state, `positionService` base) |
| Blocks | US-FE-POSITION-003, US-FE-POSITION-004 |
| Requires | `GET /position/:id/candidates` on port `3010` |
| Requires | Seeded applications for position `1` |

### Open Questions / Assumptions

1. **Step matching is by name string**, not by step id — backend returns `currentInterviewStep` as step name; US-FE-POSITION-003 PUT uses step id.
2. **Duplicate `orderIndex`** in seed (steps 2 and 3 both have `orderIndex: 2`) — sort by `id` as secondary key.
3. **`axios` may be undeclared** in `package.json` but used in services — install if `npm start` fails on import.
4. **Interview flow is not re-documented here** — see US-FE-POSITION-001 enhanced section for nested response shape.
