# Design

A calm operations desk. People use it in the middle of work, often on a phone. They must find the number, see where it
comes from, and act.

**Name.** "Gezana Solution" everywhere.

**Colours.** From the logo. They are in `app/globals.css`; no other colour exists in the Tailwind theme.

| Name | Use |
|---|---|
| `paper`, `sheet`, `sand` | page, fields and dialogs, quiet fill and hover |
| `ink`, `ink-soft` | text, second text |
| `line`, `edge` | hairlines, borders of fields and buttons |
| `lake`, `lake-deep` | the one accent: links, main button, forecast |
| `aqua` | soft tint for information and the current menu item |
| `warn`, `bad` (and `-tint`) | only for real warnings and errors |

There is no green for success. A saved change is a plain sentence. Light theme only.

**Type.** Noto Sans and Noto Sans Ethiopic, served from our own server. Sizes: `text-big` (one number per page), `text-figure`,
`text-title`, `text-section`, `text-base`, `text-small` (14 px), `text-label` (13 px, labels only). Numbers use `figures`
so digits line up.

**Shape.** Sections with a line and space, not cards. Corners are 6 px. No shadows, no gradients.

**Dates.** Gregorian first, Ethiopian next to it or below it.

**Still needed: a real logo file.** The only logo was a photo of a wall sign, so the name is set in plain text and the icon is
a simple G (`app/icon.svg`, `app/apple-icon.png`). Ask the owner for an SVG of the logo, then change `components/wordmark.tsx`
and the two icon files.
