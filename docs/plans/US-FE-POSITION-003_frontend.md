# Frontend Implementation Plan: US-FE-POSITION-003 Kanban Drag-and-Drop Stage Update

## 1. Overview

This ticket adds **drag-and-drop** to the read-only Kanban board (US-FE-POSITION-002). When a recruiter drops a candidate card on a different interview step column, the frontend persists the change via `PUT /candidates/:id` using **optimistic UI** (update immediately, rollback on failure).

**Architecture principles applied:**

- **Library integration**: `react-beautiful-dnd` wraps existing `KanbanColumn` / `CandidateCard` components
- **Service layer**: `updateCandidateStage` in `candidateService.js` (endpoint lives under `/candidates`)
- **Optimistic state**: `candidates` array remains source of truth; `buildKanbanColumns` re-derives columns
- **Pure helpers**: extract cross-column detection and within-column reorder to `kanbanUtils.ts`
- **Error UX**: dismissible `Alert`, per-card `isDragDisabled` during PUT

**Prerequisites:** US-FE-POSITION-001 and US-FE-POSITION-002 complete (`PositionKanban.tsx`, `KanbanColumn.tsx`, `CandidateCard.tsx`, `positionService.js`, `kanbanUtils.ts`, `types/position.ts`).

**Out of scope:** Mobile touch layout (US-FE-POSITION-004), click-to-move fallback, backend changes.

---

## 2. Architecture Context

### Component Tree (after this ticket)

```
PositionKanban.tsx
├── DragDropContext (onDragEnd)
│   ├── dragError Alert (dismissible)
│   └── Kanban Board
│       ├── KanbanColumn (Droppable: column-{stepId})
│       │   └── CandidateCard (Draggable: application-{applicationId})
│       └── Unassigned column (Droppable with isDropDisabled OR no Droppable — drag-out only)
```

### Files Involved

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/package.json` | Modify | Add `react-beautiful-dnd`, `@types/react-beautiful-dnd` |
| `frontend/src/services/candidateService.js` | Modify | Add `updateCandidateStage`, optional `API_BASE_URL` refactor |
| `frontend/src/utils/kanbanUtils.ts` | Modify | Add `reorderCandidatesInStep`, `parseDndIds` helpers |
| `frontend/src/components/PositionKanban.tsx` | Modify | `DragDropContext`, `handleDragEnd`, drag state |
| `frontend/src/components/KanbanColumn.tsx` | Modify | `Droppable` wrapper, `isDropDisabled` for unassigned |
| `frontend/src/components/CandidateCard.tsx` | Modify | `Draggable` wrapper, `index`, `isUpdating` |
| `frontend/src/index.css` | Modify | `.column-drag-over` highlight |

### State Additions (`PositionKanban.tsx`)

```typescript
const [updatingApplicationId, setUpdatingApplicationId] = useState<number | null>(null);
const [dragError, setDragError] = useState<string | null>(null);

// Existing from US-002:
const [candidates, setCandidates] = useState<CandidateInPosition[]>([]);
const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([]);

const { columns, unassigned } = useMemo(
  () => buildKanbanColumns(interviewSteps, candidates),
  [interviewSteps, candidates]
);
```

**Key design decision:** Columns stay **derived** from flat `candidates` via `buildKanbanColumns`. Cross-column moves update `currentInterviewStep` on the candidate object. Same-column reorders mutate order within the flat `candidates` array (order among same-step entries determines card order in column).

### DnD ID Conventions (must match US-002 `data-*` prep)

| Element | ID format | Example |
|---------|-----------|---------|
| Droppable | `column-{stepId}` | `column-2` |
| Draggable | `application-{applicationId}` | `application-4` |

### API Endpoint

```
PUT {API_BASE_URL}/candidates/:candidateId
Content-Type: application/json

{
  "applicationId": "4",
  "currentInterviewStep": "3"
}
```

- `:candidateId` = candidate `id` (not applicationId)
- `currentInterviewStep` in body = target step **id** (integer as string)
- After success, local state uses step **name** in `candidate.currentInterviewStep`

**Backend quirk:** Missing application may return 400 instead of 404 — treat both as failure with same user message.

---

## 3. Implementation Steps

### Step 0: Create Feature Branch

- **Action**: Branch from code containing US-FE-POSITION-002.
- **Branch Naming**: `feature/US-FE-POSITION-003-frontend`
- **Implementation Steps**:
  1. Ensure US-002 is complete on working branch
  2. Pull latest: `git pull origin main`
  3. Create branch: `git checkout -b feature/US-FE-POSITION-003-frontend`
  4. Verify: `git branch --show-current`

---

### Step 1: Install Dependencies

- **File**: `frontend/package.json`
- **Action**: Add DnD library and ensure HTTP client present.
- **Implementation Steps**:
  ```bash
  cd frontend
  npm install react-beautiful-dnd@13.1.1
  npm install --save-dev @types/react-beautiful-dnd
  npm install axios   # if not already present
  ```
- **Implementation Notes**:
  - Matches `docs/frontend-standards.mdc` (React Beautiful DND 13.1.1)
  - **Fallback:** If StrictMode breaks drag in dev, swap to `@hello-pangea/dnd` (same imports/API) — document in PR
  - Verify `npm run build` after install

---

### Step 2: Add updateCandidateStage to candidateService

- **File**: `frontend/src/services/candidateService.js`
- **Action**: Implement PUT wrapper for stage updates.
- **Function Signature**:

```javascript
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3010';

export const updateCandidateStage = async (candidateId, applicationId, interviewStepId) => {
  try {
    const response = await axios.put(
      `${API_BASE_URL}/candidates/${candidateId}`,
      {
        applicationId: String(applicationId),
        currentInterviewStep: String(interviewStepId),
      }
    );
    return response.data;
  } catch (error) {
    console.error('Error updating candidate stage:', error);
    throw error;
  }
};
```

- **Implementation Steps**:
  1. Add `API_BASE_URL` at top of file (refactor existing hardcoded URLs optionally)
  2. Export `updateCandidateStage` as named export
  3. Keep existing `uploadCV` / `sendCandidateData` unchanged unless refactoring URLs
- **Implementation Notes**: Endpoint semantically belongs in `candidateService.js`, not `positionService.js`.

---

### Step 3: Extend kanbanUtils with DnD Helpers

- **File**: `frontend/src/utils/kanbanUtils.ts`
- **Action**: Add pure functions for drag logic (testable, keeps `handleDragEnd` thin).

#### `parseDndIds`

```typescript
export function parseDndIds(result: {
  draggableId: string;
  source: { droppableId: string };
  destination: { droppableId: string };
}) {
  return {
    applicationId: parseInt(result.draggableId.replace('application-', ''), 10),
    sourceStepId: parseInt(result.source.droppableId.replace('column-', ''), 10),
    destStepId: parseInt(result.destination.droppableId.replace('column-', ''), 10),
  };
}
```

#### `reorderCandidatesInStep`

Reorders flat `candidates` array when dragging within same column (visual only, no API):

```typescript
export function reorderCandidatesInStep(
  candidates: CandidateInPosition[],
  stepName: string,
  sourceIndex: number,
  destIndex: number,
  applicationId: number
): CandidateInPosition[] {
  const stepCandidates = candidates.filter((c) => c.currentInterviewStep === stepName);
  const otherCandidates = candidates.filter((c) => c.currentInterviewStep !== stepName);

  const reordered = [...stepCandidates];
  const [removed] = reordered.splice(sourceIndex, 1);
  reordered.splice(destIndex, 0, removed);

  return [...otherCandidates, ...reordered];
}
```

> **Note:** `buildKanbanColumns` filters in API order — reorder helper must preserve relative order of same-step candidates. Alternative: store explicit `sortOrder` per candidate (out of scope). Simpler approach: rebuild full array by replacing all same-step entries with reordered list while keeping other steps' candidates unchanged (implementation above).

#### `updateCandidateStep`

```typescript
export function updateCandidateStep(
  candidates: CandidateInPosition[],
  applicationId: number,
  newStepName: string
): CandidateInPosition[] {
  return candidates.map((c) =>
    c.applicationId === applicationId
      ? { ...c, currentInterviewStep: newStepName }
      : c
  );
}
```

---

### Step 4: Wrap CandidateCard with Draggable

- **File**: `frontend/src/components/CandidateCard.tsx`
- **Action**: Add `Draggable` wrapper and updating state UI.
- **Updated Props**:

```typescript
type CandidateCardProps = {
  candidate: CandidateInPosition;
  interviewStepId: number;
  index: number;              // NEW — required by Draggable
  isUpdating?: boolean;       // NEW
  isDragDisabled?: boolean;   // NEW — global lock optional
  variant?: 'default' | 'unassigned';
};
```

- **Implementation Steps**:

  1. Import `Draggable` from `react-beautiful-dnd`, `Spinner` from `react-bootstrap`
  2. Wrap existing `Card` content:
     ```tsx
     <Draggable
       draggableId={`application-${candidate.applicationId}`}
       index={index}
       isDragDisabled={isUpdating || isDragDisabled}
     >
       {(provided, snapshot) => (
         <div
           ref={provided.innerRef}
           {...provided.draggableProps}
           {...provided.dragHandleProps}
           style={{
             ...provided.draggableProps.style,
             opacity: snapshot.isDragging ? 0.85 : 1,
           }}
         >
           <Card className="shadow-sm mb-2" /* existing props */>
             <Card.Body>
               {/* existing name + score */}
               {isUpdating && (
                 <Spinner animation="border" size="sm" className="ms-2" role="status" />
               )}
             </Card.Body>
           </Card>
         </div>
       )}
     </Draggable>
     ```
  3. Pass `index` from parent map — **critical** for library correctness

- **Implementation Notes**: Entire card is drag handle (`dragHandleProps` on wrapper). Do not nest interactive elements that capture pointer events.

---

### Step 5: Wrap KanbanColumn with Droppable

- **File**: `frontend/src/components/KanbanColumn.tsx`
- **Action**: Add `Droppable` around card list area.
- **Updated Props**:

```typescript
type KanbanColumnProps = {
  step: InterviewStep;
  candidates: CandidateInPosition[];
  titleOverride?: string;
  variant?: 'default' | 'unassigned';
  isDropDisabled?: boolean;    // NEW — true for Unassigned column
  updatingApplicationId?: number | null;
  isDragDisabled?: boolean;    // NEW — global lock
};
```

- **Implementation Steps**:

  1. Import `Droppable` from `react-beautiful-dnd`
  2. Wrap `Card.Body` content:
     ```tsx
     <Droppable
       droppableId={`column-${step.id}`}
       isDropDisabled={isDropDisabled}
     >
       {(provided, snapshot) => (
         <Card.Body
           ref={provided.innerRef}
           {...provided.droppableProps}
           className={`kanban-column-body p-2 ${snapshot.isDraggingOver ? 'column-drag-over' : ''}`}
           style={{ minHeight: 80 }}
         >
           {candidates.length === 0 && !snapshot.isDraggingOver ? (
             <div className="text-muted text-center border rounded p-3" style={{ borderStyle: 'dashed' }}>
               No candidates in this stage
             </div>
           ) : (
             candidates.map((candidate, index) => (
               <CandidateCard
                 key={candidate.applicationId}
                 candidate={candidate}
                 index={index}
                 interviewStepId={step.id}
                 variant={variant}
                 isUpdating={updatingApplicationId === candidate.applicationId}
                 isDragDisabled={isDragDisabled}
               />
             ))
           )}
           {provided.placeholder}
         </Card.Body>
       )}
     </Droppable>
     ```
  3. **Unassigned column:** pass `isDropDisabled={true}` — cards can be dragged **out** but nothing can be dropped **in**
  4. Remove duplicate empty-state when dragging over (placeholder handles drop target)

- **Implementation Notes**: `droppableId` must match `column-{step.id}` from plan. Unassigned uses `step.id === -1` → `column--1`.

---

### Step 6: Implement handleDragEnd in PositionKanban

- **File**: `frontend/src/components/PositionKanban.tsx`
- **Action**: Add `DragDropContext`, drag state, and async drop handler.

#### 6a. Imports and state

```typescript
import { DragDropContext, DropResult } from 'react-beautiful-dnd';
import { updateCandidateStage } from '../services/candidateService';
import {
  parseDndIds,
  reorderCandidatesInStep,
  updateCandidateStep,
} from '../utils/kanbanUtils';

const [updatingApplicationId, setUpdatingApplicationId] = useState<number | null>(null);
const [dragError, setDragError] = useState<string | null>(null);
```

#### 6b. handleDragEnd

```typescript
const handleDragEnd = (result: DropResult) => {
  const { source, destination, draggableId } = result;

  if (!destination) return;

  if (
    source.droppableId === destination.droppableId &&
    source.index === destination.index
  ) return;

  const { applicationId, sourceStepId, destStepId } = parseDndIds({
    draggableId,
    source,
    destination,
  });

  const candidate = candidates.find((c) => c.applicationId === applicationId);
  if (!candidate) return;

  // Block drop into Unassigned (-1)
  if (destStepId === -1) return;

  const sourceStep = interviewSteps.find((s) => s.id === sourceStepId);
  const destStep = interviewSteps.find((s) => s.id === destStepId);
  if (!destStep) return;

  // Same column — reorder only, no API
  if (sourceStepId === destStepId && sourceStep) {
    setCandidates((prev) =>
      reorderCandidatesInStep(
        prev,
        sourceStep.name,
        source.index,
        destination.index,
        applicationId
      )
    );
    return;
  }

  // Cross-column — optimistic + API
  const previousCandidates = [...candidates];

  setDragError(null);
  setCandidates((prev) =>
    updateCandidateStep(prev, applicationId, destStep.name)
  );
  setUpdatingApplicationId(applicationId);

  updateCandidateStage(candidate.id, candidate.applicationId, destStepId)
    .then(() => {
      setUpdatingApplicationId(null);
    })
    .catch((error) => {
      console.error('Stage update failed:', error);
      setCandidates(previousCandidates);
      setDragError('Failed to update candidate stage. Please try again.');
      setUpdatingApplicationId(null);
    });
};
```

- **Implementation Notes**:
  - Use `.then/.catch` instead of `async` on `handleDragEnd` to avoid unhandled promise warnings
  - Do **not** refetch entire board on success — optimistic state is sufficient
  - Global drag lock: pass `isDragDisabled={updatingApplicationId !== null}` to all cards when any update in flight

#### 6c. Wrap board JSX

```tsx
{dragError && (
  <Alert variant="danger" dismissible onClose={() => setDragError(null)}>
    {dragError}
  </Alert>
)}

<DragDropContext onDragEnd={handleDragEnd}>
  <div className="kanban-board d-flex flex-row gap-3 overflow-auto pb-3" data-testid="kanban-board">
    {columns.map(({ step, candidates: colCandidates }) => (
      <KanbanColumn
        key={step.id}
        step={step}
        candidates={colCandidates}
        updatingApplicationId={updatingApplicationId}
        isDragDisabled={updatingApplicationId !== null}
      />
    ))}
    {unassigned.length > 0 && (
      <KanbanColumn
        key="unassigned"
        step={{ id: -1, interviewFlowId: 0, interviewTypeId: 0, name: 'Unassigned', orderIndex: 999 }}
        candidates={unassigned}
        titleOverride="Unassigned"
        variant="unassigned"
        isDropDisabled={true}
        updatingApplicationId={updatingApplicationId}
        isDragDisabled={updatingApplicationId !== null}
      />
    )}
  </div>
</DragDropContext>
```

---

### Step 7: Add Drag-Over CSS

- **File**: `frontend/src/index.css`
- **Action**: Visual feedback when dragging over column.
- **Content**:

```css
.column-drag-over {
  background-color: rgba(13, 110, 253, 0.08);
  border-radius: 0.375rem;
  transition: background-color 0.15s ease;
}
```

---

### Step 8: Manual Verification

| # | Test | Expected |
|---|------|----------|
| 1 | Drag Carlos (Initial → Manager) | PUT 200; card in Manager; refresh confirms |
| 2 | Drag John (Technical → Manager) | PUT with `currentInterviewStep: "3"` |
| 3 | Reorder within Technical column | UI reorders; **no** PUT in network tab |
| 4 | Drop outside board | Card returns; no PUT |
| 5 | Stop backend; cross-column drag | Rollback + danger alert |
| 6 | Drag during in-flight update | Other cards disabled |
| 7 | Try drop into Unassigned | Rejected (`isDropDisabled`) |
| 8 | Desktop regression | Header, scores, empty states intact |

**Verify persistence:**

```bash
curl -X PUT http://localhost:3010/candidates/3 \
  -H "Content-Type: application/json" \
  -d '{"applicationId": "4", "currentInterviewStep": "3"}'

curl http://localhost:3010/position/1/candidates
```

---

### Step 9: Optional Cypress API Test

- **File**: `frontend/cypress/e2e/position-kanban-dnd.cy.ts` *(optional)*
- **Action**: Test PUT contract without simulating drag (Cypress drag simulation is unreliable with rbd).

```typescript
describe('Candidate stage update API', () => {
  it('updates stage via PUT', () => {
    cy.request({
      method: 'PUT',
      url: 'http://localhost:3010/candidates/3',
      body: { applicationId: '4', currentInterviewStep: '1' },
      failOnStatusCode: false,
    }).then((response) => {
      expect(response.status).to.eq(200);
    });
  });
});
```

---

### Step 10: Update Technical Documentation

- **Action**: Review documentation impact.
- **Implementation Steps**:
  1. **Review changes**: New npm deps, DnD patterns — no backend/API changes
  2. **Optional update**: `docs/frontend-standards.mdc` — confirm `react-beautiful-dnd@13.1.1` listed matches installed version
  3. **If switched to `@hello-pangea/dnd`**: note in PR and optionally update frontend-standards
  4. **Mandatory**: No `backend/api-spec.yaml` changes
  5. **Report in PR**: Dependencies added; DnD integration complete
- **References**: `docs/documentation-standards.mdc`

---

## 4. Implementation Order

1. Step 0: Create feature branch
2. Step 1: Install dependencies
3. Step 2: Add `updateCandidateStage` to `candidateService.js`
4. Step 3: Extend `kanbanUtils.ts` with DnD helpers
5. Step 4: Update `CandidateCard.tsx` with `Draggable`
6. Step 5: Update `KanbanColumn.tsx` with `Droppable`
7. Step 6: Update `PositionKanban.tsx` with `DragDropContext` + `handleDragEnd`
8. Step 7: Add CSS for drag-over state
9. Step 8: Manual verification
10. Step 9: Optional Cypress API test
11. Step 10: Documentation review

---

## 5. Testing Checklist

### Manual

- [ ] Cross-column drag persists after page refresh
- [ ] PUT body uses step **id**, not name
- [ ] Same-column reorder — no PUT
- [ ] Drop cancelled outside — no PUT
- [ ] API failure — instant rollback
- [ ] `updatingApplicationId` locks card during PUT
- [ ] Unassigned column rejects drops (`isDropDisabled`)
- [ ] Drag error alert dismissible
- [ ] US-001 header/back navigation works
- [ ] US-002 board display/scores unchanged
- [ ] `npm run build` passes

### Network Tab Checks

- [ ] PUT URL: `/candidates/{candidateId}` (e.g. `/candidates/3`)
- [ ] Body: `{ applicationId: "4", currentInterviewStep: "3" }`
- [ ] Response 200 with `{ message, data }`

### Optional Automated

- [ ] Cypress PUT test
- [ ] Unit tests for `parseDndIds`, `updateCandidateStep`, `reorderCandidatesInStep`

---

## 6. Error Handling Patterns

| Scenario | Behavior |
|----------|----------|
| Drop outside droppable | Library cancels — no state change |
| Drop same index | Early return — no API |
| Same column reorder | Update `candidates` order — no API |
| Cross-column success | Keep optimistic state |
| PUT 400/404/500/network | Restore `previousCandidates`, show drag error alert |
| Drop on Unassigned | `isDropDisabled` — no state change |
| Invalid dest step id | Early return — no API |

**User message (all PUT failures):** *"Failed to update candidate stage. Please try again."*

**Service:** log + re-throw. **Component:** catch + rollback + alert.

---

## 7. UI/UX Considerations

| Area | Decision |
|------|----------|
| Drag feedback | Opacity 0.85 on dragging card |
| Drop target | `.column-drag-over` light blue background |
| In-flight | Spinner on card + `isDragDisabled` |
| Error | Dismissible danger `Alert` above board |
| Accessibility | Existing card content readable; DnD is pointer-driven (keyboard DnD not in rbd scope) |
| StrictMode | Test in production build if dev drag fails |
| Unassigned | Can drag out to valid columns; cannot drop in |

---

## 8. Dependencies

### New npm Packages

| Package | Version | Purpose |
|---------|---------|---------|
| `react-beautiful-dnd` | 13.1.1 | Drag-and-drop |
| `@types/react-beautiful-dnd` | latest dev | TypeScript types |
| `axios` | latest | HTTP (if missing) |

### React Bootstrap (existing)

- `Alert`, `Spinner`, `Card`

### Alternative

- `@hello-pangea/dnd` — drop-in replacement if StrictMode/touch issues block testing

---

## 9. Notes

- **Prerequisites:** US-001 + US-002 must be implemented first.
- **Language:** English for all new strings, code, comments.
- **Same-column reorder** is visual only — refresh restores API order (acceptable per user story).
- **No board refetch** on successful PUT — optimistic update is sufficient.
- **candidateService vs positionService:** PUT lives in `candidateService.js`.
- **Async handleDragEnd:** Use promise chain, not bare async function.
- **Seed test data:** Carlos (app 4, candidate 3) in Initial Screening — good cross-column test subject.

---

## 10. Next Steps After Implementation

1. **US-FE-POSITION-004**: Mobile vertical layout + touch DnD verification (`@hello-pangea/dnd` if needed)
2. **Optional:** Extract `handleDragEnd` logic to custom hook `useKanbanDragEnd.ts`
3. **Optional:** Unit test coverage for utils

---

## 11. Implementation Verification

### Code Quality

- [ ] DnD IDs consistent across components
- [ ] No `async`/`await` unhandled in `handleDragEnd`
- [ ] TypeScript compiles with `@types/react-beautiful-dnd`
- [ ] Helpers in `kanbanUtils.ts` are pure functions

### Functionality

- [ ] Cross-column drag survives refresh
- [ ] Rollback on failure
- [ ] All manual scenarios pass

### Testing

- [ ] Manual checklist complete
- [ ] Network payload validated

### Integration

- [ ] Backend on port `3010`
- [ ] CORS allows frontend origin

### Documentation

- [ ] Step 10 completed
- [ ] PR lists new dependencies
