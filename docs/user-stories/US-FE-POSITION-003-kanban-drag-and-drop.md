# US-FE-POSITION-003: Drag-and-Drop Stage Update

> **Source:** Local user story file (no Jira ticket linked). Jira update skipped per `enrich-us` rule for local files.

---

## [original]

### User Story

**As a** recruiter,  
**I want** to move a candidate to a different interview stage by dragging their card to another column,  
**So that** I can update the hiring pipeline quickly and intuitively without leaving the Kanban view.

### Description

Implement drag-and-drop on the Position Kanban board. When a candidate card is dropped into a new column, the frontend calls the backend to persist the new interview step and updates the UI accordingly.

The project already includes `react-beautiful-dnd` in `frontend/package.json` — use it unless a strong reason exists to choose an alternative (document if changed).

### Acceptance Criteria

- [ ] Candidate cards can be dragged from one column to another.
- [ ] Dropping a card on a different column triggers a PUT request to update the candidate's stage.
- [ ] On successful update, the card remains in the new column without a full page reload.
- [ ] On API failure, the card returns to its original column (optimistic UI rollback) and an error message is shown.
- [ ] While the update is in progress, the UI prevents duplicate drag operations for the same card (disabled state or loading indicator on the card).
- [ ] The request body includes `applicationId` and `currentInterviewStep` (step id).
- [ ] Drag-and-drop is disabled or gracefully degraded if the browser does not support it.

### Technical Context

#### API Endpoint

| Method | Endpoint | Purpose |
|--------|----------|---------|
| PUT | `/candidates/:id` | Update candidate application stage |

#### Files to Modify

| Action | File |
|--------|------|
| Modify | `PositionKanban.tsx`, `KanbanColumn.tsx`, `CandidateCard.tsx` |
| Modify | `positionService.js` or `candidateService.js` |

### Dependencies

- **Depends on:** US-FE-POSITION-001, US-FE-POSITION-002
- **Blocks:** US-FE-POSITION-004
- **Library:** `react-beautiful-dnd`

---

## [enhanced]

### User Story

**As a** recruiter,  
**I want** to move a candidate to a different interview stage by dragging their card to another column,  
**So that** I can update the hiring pipeline quickly and intuitively without leaving the Kanban view.

### Description

Add **drag-and-drop** to the read-only Kanban board from US-FE-POSITION-002. Dropping a card on a different interview step column persists the change via `PUT /candidates/:id` using an **optimistic UI** pattern: update immediately, rollback on failure.

**In scope:** DnD library integration, API call, optimistic state, error handling, in-progress locking.

**Out of scope:** Mobile-specific DnD layout (US-FE-POSITION-004), new backend endpoints, click-to-move fallback (document as future enhancement if DnD unavailable).

### Acceptance Criteria

#### Dependency Setup

- [ ] Install drag-and-drop library (see Library Choice below):
  ```bash
  cd frontend
  npm install react-beautiful-dnd
  npm install --save-dev @types/react-beautiful-dnd
  ```
- [ ] Install `axios` if not already in `package.json`:
  ```bash
  npm install axios
  ```

> **Correction:** `react-beautiful-dnd` is listed in `docs/frontend-standards.mdc` but is **not** currently in `frontend/package.json`. Installation is required for this story.

#### Drag-and-Drop Behavior

- [ ] Board wrapped in `<DragDropContext onDragEnd={handleDragEnd}>`.
- [ ] Each interview step column wrapped in `<Droppable droppableId={`column-${step.id}`}>`.
- [ ] Each candidate card wrapped in `<Draggable draggableId={`application-${applicationId}`} index={index}>`.
- [ ] **Unassigned** column (from US-FE-POSITION-002) is **read-only** — not a valid drop target; cards can be dragged *out of* it but not *into* it via a droppable (or disable dragging from unassigned — document: allow drag out only).
- [ ] Dropping outside a valid droppable cancels the move (library default — no API call).
- [ ] Dropping in the **same column at the same index** → no API call.
- [ ] Dropping in a **different column** → optimistic move + API call.
- [ ] Reordering within the same column (different index, same step) → update UI only, **no API call** (stage unchanged).

#### API Integration

- [ ] On cross-column drop, call:
  ```
  PUT {API_BASE_URL}/candidates/{candidateId}
  Body: { applicationId, currentInterviewStep }
  ```
- [ ] URL param `candidateId` = candidate `id` from GET candidates response.
- [ ] Body `applicationId` = application `applicationId` (string or number accepted by backend).
- [ ] Body `currentInterviewStep` = destination column step `id` (not step name).
- [ ] After success, update candidate's `currentInterviewStep` **string** in local state to destination step `name` (keeps grouping consistent with US-FE-POSITION-002).

#### Optimistic UI and Error Handling

- [ ] **Before API:** snapshot current `candidates` state; apply optimistic move to new column.
- [ ] **On success (200):** keep optimistic state; clear any drag error alert.
- [ ] **On failure (400/404/500/network):** restore snapshot (rollback); show dismissible `Alert variant="danger"`: *"Failed to update candidate stage. Please try again."*
- [ ] **While in flight:** track `updatingApplicationId`; disable dragging for that card (`isDragDisabled={true}`) and show small `Spinner` on the card.
- [ ] **Global lock (optional):** disable entire `DragDropContext` while any update is in progress — choose one approach and apply consistently.

#### Accessibility and Degradation

- [ ] Drag handles: entire card is draggable (no separate handle required for this story).
- [ ] If JavaScript disabled / DnD unsupported: board remains read-only (US-FE-POSITION-002 behavior) — no additional fallback required in this story.

### Library Choice

| Library | Status | Notes |
|---------|--------|-------|
| **`react-beautiful-dnd@13.1.1`** | **Recommended** | Matches `docs/frontend-standards.mdc` |
| `@hello-pangea/dnd` | Acceptable fallback | Drop-in fork; better React 18 StrictMode support if issues arise |

**React 18 StrictMode note:** `frontend/src/index.tsx` uses `<React.StrictMode>`. In development, `react-beautiful-dnd` may log warnings or behave inconsistently due to double-mounting. This does not block the story — verify drag works in production build (`npm run build && npx serve -s build`) if dev issues occur.

### API Contract

#### Request

```
PUT {API_BASE_URL}/candidates/:id
Content-Type: application/json
```

| Field | Location | Type | Example | Description |
|-------|----------|------|---------|-------------|
| `id` | path | integer | `3` | Candidate ID |
| `applicationId` | body | string/number | `"4"` | Application ID |
| `currentInterviewStep` | body | string/number | `"1"` | Target interview step ID |

**Example — move Carlos García to "Manager Interview" (step id 3):**

```bash
curl -X PUT http://localhost:3010/candidates/3 \
  -H "Content-Type: application/json" \
  -d '{"applicationId": "4", "currentInterviewStep": "3"}'
```

#### Responses

| Status | Body | Frontend action |
|--------|------|-----------------|
| 200 | `{ message, data: { id, positionId, candidateId, currentInterviewStep, ... } }` | Keep optimistic state |
| 400 | `{ message, error }` or `{ error }` | Rollback + danger alert |
| 404 | `{ message: "Application not found", error }` | Rollback + danger alert |
| 500 | `{ message, error }` | Rollback + danger alert |

> **Backend quirk:** Service throws `'Application not found'` but controller checks `'Error: Application not found'` — 404 may arrive as 400. Frontend should treat **both 400 and 404** as failed updates with the same user message.

### DnD ID Conventions

| Element | ID format | Example |
|---------|-----------|---------|
| Droppable (column) | `column-{stepId}` | `column-2` |
| Draggable (card) | `application-{applicationId}` | `application-4` |

**Rules:**
- IDs must be **unique strings** across the board.
- Use `applicationId` for draggable (not candidate `id`) to avoid collisions if same candidate applied to multiple positions in future.
- `index` in `Draggable` = position within column array (required by library).

### State Management Pattern

Keep **`candidates`** as source of truth in `PositionKanban.tsx`. Derive columns via `useMemo(() => buildKanbanColumns(steps, candidates), [steps, candidates])` from US-FE-POSITION-002.

Additional state:

```typescript
const [candidates, setCandidates] = useState<CandidateInPosition[]>([]);
const [updatingApplicationId, setUpdatingApplicationId] = useState<number | null>(null);
const [dragError, setDragError] = useState<string | null>(null);
```

### `handleDragEnd` Implementation

```typescript
import { DropResult } from 'react-beautiful-dnd';

const handleDragEnd = async (result: DropResult) => {
  const { source, destination, draggableId } = result;

  // Cancelled or dropped outside
  if (!destination) return;

  // Same column, same position
  if (
    source.droppableId === destination.droppableId &&
    source.index === destination.index
  ) return;

  const sourceStepId = parseInt(source.droppableId.replace('column-', ''), 10);
  const destStepId = parseInt(destination.droppableId.replace('column-', ''), 10);
  const applicationId = parseInt(draggableId.replace('application-', ''), 10);

  const candidate = candidates.find((c) => c.applicationId === applicationId);
  if (!candidate) return;

  // Same stage, reorder only — no API
  if (sourceStepId === destStepId) {
    reorderWithinColumn(source, destination, applicationId);
    return;
  }

  const destStep = steps.find((s) => s.id === destStepId);
  if (!destStep) return;

  const previousCandidates = [...candidates];

  // Optimistic update
  setDragError(null);
  setCandidates((prev) =>
    prev.map((c) =>
      c.applicationId === applicationId
        ? { ...c, currentInterviewStep: destStep.name }
        : c
    )
  );
  setUpdatingApplicationId(applicationId);

  try {
    await candidateService.updateCandidateStage(
      candidate.id,
      candidate.applicationId,
      destStepId
    );
  } catch (error) {
    setCandidates(previousCandidates);
    setDragError('Failed to update candidate stage. Please try again.');
    console.error('Stage update failed:', error);
  } finally {
    setUpdatingApplicationId(null);
  }
};
```

### Service Layer

Add to **`frontend/src/services/candidateService.js`** (preferred — endpoint is under `/candidates`):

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

Refactor existing hardcoded URLs in `candidateService.js` to use `API_BASE_URL` while touching the file (optional but recommended).

### Component Changes

#### `PositionKanban.tsx`

- Import `DragDropContext` from `react-beautiful-dnd`.
- Wrap board in `<DragDropContext onDragEnd={handleDragEnd}>`.
- Render `{dragError && <Alert dismissible onClose={() => setDragError(null)}>...</Alert>}` above board.
- Pass `updatingApplicationId` to columns/cards.

#### `KanbanColumn.tsx`

```tsx
import { Droppable } from 'react-beautiful-dnd';

<Droppable droppableId={`column-${step.id}`}>
  {(provided, snapshot) => (
    <div
      ref={provided.innerRef}
      {...provided.droppableProps}
      className={snapshot.isDraggingOver ? 'column-drag-over' : ''}
    >
      {candidates.map((candidate, index) => (
        <CandidateCard
          key={candidate.applicationId}
          candidate={candidate}
          index={index}
          interviewStepId={step.id}
          isUpdating={updatingApplicationId === candidate.applicationId}
        />
      ))}
      {provided.placeholder}
    </div>
  )}
</Droppable>
```

#### `CandidateCard.tsx`

```tsx
import { Draggable } from 'react-beautiful-dnd';

<Draggable
  draggableId={`application-${candidate.applicationId}`}
  index={index}
  isDragDisabled={isUpdating}
>
  {(provided, snapshot) => (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      {...provided.dragHandleProps}
      style={{ ...provided.draggableProps.style, opacity: snapshot.isDragging ? 0.8 : 1 }}
    >
      {/* existing card content */}
      {isUpdating && <Spinner size="sm" />}
    </div>
  )}
</Draggable>
```

Add CSS for `.column-drag-over` in component styles or `index.css` (e.g., light background highlight).

### Files to Create / Modify

| Action | File | Details |
|--------|------|---------|
| **Modify** | `frontend/package.json` | Add `react-beautiful-dnd`, `@types/react-beautiful-dnd`, `axios` if missing |
| **Modify** | `frontend/src/components/PositionKanban.tsx` | `DragDropContext`, `handleDragEnd`, error alert, updating state |
| **Modify** | `frontend/src/components/KanbanColumn.tsx` | `Droppable` wrapper, drag-over styling |
| **Modify** | `frontend/src/components/CandidateCard.tsx` | `Draggable` wrapper, `isUpdating` prop |
| **Modify** | `frontend/src/services/candidateService.js` | Add `updateCandidateStage` |
| **Modify** | `frontend/src/index.css` | Optional `.column-drag-over` style |

### Implementation Steps (developer checklist)

1. Branch: `feature/US-FE-POSITION-003-frontend`
2. Install dependencies (`react-beautiful-dnd`, types, `axios`)
3. Add `updateCandidateStage` to `candidateService.js`
4. Implement `handleDragEnd` in `PositionKanban.tsx`
5. Wrap `KanbanColumn` with `Droppable`, `CandidateCard` with `Draggable`
6. Add optimistic update + rollback logic
7. Manual test: drag Carlos García from Initial Screening → Manager Interview
8. Verify via curl or re-fetch that stage persisted
9. Test failure: stop backend mid-drag, confirm rollback

### Manual Test Scenarios

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Drag John Doe from Technical → Manager Interview | Card moves; PUT 200; refresh shows new column |
| 2 | Drag within Technical column (reorder) | UI reorders; no PUT request |
| 3 | Drop card outside columns | Returns to origin; no PUT |
| 4 | Backend stopped → drag cross-column | Rollback + error alert |
| 5 | Drag while previous update in progress | Second card locked (`isDragDisabled`) |

**Seed reference (position 1):**

| Candidate | applicationId | candidate id | Initial column |
|-----------|---------------|--------------|----------------|
| Carlos García | 4 | 3 | Initial Screening |
| John Doe | 1 | 1 | Technical Interview |
| Jane Smith | 3 | 2 | Technical Interview |

**Verify persistence:**

```bash
curl http://localhost:3010/position/1/candidates
```

### Testing

| Type | Scope | Notes |
|------|-------|-------|
| Manual | All scenarios above | Primary verification |
| Network tab | PUT payload | Confirm `currentInterviewStep` is step **id**, not name |
| Optional Cypress | API-level test | `cy.request('PUT', ...)` without simulating drag |
| Optional unit | `handleDragEnd` logic | Extract pure function for cross-column detection |

**Cypress API test example (no drag simulation):**

```typescript
it('updates candidate stage via API', () => {
  cy.request({
    method: 'PUT',
    url: `${Cypress.env('API_URL')}/candidates/3`,
    body: { applicationId: '4', currentInterviewStep: '3' },
  }).then((response) => {
    expect(response.status).to.eq(200);
    expect(response.body.data.currentInterviewStep).to.eq(3);
  });
});
```

### Documentation Updates

No backend changes. No documentation file updates required.

### Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Language | English for UI messages, code, comments |
| UX | Rollback must be instant on failure — no stale card in wrong column |
| Performance | One API call per cross-column drop; no board-wide refetch |
| Concurrency | Prevent duplicate PUTs for same card via `isDragDisabled` |
| Security | No new auth; same CORS as existing API calls |

### Definition of Done

- [ ] All acceptance criteria met
- [ ] Dependencies installed and listed in `package.json`
- [ ] Cross-column drag persists via API and survives page refresh
- [ ] Failed updates rollback correctly
- [ ] US-FE-POSITION-001/002 functionality unchanged (header, columns, scores)
- [ ] TypeScript compiles without errors
- [ ] No unhandled promise rejections in `handleDragEnd`

### Dependencies

| Relationship | Story / System |
|--------------|----------------|
| Depends on | US-FE-POSITION-001 (page shell), US-FE-POSITION-002 (board, components, `buildKanbanColumns`, candidate metadata) |
| Blocks | US-FE-POSITION-004 (mobile DnD touch behavior) |
| Requires | `PUT /candidates/:id` on port `3010` |
| Requires | `react-beautiful-dnd@13.1.1` (install required) |

### Open Questions / Assumptions

1. **`react-beautiful-dnd` not in `package.json`** — original story was incorrect; install is mandatory.
2. **Same-column reorder** does not change backend stage — only visual order changes until refresh (acceptable; order is not persisted).
3. **Unassigned column** — candidates can be dragged out to valid columns; column itself has no droppable (or is not rendered as droppable).
4. **Backend 404 vs 400** for missing application — frontend handles both identically.
5. **`@hello-pangea/dnd`** — use only if `react-beautiful-dnd` blocks development due to StrictMode; document swap in PR description.
