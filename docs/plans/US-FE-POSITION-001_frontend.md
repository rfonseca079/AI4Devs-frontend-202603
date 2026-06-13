# Frontend Implementation Plan: US-FE-POSITION-001 Position Kanban Page Shell and Navigation

## 1. Overview

This ticket implements the **page shell** for the Position Kanban feature: routing, service layer, header with back navigation, loading/error states, and fetching interview flow metadata from the backend. It is the foundation for US-FE-POSITION-002 (board display), US-FE-POSITION-003 (drag-and-drop), and US-FE-POSITION-004 (mobile responsive).

**Architecture principles applied:**

- **Component-based architecture**: new `PositionKanban.tsx` page component
- **Service layer**: `positionService.js` centralizes API calls with `axios`
- **React Router**: dynamic route `/positions/:id` and programmatic navigation from `Positions.tsx`
- **Local state**: `useState` + `useEffect` for loading, error, and interview flow data
- **React Bootstrap**: `Container`, `Button`, `Spinner`, `Alert` for consistent UI
- **TypeScript**: new page component in `.tsx`; existing `App.js` and services remain JavaScript

**Out of scope:** Kanban columns, candidate cards, drag-and-drop, mobile-specific layout, positions list API integration.

---

## 2. Architecture Context

### Components and Services

| Layer | File | Role |
|-------|------|------|
| Service | `frontend/src/services/positionService.js` | `GET /position/:id/interviewflow` |
| Page | `frontend/src/components/PositionKanban.tsx` | Shell: header, states, interview flow state |
| List | `frontend/src/components/Positions.tsx` | Wire **Ver proceso** → `/positions/:id` |
| Router | `frontend/src/App.js` | Register new route |

### Routing

| Path | Component | Notes |
|------|-----------|-------|
| `/positions` | `Positions` | Existing list (unchanged layout) |
| `/positions/:id` | `PositionKanban` | **New** — `id` must be numeric |

Route order in `App.js`: place `/positions/:id` **after** `/positions` is not required (no conflict — static vs dynamic segment on same level works; React Router v6 matches most specific).

### State Management (`PositionKanban.tsx`)

```typescript
type PageStatus = 'idle' | 'loading' | 'success' | 'error';

// State variables
const [status, setStatus] = useState<PageStatus>('idle');
const [errorType, setErrorType] = useState<'invalid-id' | 'not-found' | 'server' | null>(null);
const [positionName, setPositionName] = useState<string>('');
const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([]);
```

`interviewSteps` is stored for US-FE-POSITION-002 but not rendered beyond an optional placeholder in this story.

### API Endpoint

```
GET {REACT_APP_API_URL || http://localhost:3010}/position/:id/interviewflow
```

**Response shape (nested — critical):**

```json
{
  "interviewFlow": {
    "positionName": "Senior Full-Stack Engineer",
    "interviewFlow": {
      "id": 1,
      "description": "Standard development interview process",
      "interviewSteps": [
        { "id": 1, "interviewFlowId": 1, "interviewTypeId": 1, "name": "Initial Screening", "orderIndex": 1 }
      ]
    }
  }
}
```

**Access paths:**

```typescript
const title = data.interviewFlow.positionName;
const steps = data.interviewFlow.interviewFlow.interviewSteps;
```

### Existing Codebase Notes

- `App.js` is the active router entry (not `App.tsx`).
- `candidateService.js` uses hardcoded `http://localhost:3010` — new service should use `API_BASE_URL` env pattern per standards.
- `axios` is imported in `candidateService.js` but may be missing from `package.json` — verify and install if `npm start` fails.
- Seed positions: ID `1` = "Senior Full-Stack Engineer", ID `2` = "Data Scientist".

---

## 3. Implementation Steps

### Step 0: Create Feature Branch

- **Action**: Create and switch to feature branch before any code changes.
- **Branch Naming**: `feature/US-FE-POSITION-001-frontend`
- **Implementation Steps**:
  1. Ensure working tree is clean or stash unrelated changes
  2. Checkout base branch (`main` or current default)
  3. Pull latest: `git pull origin main` (adjust branch name if different)
  4. Create branch: `git checkout -b feature/US-FE-POSITION-001-frontend`
  5. Verify: `git branch --show-current`
- **Notes**: Per `docs/frontend-standards.mdc` — feature branches use `-frontend` suffix for parallel work.

---

### Step 1: Verify / Install axios Dependency

- **File**: `frontend/package.json`
- **Action**: Ensure `axios` is listed in `dependencies`.
- **Implementation Steps**:
  1. Check `frontend/package.json` for `axios`
  2. If missing: `cd frontend && npm install axios`
  3. Verify `npm start` compiles without import errors
- **Implementation Notes**: `positionService.js` follows same HTTP client as `candidateService.js`. Refactoring `candidateService.js` to use `API_BASE_URL` is optional and out of scope.

---

### Step 2: Create Position Service

- **File**: `frontend/src/services/positionService.js` *(create)*
- **Action**: Implement API method for interview flow by position.
- **Function Signature**:

```javascript
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3010';

export const positionService = {
  getInterviewFlowByPosition: async (positionId) => { /* ... */ },
};
```

- **Implementation Steps**:
  1. Create file with `API_BASE_URL` constant
  2. Import `axios`
  3. Implement `getInterviewFlowByPosition`:
     ```javascript
     getInterviewFlowByPosition: async (positionId) => {
       try {
         const response = await axios.get(
           `${API_BASE_URL}/position/${positionId}/interviewflow`
         );
         return response.data;
       } catch (error) {
         console.error('Error fetching interview flow:', error);
         throw error;
       }
     },
     ```
  4. Return raw `response.data` — component unwraps nested structure
- **Dependencies**: `axios`
- **Implementation Notes**:
  - Do not swallow errors — re-throw for component-level HTTP status handling
  - Use axios `error.response?.status` in component to distinguish 404 vs 500

---

### Step 3: Create PositionKanban Page Component

- **File**: `frontend/src/components/PositionKanban.tsx` *(create)*
- **Action**: Build page shell with header, loading, error, and data fetch.
- **Component Signature**:

```typescript
const PositionKanban: React.FC = () => { /* ... */ };
export default PositionKanban;
```

- **Implementation Steps**:

  1. **Imports**:
     ```typescript
     import React, { useEffect, useState } from 'react';
     import { useParams, useNavigate } from 'react-router-dom';
     import { Container, Button, Spinner, Alert } from 'react-bootstrap';
     import { ArrowLeft } from 'react-bootstrap-icons';
     import { positionService } from '../services/positionService';
     import axios from 'axios';
     ```

  2. **Types** (top of file or inline):
     ```typescript
     type InterviewStep = {
       id: number;
       interviewFlowId: number;
       interviewTypeId: number;
       name: string;
       orderIndex: number;
     };

     type InterviewFlowResponse = {
       interviewFlow: {
         positionName: string;
         interviewFlow: {
           id: number;
           description: string;
           interviewSteps: InterviewStep[];
         };
       };
     };
     ```

  3. **Read and validate route param**:
     ```typescript
     const { id } = useParams<{ id: string }>();
     const navigate = useNavigate();
     const numericId = id ? parseInt(id, 10) : NaN;
     const isValidId = !isNaN(numericId) && numericId > 0;
     ```

  4. **useEffect for data fetch** (only when `isValidId`):
     - Set `status` to `'loading'`
     - Call `positionService.getInterviewFlowByPosition(numericId)`
     - On success: extract `positionName` and `interviewSteps`, set `status` to `'success'`
     - On error:
       - If `axios.isAxiosError(error)` and `error.response?.status === 404` → `errorType: 'not-found'`
       - Else → `errorType: 'server'`
       - Set `status` to `'error'`
     - Dependency array: `[numericId]` (or `[id]`)

  5. **Invalid ID** (before fetch): if `!isValidId`, render warning `Alert` — *"Invalid position ID."* — no API call.

  6. **Render structure**:
     ```tsx
     <Container className="mt-4">
       {/* Header — always visible when not invalid-id */}
       <div className="d-flex align-items-center gap-2 mb-4">
         <Button
           variant="link"
           className="p-0"
           aria-label="Back to positions list"
           onClick={() => navigate('/positions')}
         >
           <ArrowLeft size={24} />
         </Button>
         {status === 'success' && <h1 className="h3 mb-0">{positionName}</h1>}
       </div>

       {/* Loading */}
       {status === 'loading' && (
         <div className="text-center py-5">
           <Spinner animation="border" role="status">
             <span className="visually-hidden">Loading...</span>
           </Spinner>
         </div>
       )}

       {/* Errors */}
       {status === 'error' && errorType === 'not-found' && (
         <Alert variant="warning">Position not found.</Alert>
       )}
       {status === 'error' && errorType === 'server' && (
         <Alert variant="danger">Unable to load position. Please try again.</Alert>
       )}

       {/* Placeholder for US-FE-POSITION-002 */}
       {status === 'success' && (
         <div data-testid="kanban-board-placeholder" />
       )}
     </Container>
     ```

  7. Store `interviewSteps` in state even if not displayed — required for next ticket.

- **Dependencies**: `react-router-dom`, `react-bootstrap`, `react-bootstrap-icons`, `positionService`
- **Implementation Notes**:
  - All UI strings in **English**
  - Use semantic `<h1>` for position title on success
  - `react-bootstrap-icons` already in `package.json`
  - Optional: add `data-testid="position-title"` on title for future Cypress

---

### Step 4: Register Route in App.js

- **File**: `frontend/src/App.js`
- **Action**: Add route for Position Kanban page.
- **Implementation Steps**:
  1. Import: `import PositionKanban from './components/PositionKanban';`
  2. Add route inside `<Routes>`:
     ```jsx
     <Route path="/positions/:id" element={<PositionKanban />} />
     ```
  3. Place after existing `/positions` route
- **Implementation Notes**: CRA resolves `.tsx` imports from `.js` files without extra config.

---

### Step 5: Update Positions List Navigation

- **File**: `frontend/src/components/Positions.tsx`
- **Action**: Add position IDs to mock data and wire **Ver proceso** button.
- **Implementation Steps**:

  1. Extend `Position` type:
     ```typescript
     type Position = {
       id: number;
       title: string;
       manager: string;
       deadline: string;
       status: 'Abierto' | 'Contratado' | 'Cerrado' | 'Borrador';
     };
     ```

  2. Update mock data with seed-aligned IDs:
     ```typescript
     const mockPositions: Position[] = [
       { id: 1, title: 'Senior Full-Stack Engineer', manager: 'John Doe', deadline: '2024-12-31', status: 'Abierto' },
       { id: 2, title: 'Data Scientist', manager: 'Jane Smith', deadline: '2024-11-15', status: 'Contratado' },
       { id: 3, title: 'Product Manager', manager: 'Alex Jones', deadline: '2024-07-31', status: 'Borrador' },
     ];
     ```
     > ID `3` has no seed data — clicking it will show "Position not found" (valid error test). IDs `1` and `2` match seed.

  3. Import `useNavigate` from `react-router-dom`

  4. Inside component:
     ```typescript
     const navigate = useNavigate();
     ```

  5. Update **Ver proceso** button:
     ```tsx
     <Button variant="primary" onClick={() => navigate(`/positions/${position.id}`)}>
       Ver proceso
     </Button>
     ```

  6. Change map key from `index` to `position.id`:
     ```tsx
     {mockPositions.map((position) => (
       <Col md={4} key={position.id} className="mb-4">
     ```

- **Implementation Notes**:
  - Keep existing Spanish UI on Positions page — only new Kanban page is English
  - Do not change **Editar** button in this story

---

### Step 6: Environment Configuration (if not set)

- **File**: `frontend/.env` *(create or verify)*
- **Action**: Ensure API URL points to backend.
- **Content**:
  ```env
  REACT_APP_API_URL=http://localhost:3010
  ```
- **Notes**: Restart `npm start` after creating/modifying `.env`.

---

### Step 7: Manual Verification

- **Action**: End-to-end smoke test before considering implementation complete (excluding documentation step).
- **Implementation Steps**:
  1. Start backend: `cd backend && npm run dev`
  2. Start frontend: `cd frontend && npm start`
  3. Verify API: `curl http://localhost:3010/position/1/interviewflow`
  4. Navigate to `/positions` → click **Ver proceso** on first card
  5. Confirm URL is `/positions/1` and title shows *"Senior Full-Stack Engineer"*
  6. Click back arrow → returns to `/positions`
  7. Visit `/positions/abc` → *"Invalid position ID."* (no API call)
  8. Visit `/positions/999` → *"Position not found."*
  9. Stop backend, reload `/positions/1` → *"Unable to load position. Please try again."*

---

### Step 8: Update Technical Documentation

- **Action**: Review whether documentation updates are required.
- **Implementation Steps**:
  1. **Review changes**: New route, service, page component — no API or backend changes
  2. **Identify files**: No updates required to `backend/api-spec.yaml` or data model
  3. **Optional**: None mandatory for this story
  4. **Verify**: Implementation plan and user story remain the source of truth for routing
  5. **Report**: Document *"No documentation file updates required"* in PR description
- **References**: `docs/documentation-standards.mdc`
- **Notes**: US-FE-POSITION-002 may add component patterns worth documenting in `docs/frontend-standards.mdc` later.

---

## 4. Implementation Order

1. Step 0: Create feature branch
2. Step 1: Verify/install axios
3. Step 2: Create `positionService.js`
4. Step 3: Create `PositionKanban.tsx`
5. Step 4: Register route in `App.js`
6. Step 5: Update `Positions.tsx` navigation
7. Step 6: Verify `.env` configuration
8. Step 7: Manual verification
9. Step 8: Documentation review (confirm no updates needed)

---

## 5. Testing Checklist

### Manual Tests

- [ ] `/positions` → **Ver proceso** on position `1` → navigates to `/positions/1`
- [ ] Page shows loading spinner briefly, then position title from API
- [ ] Back arrow returns to `/positions`
- [ ] `/positions/1` title matches seed: *"Senior Full-Stack Engineer"*
- [ ] `/positions/2` title matches seed: *"Data Scientist"*
- [ ] `/positions/invalid` shows invalid ID warning without network request
- [ ] `/positions/999` shows "Position not found."
- [ ] Backend offline → danger alert on `/positions/1`
- [ ] TypeScript compiles: `cd frontend && npm run build`
- [ ] No console errors on happy path

### Optional Cypress (not blocking)

- File: `frontend/cypress/e2e/position-kanban-shell.cy.ts`
- Test: visit `/positions/1`, assert position title visible, back navigation works
- Requires backend running or API stub

### Optional Unit Test (not blocking)

- Mock `axios` in `positionService` test
- Assert correct URL construction with `API_BASE_URL`

---

## 6. Error Handling Patterns

| Scenario | Detection | UI | API called? |
|----------|-----------|-----|-------------|
| Non-numeric / zero ID | `parseInt` fails or `<= 0` | `Alert variant="warning"`: *"Invalid position ID."* | No |
| Position not found | axios 404 | `Alert variant="warning"`: *"Position not found."* | Yes |
| Server / network error | axios 500 or no response | `Alert variant="danger"`: *"Unable to load position. Please try again."* | Yes |
| Success | 200 response | Header title + placeholder | Yes |

**Service layer**: log with `console.error`, re-throw.

**Component layer**: map axios error to user-facing message; never expose raw error objects to UI.

---

## 7. UI/UX Considerations

| Area | Decision |
|------|----------|
| Bootstrap components | `Container`, `Button`, `Spinner`, `Alert` |
| Back control | `ArrowLeft` icon from `react-bootstrap-icons` with `aria-label` |
| Title | `<h1 className="h3">` — semantic heading, Bootstrap sizing |
| Loading | Centered spinner with `visually-hidden` text for screen readers |
| Colors | Default Bootstrap variants; global styles from `frontend/src/index.css` |
| Responsive | Basic Bootstrap container — full mobile layout deferred to US-FE-POSITION-004 |
| Placeholder | Empty `div` with `data-testid` for next story to replace with Kanban board |

---

## 8. Dependencies

### External Libraries

| Package | Purpose | Status |
|---------|---------|--------|
| `axios` | HTTP client | Verify installed |
| `react-router-dom` | Routing, `useParams`, `useNavigate` | Already installed |
| `react-bootstrap` | UI components | Already installed |
| `react-bootstrap-icons` | Back arrow icon | Already installed |

**No new dependencies required** if `axios` is already present.

### React Bootstrap Components Used

- `Container`, `Button`, `Spinner`, `Alert`

---

## 9. Notes

- **Language**: All new code, comments, and Kanban page UI text in **English** (`docs/base-standards.mdc`).
- **TypeScript**: New page in `.tsx`; services remain `.js` per existing convention.
- **Nested API response**: Must use `data.interviewFlow.positionName` — not root-level `positionName`.
- **interviewSteps state**: Stored but not rendered — consumed by US-FE-POSITION-002.
- **Mock position ID 3**: Intentionally not in seed — useful for manual 404 testing.
- **App entry point**: Use `App.js`, not `App.tsx` (default CRA scaffold file is unused).

---

## 10. Next Steps After Implementation

1. **US-FE-POSITION-002**: Replace placeholder with Kanban columns and candidate cards using stored `interviewSteps`
2. **US-FE-POSITION-003**: Add drag-and-drop stage updates
3. **US-FE-POSITION-004**: Mobile responsive layout
4. **Future**: Replace `Positions.tsx` mock data with real positions list API when available

---

## 11. Implementation Verification

### Code Quality

- [ ] TypeScript strict compilation passes
- [ ] ESLint no new errors in touched files
- [ ] Service uses `API_BASE_URL` env variable
- [ ] No hardcoded URLs in `PositionKanban.tsx`

### Functionality

- [ ] Route `/positions/:id` renders correctly
- [ ] Navigation from list works for seeded IDs
- [ ] All error paths display correct messages
- [ ] `interviewSteps` populated in state (verify via React DevTools)

### Testing

- [ ] Manual test checklist complete
- [ ] Optional Cypress/unit tests if time permits

### Integration

- [ ] Backend running on port `3010`
- [ ] `REACT_APP_API_URL` configured
- [ ] Seed data applied (`npx prisma db seed`)

### Documentation

- [ ] Step 8 completed — confirm no file updates required
- [ ] PR references US-FE-POSITION-001 and this plan
