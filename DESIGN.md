# HyperFrames Video Studio Design

## Direction

Fresh, light, friendly, and work-focused. The UI should feel like a calm creative tool for making videos, not a heavy enterprise dashboard.

## Palette

- Canvas: `#f7fbff`
- Surface: `#ffffff`
- Surface soft: `#eef9f5`
- Ink: `#243042`
- Muted: `#657084`
- Mint accent: `#4ebfa4`
- Sky accent: `#5aa9e6`
- Pink accent: `#f5a7c8`
- Warning: `#c87f2a`
- Error: `#b94d5a`

## Typography

Use the local system sans stack. Keep text readable, friendly, and compact enough for a tool interface.

## Signature Move

Generated scenes appear as soft “story strips” with small color tabs and timing chips, so users can scan the video like a friendly timeline.

## What Not To Do

- Do not use a dark cyber dashboard.
- Do not make the app a landing page.
- Do not overuse pill shapes, stickers, or decorative cards.
- Do not hide operational controls behind playful copy.

## Entries

- `/` keeps the classic fresh, light, friendly tool interface. It remains the default production-like workspace.
- `/cool/` is a separate Vue 3 command-center concept inspired by Vue Bits. It can be more kinetic and dark, but it must not replace or mutate the classic page styles.

## Cool Command Center Rules

- The left side should focus on prompt composition and generation controls.
- The right side should keep the three core model slots visible as a model console.
- Generated videos and historical results belong in the task drawer, not in the main workspace.
- Truncated task-row labels must expose full text through native hover titles.
- Compact task rows should stay within a 72px height budget on desktop.
- The page may use glowing, aurora-like motion, but it must honor `prefers-reduced-motion`.
- Keep the `#42b883` Vue green accent as the primary identity color, balanced with cyan and ink tones rather than a single-hue palette.
