# mulan-manager redesign: layout rethink + anime.js motion

Status: **DRAFT for review**. No code has changed. Nothing is installed.
Decisions taken (2026-12-03): direction = **layout rethink**, deliverable = **written spec first**,
motion = **standard (calm)**, icons = **icon library dependency**.
Hard constraint from the user: **every existing feature must still be there.** §10 (parity matrix) is the acceptance test.

---

## 1. Assumptions

| #   | Assuming                                                                                                                                                                                                                                                                                                                                                                                                                         | If that's wrong, then                                                                                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Primary users are the shop owner/manager. They use a phone behind the counter, many times a day, in short sessions (check sales, void an order, toggle an item, count the drawer). Desktop is used for long tasks: the orders table, the menu generator, bulk catalog edits.                                                                                                                                                     | Tab order and the promotion of Orders to a tab (§4) are wrong. Re-rank tabs by real usage.                                                                       |
| A2  | The existing iOS token set (`src/lib/styles/tokens.css`) stays the base. This spec only adds roles and fixes failing contrast.                                                                                                                                                                                                                                                                                                   | If a new brand identity is wanted, §3 color needs a full rewrite (that was the "café brand" option, not chosen).                                                 |
| A3  | URLs stay the same (`/`, `/orders`, `/menu`, `/option-groups`, `/discounts`, `/members`, `/more`, `/images`, `/menu-generator`, `/cashiers`, `/drawer`, `/settings`, `/login`, `/logout`). The rethink moves **entry points**, not routes.                                                                                                                                                                                       | Bookmarks, the `ALLOW` proxy list and e2e `goto`s break. Not proposed.                                                                                           |
| A4  | anime.js **v5.0.0** (MIT, ESM, tree-shakable) is the motion engine. APIs used: `animate`, `spring`, `stagger`, `cubicBezier`, `utils`. Verified against the published package's `.d.ts` and source in this session.                                                                                                                                                                                                              | If v5 is unacceptable, fall back to v4 and re-verify the spring API. `createSpring()` is already deprecated in v5 in favour of `spring()`.                       |
| A5  | anime's spring `damping` is a **coefficient**, not a ratio. ζ = d / (2·√(s·m)), m = 1. **Verified**: the token values in §3.6 produce ζ = 0.900 / 1.000 exactly in v5's solver (session check script, values reproduced in §3.6).                                                                                                                                                                                                | The springs would over- or under-bounce. Re-derive with `d = 2ζ√s`.                                                                                              |
| A6  | Sheets, toasts and expanders are animated **by anime directly**, with deferred unmount, not by Svelte `in:`/`out:`. Per the Svelte docs, separate `in:`/`out:` do **not** reverse (the intro keeps playing alongside the outro). anime's default `composition: 'replace'` (verified in `core/globals.js`) makes a new `animate()` on the same property retarget from the current value, so close-while-opening is interruptible. | If anime retargeting misbehaves, fall back to one bidirectional Svelte `transition:` with a single curve (loses the spring-in/accelerate-out asymmetry).         |
| A7  | anime is only _called_ client-side: in Svelte actions, transitions, `$effect`, `onMount` and event handlers. Its constants module guards on `isBrowser` (seen in the source), but SSR import is **not yet verified at runtime**.                                                                                                                                                                                                 | If import has side effects under SSR, wrap it in a dynamic `import()` inside the motion module. Verify with `npm run build && node build` plus an SSR page load. |
| A8  | Icons: **Material Symbols Rounded** via `@material-symbols/svg-400` 0.49.0 (decision Q3, §12). The Lucide map in §5.2 is superseded by §12's map.                                                                                                                                                                                                                                                                                | —                                                                                                                                                                |
| A9  | Reduced motion is read from Svelte's `prefersReducedMotion` (`svelte/motion`, referenced by the Svelte transition docs). `MediaQuery` (`svelte/reactivity`) has existed since 5.7, and the project pins `^5.56`, so both are available. Svelte transitions run on the Web Animations API, so a CSS reduced-motion rule does **not** affect them.                                                                                 | —                                                                                                                                                                |
| A10 | Chart.js already animates its line and doughnut charts (Chart.js default `animation` is on). anime will **not** animate charts too.                                                                                                                                                                                                                                                                                              | Charts would animate twice.                                                                                                                                      |
| A11 | Backend behaviour, API clients (`src/lib/api/*`), validation rules, toast copy and the owner-only 403 handling are unchanged. This is a presentation-layer change only.                                                                                                                                                                                                                                                          | Scope creep into `../mulan`. None is needed.                                                                                                                     |

### Found while inventorying (existing issues, **not** silently fixed)

- **F1, menu editor "Active" toggle does nothing.** `fActive` is bound in the editor (`menu/+page.svelte`), but `MenuInput` (`src/lib/api/menus.ts:34`) has no `active` field, so Save never sends it. Only the list's On/Off pill (`PATCH /menus/:id/toggle`) changes it. → Q1.
- **F2, no account access on desktop.** At ≥768px the tab bar is `md:hidden`, and `SideNav` has no More, Change Password or Sign Out entry. Desktop users can only reach them by typing `/more`. Inferred from the code, not run.
- **F3, e2e probably fails at desktop width today.** `playwright.config.ts` sets no viewport (default 1280×720). `login-flow.spec.ts` clicks `link 'More'`, which only exists in the hidden tab bar. Also, `link 'Menu'` substring-matches both "Menu" and "Menu Generator" in SideNav. Inferred from the code, **not run**.
- **F4, contrast failures (computed).** Light-mode secondary text is 3.44:1 and blue text 4.02:1, filled-button labels are 4.02:1, destructive labels 3.55:1, and all tertiary text is ~1.7:1. See §3.1.
- **F6, Members search blanks the list on every keystroke.** `$effect` → `refresh()` sets `loading = true` (spinner) per keystroke, with no debounce. The §2.3 refetch rule (keep content) fixes the blanking presentationally; debouncing is Q8.
- **F5, accessibility gaps.** Toasts have no `aria-live`. Menu On/Off pills are ~20px tall (below the 24px AA minimum). Emoji are used as icons throughout. Heatmap labels are 8–9px. Login fields have no visible labels. Nothing respects `prefers-reduced-motion`.

---

## 2. Flow

### 2.1 Information architecture (the layout rethink)

Today there are 4 tabs (Dashboard, Menu, Members, More), and More holds 9 destinations, including daily-use Orders.

**Proposed: 5 tabs. Catalog consolidates under Menu, and More becomes "store and account".**

```
Compact tab bar:  Dashboard · Orders · Menu · Members · More

Dashboard  /                 (KPIs, charts, item tables)
Orders     /orders           (promoted from More: daily void/lookup task)
Menu       /menu             ┐ segmented link bar (lateral peers):
           /option-groups    │   Items | Option groups | Discounts
           /discounts        ┘
           /menu-generator   (child of Menu: "Print menu", back → Menu)
           Categories        (sheet from Menu › Items, unchanged)
Members    /members
More       /more             Account: signed-in card (name · role), Change password, Sign out
                             Store: Cash drawer, Cashiers, Settings
                             Customer display: Display images
                             Apps: Music player ↗ (external, magic link)
```

Expanded (≥840) side bar mirrors this tree. Menu expands to show its 3 peers plus Print menu. An **account footer** (name · role, Change password, Sign out) fixes F2.

### 2.2 Navigation rules

- Re-tapping the active tab scrolls that page to the top. Switching tabs remounts the page, as today: filters, search and expanded rows reset. Preserving them across tabs is out of scope.
- Child pages (`/menu-generator`, `/cashiers`, `/drawer`, `/settings`, `/images`) get a **top-start back button** showing the parent's title (`‹ More`, `‹ Menu`). Today they have none on phones.
- Focused subtasks (create/edit, void, change password, categories) are **sheets** with explicit `Cancel` (leading) and the primary action (trailing) in the sheet header.

### 2.3 Per-flow branches (system level, applies to every list page)

| Branch                                           | Treatment                                                                                                                                                                        |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First load                                       | Skeleton rows that match the final layout (replaces `Spinner` on list pages; Spinner kept for inline/overlay waits)                                                              |
| Refetch (filter/search/mutation)                 | Keep current content and show a thin inline progress indicator under the nav bar. Never blank the list (matches the existing dashboard behaviour of keeping the last good data). |
| Empty                                            | `EmptyState` with an icon, title and subtitle, plus the existing action button (copy unchanged; see §10)                                                                         |
| Error (load)                                     | `EmptyState` (icon `circle-exclamation-point`) with the existing copy, plus a new `Try again` button that re-runs the existing load function                                     |
| Error (mutation)                                 | Error toast with the existing message, persisting 6s, tap to dismiss (§5)                                                                                                        |
| Offline / backend down                           | Same as the load error. Auth fails closed (hooks unchanged) → `/login`                                                                                                           |
| Permission denied (staff → 403)                  | Resolved (Q2, §12): owner-only controls are pre-disabled for staff with a persistent "Owner only" banner; the 403 toast remains the fallback                                               |
| Unsaved edits + dismiss (scrim tap / drag / Esc) | Resolved (Q4, §12): a dirty sheet asks "Discard changes?" with `Discard` (destructive) / `Keep editing`                       |
| Destructive confirm                              | Native `confirm()` replaced by an in-app **confirm sheet**, using the **same copy**                                                                                              |
| Rename category                                  | Native `prompt()` replaced by **inline rename** in the Categories sheet (row becomes a text field with Save/Cancel)                                                              |

---

## 3. Tokens

Existing `--ios-*` names are kept. Values change only where contrast fails. New roles are added. All ratios were
**computed** with `scripts/contrast.py`, compositing rgba tokens over the actual background first.

### 3.1 Color roles

| Role (CSS var)                               | Light                                    | Dark                                  | Used for                                                                                                  | Contrast (computed)                                                                                                                                                                                                                |
| -------------------------------------------- | ---------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ios-grouped-bg`                           | `#f2f2f7`                                | `#000000`                             | page background                                                                                           | —                                                                                                                                                                                                                                  |
| `--ios-card`                                 | `#ffffff`                                | `#1c1c1e`                             | cards, rows                                                                                               | —                                                                                                                                                                                                                                  |
| `--ios-label`                                | `#000000`                                | `#ffffff`                             | primary text                                                                                              | 21.0 / 17.0 on card                                                                                                                                                                                                                |
| `--ios-label-secondary` **(changed light)**  | `#636366` (was rgba .6 → 3.44 FAIL)      | rgba(235,235,245,.6) (unchanged)      | body-secondary, hints, captions                                                                           | L: 5.99 card, 5.37 grouped, 4.68 fill-over-grouped · D: 5.94 card, 6.36 bg, 5.87 fill-over-bg, **4.45 fill-over-card (FAIL)** → text on fill inside cards (unselected segments, tinted buttons) uses `--ios-label` (12.76) in dark |
| `--ios-label-tertiary`                       | unchanged                                | unchanged                             | **decoration only**: placeholders, disabled content, drag-handle tint. Never for essential text or icons. | 1.7 / 2.5 → fails by design; usage restricted                                                                                                                                                                                      |
| `--ios-primary` **(new)**                    | `#0058b8`                                | `#0058b8`                             | filled-button container (selected segment is a card-colored pill, see §5.1)                               | white on it 6.80                                                                                                                                                                                                                   |
| `--ios-on-primary` **(new)**                 | `#ffffff`                                | `#ffffff`                             | content on primary                                                                                        | 6.80                                                                                                                                                                                                                               |
| `--ios-blue` **(changed; = tint/link text)** | `#0058b8` (was `#007aff` → 4.02 FAIL)    | `#409cff` (was `#007aff` → 4.24 FAIL) | links, plain/tinted buttons, active tab, focus ring                                                       | L: 6.80 card, 6.09 grouped, 5.32 fill-over-grouped · D: 6.01 card, 7.42 bg, 4.51 fill-over-card, 5.94 fill-over-bg                                                                                                                 |
| `--ios-destructive` **(new)**                | `#d70015`                                | `#d70015`                             | destructive button container                                                                              | white on it 5.38                                                                                                                                                                                                                   |
| `--ios-red` **(changed; = error text)**      | `#d70015` (was `#ff3b30` → 3.55)         | `#ff6961`                             | error text, destructive plain buttons                                                                     | L: 5.38 card · D: 6.03 card                                                                                                                                                                                                        |
| `--ios-red-soft`                             | `#ffe5e3`                                | `#492222`                             | error banner, "Voided" badge                                                                              | red text on it: L 4.50 · D 4.85                                                                                                                                                                                                    |
| `--ios-success-text` **(new)**               | `#1f7a35`                                | `#30d158`                             | "On" badge text                                                                                           | L 4.79 on soft · D 8.42 card                                                                                                                                                                                                       |
| `--ios-success-soft` **(new)**               | `#e1f7e6`                                | `#1f3727`                             | "On" badge container                                                                                      | D text 6.36                                                                                                                                                                                                                        |
| `--ios-green` **(changed light)**            | `#248a3d` (was `#34c759` → 2.22 vs card) | `#30d158`                             | toggle on-track                                                                                           | UI ≥3: L 4.40 · D 8.42                                                                                                                                                                                                             |
| `--ios-control-border` **(new)**             | `#76767b`                                | `#8e8e93`                             | off-track outline (1px), stepper/field outlines                                                           | UI ≥3: L 4.52 card, 4.05 grouped · D 5.22 card, 6.44 bg                                                                                                                                                                            |
| `--ios-favourite` **(new)**                  | `#a05a00`                                | `#ffd60a`                             | favourite star (icon conveys state)                                                                       | L 5.31 · D 12.05                                                                                                                                                                                                                   |
| `--ios-fill`                                 | unchanged                                | unchanged                             | input/tinted-button container                                                                             | —                                                                                                                                                                                                                                  |
| `--ios-separator`                            | unchanged                                | unchanged                             | hairlines (decorative)                                                                                    | —                                                                                                                                                                                                                                  |
| `--ios-scrim` **(new)**                      | `rgb(0 0 0 / .4)`                        | `rgb(0 0 0 / .4)`                     | sheet scrim                                                                                               | —                                                                                                                                                                                                                                  |

Composites used: fill over white `#efeff0`, over grouped `#e3e3e9`, over dark card `#323236`, over black `#1d1d1f`.
Every container role has an `on-` pairing: primary→on-primary, destructive→white (5.38), red-soft→red,
success-soft→success-text, fill→blue/label. Badges always carry **text** (and an icon for status), never color alone.

### 3.2 Type roles (rem, so text scales with the user's setting)

| Role        | Size / weight                  | Replaces                                          |
| ----------- | ------------------------------ | ------------------------------------------------- |
| large-title | 2.125rem / 700, tracking-tight | NavBar `text-[34px]`                              |
| title       | 1.25rem / 700                  | sheet titles                                      |
| headline    | 1.0625rem / 600                | row primary text, KPI label (hero)                |
| body        | 1rem / 400                     | default                                           |
| subhead     | 0.875rem / 500                 | section headers (`text-sm`)                       |
| footnote    | 0.8125rem / 400                | hints                                             |
| caption     | 0.75rem / 500                  | badges, table header                              |
| caption-min | **0.6875rem (11px) floor**     | tab labels (were 10px), heatmap axes (were 8–9px) |
| numeric     | any role + `tabular-nums`      | all money, counts, KPIs                           |

### 3.3 Spacing and shape

4pt grid (existing Tailwind scale). Page margin 16 compact / 24 medium+. Radius: 8 (small controls, badges = full),
12 (`rounded-xl`: buttons, fields), 16 (`rounded-2xl`: cards), 20 (sheet top corners). All unchanged.

### 3.4 Elevation

| Level | Use                                    | Value                          |
| ----- | -------------------------------------- | ------------------------------ |
| 0     | cards, rows (flat; separated by color) | none                           |
| 1     | sticky nav/tab bars                    | existing blur + hairline       |
| 2     | sheet / side panel                     | `0 -8px 24px rgb(0 0 0 / .12)` |
| 3     | toast                                  | `0 8px 24px rgb(0 0 0 / .18)`  |
| 4     | dragged row (menu generator)           | level 3 shadow + scale 1.02    |

### 3.5 Focus

2px ring in `--ios-blue` with a 2px offset (≥3:1 on every surface; see the `--ios-blue` row). `:focus-visible` only.
Sticky nav and tab bars must not cover focused elements: `scroll-padding-top/bottom` equals the bar heights.

### 3.6 Motion tokens (`src/lib/motion/tokens.ts`)

Springs (standard scheme). anime v5 `spring({ stiffness, damping })` with damping **coefficient** = 2ζ√s:

| Token                    | ζ   | stiffness | damping (coef) | settle (v5 solver, computed) |
| ------------------------ | --- | --------- | -------------- | ---------------------------- |
| `spring.fast.spatial`    | 0.9 | 1400      | 67.35          | 460 ms                       |
| `spring.default.spatial` | 0.9 | 700       | 47.62          | 560 ms                       |
| `spring.slow.spatial`    | 0.9 | 300       | 31.18          | 740 ms                       |
| `spring.fast.effects`    | 1.0 | 3800      | 123.29         | 380 ms                       |
| `spring.default.effects` | 1.0 | 1600      | 80.00          | 460 ms                       |
| `spring.slow.effects`    | 1.0 | 800       | 56.57          | 560 ms                       |

The settle times include anime's 200ms rest window. Perceived motion finishes earlier.

Easing + duration (screen transitions and exits), via anime `cubicBezier(...)` or the CSS equivalent:

| Token                                            | Curve                                     | Duration                        |
| ------------------------------------------------ | ----------------------------------------- | ------------------------------- |
| `enter`                                          | emphasized-decelerate `0.05, 0.7, 0.1, 1` | 400 (screen) / 250 small        |
| `exit`                                           | emphasized-accelerate `0.3, 0, 0.8, 0.15` | 200 (screen) / 150 small        |
| `fade-out` (top-level)                           | standard-accelerate `0.3, 0, 1, 1`        | 100                             |
| `fade-in` (top-level)                            | standard-decelerate `0, 0, 0, 1`          | 200                             |
| `expressive.pop` (rare: success toast icon only) | `0.42, 1.67, 0.21, 0.90`                  | 350                             |
| `enter.small`                                    | standard-decelerate `0, 0, 0, 1`          | 250                             |
| `enter.page`                                     | emphasized-decelerate                     | 300 (forward/back, lateral)     |
| `exit.small`                                     | standard-accelerate                       | 150                             |
| `fade.reduced`                                   | standard `0.2, 0, 0, 1`                   | 150 (every reduced-motion fade) |
| `pulse`                                          | standard, alternate loop                  | 1000 (skeleton)                 |

`--ios-ease` (existing CSS var) stays for CSS-only hover/pressed color changes.

---

## 4. Layout per window class

Breakpoints change from Tailwind's `md` (768) to window size classes: **compact < 600 ≤ medium < 840 ≤ expanded**.
Tailwind v4 `@theme { --breakpoint-medium: 600px; --breakpoint-expanded: 840px; }`. Existing `md:` classes migrate.

|            | Compact (<600)                                                | Medium (600–839)                            | Expanded (≥840)                                                              |
| ---------- | ------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------- |
| Navigation | Bottom tab bar, 5 items, icon + label                         | Bottom tab bar                              | Side bar 240px, grouped, account footer                                      |
| Title      | Large title collapses to inline on scroll                     | same                                        | Large title, no collapse                                                     |
| Content    | 1 column, 16 margin                                           | 1 column, max 720, 24 margin; KPI grid 4-up | max 1200; list–detail panes (below)                                          |
| Sheets     | Bottom sheet, drag handle, detents medium (50%) / large (92%) | Bottom sheet, max-width 600, centered       | **Trailing side panel** 440px (same component, functionally equivalent swap) |
| Orders     | Card list                                                     | Card list                                   | Table (existing 10 columns, sticky header)                                   |

Expanded list–detail: Members, Menu › Items, Option groups, Discounts and Cashiers render the selected item's
sheet content in a right pane while the list stays visible. Menu generator: controls left, sticky PDF preview right.

### 4.1 Page layouts (the rethink, per page; features unchanged, see §10)

**Dashboard (`/`).**

1. Date range bar (calendar-range icon, From → To date inputs, `Today` reset when not today) plus the validation message.
2. **Hero card**: Net sales in large-title numerics with a count-up, and a delta badge (`trending-up`/`trending-down` icon + "▲ 12%" text from the existing `deltaLabel`).
3. Three compact KPI cards: Orders, Items, Avg ticket, each with its delta.
4. Sales over time (full width).
5. Two-up (medium+): Where sales went (Waterfall) · Item mix (Donut).
6. Busy times (heatmap, axis labels 11px, label every 6h as today).
7. All items.
8. Subsidy by program (only when present).
   The skeleton mirrors this grid.

**Orders (`/orders`, now a tab).**

- Nav trailing: `Export` (file-spreadsheet + label), busy label `Exporting…`.
- Filter block: the status segmented control (5 segments, unchanged order and default Paid) and the date range bar (`Last 7D` reset).
- Summary row: "100 of 342" · `Expand all` · `Collapse all`.
- Compact/medium: **order cards**. Row 1: code (mono) + status badge (icon + text; voided = red-soft). Row 2: created · paid time. Trailing: Net (headline) + item count + chevron-down that rotates on expand. The expanded card shows Gross, Discount and Subsidy (columns hidden on cards), then the existing detail (member, lines, options, discounts, voids) and a `Void…` destructive-tinted button for paid orders.
- Expanded: the existing table.
- `Load more` button unchanged.

**Menu (`/menu`, `/option-groups`, `/discounts`).**

- A segmented link bar under the large title: Items | Option groups | Discounts. These are real `<a>` links, `aria-current="page"`, lateral motion.
- Items toolbar row: `Categories` (folder-tree) · `Print menu` (printer → `/menu-generator`). Nav trailing: add (plus) icon button, labelled "Add item".
- Item rows: favourite star (filled, `--ios-favourite`) + name + camera icon if it has a photo. Trailing: price label + **On/Off status button** (44px hit area, text On/Off, success-soft/fill, `aria-pressed`).
- Option groups and Discounts keep their lists and search. Their add buttons are labelled "New option group" / "New discount".

**Item editor sheet (large detent / side panel).** Header: `Cancel` · "Edit item"/"New item" · `Save` (busy `Saving…`). Grouped sections:

1. Basics: Name; VFD name with a live `n/20` counter; Price with the "Ignored — base options set the price." hint; Category select.
2. Status: Active, Favourite (toggles).
3. Photo: 64px preview + Upload/Replace + Remove; "Save the item first, then add a photo."
4. Base options: rows with name/price and a remove icon button; `Add base option`.
5. Option groups: cards; "Customize for this item" toggle (replaces the checkbox); remove icon; `Attach preset` (Picker) · `New one-off group`.
6. `Delete item` (destructive plain), edit mode only.

**Members.** Sticky search (server-side, unchanged). Rows: initials avatar (decorative, `aria-hidden`), name/(no name), phone, points. Detail sheet/pane: Points (large), Order history, `Edit`, `Delete`. Edit sheet: Phone, Name.

**More.** Account card (name · role from `data.user`) → `Change password` → `Sign out` (destructive text, still a POST form to `/logout`). Store / Customer display / Apps groups as in §2.1. Rows are 44px with icon, label and chevron (external-link icon for Music player).

**Child pages.** Each gets a back button. Layout deltas:

- Drawer: a **sticky bottom bar** holds "Total in drawer" + `Save drawer`. Steppers are 44px.
- Settings: grouped cards (Shop: logo, name, receipt footer · Tax & loyalty: VAT, points per ฿ · Customer display: slide duration, promo every N + hint, transition ms) and a sticky Save.
- Images: Promos grid (3-up thumbnails, 1:1, Remove under each) + read-only Menu photos list.
- Cashiers: list with Manager/Off badges; the sheet keeps Change PIN and Delete.
- Menu generator: the compact layout stacks Branding → Items → Preview with a **sticky bottom action bar** (`Download PDF` primary, `Download Excel` tinted). Expanded uses two panes.

**Login.** Centered card, max 400. **Visible labels** above the Username/Password fields (the `name` attributes stay `username`/`password`). The error banner uses red-soft.

---

## 5. Components (system level; pages compose these)

New: `Icon` (Material Symbols Rounded wrapper, §12 Q3: size 20/24, `-fill` variant when active), `IconButton`, `Badge`, `Stepper` (extracted
from Drawer and VoidSheet), `SelectField` (styled native `<select>`), `DateRangeBar`, `ConfirmSheet`, `Skeleton`,
`SegmentedLinks` (nav variant of SegmentedControl), `BackButton`. Updated: all 16 existing `ios/` components.

### 5.1 State matrix

| Component                   | Enabled                                                                                            | Hover (pointer)      | Focused                                                                          | Pressed                                       | Dragged                                    | Selected                                                                      | Disabled                                                        | Loading                                                                                         | Error                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Button filled/destructive   | container + on- role                                                                               | 8% white overlay     | ring                                                                             | scale .97 (spring.fast.spatial) + 10% overlay | —                                          | —                                                                             | 38% opacity; tap still explains via toast where a reason exists | label → `Saving…`-style text, width fixed, double submit blocked (existing `disabled={saving}`) | —                                                                                             |
| Button tinted/plain         | fill / none, blue text                                                                             | 8% blue overlay      | ring                                                                             | scale .97                                     | —                                          | —                                                                             | 38%                                                             | as above                                                                                        | —                                                                                             |
| IconButton (44×44, icon 24) | label color                                                                                        | 8% fill              | ring                                                                             | 10% fill                                      | —                                          | —                                                                             | 38%                                                             | Spinner replaces icon                                                                           | —                                                                                             |
| ListRow (interactive)       | card                                                                                               | 8% fill              | ring (inset)                                                                     | 10% fill                                      | —                                          | —                                                                             | —                                                               | skeleton                                                                                        | —                                                                                             |
| Tab bar / side bar item     | outline icon + secondary label                                                                     | 8% fill (side bar)   | ring                                                                             | 10% fill                                      | —                                          | **blue + stroke 2.5 + `aria-current`**                                        | —                                                               | —                                                                                               | —                                                                                             |
| Segmented (control & links) | fill track                                                                                         | 8% overlay           | ring                                                                             | 10% overlay                                   | —                                          | sliding card-colored pill + label weight 600 + `aria-selected`/`aria-current` | 38%                                                             | —                                                                                               | —                                                                                             |
| Toggle                      | off: fill track + control-border outline                                                           | 8%                   | ring                                                                             | thumb widens 4px                              | —                                          | on: green track, thumb right                                                  | 38%                                                             | —                                                                                               | —                                                                                             |
| TextField / SelectField     | fill container                                                                                     | —                    | 2px blue ring                                                                    | —                                             | —                                          | —                                                                             | 38%, not editable                                               | —                                                                                               | red 2px ring + `circle-exclamation-point` + message below, `aria-invalid`, `aria-describedby` |
| Stepper (−/value/+)         | 44px round buttons                                                                                 | 8%                   | ring                                                                             | 10%                                           | —                                          | —                                                                             | button at 38% at bounds (existing rules)                        | —                                                                                               | —                                                                                             |
| Badge                       | soft container + text (+ icon for status)                                                          | —                    | —                                                                                | —                                             | —                                          | —                                                                             | —                                                               | —                                                                                               | —                                                                                             |
| BottomSheet / side panel    | detent                                                                                             | —                    | focus moves to the first field on open, trapped, returns to the trigger on close | —                                             | handle drag follows the finger 1:1         | —                                                                             | —                                                               | —                                                                                               | —                                                                                             |
| Toast                       | info: label on level-3 card + `circle-check`/`info` · error: red-soft + `circle-exclamation-point` | pauses dismiss timer | —                                                                                | tap dismisses                                 | swipe up dismisses                         | —                                                                             | —                                                               | —                                                                                               | —                                                                                             |
| Order card / menu-gen row   | card                                                                                               | 8%                   | ring                                                                             | 10%                                           | (menu-gen) level 4, `grip-vertical` handle | expanded: chevron rotated, `aria-expanded`                                    | dragDisabled while committing (existing)                        | —                                                                                               | —                                                                                             |

Validation is shown inline under each field (Q5, §12), same copy, focusing the first invalid field.

### 5.2 Icon map (SUPERSEDED by §12 Q3: Material Symbols. Kept for the record.)

Dashboard `chart-column` · Orders `receipt` · Menu `coffee` · Members `users` · More `ellipsis` · Option groups
`sliders-horizontal` · Discounts `percent` · Display images `images` · Print menu `printer` · Cashiers `id-card` ·
Cash drawer `banknote` · Settings `settings` · Music player `eighth-notes` + `external-link` · Change password
`key-round` · Sign out `log-out` · Categories `folder-tree` · Add `plus` · Remove row `circle-minus` · Delete
`trash` · Favourite `star` · Has photo `camera` · Upload `upload` / `image-plus` · Search `search` · Back
`chevron-left` · Row chevron `chevron-right` · Expand `chevron-down` · Expand/Collapse all `chevrons-up-down` /
`chevrons-down-up` · Drag `grip-vertical` · Hide/show in PDF `eye-off` / `eye` · Move price `chevron-left`/`chevron-right` ·
Picker selected `check` · Export `file-spreadsheet` · Date range `calendar-range` · Delta `trending-up`/`trending-down` ·
Success `circle-check` · Info `info` · Error `circle-exclamation-point` · Steppers `minus`/`plus` · Account `user-round`.
All of these were verified present in `@lucide/svelte@1.87.0`. (`music`, `circle-alert` and `trash-2` do **not** exist in 1.x.)

---

## 6. Motion

Architecture (`src/lib/motion/`):

- `tokens.ts`: the springs and curves from §3.6.
- Reduced motion: Svelte's `prefersReducedMotion` (`svelte/motion`).
- `presence.svelte.ts`: a deferred-unmount helper for sheets, toasts and expanders. `open` → mount → `animate()` in. Close → `animate()` out → unmount `onComplete`. Re-open mid-close retargets (anime `composition: 'replace'`). **anime owns both physics and interruption; Svelte only owns mount state.**
- `actions.ts`: `use:pressable`, `use:staggerIn`, `use:countUp`, `use:sheetDrag`. Each calls `animate()` and **`.revert()`s on destroy**.

Every helper checks `prefersReducedMotion` and returns the reduced variant. Nothing blocks input, and every animation can be
interrupted. Navigation uses SvelteKit `onNavigate`/`afterNavigate` in `(app)/+layout.svelte`. A newer navigation cancels and reverts the running one.

### 6.1 Navigation transitions

| Step                              | Pattern                  | Motion                                                                                                                                                                                                                               | Reduced          |
| --------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Tab ↔ tab, side bar top-level     | Top level (fade-through) | `main` fade-out 100 (`fade-out`), then fade-in 200 (`fade-in`); no translate                                                                                                                                                         | fade-in 150 only |
| Items ↔ Option groups ↔ Discounts | Lateral                  | content translateX ±24px → 0 with opacity 0 → 1, `enter.page` 300; direction from segment index; segment pill slides `spring.fast.spatial`. (A fade is needed: the old page's DOM is gone, so without one this would be a jump cut.) | `fade.reduced`   |
| More/Menu → child, and back       | Forward/backward         | enter translateX +32 → 0 (forward) / −32 → 0 (back) with opacity 0 → 1, `enter.page` 300; old page fades out 100. **No full-width slide**: SvelteKit does not keep the old page's DOM.                                               | fade 150         |
| Login → Dashboard                 | Enter                    | fade-in 200                                                                                                                                                                                                                          | fade 150         |

### 6.2 Animated elements

In this table, "fade 150" = `fade.reduced`, "`exit` 150" = `exit.small`, and "`enter` 400" = the §3.6 `enter` screen token.

| Element                                  | Trigger                           | Property                                                                    | Motion token                                                                                                                                     | Reduced-motion alternative         |
| ---------------------------------------- | --------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Bottom sheet                             | open                              | translateY 100% → 0                                                         | `spring.default.spatial`                                                                                                                         | fade 150                           |
| Bottom sheet                             | close (button/Esc/scrim)          | translateY → 100%                                                           | `exit` 200                                                                                                                                       | fade 150                           |
| Bottom sheet                             | handle drag                       | translateY                                                                  | follows finger 1:1; release: dismiss if dy > 30% or v > 0.5 px/ms, with the spring seeded with release velocity; else snap `spring.fast.spatial` | tracks finger; release instant     |
| Side panel (expanded)                    | open/close                        | translateX 100% ↔ 0                                                         | open `spring.default.spatial` / close `exit` 200                                                                                                 | fade 150                           |
| Scrim                                    | open/close                        | opacity 0 ↔ .4                                                              | `spring.default.effects` / 150                                                                                                                   | same (fade is allowed)             |
| Picker, ConfirmSheet                     | open/close                        | as bottom sheet                                                             | as bottom sheet                                                                                                                                  | fade 150                           |
| Toast                                    | appear                            | translateY −16 → 0, opacity                                                 | `spring.fast.spatial` + `spring.fast.effects`                                                                                                    | fade 150                           |
| Toast                                    | dismiss                           | opacity → 0, translateY −8                                                  | `exit` 150                                                                                                                                       | fade 150                           |
| Toast stack                              | sibling removed                   | translateY (FLIP)                                                           | `spring.default.spatial`                                                                                                                         | instant                            |
| Success toast icon                       | appear                            | scale .6 → 1                                                                | `expressive.pop` 350 (the only expressive use)                                                                                                   | none                               |
| Toggle thumb / track                     | change                            | x / background                                                              | `spring.fast.spatial` / `spring.fast.effects`                                                                                                    | instant                            |
| Segmented pill                           | change                            | x, width                                                                    | `spring.fast.spatial`                                                                                                                            | instant                            |
| Button                                   | press / release                   | scale .97 ↔ 1                                                               | `spring.fast.spatial`                                                                                                                            | opacity .7 while pressed, no scale |
| Tab icon                                 | select                            | stroke weight, color                                                        | color 150 CSS (`--ios-ease`); no bounce (frequent action)                                                                                        | instant                            |
| List rows                                | **first load only** (not refetch) | opacity 0 → 1, translateY 8 → 0                                             | `spring.default.effects`; `stagger(30)` capped at the first 8 rows                                                                               | instant                            |
| Skeleton                                 | loading                           | opacity .5 ↔ 1 loop                                                         | `pulse`                                                                                                                                          | static at .7                       |
| Skeleton → content                       | loaded                            | opacity                                                                     | fade 150                                                                                                                                         | fade 150                           |
| Dashboard KPIs                           | data loaded / range changed       | number tween prev → next (formatted with `baht`)                            | `spring.slow.effects`                                                                                                                            | instant                            |
| Order card / row detail                  | expand/collapse                   | height auto, opacity                                                        | `spring.default.spatial` / `exit` 150                                                                                                            | instant                            |
| Expand chevron                           | toggle                            | rotate 0 ↔ 180°                                                             | `spring.fast.spatial`                                                                                                                            | instant                            |
| Editor rows (base option, option, group) | add / remove                      | height + opacity                                                            | `spring.fast.spatial` / `exit` 150                                                                                                               | instant                            |
| Menu On/Off button                       | toggle                            | background color                                                            | `spring.fast.effects`                                                                                                                            | instant                            |
| Void refund amount                       | preview updates                   | opacity crossfade                                                           | `spring.fast.effects`                                                                                                                            | instant                            |
| Menu-gen drag                            | drag                              | svelte-dnd-action FLIP (existing `flipDurationMs: 150`) + level-4 elevation | existing                                                                                                                                         | `flipDurationMs: 0`                |
| Charts (Chart.js)                        | render                            | Chart.js own animation (unchanged)                                          | Chart.js default                                                                                                                                 | `Chart.defaults.animation = false` |
| Login card                               | page load                         | opacity, translateY 12 → 0                                                  | `enter` 400                                                                                                                                      | fade 150                           |

Deliberately **not** animated (frequent actions, principle "quiet for frequent actions"): drawer stepper total,
search-result changes, table refetches, tab-label color beyond 150ms.

Screen readers: animated numbers render the final value in an `sr-only` span. The visible tween is `aria-hidden`.

---

## 7. Content and copy

- **Sentence case** for titles and buttons: "Change password", "Sign out", "New item", "Edit item", "Add item", "Option groups",
  "Display images", "Menu generator" → shown as "Print menu" in nav (page title stays "Menu generator"), "Cash drawer",
  "Edit member". Playwright `getByRole` name matching is case-insensitive substring by default, so `'Sign Out'` still matches `Sign out`.
- **All validation, toast and confirm copy is kept verbatim** (e.g. "Name is required", "Percent cannot exceed 100",
  "VAT must be 0–100", "PIN must be at least 4 digits", "Delete this member? Past orders are kept.",
  "Delete this photo? It is permanently removed from storage and cannot be recovered.", "Owner only", the void toasts
  "Voided — refund ฿x manually" / "Voided — hand back ฿x", the Thai void reason labels "เหตุผล (Reason)", "— เลือกเหตุผล —", "โปรดระบุเหตุผล").
- Confirm sheets: title = the existing confirm text; buttons `Delete` (destructive) / `Cancel`. Discard sheet (Q4):
  "Discard changes?" · `Discard` / `Keep editing`.
- New strings only: `Try again`, `Cancel`, `Keep editing`, `Discard`, `Discard changes?`, `Print menu`, "n/20" counter,
  back-button labels, and aria-labels for icon buttons ("Add item", "New member", "New discount", "New option group",
  "New cashier", "Remove base option", "Remove group", "Remove option").
- Layout allows ~35% text expansion (Thai/English); no fixed-width text containers except numeric columns.

---

## 8. Accessibility

- **Contrast**: §3.1. Every pair **listed in §3.1** was computed, on every surface listed there (card, grouped, fill composites, both schemes). Text is ≥4.5:1 and UI boundaries ≥3:1, with the one dark fill-over-card exception handled by rule. Pairs not listed there (chart colors, heatmap ramp, image scrims) are **not yet computed**. Tertiary is excluded from essential content by rule.
- **Targets**: all interactive elements ≥44×44 (On/Off pills, steppers, menu-gen ‹ › buttons from 24px, eye toggle from 32px,
  sheet header buttons). The 24px AA floor is never crossed.
- **Text scaling**: rem-based roles. Verify at 200%: KPI grid goes 2-up → 1-up, order cards wrap the timestamps, the tab bar keeps labels
  (icons above, labels may wrap to 2 lines).
- **Screen reader**: nav landmarks (`nav aria-label="Primary"`), `aria-current="page"`; sheets `role="dialog" aria-modal aria-labelledby`
  with a focus trap and focus return; toasts in an `aria-live="polite"` region (errors `role="alert"`); `aria-expanded` on order cards;
  `aria-pressed` on On/Off and eye buttons (exists for eye); icon buttons have labels; decorative icons `aria-hidden`.
- **Reduced motion**: every row in §6 has an alternative. Tailwind CSS `transition` utilities are zeroed by a `@media (prefers-reduced-motion: reduce)` rule. Svelte transitions and anime are **not** affected by CSS, so they check `prefersReducedMotion` in JS.
- **Non-color cues**: status badges have text and icons; favourite uses a filled star shape; deltas have an arrow and text; the selected tab has
  stroke weight plus `aria-current`; voided lines keep the strikethrough and "voided ×n" text.
- **Direction**: both locales (en, th) are left-to-right, so no RTL mirroring is required today. Directional motion (forward/back, lateral) and chevrons use logical `inline-start/end`, so a future RTL locale mirrors automatically.
- **Error toasts** persist 6s, pause on hover/focus, and can be dismissed (info stays 2.5s as today).

---

## 9. Pre-change pressure test (per CLAUDE.md)

**Blast radius.** Every manager screen changes. The failures that matter are **loud**: a missing control, broken navigation,
or a sheet that won't close. **Silent** failures are the dangerous class:

- (a) Save sending different payloads. Mitigation: no API-client edits; the save functions move unchanged.
- (b) Dismissing a dirty form losing edits. This already happens today; Q4 proposes a guard.
- (c) Owner-only actions now visible in new places. The backend still enforces this.

No data or schema change. Both deployments (render and on-prem) are affected on the next deploy.

**Explicit assumptions.** §1 A1–A11. Load-bearing and still **unverified**: A7 (SSR import safety), A9 (`MediaQuery`
availability), bundle-size impact of anime + Material Symbols (measure with `vite build` before/after; defer and flag if not measured).

**Reversibility.**

- Frontend-only, with no backend, migration or env change.
- Ship as a branch with incremental commits: tokens → components → shell/nav → pages.
- Rollback = revert the merge (or redeploy the previous render deploy / previous on-prem `build/`), minutes.
- The token contrast fix is independently revertible.

**Blind spots from momentum.**

- _Are we solving the right problem?_ The original ask was "anime.js for a better experience". The layout rethink is the user's choice, but the biggest real UX wins here are the **non-motion** fixes: contrast (F4), desktop sign-out (F2), touch targets (F5) and skeletons. Motion is the smaller part.
- _Is there a simpler path?_ Svelte's built-in `svelte/transition` + `svelte/motion` `Spring` could cover ~80% of §6 without a dependency. anime earns its place via its spring solver with settle-duration, `stagger`, gesture-velocity-seeded springs (sheet drag) and number tweening, but the overlap should be acknowledged.
- _Muscle memory._ Moving Orders, Option groups and Discounts relocates daily-used entries. Discounts and Option groups leave More.
- _What would an outsider push back on?_ "5 tabs + segmented + side bar is three nav systems." Answer: they are the same tree at different widths, and the segmented bar is a lateral peer switch, not a fourth level.

---

## 10. Feature parity matrix (acceptance test)

✅ = kept as-is (restyled) · ↪ = moved (new location) · ⇄ = equivalent control swapped (same behaviour)

| #                        | Feature (today)                                                                                                                                                                                                                                         | Where it lives after                          |                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------- |
| **Shell**                |                                                                                                                                                                                                                                                         |                                               |                                    |
| 1                        | Login: username/password, error banner, username retained on error, `Signing in…`                                                                                                                                                                       | `/login`                                      | ✅ (+ visible labels)              |
| 2                        | Auth guard, fail-closed, redirect to `/login`; `/login` redirect when signed in                                                                                                                                                                         | hooks (unchanged)                             | ✅                                 |
| 3                        | Sign out (POST `/logout`)                                                                                                                                                                                                                               | More › Account; side bar footer               | ✅ ↪ (+ desktop, fixes F2)         |
| 4                        | Change password sheet: current/new/confirm, 3 validations, "Password changed"                                                                                                                                                                           | More › Account; side bar footer               | ✅ ↪                               |
| 5                        | Toasts info/error                                                                                                                                                                                                                                       | ToastHost                                     | ✅ (+ live region, error 6s)       |
| 6                        | Hidden paraglide locale links (root layout)                                                                                                                                                                                                             | root layout                                   | ✅ untouched                       |
| 7                        | Music player external link with magic-link key                                                                                                                                                                                                          | More › Apps; side bar                         | ✅ ↪                               |
| **Dashboard**            |                                                                                                                                                                                                                                                         |                                               |                                    |
| 8                        | From/To date inputs default today; `Today` reset                                                                                                                                                                                                        | Date range bar                                | ✅                                 |
| 9                        | Range validation (3 messages), keep last good data, refetch on change                                                                                                                                                                                   | same                                          | ✅                                 |
| 10                       | First-load spinner; "Couldn't load data"                                                                                                                                                                                                                | skeleton; error + Try again                   | ⇄                                  |
| 11                       | 4 KPIs + delta labels                                                                                                                                                                                                                                   | hero + 3 compact                              | ✅ (+ count-up)                    |
| 12                       | Waterfall, Sales over time (+ empty), Item mix donut (+ empty), Busy times heatmap                                                                                                                                                                      | reordered grid                                | ✅                                 |
| 13                       | All items list (+ empty); Subsidy by program (conditional)                                                                                                                                                                                              | same                                          | ✅                                 |
| 14                       | Bookyman warm-up fetch on mount                                                                                                                                                                                                                         | same                                          | ✅ untouched                       |
| **Orders**               |                                                                                                                                                                                                                                                         |                                               |                                    |
| 15                       | Entry via More                                                                                                                                                                                                                                          | **Tab** + side bar                            | ↪                                  |
| 16                       | Status filter Paid (default)/All/Open/Held/Voided                                                                                                                                                                                                       | segmented                                     | ✅                                 |
| 17                       | Date range default last 7D, `Last 7D` reset, validation                                                                                                                                                                                                 | Date range bar                                | ✅                                 |
| 18                       | "x of total" count; Expand all; Collapse all (disabled when none)                                                                                                                                                                                       | summary row                                   | ✅                                 |
| 19                       | Export .xlsx (range check, filename pattern, `Exporting…`)                                                                                                                                                                                              | nav trailing `Export`                         | ↪                                  |
| 20                       | 10-column table, voided badge, row tap toggles detail, multiple open                                                                                                                                                                                    | table (expanded) / cards (compact, medium)    | ⇄                                  |
| 21                       | Detail: member/phone/points, lines qty−voided, base option, voided strikethrough, options+deltas, discounts/subsidy, void records (kind, reason, text, refund, time, actor, points, items)                                                              | expanded card/row                             | ✅                                 |
| 22                       | `Void…` only for paid; stops row toggle                                                                                                                                                                                                                 | card + table                                  | ✅                                 |
| 23                       | Load more (100/page) `Loading…`                                                                                                                                                                                                                         | same                                          | ✅                                 |
| 24                       | Loading / error / empty states                                                                                                                                                                                                                          | skeleton / EmptyState                         | ⇄                                  |
| 25                       | Void sheet: whole-order, per-line steppers + "n left" + disable rules, reason select (Thai), Other text ≤500, debounced live preview (Calculating…/error/refund/manual-refund method/breakdown/points), Confirm void gating, two toast variants, reload | VoidSheet (header Cancel; sticky Confirm)     | ✅ (whole-order checkbox ⇄ Toggle) |
| **Menu › Items**         |                                                                                                                                                                                                                                                         |                                               |                                    |
| 26                       | List grouped by category, Uncategorized                                                                                                                                                                                                                 | same                                          | ✅                                 |
| 27                       | ★ favourite, 📷 has-photo, price label (≤4 base prices + …)                                                                                                                                                                                             | star/camera icons                             | ⇄                                  |
| 28                       | On/Off quick toggle (no row open)                                                                                                                                                                                                                       | 44px status button                            | ✅                                 |
| 29                       | Empty + `Add item`; ＋ add                                                                                                                                                                                                                              | same; add icon button                         | ✅                                 |
| 30                       | Categories sheet: add, rename (`prompt`), delete (confirm copy), refresh menu after                                                                                                                                                                     | Categories sheet; inline rename; ConfirmSheet | ⇄                                  |
| 31                       | Editor: name, VFD (≤20, truncated), price + base-option hint, category select, Active (F1), Favourite                                                                                                                                                   | editor Basics/Status                          | ✅ (+ n/20 counter)                |
| 32                       | Photo: needs a saved item, upload/replace/remove, preview or name-matched preview or "preview unavailable" or None, png/jpeg                                                                                                                            | editor Photo                                  | ✅                                 |
| 33                       | Base options add/remove                                                                                                                                                                                                                                 | editor                                        | ✅                                 |
| 34                       | Option groups: attach preset (Picker, filtered, disabled when none), one-off group, remove, customize shared↔isolated (one-off can't revert), edit isolated name/options/deltas, shared summary                                                         | editor                                        | ✅ (checkbox ⇄ Toggle)             |
| 35                       | Save: create→promote→base→groups, error prefixes, toast; Delete (confirm)                                                                                                                                                                               | header Save; Delete item                      | ✅ ↪                               |
| **Menu › Option groups** |                                                                                                                                                                                                                                                         |                                               |                                    |
| 36                       | Entry via More                                                                                                                                                                                                                                          | Menu segmented + side bar                     | ↪                                  |
| 37                       | List (name, mode • n options), empty + Create; sheet name/mode/options rows, diff save, delete confirm                                                                                                                                                  | same                                          | ✅                                 |
| **Menu › Discounts**     |                                                                                                                                                                                                                                                         |                                               |                                    |
| 38                       | Entry via More                                                                                                                                                                                                                                          | Menu segmented + side bar                     | ↪                                  |
| 39                       | Client search; list name/Off/Subsidy/value; empty + Create; sheet name, Fixed/Percent, value label switch, Active, Subsidy, 3 validations, delete confirm                                                                                               | same                                          | ✅                                 |
| **Menu generator**       |                                                                                                                                                                                                                                                         |                                               |                                    |
| 40                       | Entry via More                                                                                                                                                                                                                                          | Menu › Items `Print menu` + side bar          | ↪                                  |
| 41                       | Branding 5 fields + background color                                                                                                                                                                                                                    | Branding card                                 | ✅                                 |
| 42                       | Active items by category + Other; drag reorder within category, persisted, optimistic, "Owner only" on 403, disabled while committing                                                                                                                   | Items card (`grip-vertical`)                  | ✅                                 |
| 43                       | Hide/show in PDF; column headers; ‹ › move price; place flat price; Reset                                                                                                                                                                               | same (44px targets)                           | ✅                                 |
| 44                       | Debounced PDF preview, regen spinner, all-hidden message; Download PDF; Download Excel (ignores hidden)                                                                                                                                                 | preview pane; sticky action bar               | ✅ ↪                               |
| 45                       | Loading / error / no active items                                                                                                                                                                                                                       | same                                          | ✅                                 |
| **Members**              |                                                                                                                                                                                                                                                         |                                               |                                    |
| 46                       | Server search; rows name/(no name)/phone/points; empty/no matches; ＋ New                                                                                                                                                                               | same                                          | ✅                                 |
| 47                       | Detail: points, order history (code, +pts, subtotal) / "No paid orders yet."; Edit; Delete (confirm)                                                                                                                                                    | sheet / right pane                            | ✅                                 |
| 48                       | Edit sheet: phone (required), name                                                                                                                                                                                                                      | same                                          | ✅                                 |
| **More / Store**         |                                                                                                                                                                                                                                                         |                                               |                                    |
| 49                       | Cashiers: list, Manager/Off badges, empty + Add; sheet login (create), name, PIN (create, ≥4), Active, Role; Change PIN; Delete                                                                                                                         | `/cashiers` (back → More)                     | ✅                                 |
| 50                       | Cash drawer: 9 denominations, −/+ and typed count, total (th-TH), Save drawer, toast                                                                                                                                                                    | sticky total + Save bar                       | ✅ ↪                               |
| 51                       | Settings: logo upload/remove (cache-busted, "No logo"), shop name, VAT, points/฿, receipt footer, slide seconds, promo every N + hint, transition ms, 6 validations, "Owner only" on 403                                                                | grouped cards, sticky Save                    | ✅                                 |
| 52                       | Display images: add promo (upload), promos list + Remove (confirm, Already removed/Promo removed), empty + Add; read-only menu photos (name, price), empty copy                                                                                         | promos grid + list                            | ⇄                                  |

### 10.1 e2e contract changes (exact)

| Spec line              | Today                          | After                                                                             | Edit needed                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | ------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| login-flow:18          | heading `Dashboard`            | heading `Dashboard`                                                               | none                                                                                                                                                                                                                                                                                                                                                                       |
| login-flow:24,45       | link `More`                    | link `More` (tab bar, compact/medium only; the side bar has no More entry)        | none; these flows run in the **compact** project                                                                                                                                                                                                                                                                                                                           |
| login-flow:31          | link `Discounts` (inside More) | Discounts is in Menu's segmented bar                                              | `getByRole('link', { name: 'Menu', exact: true })` then `getByRole('link', { name: 'Discounts', exact: true })`                                                                                                                                                                                                                                                            |
| login-flow:32          | heading `Discounts`            | page title stays **Discounts** (Option groups page title stays **Option groups**) | none                                                                                                                                                                                                                                                                                                                                                                       |
| login-flow:36          | button `＋ New`                | IconButton aria-label "New discount"                                              | `getByRole('button', { name: 'New discount' })`                                                                                                                                                                                                                                                                                                                            |
| login-flow:40, menu:24 | button `Save`                  | one `Save` (sheet header); the bottom duplicate is removed                        | none (must stay unique)                                                                                                                                                                                                                                                                                                                                                    |
| login-flow:47          | button `Sign Out`              | `Sign out`                                                                        | none (case-insensitive)                                                                                                                                                                                                                                                                                                                                                    |
| menu:15                | link `Menu`                    | `Menu` tab. "Print menu" also substring-matches.                                  | **required**: `exact: true`                                                                                                                                                                                                                                                                                                                                                |
| menu:16                | heading `Menu`                 | page title stays **Menu**                                                         | add `exact: true` (sheet title "New item" is fine, but future-proof)                                                                                                                                                                                                                                                                                                       |
| menu:20                | button `＋` exact              | "Add item"                                                                        | `getByRole('button', { name: 'Add item' })`                                                                                                                                                                                                                                                                                                                                |
| menu:23                | placeholder `50.00` `.first()` | unchanged placeholders                                                            | none                                                                                                                                                                                                                                                                                                                                                                       |
| config                 | no viewport (1280)             | —                                                                                 | run the existing specs in a `compact` project (390×844). Add one new `expanded` smoke spec (1280×800): side bar links reach every page, account footer `Sign out` works. Duplicate accessible names at expanded (Discounts in side bar + segmented bar; Sign out in footer + More) are avoided by scoping that spec to `getByRole('navigation', { name: 'Primary' })` (F3) |

---

## 11. Implementation order (after approval)

1. Tokens + contrast fixes + `src/lib/motion/` + reduced motion (no visual layout change yet). Verify: `npm run check`, unit tests, a contrast re-run.
2. Install `animejs@5.0.0`, `@material-symbols/svg-400@0.49.0`; record the `vite build` client bundle size before/after.
3. Component library (§5) with the motion from §6.
4. Shell: breakpoints, tab bar (5), side bar + account footer, back buttons, navigation transitions.
5. Pages in parity-matrix order. Each page is done only when its §10 rows are checked off in the running app at 390px and 1280px.
6. e2e edits from §10.1; run against the live backend (`BACKEND_URL=http://100.86.43.70:8085 npx playwright test`).

---

## 12. Decisions (user, 2026-12-03)

| Q       | Decision                                                 | How it is built                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1 (F1) | **Fix** the Active toggle                                | Frontend only; no backend change. `PATCH /menus/:id` ignores `active` (backend `menuRequest` has no such field), but Create/Update return the saved menu, `active` included. After that call, if `returned.active !== fActive`, call the existing `PATCH /menus/:id/toggle` (which also broadcasts `menu_status` to the POS, exactly like the list pill). Comparing against fresh server state keeps a Save retry from double-flipping.                                                                                                                                                                                                        |
| Q2      | **Pre-disable owner-only controls for staff**            | `isOwner = page.data.user.role === 'owner'`. Owner-only per `../mulan/main.go` (verified 2026-12-03): every catalog/member/cashier/settings/display write, menu reorder, **voids and drawer writes** (`RequireManagerOrPIN` accepts only an owner token or a manager PIN), and the reads `GET /reports/*` (Orders) and `GET /display/promos`. Staff see a persistent "Owner only" banner on affected pages, write controls disabled, and Orders/Display images show an "Owner only" empty state instead of a failing fetch. Client-only actions (PDF/Excel download, Change password) stay enabled. The backend remains the enforcement point. |
| Q3      | **Material Symbols** (Rounded, weight 400)               | `@material-symbols/svg-400` 0.49.0 (Apache-2.0). Only the used SVGs are imported via `?raw` in one registry (`src/lib/icons/registry.ts`) and rendered with `fill="currentColor"`. Outline = default, `-fill` variant = active/selected. Replaces the Lucide map in §5.2 (see below).                                                                                                                                                                                                                                                                                                                                                                   |
| Q4      | **Add "Discard changes?"** when dismissing a dirty sheet | `BottomSheet` takes a `dirty` flag. Scrim tap, Esc, drag-dismiss and Cancel on a dirty sheet open a ConfirmSheet ("Discard changes?" · `Discard` / `Keep editing`). Closing after a successful save is never guarded.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q5      | **Inline validation** under fields                       | Same rules and same copy as today, shown under the offending field (`aria-invalid`, `aria-describedby`); focus moves to the first invalid field. Server/network errors stay as toasts.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Q6      | **Tab order confirmed**                                  | Dashboard · Orders · Menu · Members · More                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q7      | **Display settings stay on Settings**                    | unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Q8 (F6) | **Debounce Members search**                              | 250 ms; the list keeps its rows while refetching.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### 5.2 (revised): Material Symbols Rounded map

Dashboard `bar_chart` · Orders `receipt_long` · Menu `local_cafe` · Members `group` · More `more_horiz` · Option groups `tune` ·
Discounts `percent` · Display images `photo_library` · Print menu `print` · Cashiers `badge` · Cash drawer `payments` · Settings
`settings` · Music player `music_note` + `open_in_new` · Change password `key` · Sign out `logout` · Categories `category` · Add `add` ·
Remove row `do_not_disturb_on` · Delete `delete` · Favourite `star` (filled) · Has photo `photo_camera` · Upload `upload` /
`add_photo_alternate` · Search `search` · Back `arrow_back_ios_new` · Row chevron `chevron_right` · Expand `keyboard_arrow_down` ·
Expand/Collapse all `unfold_more` / `unfold_less` · Drag `drag_indicator` · Hide/show in PDF `visibility_off` / `visibility` · Move
price `chevron_left`/`chevron_right` · Selected `check` · Export `table_view` · Date range `date_range` · Delta `trending_up` /
`trending_down` · Success `check_circle` · Info `info` · Error `error` · Steppers `remove` / `add` · Account `person` · Owner only `lock` ·
Close `close`. All names verified present in `@material-symbols/svg-400@0.49.0/rounded` (both outline and `-fill`).
