# US-FE-POSITION-001: Position Kanban Page Shell and Navigation

> **Source:** Local user story file (no Jira ticket linked). Jira update skipped per `enrich-us` rule for local files.

---

## [original]

### User Story

**As a** recruiter,  
**I want** to open a dedicated page for a specific position with a clear title and a way to go back to the positions list,  
**So that** I can manage candidates in context without losing my place in the application.

### Description

Create the internal page content for the **Position** view (`/positions/:id`). This page will host the Kanban board for managing candidates through the hiring process.

The global layout (top menu, footer) already exists. This story covers only the **page shell**: routing, service scaffolding, header area, loading/error states, and navigation back to the positions list.

Visual reference: `frontend/img/ejemplo1.avif`

### Acceptance Criteria

- [ ] A new route `/positions/:id` renders the Position Kanban page component.
- [ ] The page reads `positionId` from the URL route parameter.
- [ ] The positions list (`Positions.tsx`) navigates to `/positions/:id` when the user clicks **Ver proceso** on a position card.
- [ ] The page header displays the position title fetched from the API (`positionName`).
- [ ] A back arrow/button to the left of the title navigates to `/positions`.
- [ ] While data is loading, a loading indicator is shown.
- [ ] If the position is not found or the API fails, an error message is displayed using React Bootstrap (`Alert` or equivalent).
- [ ] A `positionService.js` (or extension of an existing service) is created in `frontend/src/services/` with methods to call the backend APIs.
- [ ] API base URL uses `process.env.REACT_APP_API_URL` with fallback to `http://localhost:3010`.

### Technical Context

#### API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/position/:id/interviewflow` | Returns `positionName` and `interviewFlow.interviewSteps` |

#### Files to Create / Modify

| Action | File |
|--------|------|
| Create | `frontend/src/components/PositionKanban.tsx` |
| Create | `frontend/src/services/positionService.js` |
| Modify | `frontend/src/App.js` — add route `/positions/:id` |
| Modify | `frontend/src/components/Positions.tsx` — wire **Ver proceso** button |

### Definition of Done

- Route and navigation work end-to-end from positions list to position detail and back.
- Position title is loaded from the API and displayed in the header.
- Service layer follows project conventions (`frontend-standards.mdc`).

### Dependencies

- **Blocks:** US-FE-POSITION-002, US-FE-POSITION-003, US-FE-POSITION-004
- **Backend:** `GET /position/:id/interviewflow` on port `3010`.

---

## [enhanced]

### User Story

**As a** recruiter,  
**I want** to open a dedicated page for a specific position with a clear title and a way to go back to the positions list,  
**So that** I can manage candidates in context without losing my place in the application.

### Description

Implement the **page shell** for the Position Kanban view at route `/positions/:id`. This is the entry point for the full Kanban feature (US-FE-POSITION-002 through 004). Only internal page content is in scope — global layout (menu, footer) is assumed to exist.

**Out of scope for this story:** Kanban columns, candidate cards, drag-and-drop, mobile layout (covered by subsequent stories).

**Visual reference:** `frontend/img/ejemplo1.avif` (header area only for this story).

### Acceptance Criteria

#### Routing and Navigation

- [ ] Route `/positions/:id` is registered in `frontend/src/App.js` and renders `PositionKanban`.
- [ ] `positionId` is read from URL via `useParams()` and validated as a numeric ID before calling the API.
- [ ] Invalid `positionId` (non-numeric) shows an error state without calling the API.
- [ ] `Positions.tsx` **Ver proceso** button navigates to `/positions/{id}` using `useNavigate()`.
- [ ] Mock positions in `Positions.tsx` include an `id` field (use seeded IDs `1`, `2` for manual testing until a positions list API exists).
- [ ] Back control (arrow/button) to the left of the title navigates to `/positions` with `aria-label="Back to positions list"`.

#### Header and Data Loading

- [ ] Header displays `positionName` from API response (see Response Shape below).
- [ ] Loading state shows React Bootstrap `Spinner` centered in the content area while fetching.
- [ ] On success, header title is rendered as `<h1>` or `<h2>` with Bootstrap typography.
- [ ] On 404: show `Alert variant="warning"` with message *"Position not found."*
- [ ] On network/500 error: show `Alert variant="danger"` with message *"Unable to load position. Please try again."*
- [ ] Interview flow data (`interviewSteps`) is fetched and stored in component state for use by US-FE-POSITION-002 (board can render a placeholder `<div>` below the header in this story).

#### Service Layer

- [ ] Create `frontend/src/services/positionService.js` exporting:

```javascript
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3010';

export const positionService = {
  getInterviewFlowByPosition: async (positionId) => { /* ... */ }
};
```

- [ ] Service uses `axios.get` with try/catch; errors are re-thrown for the component to handle.
- [ ] Service returns parsed `response.data` — component is responsible for unwrapping nested fields.

#### Code Quality

- [ ] `PositionKanban.tsx` is a functional component with TypeScript (`.tsx`).
- [ ] State managed with `useState` + `useEffect` (no global state library).
- [ ] All new UI strings, code, and comments in **English** (per `docs/base-standards.mdc`).
- [ ] No new npm dependencies.

### API Contract

#### Request

```
GET {API_BASE_URL}/position/:id/interviewflow
```

| Param | Type | Example | Notes |
|-------|------|---------|-------|
| `id` | integer (path) | `1` | Position ID from URL |

#### Response Shape (actual backend — important)

The controller wraps the service result under a top-level `interviewFlow` key:

```json
{
  "interviewFlow": {
    "positionName": "Senior Full-Stack Engineer",
    "interviewFlow": {
      "id": 1,
      "description": "Standard development interview process",
      "interviewSteps": [
        {
          "id": 1,
          "interviewFlowId": 1,
          "interviewTypeId": 1,
          "name": "Initial Screening",
          "orderIndex": 1
        }
      ]
    }
  }
}
```

**Frontend access path for title:**

```typescript
const title = data.interviewFlow.positionName;
const steps = data.interviewFlow.interviewFlow.interviewSteps;
```

#### Error Responses

| HTTP Status | When | Frontend behavior |
|-------------|------|-------------------|
| 404 | Position not found | Warning alert |
| 500 | Server error | Danger alert + console.error |
| Network error | Backend unreachable | Danger alert |

### TypeScript Types (suggested)

Create in `PositionKanban.tsx` or a shared types file:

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

### Files to Create / Modify

| Action | File | Details |
|--------|------|---------|
| **Create** | `frontend/src/components/PositionKanban.tsx` | Page shell: header, loading/error, state for interview flow |
| **Create** | `frontend/src/services/positionService.js` | `getInterviewFlowByPosition(positionId)` |
| **Modify** | `frontend/src/App.js` | Add `<Route path="/positions/:id" element={<PositionKanban />} />` |
| **Modify** | `frontend/src/components/Positions.tsx` | Add `id` to mock data; wire **Ver proceso** with `useNavigate('/positions/${id}')` |

### Component Structure

```
PositionKanban.tsx
├── useParams() → positionId
├── useEffect → positionService.getInterviewFlowByPosition(id)
├── State: loading | error | positionName | interviewSteps
├── Header
│   ├── Button (back arrow) → navigate('/positions')
│   └── Title (positionName)
├── Loading → Spinner
├── Error → Alert
└── Placeholder area for Kanban board (US-FE-POSITION-002)
    └── Pass interviewSteps as prop or keep in shared state
```

### Implementation Steps (developer checklist)

1. Create feature branch: `feature/US-FE-POSITION-001-frontend`
2. Create `positionService.js` with `API_BASE_URL` constant
3. Create `PositionKanban.tsx` with types, hooks, header, states
4. Register route in `App.js`
5. Update `Positions.tsx` mock data with `id` and navigation
6. Manual test: navigate `/positions/1` with backend + seed running
7. Verify back navigation to `/positions`

### Testing

| Type | Scope | Notes |
|------|-------|-------|
| Manual | Route, header, loading, 404, back nav | Use seeded position ID `1` |
| Optional Cypress | `cy.visit('/positions/1')` + assert title visible | Add to `frontend/cypress/e2e/` when board exists |
| Unit | `positionService` mock axios | Optional; not blocking for this story |

**Manual test prerequisites:**

```bash
# Terminal 1 — backend
cd backend && npm run dev

# Terminal 2 — frontend
cd frontend && npm start

# Verify API
curl http://localhost:3010/position/1/interviewflow
```

### Documentation Updates

No API or data model changes. No documentation file updates required for this story.

### Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Language | English only for all new code, UI text, and comments |
| Accessibility | Back button has `aria-label`; title uses semantic heading |
| Performance | Single API call on mount; no redundant fetches on re-render |
| Security | No sensitive data stored; validate numeric ID before request |
| Styling | React Bootstrap (`Container`, `Button`, `Spinner`, `Alert`); colors from `frontend/src/index.css` |

### Definition of Done

- [ ] All acceptance criteria checked
- [ ] End-to-end flow: Positions list → Position page → Back to list
- [ ] `positionName` displayed from live API
- [ ] `interviewSteps` available in component state for next story
- [ ] TypeScript compiles without errors
- [ ] No new ESLint errors in modified files

### Dependencies

| Relationship | Story / System |
|--------------|----------------|
| Blocks | US-FE-POSITION-002, US-FE-POSITION-003, US-FE-POSITION-004 |
| Requires | Backend `GET /position/:id/interviewflow` on port `3010` |
| Requires | Seeded DB with at least one position (`backend/prisma/seed.ts`) |

### Open Questions / Assumptions

1. **Positions list has no API yet** — mock data must include hardcoded IDs matching seed data for navigation to work.
2. **Button label "Ver proceso"** remains in Spanish on the existing Positions page; new Position Kanban page UI is in English per project standards.
3. **Nested API response** — frontend must use `data.interviewFlow.positionName`, not a root-level `positionName` (differs from initial prompt example).
