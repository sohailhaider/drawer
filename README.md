<div align="center">

# Drawer

**An infinite whiteboard for system design — draw the architecture, ask it the
questions an interviewer would, then run traffic through it and watch where it
gives way.**

### [→ Open the live board](https://sohailhaider.github.io/drawer/)

[![MIT licence](https://img.shields.io/badge/licence-MIT-1f2328?style=flat-square)](LICENSE)
[![Built with Next.js](https://img.shields.io/badge/Next.js-15-1f2328?style=flat-square)](https://nextjs.org)
[![No backend](https://img.shields.io/badge/backend-none-7aa116?style=flat-square)](#how-its-put-together)

<img width="2513" height="1300" alt="image" src="https://github.com/user-attachments/assets/88b94d94-6f21-44e1-ad57-ae881f657ca3" />


</div>

Pen, shapes, arrows, text and sticky notes on a pannable, zoomable canvas, with
labelled icons for the usual parts of a system, connectors that stay attached to
the shapes they join, and guides that snap things straight. Nothing to install
and nothing to sign into: it runs entirely in your browser and saves as you go.

Then it does the two things a drawing on its own cannot.

**Ask yourself the questions first.** How many requests a second is that,
really? How much data, and how fast does it grow? What is the latency budget,
what breaks first at 10×, what must never be counted twice? The **Ask yourself**
tab has fourteen of them in four sections, each with the answers people usually
land on and the sums behind them — `daily actives × actions per day ÷ 86 400`,
`99.9% is 43 minutes a month`, `1 KB × 10 M a day ≈ 3.6 TB a year`. Any question
drops onto the board as a sticky note so the reasoning sits beside the boxes,
and the **Playbook** tab answers the other direction: pick the problem you have
("more traffic than one server can take", "retries create duplicates") and drop
in a small captioned diagram of the fix, trade-off included.

**Then run traffic through what you drew.** Hit **Simulate**, set the requests a
second, and every box gets its load and utilisation. Step it ×10, add or remove
instances, or take a box down and watch the load balancer send its traffic to
whatever is left. The panel says what is over capacity, what gives way first and
at what multiple of today's traffic, what is a single point of failure, and what
goes dark when you kill it — no modelling to set up, because the shapes you drew
already say what they are.

![Simulation running over a drawing: a user, a CDN and a load balancer in front of four servers, each box carrying its load and utilisation, with one server taken down](docs/simulate.webp)

## Running it

```bash
npm install
npm run dev     # http://localhost:3000
```

`npm run build` produces a fully static site in `out/` — the board is client-side
only, so there is no server to run. Serve that folder with anything:

```bash
npx serve out
```

## Deploying

A push to `main` builds and publishes to GitHub Pages via
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Enable it once in
**Settings → Pages → Build and deployment → Source: GitHub Actions**; the site
then lands at `https://<user>.github.io/drawer/`.

Note that GitHub Pages only serves **private** repositories on paid plans. On a
free account the repository has to be public for Pages to work — or deploy the
same `out/` folder to Vercel, Netlify or Cloudflare Pages, all of which serve
private repos on their free tiers.

The workflow passes the project's base path (`/drawer`) to the build as
`NEXT_PUBLIC_BASE_PATH`, which `next.config.mjs` turns into `basePath` and
`assetPrefix`. To host at a domain root instead, leave that variable unset.

## What it does

- **Draw** — freehand pen, rectangle, ellipse, diamond, line, arrow
- **Write** — text anywhere (double-click empty canvas), sticky notes, and labels
  bound to shapes (double-click a shape)
- **Connect** — hover or select a shape to get four connection dots; drag one onto
  another shape to join them. Connectors stay attached when you move or resize
  either end, pick the facing edges automatically, and curve smoothly when the
  two shapes aren't in line. Drag an arrow end onto a different shape to
  re-attach it, or onto empty canvas to detach it.
- **Align** — dragging shows dashed guides when edges or centres line up with
  other shapes, and snaps the last few pixels. Hold Alt to ignore them.
- **Right-click** — on empty canvas, a quick shapes menu plus paste-here,
  select-all and templates; on a shape, its actions (edit, duplicate, reorder,
  delete). On a touch screen, press and hold instead.
- **Format text** — a toolbar appears above whatever you're typing in, with size,
  bold, alignment and colour. Works on free text, sticky notes and shape labels.
- **Playbook** — a list of common problems ("more traffic than one server can
  take", "retries create duplicates"), each with the fixes under it: load
  balancer, index, cache, replicas, shards, CDN, queue, idempotency key, outbox,
  rate limiting, timeouts, circuit breaker, monitoring. Picking one drops a small
  captioned diagram of it — with its trade-off written underneath — onto the
  board.
- **Simulate** — push traffic through the diagram and see where it gives way.
  Each box is read as a piece of infrastructure (from its icon, or from the
  words in its label), each arrow as a path traffic takes. Set the requests a
  second, step it ×10, add or remove instances, or take a box down, and the
  board shows the load and utilisation on every node while the panel lists what
  is wrong: what is over capacity, what gives way first and at what multiple of
  today's traffic, what is a single point of failure, and what goes dark when
  you kill something.
- **Ask yourself** — the questions worth answering before you draw (how many
  requests a second, how much data, what the latency budget is, what breaks first
  at 10×, what must never be counted twice), each with the answers people usually
  land on and the back-of-envelope sums behind them. Any question drops onto the
  board as a sticky note — the question as a bold heading, the answers under it —
  or take a whole section at once.
- **Shapes** — the tab the dialog opens on: labelled icon nodes for the usual
  parts of a system — users, mobile and web clients, servers, load balancers,
  CDNs, gateways, databases, caches, buckets, queues, workers, metrics, alerts
  and keys. A glyph is just a field on an ordinary rectangle, so it moves,
  resizes, restyles and binds like anything else you draw. It is also what the
  simulation reads to know a database from a cache.
- **Templates** — AWS system-design diagrams, an interview scaffold, and LLD
  diagrams (class, sequence, state machine, ER), plus a palette of ~40 labelled
  AWS service nodes grouped by category
- **Erase** — eraser tool, or select and delete
- **Edit** — move, resize from any handle, multi-select by dragging a marquee or
  shift-clicking, duplicate, reorder front/back, nudge with arrow keys
- **Style** — stroke and fill colours, three stroke widths, solid/dashed/dotted,
  opacity, four text sizes. With nothing selected the panel sets the defaults for
  what you draw next; with a selection it restyles it.
- **Navigate** — scroll or space-drag to pan, Ctrl+scroll to zoom, zoom-to-fit
- **Touch** — pinch with two fingers to zoom, drag with two to pan; one finger
  draws, selects and moves. The chrome reflows for a phone: the file actions
  collapse behind one button and the tool strip, style panel and zoom controls
  stack above one another instead of overlapping.
- **Keep** — the board autosaves to `localStorage`; export PNG (selection or whole
  board), or save/open a `.json` board file

Press `?` in the app for the full shortcut list.

## How it's put together

| Path | What's in it |
| --- | --- |
| `lib/types.ts` | The element model. Every element is a box (`x, y, w, h`) plus a type-specific payload, which is what makes one resize path work for all of them. |
| `lib/geometry.ts` | Coordinate transforms, bounding boxes, hit testing, resize maths, and `applyBindings` — the connector engine. |
| `lib/snap.ts` | Alignment guide detection and drag snapping. |
| `lib/templates.ts` | The AWS palette, node factories, the `Sheet` layout builder and every template definition. |
| `lib/icons.ts` | The glyph set, drawn straight onto the canvas in a 24 x 24 box — no images, no extra element type. |
| `lib/stencils.ts` | The icon nodes you can drop on the board, grouped and coloured by role. |
| `lib/playbook.ts` | Problems, the fixes under each one, and the small diagram each fix inserts. |
| `lib/questions.ts` | The questions to ask yourself, their usual answers, and the sticky notes they insert. |
| `lib/simulate.ts` | Reads the board as a graph, pushes traffic through it, and writes the findings. |
| `lib/render.ts` | All canvas drawing: grid, elements, selection chrome, PNG export. |
| `lib/useScene.ts` | Element list plus undo/redo. A drag calls `begin()`/`end()` so the whole gesture lands as one history entry. |
| `lib/board.ts` | Defaults, palettes, element factories, save/load/parse. |
| `components/Board.tsx` | The canvas, the pointer gesture state machine, keyboard shortcuts, the text editing overlay. |
| `components/*.tsx` | The floating UI: toolbar, top bar, style panel, zoom bar, help. |

Rendering is a single `<canvas>` repainted in full on every state change. For board-sized
scenes that is comfortably fast and keeps the code simple; if you ever push it to
thousands of elements, the thing to add is a dirty-rect or layered-canvas pass in
`drawScene`.

Text is edited with a real `<textarea>` positioned over the canvas and styled to match
the rendered text, so you get native caret, selection and IME behaviour for free.

**Connectors** store a binding (`{id, side}`) per end rather than fixed coordinates.
`applyBindings` recomputes the geometry of every bound arrow and runs on *every*
scene change, including undo, import and template insertion. It is idempotent and
drops bindings whose target is gone, so there is exactly one place that decides
where an arrow actually lands. `side: "auto"` re-picks the facing edge each time,
which is why arrows reroute sensibly as you drag shapes around.

The edge pair comes from `autoSidePair`: shapes side by side connect straight
across, stacked shapes connect straight down, and diagonal shapes leave sideways
and arrive from above or below. The connector is then drawn as a cubic bezier
whose control points run along those edges' normals — so it leaves and arrives
square to each shape, and collapses to a straight line by itself when the two
anchors face each other. No separate "straight" and "curved" code paths.

Template thumbnails are produced by `renderToCanvas` — the same renderer the board
uses — so a preview can never drift from what gets inserted. The same goes for the
shape palette: every stencil in it is a picture of the node you are about to get.

**The simulation** needs no extra modelling from you, because the board already
carries the type: a stencil knows its icon, and a template node knows its name.
`roleOf` turns that into a role — database, cache, queue, balancer, worker and so
on — and each role brings a default capacity, service time and instance count.
Traffic enters at the clients (or at whatever nothing points to), follows the
arrows, splits at a balancer, and is absorbed by a cache or CDN in proportion to
its hit rate. Waiting time comes from the standard M/M/1 approximation, so delay
climbs gently to about 70% utilisation and runs away after that — which is why a
box at 95% is in much more trouble than the number suggests. A dashed connector
reads as an exception path (a retry, an alarm, a dead-letter hop) and carries a
tenth of the traffic beside it, off the user's clock.

None of those defaults are measurements of your system, and the panel says so.
They are there to make the argument concrete: change the number you disagree
with, and watch which box turns red first.

**Icons** are an optional `icon` field on a shape rather than a new element type.
`drawIcon` paints the glyph and `shapeLabelLayout` lays the label out under it, so
hit testing, resizing, binding, export, save and load needed no changes at all —
and a board file written before icons existed still opens.

## Licence

[MIT](LICENSE) — free to use, modify and distribute.

## Credits

Created by [Sohail Haider](https://github.com/sohailhaider).
