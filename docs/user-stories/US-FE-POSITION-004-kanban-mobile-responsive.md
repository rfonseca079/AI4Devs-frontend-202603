# US-FE-POSITION-004: Mobile-Responsive Kanban Layout

> **Source:** Local user story file (no Jira ticket linked). Jira update skipped per `enrich-us` rule for local files.

---

## [original]

### User Story

**As a** recruiter using a mobile device,  
**I want** the Position Kanban board to display interview phases vertically at full width,  
**So that** I can review and manage candidates on the go without horizontal scrolling or broken layouts.

### Description

Adapt the Position Kanban page for mobile viewports. On small screens, columns stack vertically and occupy the full available width. Candidate cards remain readable and drag-and-drop remains usable where supported.

### Acceptance Criteria

- [ ] On viewports below Bootstrap `md` (~768px), Kanban columns stack vertically.
- [ ] Each column occupies 100% width on mobile.
- [ ] Column headers and candidate cards remain readable.
- [ ] Page header remains usable on mobile.
- [ ] Drag-and-drop works on touch devices or a documented fallback is provided.
- [ ] Desktop layout unchanged from US-FE-POSITION-002/003.
- [ ] No horizontal page overflow on mobile.
- [ ] Spacing consistent with React Bootstrap responsive utilities.

### Files to Modify

| Action | File |
|--------|------|
| Modify | `PositionKanban.tsx`, `KanbanColumn.tsx`, `index.css` |

### Dependencies

- **Depends on:** US-FE-POSITION-001, US-FE-POSITION-002, US-FE-POSITION-003

---

## [enhanced]

### User Story

**As a** recruiter using a mobile device,  
**I want** the Position Kanban board to display interview phases vertically at full width,  
**So that** I can review and manage candidates on the go without horizontal scrolling or broken layouts.

### Description

Make the Position Kanban page **responsive** across viewport sizes. This story is **CSS/layout only** — it adapts the board, columns, cards, and header built in US-FE-POSITION-001 through 003 without changing API contracts or business logic.

**Original product requirement (from `prompts_RFM.md`):** *"Si es posible, debe mostrarse adecuadamente en móvil (las fases en vertical ocupando todo el ancho)"*

**In scope:** Responsive board layout, header adjustments, touch-friendly card sizing, touch drag-and-drop support.

**Out of scope:** New features, backend changes, tablet-specific custom breakpoints beyond Bootstrap defaults.

**Visual reference:** `frontend/img/ejemplo1.avif` (desktop); mobile = vertical full-width columns.

### Acceptance Criteria

#### Layout — Mobile (`< 768px`, Bootstrap below `md`)

- [ ] Kanban board container uses **vertical stack** (`flex-column`): one column per row, top to bottom, ordered by `orderIndex` (same order as desktop).
- [ ] Each `KanbanColumn` occupies **100% width** of the content area (`w-100`).
- [ ] **No horizontal scrolling** on the page or board — only vertical scroll.
- [ ] Page content uses `Container` with mobile padding (`px-3` or equivalent).
- [ ] Column `Card` spans full width; internal cards stack vertically within each column.
- [ ] Empty columns still show empty state at full width.

#### Layout — Desktop (`≥ 768px`, Bootstrap `md` and up)

- [ ] Kanban board remains **horizontal** with side-by-side columns (US-FE-POSITION-002 behavior).
- [ ] Horizontal scroll on board container when columns exceed viewport (`overflow-x: auto`) — unchanged from desktop spec.
- [ ] Column `minWidth: 280px` and `flexShrink: 0` preserved on desktop.
- [ ] **No regression** to drag-and-drop (US-FE-POSITION-003) on desktop.

#### Header (US-FE-POSITION-001)

- [ ] Header row: `d-flex align-items-center gap-2 flex-wrap`.
- [ ] Back button remains visible and tappable (min **44×44px** touch target).
- [ ] Position title wraps to multiple lines on narrow screens — **no overflow hidden** that clips the title.
- [ ] Title font scales down on mobile if needed (`fs-4` mobile, `fs-3` desktop).

#### Candidate Cards

- [ ] Full name and score always visible — use `word-break: break-word` for long names; no single-line ellipsis on critical fields.
- [ ] Card minimum height **44px** for touch accessibility (WCAG 2.5.5 target size).
- [ ] Adequate padding inside cards on mobile (`p-3` minimum).

#### Touch Drag-and-Drop

- [ ] Cross-column drag works on touch devices (phone/tablet emulation or real device).
- [ ] If `react-beautiful-dnd` fails on touch, migrate to **`@hello-pangea/dnd`** (drop-in replacement — same API, change imports only). See Touch DnD Strategy below.
- [ ] While dragging on touch, dragged card remains visible with reduced opacity (existing US-003 behavior).
- [ ] Drop zones (columns) have minimum height on mobile when empty (`min-height: 80px`) so drops are easier to target.

#### Quality Gates

- [ ] Verified at viewports: **375×667** (iPhone SE), **390×844** (iPhone 14), **768×1024** (iPad portrait), **1280×720** (desktop).
- [ ] No layout shift after data load (columns don't jump width).
- [ ] `index.html` already has `<meta name="viewport" content="width=device-width, initial-scale=1" />` — no change required.

### Responsive Strategy (recommended)

**Primary approach: Bootstrap utility classes + minimal CSS** — no `window.matchMedia` JavaScript unless CSS proves insufficient.

| Viewport | Board container classes | Column width |
|----------|-------------------------|--------------|
| `< md` (<768px) | `d-flex flex-column gap-3 w-100` | `w-100` |
| `≥ md` (≥768px) | `d-flex flex-md-row gap-3 overflow-auto pb-3` | `style={{ minWidth: 280, flexShrink: 0 }}` |

### UI Layout Diagrams

**Desktop (≥768px) — unchanged:**

```
┌──────────────────────────────────────────────────┐
│ ← Back   Senior Full-Stack Engineer              │
├──────────────────────────────────────────────────┤
│ [Initial] [Technical] [Manager]  → horizontal    │
└──────────────────────────────────────────────────┘
```

**Mobile (<768px) — this story:**

```
┌─────────────────────────┐
│ ← Back                  │
│ Senior Full-Stack       │
│ Engineer                │
├─────────────────────────┤
│ ┌─────────────────────┐ │
│ │ Initial Screening [1]│ │
│ │ Carlos García        │ │
│ └─────────────────────┘ │
│ ┌─────────────────────┐ │
│ │ Technical Interview  │ │
│ │ [2]                  │ │
│ │ John Doe  Score: 5   │ │
│ │ Jane Smith Score: 4  │ │
│ └─────────────────────┘ │
│ ┌─────────────────────┐ │
│ │ Manager Interview [0]│ │
│ │ No candidates...     │ │
│ └─────────────────────┘ │
└─────────────────────────┘
        ↓ vertical scroll
```

### Implementation Details

#### `PositionKanban.tsx` — board container

Replace fixed horizontal-only classes with responsive utilities:

```tsx
<div
  className="kanban-board d-flex flex-column flex-md-row gap-3 w-100 pb-3"
  style={{ overflowX: undefined }} // desktop overflow handled via CSS
>
  {columns.map(/* KanbanColumn */)}
  {unassigned.length > 0 && /* Unassigned column — same responsive rules */}
</div>
```

#### `index.css` — Kanban responsive styles

```css
/* Kanban board — desktop horizontal scroll */
@media (min-width: 768px) {
  .kanban-board {
    overflow-x: auto;
    flex-wrap: nowrap;
  }
}

/* Kanban board — mobile: no horizontal overflow */
@media (max-width: 767.98px) {
  .kanban-board {
    overflow-x: hidden;
  }

  .kanban-column {
    width: 100%;
    max-width: 100%;
  }

  .kanban-column .droppable-area {
    min-height: 80px;
  }
}

/* Prevent page-level horizontal scroll on position page */
.position-kanban-page {
  overflow-x: hidden;
  max-width: 100vw;
}
```

Wrap page content in `position-kanban-page` class on the outer `Container`.

#### `KanbanColumn.tsx`

```tsx
<Card className="kanban-column w-100 mb-0" style={columnStyle}>
  {/* columnStyle: desktop only → { minWidth: 280, flexShrink: 0 } */}
  <Card.Header className="d-flex justify-content-between align-items-center">
    <h3 className="h6 mb-0">{step.name}</h3>
    <Badge bg="secondary">{candidates.length}</Badge>
  </Card.Header>
  <Card.Body className="droppable-area p-2 p-md-3">
    {/* Droppable + cards */}
  </Card.Body>
</Card>
```

Use `useMediaQuery` hook **only if** conditional inline styles are needed:

```typescript
// Optional: frontend/src/hooks/useMediaQuery.ts
const isDesktop = useMediaQuery('(min-width: 768px)');
const columnStyle = isDesktop ? { minWidth: 280, flexShrink: 0 } : undefined;
```

Prefer pure CSS over this hook when possible.

#### `CandidateCard.tsx` — touch targets

```tsx
<div
  className="candidate-card p-3 mb-2"
  style={{ minHeight: 44, wordBreak: 'break-word' }}
  {...provided.draggableProps}
  {...provided.dragHandleProps}
>
```

#### Header — mobile-friendly

```tsx
<Container className="position-kanban-page mt-4 px-3">
  <div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
    <Button
      variant="link"
      className="p-2"
      style={{ minWidth: 44, minHeight: 44 }}
      aria-label="Back to positions list"
      onClick={() => navigate('/positions')}
    >
      ←
    </Button>
    <h1 className="fs-4 fs-md-3 mb-0 flex-grow-1">{positionName}</h1>
  </div>
  {/* board */}
</Container>
```

### Touch DnD Strategy

`react-beautiful-dnd` has **limited native touch support**. For reliable mobile drag-and-drop:

| Option | Action | When |
|--------|--------|------|
| **A (recommended)** | Replace imports with `@hello-pangea/dnd` | Touch drag fails during mobile testing |
| **B** | Keep `react-beautiful-dnd` | Touch works in your target devices |

**Migration (if needed) — same API, change imports only:**

```bash
npm uninstall react-beautiful-dnd @types/react-beautiful-dnd
npm install @hello-pangea/dnd
```

```typescript
// Before
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';

// After
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
```

Update types: `DropResult` import from `@hello-pangea/dnd`.

**If touch DnD remains broken after Option A:** document in PR that mobile is read-only for DnD and create follow-up ticket — do **not** block responsive layout delivery.

### Files to Create / Modify

| Action | File | Details |
|--------|------|---------|
| **Modify** | `frontend/src/components/PositionKanban.tsx` | Responsive board container, header classes, `position-kanban-page` wrapper |
| **Modify** | `frontend/src/components/KanbanColumn.tsx` | `w-100`, responsive padding, `droppable-area`, conditional desktop `minWidth` |
| **Modify** | `frontend/src/components/CandidateCard.tsx` | Touch target min-height, `word-break` |
| **Modify** | `frontend/src/index.css` | `.kanban-board`, `.kanban-column`, `.position-kanban-page` media queries |
| **Create (optional)** | `frontend/src/hooks/useMediaQuery.ts` | Only if CSS-only approach insufficient |
| **Modify (conditional)** | DnD import paths | Switch to `@hello-pangea/dnd` if touch fails |
| **Modify (optional)** | `frontend/package.json` | Add `@hello-pangea/dnd` if migrating |

### Implementation Steps (developer checklist)

1. Branch: `feature/US-FE-POSITION-004-frontend`
2. Add responsive CSS to `index.css` (`.kanban-board`, media queries)
3. Update `PositionKanban.tsx` board container classes (`flex-column flex-md-row`)
4. Update `KanbanColumn.tsx` for full-width mobile + desktop `minWidth`
5. Update header layout for mobile wrap and touch target on back button
6. Update `CandidateCard.tsx` min-height and word-break
7. Test at 375px, 768px, 1280px in DevTools
8. Test touch drag on mobile emulation (Chrome → Toggle device toolbar → touch simulation)
9. If touch DnD fails → migrate to `@hello-pangea/dnd`
10. Verify desktop DnD and horizontal scroll still work

### Manual Test Scenarios

| # | Viewport | Check |
|---|----------|-------|
| 1 | 375×667 | Columns stack vertically, full width, no horizontal scroll |
| 2 | 375×667 | Header title wraps; back button tappable |
| 3 | 375×667 | Drag Carlos García to another column (touch simulation) |
| 4 | 768×1024 | Layout switches to horizontal at `md` breakpoint |
| 5 | 1280×720 | Desktop unchanged: horizontal columns, horizontal board scroll |
| 6 | 375×667 | Long candidate name wraps, score visible |
| 7 | 1280×720 | Cross-column drag still persists to API (US-003 regression) |

**DevTools shortcut:** Chrome → F12 → Ctrl+Shift+M → select iPhone SE / iPad / Responsive.

### Testing

| Type | Scope | Pass criteria |
|------|-------|---------------|
| Manual | Viewports above | No horizontal page overflow on mobile |
| Manual | DnD regression desktop | PUT still fires on cross-column drop |
| Manual | Touch emulation | Drag initiates without long-press browser conflicts |
| Optional Cypress | Viewport layout | Columns count visible; no overflow |

**Optional Cypress viewport test:**

```typescript
// frontend/cypress/e2e/position-kanban-responsive.cy.ts
describe('Position Kanban — responsive', () => {
  beforeEach(() => {
    cy.visit('/positions/1');
  });

  it('stacks columns vertically on mobile', () => {
    cy.viewport(375, 667);
    cy.contains('Initial Screening').should('be.visible');
    cy.contains('Technical Interview').should('be.visible');
    cy.get('.kanban-board').should('have.css', 'flex-direction', 'column');
  });

  it('displays columns horizontally on desktop', () => {
    cy.viewport(1280, 720);
    cy.get('.kanban-board').should('have.css', 'flex-direction', 'row');
  });
});
```

> Requires `.kanban-board` class on the board container for CSS assertions.

### Documentation Updates

No API or data model changes. No documentation file updates required.

If migrating to `@hello-pangea/dnd`, optionally add a one-line note to `docs/frontend-standards.mdc` under UI Framework — out of scope unless team requests.

### Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Language | English for all new CSS comments, class names, UI text |
| Accessibility | Back button and cards meet 44×44px minimum touch target |
| Performance | CSS-only responsive switch — no resize listener unless hook is used |
| Compatibility | Bootstrap 5.3.3 breakpoints; viewport meta already present |
| Maintainability | Responsive rules centralized in `index.css` + Bootstrap utilities |

### Definition of Done

- [ ] All acceptance criteria met at defined viewports
- [ ] Mobile: vertical full-width columns, no horizontal page scroll
- [ ] Desktop: horizontal layout and DnD unchanged
- [ ] Header usable on mobile (back nav + wrapping title)
- [ ] Touch drag tested (or `@hello-pangea/dnd` migration documented)
- [ ] No regression in US-FE-POSITION-001 loading/error states
- [ ] TypeScript compiles; no new ESLint errors

### Dependencies

| Relationship | Story / System |
|--------------|----------------|
| Depends on | US-FE-POSITION-001 (header, page shell) |
| Depends on | US-FE-POSITION-002 (board, columns, cards) |
| Depends on | US-FE-POSITION-003 (DnD — must remain functional after layout changes) |
| Requires | Bootstrap 5.3.3 responsive utilities |
| Optional | `@hello-pangea/dnd` for reliable touch drag |

### Open Questions / Assumptions

1. **Breakpoint** aligns with Bootstrap `md` (768px) — no custom breakpoints unless design requires.
2. **`react-beautiful-dnd` touch** may be unreliable on phones — `@hello-pangea/dnd` migration is acceptable and recommended if testing fails.
3. **Global menu/footer** assumed responsive already — this story only covers Position Kanban inner content.
4. **Same-column reorder on mobile** follows US-FE-POSITION-003 rules (no API call).
5. **iPad landscape (1024px)** uses desktop horizontal layout (`≥ md`) — acceptable per Bootstrap defaults.
