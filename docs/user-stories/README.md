# Frontend User Stories — Position Kanban

User stories for the **Position Kanban** feature, derived from `prompts_RFM.md`.

## Epic Summary

Build a Kanban-style page at `/positions/:id` where recruiters visualize and manage candidates for a specific position across interview stages, with drag-and-drop stage updates.

**Visual reference:** `frontend/img/ejemplo1.avif`

## Stories

| ID | Title | File |
|----|-------|------|
| US-FE-POSITION-001 | Page shell, routing, and navigation | [US-FE-POSITION-001-kanban-page-and-navigation.md](./US-FE-POSITION-001-kanban-page-and-navigation.md) |
| US-FE-POSITION-002 | Kanban columns and candidate cards | [US-FE-POSITION-002-kanban-board-display.md](./US-FE-POSITION-002-kanban-board-display.md) |
| US-FE-POSITION-003 | Drag-and-drop stage update | [US-FE-POSITION-003-kanban-drag-and-drop.md](./US-FE-POSITION-003-kanban-drag-and-drop.md) |
| US-FE-POSITION-004 | Mobile-responsive layout | [US-FE-POSITION-004-kanban-mobile-responsive.md](./US-FE-POSITION-004-kanban-mobile-responsive.md) |

## Recommended Implementation Order

```
US-FE-POSITION-001 → US-FE-POSITION-002 → US-FE-POSITION-003 → US-FE-POSITION-004
```

## Backend API Reference

| Method | Endpoint | Used in |
|--------|----------|---------|
| GET | `/position/:id/interviewflow` | US-001, US-002 |
| GET | `/position/:id/candidates` | US-002 |
| PUT | `/candidates/:id` | US-003 |

> Backend runs on `http://localhost:3010`. Configure `REACT_APP_API_URL` in `frontend/.env`.

## Cursor Workflow

Generate implementation plans with:

```
/plan-frontend-ticket US-FE-POSITION-001
```

Plans are saved to `docs/plans/`.
