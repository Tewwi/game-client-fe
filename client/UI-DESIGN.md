# Uwu Games — Arcade clubhouse

Scope: presentation only. Preserve game state, socket/API contracts, routing,
validation, timers, audio playback, and action handlers.

## Tokens

- Ink `#101a35`: dark canvas and physical control shadows.
- Console `#1a2b50`: panels, chat, and room controls.
- Paper blue `#eaf2ff`: primary text; the light theme uses it as its canvas.
- Electric blue `#4374f4`: the music cabinet and selected controls.
- Bubblegum `#f4a9d0`: primary actions and the card-game cabinet.
- Butter `#ffe29a`: turn indicators and game highlights.

Type: existing Geist for Vietnamese text and controls; Trebuchet MS with Geist
fallback for compact, heavy display headings. Keep body text left aligned and
under 70 characters where practical. Avoid added font downloads.

## Layout

The hub is a shared arcade shelf: an oversized welcome, two illustrated game
cabinets, then the actual public room list. Cabinet art is HTML/CSS and decorative;
each entire cabinet remains its existing game link.

```text
  Brand                       Games / Play / Connection
  Welcome to the clubhouse             Music + cards emblem
  [ Music cabinet / content / play ] [ Cards cabinet / content / play ]
  Public rooms                         Refresh / Join by code
```

Entry screens use a broad setup panel plus a narrow rules panel. Live rooms keep
their existing content order and responsive grids: gameplay stays dominant,
chat and standings stay secondary. Mobile stacks panels without hiding actions.

## Review before implementation

A neon-on-black dashboard would repeat the original generic gaming shell.
Instead, use solid blue and pink cabinet artwork as the one bold visual moment;
keep live gameplay panels quiet. Avoid decorative metric counters, extra badges,
and perpetual ornamental motion. Existing stats remain factual and unchanged.
Use inset control wells, deliberate panel radii, and visible keyboard focus.
Respect reduced motion in both games. Support the existing light theme as well.

## Verification

Run typecheck, lint, existing tests, and a production build. Inspect available
routes at desktop and narrow viewport sizes when a local browser is available.
Review the source diff to confirm no core game or networking logic changes.

Verified on 2026-11-17:

- TypeScript check and all 10 existing tests passed.
- Production build passed using an isolated output directory because the existing
  `.next` directory has a Windows file permission error. Temporary config reverted.
- Chrome screenshots reviewed at 1440px and 390px: hub, both game setup screens,
  and both room entry screens. No horizontal overflow on these routes.
- Browser checks passed for switches, slider keyboard input, room-code validation,
  penalty-mode selection, light theme, and reduced-motion styling.
- AST comparison confirmed that 22 existing components changed only their
  `className` attributes. Button behavior is unchanged; hub and cabinet changes
  are presentational and preserve the existing game links.
- Lint still reports the original `react-hooks/set-state-in-effect` error in
  `LiarBarTable.tsx` and three existing warnings. Core logic was left intact.
- Live multiplayer matches and all in-game phases were not exercised end to end.
