# Consolidate Real Streamly Settings into the tvOS Settings App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the tvOS Settings app (`/settings` + Home dock settings app) expose the real Streamly settings sections and remove the placeholder-only demo rows.

**Architecture:** The tvOS `SettingsApp` keeps its glass split shell (`tvos-split-420`, `liquid-glass-sidebar`, `liquid-glass-surface`) and gains the real sections from the pre-consolidation settings surface, rendered via the existing primitives in `src/components/settings/` and the existing preference/auth contexts; placeholder demo sections are dropped.

**Tech Stack:** React + TypeScript (`src/tvos/components/SettingsApp.tsx`), vitest + Testing Library, CSS custom properties in `src/tvos/styles/`.

**Spec:** `docs/superpowers/specs/2026-12-09-tvos-settings-consolidation-design.md`

## Global Constraints

- tvOS design tokens/motion/focus contracts stay frozen: `data-focus-id` / `data-focus-state` on registered controls, ≥24px interactive targets, tvos motion tokens, reduced-motion guard.
- Diagnostics go through `src/utils/debugLogger.js`; no bare `catch {}`, no raw `console.*` in `src/`.
- Frozen data/UI contracts (`normalizeResult`, React Query keys, localStorage keys, routes) stay unless the user orders a migration.
- Gates: `npm run lint`, `npm run test`, `npm run build`; record results in `docs/task.md`.
- Desktop-only repo; responsive web layout still in scope (container queries).

## Review Focus

- Placeholder-only rows are removed from rendered output, not merely visually hidden.
- Preference writes persist via `setPreference` / `resetPreferences` (no new local-only duplicate state where a real preference exists.
- Every rendered control stays registered with the tvOS focus manager and keeps ≥24px targets.
- New sections keep the tvOS glass visual language and the split-shell scroll contract (no clipping at stage bottom).

---

## Tasks

### Task 1: Pin the consolidated settings contract with failing tests

**Files:**
- Modify: `src/__tests__/settings/tvosSettingsApp.test.jsx`

**Interfaces:**
- Consumes: current tvOS SettingsApp props (`screenSaverCategory`, `hiResLossless`, `largerText`, `onLaunchScreenSaver`, `onClose`) and demo sections.
- Produces: expectations for the consolidated section set the implementation must satisfy.

- [ ] **Step 1: Write the failing tests**

Add cases pinning the target contract:

```jsx
// Real sections must be present in the tvOS settings surface.
for (const label of ["Playback", "Subtitles", "Servers", "Account", "Notifications", "Data", "Appearance"]) {
  expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
}
expect(screen.getByRole("heading", { name: "Screen Saver" })).toBeInTheDocument();

// Placeholder-only demo rows must be gone from the app settings surface.
expect(screen.queryByRole("button", { name: /Remotes and Devices/ })).not.toBeInTheDocument();
expect(screen.queryByText(/tvOS 27\.2 \(24K610\)/)).not.toBeInTheDocument();
```

Keep existing passing tests for the Screen Saver category checkmark and toggles green where the real sections subsume them.

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `npx vitest run src/__tests__/settings/tvosSettingsApp.test.jsx`
Expected: FAIL (real sections not yet rendered; placeholder sections still present).

- [ ] **Step 3: Commit the red contract**

```bash
git add src/__tests__/settings/tvosSettingsApp.test.jsx
git commit -m "test(ui): pin consolidated tvos settings contract"
```

### Task 2: Render real sections and remove placeholder rows in the tvOS Settings app

**Files:**
- Modify: `src/tvos/components/SettingsApp.tsx`
- Test: `src/__tests__/settings/tvosSettingsApp.test.jsx`

**Interfaces:**
- Consumes: SettingsApp props from Task 1 (plus preference callbacks added in Task 3 — keep component props additive and optional where a callback is not yet wired).
- Produces: `SettingsApp` renders the real section set and no placeholder-only sections.

- [ ] **Step 1: Write the failing test** (if not landed in Task 1)

- [ ] **Step 2: Run test to verify fail**

Run: `npx vitest run src/__tests__/settings/tvosSettingsApp.test.jsx`

- [ ] **Step 3: Implement minimal real-section rendering in `SettingsApp`**

Approach: keep the existing `tvos-split-420` shell; switch the sidebar section list to the real tabs (All / Playback / Subtitles / Servers / Account / Notifications / Data / Appearance, plus Screen Saver reachable via Control Center / Home); render each real section's detail pane using existing `src/components/settings/*` primitives; drop the demo-only sections (Remotes and Devices placeholder rows, static System version row, static audio-format row).

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run src/__tests__/settings/tvosSettingsApp.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tvos/components/SettingsApp.tsx src/__tests__/settings/tvosSettingsApp.test.jsx
git commit -m "feat(ui): render real settings sections in tvos settings app"
```

### Task 3: Wire real preference writes and shared state

**Files:**
- Modify: `src/tvos/components/SettingsApp.tsx`
- Modify: `src/pages/SettingsPage.jsx`
- Modify: `src/pages/HomePage.jsx`

**Interfaces:**
- Consumes: `usePreferences()` (`setPreference`, `resetPreferences`), `useAppAuth()`, server order from preferences.
- Produces: Settings controls write real preferences; screen-saver / larger-text / hi-res state either backed by real prefs or clearly scoped as tvOS-local.

- [ ] **Step 1: Wire preference-backed controls**

Map old settings rows to preferences: autoplay, autoSkipIntro, stillWatching, seekTime, muteTrailers, autoSubtitles, defaultLanguage, subtitleFont/size/color, servers (`serverOrder`, reorder/reset), theme/accent/`detailViewType`/`episodeViewStyle`/`useImageLogos`/`trailers`/`spoilerFreeMode`, ambient/dynamic/reduceMotion as applicable.

- [ ] **Step 2: Run focused tests**

Run: `npx vitest run src/__tests__/settings src/__tests__/context 2>/dev/null || npx vitest run src/__tests__/settings`
Expected: PASS.

- [ ] **Step 3: Commit**

### Task 4: Styling, focus, and full gates

**Files:**
- Modify: `src/tvos/styles/*.css` (add/extend glass styles for new sections; keep incumbent rules untouched).
- Modify: `docs/task.md`.

**Steps:**
- [ ] Add/extend tvOS glass styles for real sections (sidebar rows, option rows, dropdown, server list) so they match the incumbent visual language; no mobile-override regressions.
- [ ] Verify reduced-motion / focus contracts via style tests.
- [ ] Run full gates: `npm run lint`, `npm run test`, `npm run build`.
- [ ] Update `docs/task.md`.

### Task 5: Final commit and push

- [ ] Run gates green, commit remaining docs/test fixes, push (`git push` via credential manager).

---

## Execution handoff

**Plan complete and saved to `docs/superpowers/plans/2026-12-09-tvos-settings-consolidation.md`.**

Please review the plan. Does it capture what you want?

Which execution approach should we use?

- **Subagent-driven** — a fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** — I implement every task myself in this session, then one fresh reviewer on the most capable model checks the whole branch. Cheapest and fastest.

**For this plan I recommend Native**, because the tasks are tightly coupled on the `SettingsApp` prop/state interfaces and there are five of them — one reviewer pass on the finished branch is the highest-value check.

Does the plan capture what you want, and which approach should we use?
