# Frontend Implementation Plan: US-FE-POSITION-002 Kanban Board — Columns and Candidate Cards

## 1. Overview

This ticket extends the Position Kanban page (US-FE-POSITION-001) with a **read-only Kanban board**: interview-step columns, candidate cards grouped by stage, empty states, score formatting, and an unassigned fallback column. It prepares DOM structure for drag-and-drop in US-FE-POSITION-003 without installing DnD libraries yet.

**Architecture principles applied:**

- **Component decomposition**: `KanbanColumn.tsx`, `CandidateCard.tsx` extracted from page orchestrator
- **Service layer**: extend `positionService.js` with `getCandidatesByPosition`
- **Pure functions**: `buildKanbanColumns()` and `formatAverageScore()` for testable logic
- **Local state + memoization**: `useState` for candidates; `useMemo` for grouped columns
- **Parallel data fetching**: `Promise.all` for interview flow + candidates in one effect
- **React Bootstrap**: `Card`, `Badge`, `Alert` for board UI

**Prerequisite:** US-FE-POSITION-001 must be implemented first (`PositionKanban.tsx`, `positionService.js`, route `/positions/:id`).

**Out of scope:** Drag-and-drop (US-FE-POSITION-003), mobile vertical layout (US-FE-POSITION-004), routing/header changes.

---

## 2. Architecture Context

### Component Tree (after this ticket)

```
PositionKanban.tsx
├── Header (US-001 — unchanged)
├── Page-level Alert (position not found / invalid id — US-001)
├── Board-level Alert (candidates fetch failed — this ticket)
├── Loading Spinner (until BOTH fetches complete)
└── Kanban Board (d-flex flex-row gap-3 overflow-auto)
    ├── KanbanColumn × N (one per interview step)
    │   └── CandidateCard × M
    └── KanbanColumn "Unassigned" (only if unassigned.length > 0)
        └── CandidateCard × K (warning styling)
```

### Files Involved

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/src/services/positionService.js` | Modify | Add `getCandidatesByPosition` |
| `frontend/src/components/PositionKanban.tsx` | Modify | Parallel fetch, grouping, board render |
| `frontend/src/components/KanbanColumn.tsx` | **Create** | Column header, badge, cards, empty state |
| `frontend/src/components/CandidateCard.tsx` | **Create** | Name, score, DnD-ready wrapper |
| `frontend/src/utils/kanbanUtils.ts` | **Create** | `buildKanbanColumns`, `formatAverageScore` |
| `frontend/src/types/position.ts` | **Create** | Shared TypeScript types |

### State Management (`PositionKanban.tsx`)

Refactor US-001 state to support dual fetch and board-specific errors:

```typescript
type PageStatus = 'idle' | 'loading' | 'success' | 'error';
type BoardStatus = 'idle' | 'loading' | 'success' | 'error';

// Page (US-001 + extended)
const [pageStatus, setPageStatus] = useState<PageStatus>('idle');
const [pageErrorType, setPageErrorType] = useState<'invalid-id' | 'not-found' | 'server' | null>(null);
const [positionName, setPositionName] = useState('');
const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([]);

// Board (US-002)
const [boardStatus, setBoardStatus] = useState<BoardStatus>('idle');
const [candidates, setCandidates] = useState<CandidateInPosition[]>([]);

// Derived (useMemo)
const { columns, unassigned } = useMemo(
  () => buildKanbanColumns(interviewSteps, candidates),
  [interviewSteps, candidates]
);
```

**Loading rule:** Show centered `Spinner` in board area while `pageStatus === 'loading' || boardStatus === 'loading'`. Header renders only after page succeeds (position name visible); board spinner appears below header if page loaded first (unlikely with `Promise.all` — both finish together).

**Recommended approach:** Single `Promise.all` sets both datasets atomically — one unified `loading | success | error` for the whole page, with **separate error channels**:
- Page error (404 invalid position) → blocks entire content including board
- Board error (candidates 500) → header visible, board area shows danger alert

### API Endpoints

| Method | Endpoint | Used for |
|--------|----------|----------|
| GET | `/position/:id/interviewflow` | Columns (US-001 — reuse, no re-fetch) |
| GET | `/position/:id/candidates` | Candidate cards (**new**) |

**Candidates response (array at root):**

```json
[
  {
    "fullName": "John Doe",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 5,
    "id": 1,
    "applicationId": 1
  }
]
```

### Expected Seed Data (position ID `1`)

| Column | Candidates |
|--------|------------|
| Initial Screening | Carlos García — *No score yet* |
| Technical Interview | John Doe — *Score: 5*, Jane Smith — *Score: 4* |
| Manager Interview | Empty — *No candidates in this stage* |

---

## 3. Implementation Steps

### Step 0: Create Feature Branch

- **Action**: Branch from base containing US-FE-POSITION-001 work.
- **Branch Naming**: `feature/US-FE-POSITION-002-frontend`
- **Implementation Steps**:
  1. Ensure US-FE-POSITION-001 is merged or complete on your working branch
  2. Pull latest: `git pull origin main`
  3. Create branch: `git checkout -b feature/US-FE-POSITION-002-frontend`
  4. Verify: `git branch --show-current`
- **Notes**: If US-001 is on `feature/US-FE-POSITION-001-frontend`, branch from there or merge first.

---

### Step 1: Create Shared Types

- **File**: `frontend/src/types/position.ts` *(create)*
- **Action**: Centralize types used across Kanban components.
- **Content**:

```typescript
export type InterviewStep = {
  id: number;
  interviewFlowId: number;
  interviewTypeId: number;
  name: string;
  orderIndex: number;
};

export type CandidateInPosition = {
  fullName: string;
  currentInterviewStep: string;
  averageScore: number;
  id: number;
  applicationId: number;
};

export type ColumnData = {
  step: InterviewStep;
  candidates: CandidateInPosition[];
};

export type KanbanBoardData = {
  columns: ColumnData[];
  unassigned: CandidateInPosition[];
};
```

- **Implementation Notes**: Remove duplicate types from `PositionKanban.tsx` (US-001) and import from here.

---

### Step 2: Create Kanban Utility Functions

- **File**: `frontend/src/utils/kanbanUtils.ts` *(create)*
- **Action**: Pure functions for grouping and score formatting.

#### `formatAverageScore`

```typescript
export function formatAverageScore(score: number): string {
  if (score === 0) return 'No score yet';
  if (Number.isInteger(score)) return `Score: ${score}`;
  return `Score: ${score.toFixed(1)}`;
}
```

#### `buildKanbanColumns`

```typescript
import { InterviewStep, CandidateInPosition, ColumnData, KanbanBoardData } from '../types/position';

export function buildKanbanColumns(
  steps: InterviewStep[],
  candidates: CandidateInPosition[]
): KanbanBoardData {
  const sortedSteps = [...steps].sort(
    (a, b) => a.orderIndex - b.orderIndex || a.id - b.id
  );

  const stepNames = new Set(sortedSteps.map((s) => s.name));
  const unassigned: CandidateInPosition[] = [];

  const columns: ColumnData[] = sortedSteps.map((step) => ({
    step,
    candidates: candidates.filter(
      (c) => c.currentInterviewStep === step.name
    ),
  }));

  candidates.forEach((c) => {
    if (!stepNames.has(c.currentInterviewStep)) {
      console.warn(
        `Unassigned candidate: ${c.fullName} (step: "${c.currentInterviewStep}")`
      );
      unassigned.push(c);
    }
  });

  return { columns, unassigned };
}
```

- **Implementation Notes**: Export both functions for optional unit tests. Case-sensitive step name matching per backend contract.

---

### Step 3: Extend Position Service

- **File**: `frontend/src/services/positionService.js`
- **Action**: Add candidates endpoint method alongside existing `getInterviewFlowByPosition`.
- **Function Signature**:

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

- **Implementation Notes**: Returns array directly — no unwrapping needed (unlike interviewflow nested response).

---

### Step 4: Create CandidateCard Component

- **File**: `frontend/src/components/CandidateCard.tsx` *(create)*
- **Action**: Read-only card with name, formatted score, DnD-ready attributes.
- **Props**:

```typescript
import { CandidateInPosition } from '../types/position';

type CandidateCardProps = {
  candidate: CandidateInPosition;
  interviewStepId: number;
  variant?: 'default' | 'unassigned';
};
```

- **Implementation Steps**:

  1. Import `Card` from `react-bootstrap`, `formatAverageScore` from utils
  2. Render structure:
     ```tsx
     <Card
       className={`shadow-sm mb-2 ${variant === 'unassigned' ? 'border-warning' : ''}`}
       data-candidate-id={candidate.id}
       data-application-id={candidate.applicationId}
       data-step-id={interviewStepId}
     >
       <Card.Body className="py-2 px-3">
         <Card.Title className="h6 mb-1">{candidate.fullName}</Card.Title>
         <small className={candidate.averageScore === 0 ? 'text-muted' : 'text-secondary'}>
           {formatAverageScore(candidate.averageScore)}
         </small>
       </Card.Body>
     </Card>
     ```
  3. No drag handlers — US-FE-POSITION-003 wraps with `Draggable`
  4. `data-*` attributes support future DnD and testing

- **Dependencies**: `react-bootstrap`, `kanbanUtils`, `types/position`

---

### Step 5: Create KanbanColumn Component

- **File**: `frontend/src/components/KanbanColumn.tsx` *(create)*
- **Action**: Column with header, count badge, card list, empty state.
- **Props**:

```typescript
type KanbanColumnProps = {
  step: InterviewStep;
  candidates: CandidateInPosition[];
  titleOverride?: string; // for "Unassigned" column
  variant?: 'default' | 'unassigned';
};
```

- **Implementation Steps**:

  1. Import `Card`, `Badge` from `react-bootstrap`, `CandidateCard`
  2. Column wrapper:
     ```tsx
     <Card
       className="kanban-column flex-shrink-0"
       style={{ minWidth: 280 }}
       data-step-id={step.id}
     >
       <Card.Header className="d-flex justify-content-between align-items-center py-2">
         <h3 className="h6 mb-0">{titleOverride ?? step.name}</h3>
         <Badge bg={variant === 'unassigned' ? 'warning' : 'secondary'} text={variant === 'unassigned' ? 'dark' : undefined}>
           {candidates.length}
         </Badge>
       </Card.Header>
       <Card.Body
         className="kanban-column-body p-2"
         style={{ minHeight: 80 }}
         data-droppable-id={`column-${step.id}`}
       >
         {candidates.length === 0 ? (
           <div
             className="text-muted text-center border border-dashed rounded p-3"
             style={{ borderStyle: 'dashed' }}
           >
             No candidates in this stage
           </div>
         ) : (
           candidates.map((candidate) => (
             <CandidateCard
               key={candidate.applicationId}
               candidate={candidate}
               interviewStepId={step.id}
               variant={variant}
             />
           ))
         )}
       </Card.Body>
     </Card>
     ```
  3. Semantic heading `h3.h6` for accessibility
  4. `data-droppable-id` matches US-FE-POSITION-003 convention (`column-{stepId}`)

- **Implementation Notes**: For unassigned column, pass synthetic step `{ id: -1, name: 'Unassigned', ... }` or use `titleOverride="Unassigned"` with `variant="unassigned"`.

---

### Step 6: Refactor PositionKanban — Fetch and Render Board

- **File**: `frontend/src/components/PositionKanban.tsx`
- **Action**: Consolidate parallel fetch, add board rendering, replace placeholder.

#### 6a. Refactor data fetching

Replace single interview-flow fetch with parallel fetch:

```typescript
useEffect(() => {
  if (!isValidId) return;

  const fetchData = async () => {
    setPageStatus('loading');
    setBoardStatus('loading');
    setPageErrorType(null);

    try {
      const [flowData, candidatesData] = await Promise.all([
        positionService.getInterviewFlowByPosition(numericId),
        positionService.getCandidatesByPosition(numericId),
      ]);

      const response = flowData as InterviewFlowResponse;
      setPositionName(response.interviewFlow.positionName);
      setInterviewSteps(response.interviewFlow.interviewFlow.interviewSteps);
      setCandidates(candidatesData as CandidateInPosition[]);
      setPageStatus('success');
      setBoardStatus('success');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          setPageErrorType('not-found');
          setPageStatus('error');
        } else if (error.config?.url?.includes('/candidates')) {
          // Page data may have succeeded — handle partial failure
          setBoardStatus('error');
          setPageStatus('success'); // keep header if flow succeeded
        } else {
          setPageErrorType('server');
          setPageStatus('error');
        }
      } else {
        setPageErrorType('server');
        setPageStatus('error');
      }
      setBoardStatus('error');
    }
  };

  fetchData();
}, [numericId, isValidId]);
```

**Simpler alternative (recommended):** If either request fails, treat entire page as error except distinguish 404 (position) vs general failure. For **partial failure** (flow OK, candidates fail), use separate try/catch:

```typescript
try {
  const flowData = await positionService.getInterviewFlowByPosition(numericId);
  // set flow state, pageStatus = success
  try {
    const candidatesData = await positionService.getCandidatesByPosition(numericId);
    setCandidates(candidatesData);
    setBoardStatus('success');
  } catch {
    setBoardStatus('error');
  }
} catch (error) {
  // page error handling (404/500)
}
```

#### 6b. Add useMemo for grouping

```typescript
const { columns, unassigned } = useMemo(
  () => buildKanbanColumns(interviewSteps, candidates),
  [interviewSteps, candidates]
);
```

#### 6c. Replace placeholder with board JSX

```tsx
{pageStatus === 'success' && boardStatus === 'loading' && <Spinner ... />}
{pageStatus === 'success' && boardStatus === 'error' && (
  <Alert variant="danger">Unable to load candidates. Please try again.</Alert>
)}
{pageStatus === 'success' && boardStatus === 'success' && (
  <div className="kanban-board d-flex flex-row gap-3 overflow-auto pb-3" data-testid="kanban-board">
    {columns.map(({ step, candidates: colCandidates }) => (
      <KanbanColumn key={step.id} step={step} candidates={colCandidates} />
    ))}
    {unassigned.length > 0 && (
      <KanbanColumn
        key="unassigned"
        step={{ id: -1, interviewFlowId: 0, interviewTypeId: 0, name: 'Unassigned', orderIndex: 999 }}
        candidates={unassigned}
        titleOverride="Unassigned"
        variant="unassigned"
      />
    )}
  </div>
)}
```

- **Implementation Notes**:
  - Remove `data-testid="kanban-board-placeholder"` from US-001
  - Header remains visible when `boardStatus === 'error'`
  - Empty candidates `[]` still renders all columns with empty states

---

### Step 7: Manual Verification

- **Implementation Steps**:
  1. Backend + seed running; visit `/positions/1`
  2. Verify 3 columns: Initial Screening, Technical Interview, Manager Interview
  3. Carlos García in Initial Screening — *No score yet*
  4. John Doe + Jane Smith in Technical Interview
  5. Manager Interview shows empty state
  6. Stop backend, reload — appropriate error (page or board alert)
  7. `npm run build` — TypeScript passes

---

### Step 8: Optional Cypress E2E Test

- **File**: `frontend/cypress/e2e/position-kanban-board.cy.ts` *(create — optional)*
- **Action**: Assert board renders with seed data.
- **Content**:

```typescript
describe('Position Kanban Board', () => {
  beforeEach(() => {
    cy.visit('/positions/1');
  });

  it('displays interview step columns', () => {
    cy.get('[data-testid="kanban-board"]').should('be.visible');
    cy.contains('Initial Screening').should('be.visible');
    cy.contains('Technical Interview').should('be.visible');
    cy.contains('Manager Interview').should('be.visible');
  });

  it('displays candidates in correct columns', () => {
    cy.contains('John Doe').should('be.visible');
    cy.contains('Carlos García').should('be.visible');
    cy.contains('Score: 5').should('be.visible');
    cy.contains('No score yet').should('be.visible');
  });
});
```

- **Notes**: Requires Cypress configured in project; not blocking if Cypress not set up.

---

### Step 9: Update Technical Documentation

- **Action**: Review documentation impact.
- **Implementation Steps**:
  1. **Review changes**: New components, utils, service method — no backend/API changes
  2. **Identify files**: Optional update to `docs/frontend-standards.mdc` project structure section listing `KanbanColumn`, `CandidateCard`, `kanbanUtils.ts`
  3. **Decision**: **No mandatory documentation updates** — user story confirms none required
  4. **Optional enhancement**: Add component tree to `docs/frontend-standards.mdc` under Project Structure if team wants living docs
  5. **Report in PR**: "No API or backend doc updates; optional frontend structure note"
- **References**: `docs/documentation-standards.mdc`

---

## 4. Implementation Order

1. Step 0: Create feature branch
2. Step 1: Create `types/position.ts`
3. Step 2: Create `utils/kanbanUtils.ts`
4. Step 3: Extend `positionService.js`
5. Step 4: Create `CandidateCard.tsx`
6. Step 5: Create `KanbanColumn.tsx`
7. Step 6: Refactor `PositionKanban.tsx` (fetch + board)
8. Step 7: Manual verification
9. Step 8: Optional Cypress test
10. Step 9: Documentation review

---

## 5. Testing Checklist

### Manual Tests

- [ ] `/positions/1` shows 3 columns ordered by `orderIndex`
- [ ] Carlos García in Initial Screening with *No score yet*
- [ ] John Doe shows *Score: 5* in Technical Interview
- [ ] Jane Smith shows *Score: 4* in Technical Interview
- [ ] Manager Interview shows *No candidates in this stage*
- [ ] Column badges show correct counts (1, 2, 0)
- [ ] Horizontal scroll appears when viewport narrower than 3×280px columns
- [ ] Header + back navigation still work (US-001 regression)
- [ ] `/positions/999` — page error, no board (US-001 regression)
- [ ] Candidates API failure — header visible, board danger alert
- [ ] Empty position with no candidates — all columns empty (test if seed allows)
- [ ] `npm run build` succeeds

### Optional Automated

- [ ] Cypress `position-kanban-board.cy.ts` passes
- [ ] Unit tests for `buildKanbanColumns` and `formatAverageScore`

---

## 6. Error Handling Patterns

| Scenario | Scope | UI | Header visible? |
|----------|-------|-----|-----------------|
| Invalid position ID | Page | Warning: *Invalid position ID.* | No |
| Position 404 | Page | Warning: *Position not found.* | No |
| Interview flow 500 | Page | Danger: *Unable to load position.* | No |
| Candidates 500/network | Board | Danger: *Unable to load candidates. Please try again.* | **Yes** |
| Empty candidates `[]` | Board | All columns with empty states | Yes |
| Unmatched step name | Board | Unassigned column + `console.warn` | Yes |

**Service layer:** log and re-throw — no user messages in service.

**Component layer:** map errors to English user strings; never show raw API errors.

---

## 7. UI/UX Considerations

| Area | Decision |
|------|----------|
| Layout | Horizontal flex row, `overflow-auto`, columns `minWidth: 280px` |
| Empty column | Dashed border, muted centered text |
| Score zero | *No score yet* in muted text — not numeric zero |
| Unassigned | Warning border on cards, warning badge on column |
| Headings | Column titles as `h3.h6` for screen reader hierarchy |
| Visual reference | `frontend/img/ejemplo1.avif` |
| Responsive | Basic horizontal scroll only — full mobile stack in US-FE-POSITION-004 |
| DnD prep | `data-step-id`, `data-candidate-id`, `data-droppable-id` attributes |

---

## 8. Dependencies

### External Libraries

| Package | Purpose | New? |
|---------|---------|------|
| `axios` | HTTP | No (from US-001) |
| `react-bootstrap` | Card, Badge, Alert | No |
| `react-router-dom` | Routing | No |

**No new npm packages** for this ticket.

### React Bootstrap Components

- `Card`, `Card.Header`, `Card.Body`, `Card.Title`
- `Badge`, `Alert`, `Spinner`

---

## 9. Notes

- **Prerequisite US-001**: If not implemented, complete `docs/plans/US-FE-POSITION-001_frontend.md` first.
- **Language**: English for all new UI strings, code, comments.
- **Step matching**: By step **name** string from API; US-003 will use step **id** for PUT.
- **Duplicate orderIndex**: Seed has steps 2 and 3 both at `orderIndex: 2` — secondary sort by `id`.
- **No react-beautiful-dnd**: Do not install — US-FE-POSITION-003 adds DnD.
- **Partial API failure**: Prefer showing header + board error when only candidates fail.
- **TypeScript/JavaScript split**: Components and utils in TS; service remains JS.

---

## 10. Next Steps After Implementation

1. **US-FE-POSITION-003**: Wrap `KanbanColumn`/`CandidateCard` with `Droppable`/`Draggable`; add `updateCandidateStage` API call
2. **US-FE-POSITION-004**: Responsive vertical layout on mobile (`flex-column flex-md-row`)
3. **Optional**: Unit tests for `kanbanUtils.ts`
4. **Optional**: Extract `formatAverageScore` tests for edge cases (4.5, 0, 5)

---

## 11. Implementation Verification

### Code Quality

- [ ] Types centralized in `types/position.ts`
- [ ] Grouping logic in pure functions (not inline in component)
- [ ] Stable React keys: `step.id`, `applicationId`
- [ ] No ESLint/TypeScript errors

### Functionality

- [ ] Board matches seed data for position `1`
- [ ] Score formatting rules applied
- [ ] Unassigned column appears only when needed
- [ ] US-001 header/navigation unchanged

### Testing

- [ ] Manual checklist complete
- [ ] Optional Cypress/unit tests if implemented

### Integration

- [ ] `GET /position/1/candidates` returns expected array
- [ ] Both APIs on port `3010`

### Documentation

- [ ] Step 9 completed — no mandatory updates
- [ ] PR references US-FE-POSITION-002 and this plan
