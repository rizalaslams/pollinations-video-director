# DESIGN.md — Video Director

World: **film lab work order** — the job ticket a film lab hands you (numbered
job steps, technical readings, the finished print behind the counter), applied
to a local agent driver. Direction assigned by impeccable seed
`a74ff57de7e6fdd594f21beb3cc7ce7c` (roll 2026-12-14, candidate 6 of 7). The
world lends type, palette, density, and one signature move; layout,
navigation, and controls stay a standard web shell.

## Tokens

```css
--stock: #e9eef3;      /* pale blue ticket stock */
--card: #fdfdfb;       /* ticket paper */
--ink: #1c2126;        /* print ink */
--ink-2: #545f6a;      /* secondary ink */
--line: #d5dde3;       /* hairline rules */
--line-strong: #b3bfca;
--red: #c23a2b;        /* the lab stamp — primary action and READY */
--red-deep: #a92e21;
--green: #2c6e49;      /* completed job lines */
--radius: 3px;         /* sharp print corners */
```

## Type

- **Archivo** — shell voice: brand lockup, buttons, job names, the title,
  and the stamp (800 caps, tracked).
- **IBM Plex Mono** — everything that is literally data: job numbers, step
  indices, model colophon, log line, scene numbers, meta. Justified by real
  tabular/measured content, not decoration.
- Voiceover lines read in italic Georgia (spoken words, not UI).

## Signature move

The job lines get punched: each numbered step (01 Storyboard → 04 Assembly)
turns green with a checkmark as the lab completes it, and when the print is
done a red **READY FOR PICKUP** stamp thunks onto the result card (rotated
-7°, one cubic-bezier overshoot). One authored moment; everything else moves
only on state.

## Palette jobs

Ink carries the ticket. Red is the lab's stamp — primary action, active
spinner, READY, errors. Green is exclusively completed job lines. Stock blue
is the desk the ticket lies on. No other hues.

## Components

- Header: brand lockup (clapper mark) + mono job number on the right, heavy
  2px ink rule under the band.
- Run card: mono uppercase labels, serif prompt textarea, capped selects,
  red primary button.
- Lab job: numbered dotted-leader lines with per-step status (working
  spinner → done ✓).
- Storyboard: film title (Archivo 800), mono logline, scene rows — 108×61
  still frame, SCENE NN index, italic narration, mono clip prompt.
- The print: 16:9 player, mono meta line, ghost download button, stamp.

## States & a11y

Focus-visible 2px red ring, caret red, disabled 50% opacity, `aria-live`
announcements of steps and errors, labelled controls, empty-prompt submit
answered by a server-validated message, `prefers-reduced-motion` kills the
stamp and spinner. Contrast: ink 15.9:1, secondary 6.4:1, red on paper 5.2:1,
white on red 4.6:1.

## Browser parts (themed)

`::selection` steel blue, `caret-color` red, `accent-color` red (checkbox),
`scrollbar-color` line-strong/stock, `color-scheme: light`.

## Responsive

Single column at every width; the ticket holds 780px maximum on desktop and
full width below. Controls wrap; scene rows stack on narrow phones.
