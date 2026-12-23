# Nexora — Design System (Prompt 1)

## Brand

- **Name**: Nexora. **Logo**: generated mark (rounded hexagon / upward `N` ribbon with orbit spark) in `apps/web/public/logo.png`, also used as PWA icons.
- **Voice**: encouraging, clear, competitive but fair. Never claim invented results.

## Colour tokens (Tailwind)

| Token | Use |
|---|---|
| `brand` 50–950 | Primary actions, links, focus rings (indigo → violet) |
| `accent` amber | Streaks, XP highlights, warnings |
| `ink` 800–950 | Dark-theme surfaces and text on light |
| `mist` 50–300 | Light-theme surfaces, borders, muted text |

Light and dark themes are toggled with the `dark` class (persisted in `localStorage`, respects `prefers-color-scheme` on first visit). `color-scheme` is set accordingly.

## Type & shape

- System sans stack (no webfont dependency, so builds work offline). Display weight for headings, semibold for buttons/labels.
- Radius: `rounded-xl` (forms), `rounded-xl2/xl3` (cards/dialogs), `rounded-full` (buttons, chips, avatars).
- Shadows: `soft` (cards), `lift` (hover/dialogs), `glow` (focus).

## Components

All primitives live in `apps/web/src/components/ui.tsx`: `Button` (primary/secondary/ghost/accent), `Card`, `Badge`, `Avatar`, `Input`, `TextArea`, `Select`, `Label`, `ProgressBar`, `Skeleton`, `EmptyState`, `ErrorState`, `Modal`, `Dropdown`, `SearchBar`, `SectionHeading`. Navigation lives in `components/layout.tsx` (public header/footer, app shell with notification centre and mobile bottom nav).

## Accessibility

Semantic landmarks, labelled forms, focus-visible rings, `role="alert"`/`role="dialog"`/`role="progressbar"`, keyboard-friendly navigation, and contrast-safe brand/amber pairs. Pages are responsive from 320 px to desktop.
