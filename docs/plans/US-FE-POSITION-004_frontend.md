# Frontend Implementation Plan: US-FE-POSITION-004 Mobile-Responsive Kanban Layout

## 1. Overview

This ticket makes the Position Kanban page **responsive** across viewport sizes. On mobile (`< 768px`), interview step columns stack **vertically at full width** with vertical scroll only. On desktop (`≥ 768px`), the existing horizontal Kanban layout and drag-and-drop behavior from US-FE-POSITION-002/003 remain unchanged.

**Architecture principles applied:**

- **CSS-first responsive design**: Bootstrap utility classes + media queries in `index.css` — no JavaScript breakpoint logic unless strictly necessary
- **Progressive enhancement**: Layout adapts without changing data fetching, routing, or API contracts
- **Touch accessibility**: 44×44px minimum touch targets on back button and candidate cards
- **DnD compatibility**: Verify touch drag; migrate to `@hello-pangea/dnd` if `react-beautiful-dnd` fails on mobile
- **Zero backend changes**: Pure frontend CSS/component class updates

**Prerequisites:** US-FE-POSITION-001, US-FE-POSITION-002, and US-FE-POSITION-003 complete (full Kanban with DnD).

**Product requirement (from `prompts_RFM.md`):** *"Si es posible, debe mostrarse adecuadamente en móvil (las fases en vertical ocupando todo el ancho)"*

**Out of scope:** New features, API changes, click-to-move fallback, global menu/footer styling.

---

## 2. Architecture Context

### Responsive Layout Model

| Viewport | Breakpoint | Board direction | Column width | Board overflow |
|----------|------------|-----------------|--------------|----------------|
| Mobile | `< 768px` (below Bootstrap `md`) | `flex-column` | `100%` | `overflow-x: hidden` |
| Desktop | `≥ 768px` | `flex-row` | `minWidth: 280px` | `overflow-x: auto` |

### Files Involved

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/src/index.css` | Modify | Media queries for `.kanban-board`, `.kanban-column`, `.position-kanban-page` |
| `frontend/src/components/PositionKanban.tsx` | Modify | Responsive classes on Container, header, board wrapper |
| `frontend/src/components/KanbanColumn.tsx` | Modify | `w-100`, responsive padding, conditional desktop inline styles |
| `frontend/src/components/CandidateCard.tsx` | Modify | Touch targets, `word-break` |
| `frontend/src/hooks/useMediaQuery.ts` | Create (optional) | Only if CSS cannot handle column `minWidth` |
| `frontend/package.json` | Modify (conditional) | `@hello-pangea/dnd` if touch migration needed |
| DnD import files | Modify (conditional) | Swap `react-beautiful-dnd` → `@hello-pangea/dnd` |

### Components Unchanged (logic-wise)

- `positionService.js`, `candidateService.js` — no API changes
- `kanbanUtils.ts`, `types/position.ts` — no logic changes
- `App.js` routing — no changes
- `handleDragEnd` — no logic changes (layout only)

### Viewport Meta

`frontend/public/index.html` already includes:

```html
<meta name="viewport" content="width=device-width, initial-scale=1" />
```

No change required.

---

## 3. Implementation Steps

### Step 0: Create Feature Branch

- **Action**: Branch from code containing US-FE-POSITION-003.
- **Branch Naming**: `feature/US-FE-POSITION-004-frontend`
- **Implementation Steps**:
  1. Ensure US-003 (DnD) is complete
  2. Pull latest: `git pull origin main`
  3. Create branch: `git checkout -b feature/US-FE-POSITION-004-frontend`
  4. Verify: `git branch --show-current`

---

### Step 1: Add Responsive CSS to index.css

- **File**: `frontend/src/index.css`
- **Action**: Centralize Kanban responsive rules with Bootstrap-aligned breakpoint (`768px`).

- **Content to add**:

```css
/* ── Position Kanban page ── */
.position-kanban-page {
  overflow-x: hidden;
  max-width: 100vw;
}

/* ── Kanban board base ── */
.kanban-board {
  width: 100%;
}

/* Desktop: horizontal scroll */
@media (min-width: 768px) {
  .kanban-board {
    flex-direction: row;
    flex-wrap: nowrap;
    overflow-x: auto;
  }

  .kanban-column {
    min-width: 280px;
    flex-shrink: 0;
  }
}

/* Mobile: vertical stack, no horizontal overflow */
@media (max-width: 767.98px) {
  .kanban-board {
    flex-direction: column;
    overflow-x: hidden;
  }

  .kanban-column {
    width: 100%;
    max-width: 100%;
    min-width: unset;
  }

  .kanban-column .droppable-area {
    min-height: 80px;
  }
}

/* Drag-over highlight (from US-003 — ensure still applied) */
.column-drag-over {
  background-color: rgba(13, 110, 253, 0.08);
  border-radius: 0.375rem;
  transition: background-color 0.15s ease;
}
```

- **Implementation Notes**:
  - Use `767.98px` to align with Bootstrap 5 `md` breakpoint
  - Keep DnD drag-over styles in same file for maintainability
  - Avoid `100vw` on nested elements (scrollbar issues) — only on page wrapper

---

### Step 2: Update PositionKanban — Page Wrapper and Header

- **File**: `frontend/src/components/PositionKanban.tsx`
- **Action**: Apply responsive Container, header, and board container classes.

#### 2a. Page wrapper

```tsx
<Container className="position-kanban-page mt-4 px-3">
  {/* header + board */}
</Container>
```

#### 2b. Mobile-friendly header

Replace existing header with:

```tsx
<div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
  <Button
    variant="link"
    className="p-2 d-flex align-items-center justify-content-center"
    style={{ minWidth: 44, minHeight: 44 }}
    aria-label="Back to positions list"
    onClick={() => navigate('/positions')}
  >
    <ArrowLeft size={24} />
  </Button>
  {pageStatus === 'success' && (
    <h1 className="fs-4 fs-md-3 mb-0 flex-grow-1">{positionName}</h1>
  )}
</div>
```

- `flex-wrap` allows title to wrap on narrow screens
- `fs-4 fs-md-3` — smaller title on mobile (Bootstrap 5 responsive font utilities; if `fs-md-3` unavailable in project Bootstrap version, use media query in CSS instead)

> **Bootstrap 5.3 note:** Responsive font-size utilities use `fs-*` at breakpoints via custom CSS if not built-in. Alternative:
> ```tsx
> <h1 className="mb-0 flex-grow-1 position-kanban-title">{positionName}</h1>
> ```
> ```css
> .position-kanban-title { font-size: 1.25rem; }
> @media (min-width: 768px) { .position-kanban-title { font-size: 1.75rem; } }
> ```

#### 2c. Board container

Inside `DragDropContext`, update board div:

```tsx
<div
  className="kanban-board d-flex flex-column flex-md-row gap-3 w-100 pb-3"
  data-testid="kanban-board"
>
  {/* KanbanColumn components */}
</div>
```

- Remove inline `overflow` styles — delegated to CSS media queries
- Remove fixed `flex-row` only classes from US-002/003

- **Implementation Notes**: Loading spinner and error alerts remain above board — no layout change needed.

---

### Step 3: Update KanbanColumn — Responsive Column Card

- **File**: `frontend/src/components/KanbanColumn.tsx`
- **Action**: Full-width mobile columns; desktop min-width via CSS class.

#### 3a. Column Card classes

```tsx
<Card className="kanban-column w-100 mb-0 shadow-sm">
```

Remove inline `style={{ minWidth: 280, flexShrink: 0 }}` — moved to CSS `@media (min-width: 768px)`.

#### 3b. Responsive body padding

Ensure droppable body uses:

```tsx
<Card.Body className="droppable-area p-3 p-md-2">
```

Or `p-2 p-md-3` per design preference — mobile gets **more** padding (`p-3`) for touch targets.

#### 3c. Column header

```tsx
<Card.Header className="d-flex justify-content-between align-items-center py-2 px-3">
  <h3 className="h6 mb-0">{titleOverride ?? step.name}</h3>
  <Badge /* unchanged */ />
</Card.Header>
```

- **Implementation Notes**:
  - Class `kanban-column` on `Card` root — targeted by CSS
  - Class `droppable-area` on `Card.Body` — mobile min-height rule
  - `Droppable` structure from US-003 unchanged — only wrapper classes updated

---

### Step 4: Update CandidateCard — Touch Targets

- **File**: `frontend/src/components/CandidateCard.tsx`
- **Action**: Ensure cards meet WCAG 2.5.5 touch target guidance.

Inside `Draggable` wrapper div (or Card):

```tsx
<div
  style={{
    ...provided.draggableProps.style,
    opacity: snapshot.isDragging ? 0.85 : 1,
    minHeight: 44,
    wordBreak: 'break-word',
  }}
  {...provided.draggableProps}
  {...provided.dragHandleProps}
>
  <Card className="shadow-sm mb-2 candidate-card">
    <Card.Body className="p-3">
      <Card.Title className="h6 mb-1">{candidate.fullName}</Card.Title>
      <small className={candidate.averageScore === 0 ? 'text-muted' : 'text-secondary'}>
        {formatAverageScore(candidate.averageScore)}
      </small>
    </Card.Body>
  </Card>
</div>
```

- **Implementation Notes**:
  - `minHeight: 44` on draggable wrapper — not just Card body
  - `word-break: break-word` prevents long names from causing horizontal overflow
  - No single-line `text-truncate` on name or score fields

---

### Step 5: Optional useMediaQuery Hook (CSS fallback only)

- **File**: `frontend/src/hooks/useMediaQuery.ts` *(create only if needed)*
- **Action**: Provide breakpoint hook for edge cases CSS cannot handle.
- **When to skip:** If Step 1 CSS fully controls layout (recommended path), **do not create this file**.

```typescript
import { useState, useEffect } from 'react';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const listener = (e: MediaQueryListEvent) => setMatches(e.matches);
    media.addEventListener('change', listener);
    setMatches(media.matches);
    return () => media.removeEventListener('change', listener);
  }, [query]);

  return matches;
}
```

**Use case example (avoid if possible):**

```typescript
const isDesktop = useMediaQuery('(min-width: 768px)');
// Only for conditional rendering that CSS cannot solve
```

---

### Step 6: Touch DnD Verification and Optional Library Migration

- **Action**: Test drag-and-drop on mobile emulation; migrate library if broken.

#### 6a. Test procedure

1. Chrome DevTools → Toggle device toolbar (Ctrl+Shift+M)
2. Select iPhone SE (375×667) or iPhone 14 (390×844)
3. Enable touch simulation (DevTools settings)
4. Visit `/positions/1`
5. Attempt long-press drag on Carlos García card to another column
6. Verify PUT in Network tab

#### 6b. Migration to @hello-pangea/dnd (if touch fails)

```bash
cd frontend
npm uninstall react-beautiful-dnd @types/react-beautiful-dnd
npm install @hello-pangea/dnd
```

Update imports in **all three files**:

| File | Change |
|------|--------|
| `PositionKanban.tsx` | `import { DragDropContext, DropResult } from '@hello-pangea/dnd'` |
| `KanbanColumn.tsx` | `import { Droppable } from '@hello-pangea/dnd'` |
| `CandidateCard.tsx` | `import { Draggable } from '@hello-pangea/dnd'` |

- No logic changes — API is drop-in compatible
- Run `npm run build` after migration

#### 6c. If touch still fails

- Document in PR: layout responsive complete; DnD read-only on mobile
- Do **not** block US-004 delivery on touch DnD — layout is primary deliverable

---

### Step 7: Manual Verification Across Viewports

| # | Viewport | Device preset | Checks |
|---|----------|---------------|--------|
| 1 | 375×667 | iPhone SE | Columns vertical, full width, no horizontal scroll |
| 2 | 375×667 | iPhone SE | Title wraps; back button 44px tap target |
| 3 | 375×667 | iPhone SE | Touch drag cross-column (or pangea migration) |
| 4 | 390×844 | iPhone 14 | Same as above |
| 5 | 768×1024 | iPad portrait | Switches to horizontal at `md` |
| 6 | 1280×720 | Desktop | Horizontal columns, board horizontal scroll |
| 7 | 1280×720 | Desktop | Mouse drag + PUT — US-003 regression |
| 8 | 375×667 | iPhone SE | Long name wraps; score visible |
| 9 | 375×667 | iPhone SE | Empty column min-height 80px droppable area |

**Regression checks (all viewports):**

- [ ] Header loading/error states (US-001)
- [ ] Score formatting (US-002)
- [ ] Drag rollback on API failure (US-003)
- [ ] Back navigation to `/positions`

---

### Step 8: Optional Cypress Viewport Tests

- **File**: `frontend/cypress/e2e/position-kanban-responsive.cy.ts` *(optional)*

```typescript
describe('Position Kanban — responsive layout', () => {
  beforeEach(() => {
    cy.visit('/positions/1');
  });

  it('stacks columns vertically on mobile', () => {
    cy.viewport(375, 667);
    cy.get('[data-testid="kanban-board"]').should('be.visible');
    cy.get('.kanban-board').should('have.css', 'flex-direction', 'column');
    cy.contains('Initial Screening').should('be.visible');
    cy.contains('Technical Interview').should('be.visible');
    cy.contains('Manager Interview').should('be.visible');
  });

  it('displays columns horizontally on desktop', () => {
    cy.viewport(1280, 720);
    cy.get('.kanban-board').should('have.css', 'flex-direction', 'row');
  });

  it('shows candidate cards on mobile without horizontal overflow', () => {
    cy.viewport(375, 667);
    cy.contains('John Doe').should('be.visible');
    cy.get('.position-kanban-page').then(($page) => {
      expect($page[0].scrollWidth).to.be.lte($page[0].clientWidth + 1);
    });
  });
});
```

- **Notes**: Requires Cypress configured; not blocking if absent.

---

### Step 9: Update Technical Documentation

- **Action**: Review and update docs if library migration occurred.
- **Implementation Steps**:
  1. **Review changes**: CSS responsive rules; optional `@hello-pangea/dnd` swap
  2. **If migrated to pangea**: Update `docs/frontend-standards.mdc` — replace or supplement `react-beautiful-dnd` reference with `@hello-pangea/dnd` and note React 18 / touch support rationale
  3. **If kept react-beautiful-dnd**: No mandatory doc updates
  4. **No changes** to `backend/api-spec.yaml` or data model
  5. **Report in PR**: Viewports tested; DnD library choice documented
- **References**: `docs/documentation-standards.mdc`

---

## 4. Implementation Order

1. Step 0: Create feature branch
2. Step 1: Add responsive CSS to `index.css`
3. Step 2: Update `PositionKanban.tsx` (wrapper, header, board classes)
4. Step 3: Update `KanbanColumn.tsx` (responsive classes, remove inline desktop styles)
5. Step 4: Update `CandidateCard.tsx` (touch targets, word-break)
6. Step 5: Skip `useMediaQuery` unless CSS insufficient
7. Step 6: Touch DnD test + optional `@hello-pangea/dnd` migration
8. Step 7: Manual verification at all viewports
9. Step 8: Optional Cypress viewport tests
10. Step 9: Documentation review

---

## 5. Testing Checklist

### Layout — Mobile (<768px)

- [ ] Columns stack vertically in `orderIndex` order
- [ ] Each column 100% width
- [ ] No horizontal page scroll
- [ ] Vertical scroll works for full board content
- [ ] Empty columns show full-width empty state
- [ ] Container has horizontal padding (`px-3`)

### Layout — Desktop (≥768px)

- [ ] Columns side-by-side horizontally
- [ ] Board scrolls horizontally when columns exceed viewport
- [ ] Column min-width ~280px preserved
- [ ] US-003 DnD works with mouse

### Header

- [ ] Back button min 44×44px touch target
- [ ] Title wraps on narrow screens (not clipped)
- [ ] Title font size appropriate on mobile vs desktop

### Candidate Cards

- [ ] Long names wrap with `word-break`
- [ ] Score always visible
- [ ] Card min-height 44px

### Touch DnD

- [ ] Cross-column drag works on touch emulation OR pangea migration documented
- [ ] Dragged card visible with reduced opacity
- [ ] Empty drop zones min 80px height on mobile

### Build Quality

- [ ] `npm run build` passes
- [ ] No new ESLint/TypeScript errors
- [ ] No layout shift after data load

---

## 6. Error Handling Patterns

This ticket does **not** introduce new error paths. Verify existing patterns still render correctly on mobile:

| Scenario | Mobile expectation |
|----------|-------------------|
| Invalid position ID | Warning alert visible, full width, readable |
| Position not found | Warning alert not clipped |
| Candidates load failure | Danger alert below header, full width |
| Drag PUT failure | Dismissible danger alert above board (US-003) |

**No changes** to error handling logic — only verify alert components are not overflow-hidden by new CSS.

---

## 7. UI/UX Considerations

| Area | Decision |
|------|----------|
| Breakpoint | Bootstrap `md` = 768px |
| Mobile layout | Vertical stack, full-width columns |
| Desktop layout | Unchanged horizontal Kanban |
| Touch targets | 44px minimum (back button, cards) |
| Typography | Smaller title on mobile |
| Overflow | `overflow-x: hidden` on page; vertical scroll only on mobile |
| DnD library | `@hello-pangea/dnd` if touch fails with rbd |
| Accessibility | Semantic headings preserved; no truncation of critical info |
| Performance | CSS-only breakpoint — no resize listeners |

---

## 8. Dependencies

### Required (existing)

| Package | Purpose |
|---------|---------|
| `react-bootstrap` | Layout utilities, Card, Button |
| `react-beautiful-dnd` or `@hello-pangea/dnd` | DnD (from US-003) |
| Bootstrap 5.3.3 CSS | Responsive utilities |

### Optional new

| Package | When |
|---------|------|
| `@hello-pangea/dnd` | Replace rbd if touch DnD fails |

**No new dependencies** if layout-only changes suffice and rbd touch works.

---

## 9. Notes

- **Prerequisites:** US-001 through US-003 must be complete.
- **CSS over JS:** Prefer media queries and Bootstrap classes over `useMediaQuery` hook.
- **iPad portrait (768px):** Uses desktop horizontal layout at exactly 768px — acceptable Bootstrap behavior.
- **iPad landscape (1024px):** Desktop layout.
- **Global menu/footer:** Assumed already responsive — out of scope.
- **Language:** English for any new CSS comments; no new UI strings.
- **Same-column reorder on mobile:** Follows US-003 rules — visual only, no API.
- **Class naming:** Use `kanban-board`, `kanban-column`, `position-kanban-page`, `droppable-area`, `candidate-card` consistently for CSS targeting and Cypress.

---

## 10. Next Steps After Implementation

1. **Feature complete:** Position Kanban epic (US-001 through US-004) ready for QA
2. **Optional:** Add screenshot tests per viewport for visual regression
3. **Optional:** Replace Positions mock data with real API when backend endpoint exists
4. **Optional:** Keyboard-accessible stage change (follow-up — out of rbd scope)

---

## 11. Implementation Verification

### Code Quality

- [ ] Responsive styles centralized in `index.css`
- [ ] No inline breakpoint logic unless hook justified
- [ ] Bootstrap classes used consistently
- [ ] TypeScript/build passes

### Functionality

- [ ] All viewport manual tests pass
- [ ] Desktop DnD + API persistence regression pass
- [ ] Mobile layout matches product requirement (vertical full-width phases)

### Testing

- [ ] Manual checklist at 375, 768, 1280 complete
- [ ] Optional Cypress viewport tests pass

### Integration

- [ ] No backend changes required
- [ ] Works with seeded position `1`

### Documentation

- [ ] Step 9 completed
- [ ] DnD library choice noted in PR if migrated to pangea
