# Coverage

This page lists the screens checked against a local capture of a real Cognigy page. Captures stay private, so this list is how contributors know what has been checked.

The sections below are dated by when each was checked. The source is now at 0.15.1. The older capture survey was last run on 2026-10-27, against 0.14.100. In that capture survey, each listed screen was put in Dark and sampled for remaining light surface; results were between 0% and 4%, with no refused component family. This is a historical capture result, not evidence for source changes committed on 2026-10-28 or a live startup/transition acceptance. See the [current source checkpoint](STATUS-2026-10-29.md).

## Authoring

`ai-agent-jobs`, `connection-editor`, `connections`, `contacts`, `endpoint`, `extensions`, `flow-attached-flows`, `flow-attached-lexicons`, `flow-chart`, `flow-default-context`, `flow-nlu`, `flow-settings`, `flow-slots`, `flows`, `functions`, `global-search`, `global-tasks`, `goals`, `handover-providers`, `knowledge`, `knowledge-drawer`, `knowledge-sources`, `knowledge-type`, `lexicons`, `locales`, `logs`, `members`, `nlu-connectors`, `packaging`, `project-dashboard`, `project-dashboard-menu`, `project-switcher`, `scenario-modal`, `scenarios`, `simulations`, `simulator`, `tokens`, `trainer`, `trainer-menu`, `trainer-preset`

## Admin Center

`audit`, `audit-detail`, `connection-editor`, `connection-menu`, `connections`, `dashboard`, `llm-detail`, `llms`, `new-user`, `ops`, `ops-license`, `user-detail`, `users`

## Insights

`analysis`, `business`, `calendar`, `configuration`, `conversations`, `endpoint-filter`, `engagement`, `goals`, `live-agent`, `nlu`, `overview`, `period`, `report-menu`

## Project index

`index`, `menu`

## Unified layout (Nov 2026)

Verified on 2026-11-30, against development builds loaded unpacked in a signed-in Chrome on trial.cognigy.ai.

**Families:** these screens are painted by `c26-page` (module pages and the flow editor stage), `global` (dialogs, popovers, menus) and `chat` (interaction and AI Assist panels), with the sidebar shell and top bar in `shell`. Paint is in the `cg-dark` CSS layer so it outranks the app's layered `!important` utilities. See [ARCHITECTURE.md](ARCHITECTURE.md).

**Screenshots:** Dark mode on the unified layout is shown in `docs/images/ui-projects-home.jpg`, `ui-flows.jpg`, `ui-flow-editor.jpg`, `ui-edit-node.jpg` and `ui-admin-center.jpg`, with names and project titles replaced by placeholders.

**Surfaces:** the sidebar shell and top bar, `/projects` home, module list and table pages (flows, AI Agents, Knowledge, Connections, Extensions, Logs and others), create panels, Radix popovers, menus and dialogs, native confirmation dialogs including the delete warning tile, the flow editor stage with node and Edit Node panels, AI Agent builder tabs, interaction and AI Assist chat panels, the refreshed Admin Center (users, Create new User drawer, Included models) and Ops metric cards, Insights KPI values, and the empty knowledge store gallery.

**Method:** roughly 105 states were captured as computed-style snapshots from the live DOM, replayed headless against the real adapters to read `refusedFamilies` and `refusalSites`, then spot-checked live. In Chrome the `data-cg-refused` attribute on `<html>` (development builds only) names any refused family. Contracts in `tests/browser/workspace-contracts.js` cover each fix. A separate set of synthetic performance contracts bounds marker writes per pass on a 2,000-row list, a 1,500-node flow and a 500-mutation portal burst; its timings are advisory and are not a hosted load measurement. Original, pause and teardown restore is asserted by the contracts; it was not re-run in live Chrome for every state.

**Intentionally native:** Admin voice and telephony pages outside the voice admin route, Monaco editor content, and images, avatars and other media.

**Live re-scan, 2026-11-30 (later):** every project module route, `/projects`, the flow editor stage with category tints, the New Flow panel, the New endpoint type chooser, Extensions, the AI Assist panel with real chat history and its history list, and Admin Center dashboard, users, audit events, global LLMs and the Ops Center overview were scanned for light surfaces and `data-cg-refused` in a signed-in Chrome. The fixes from that pass (flow-chart category tints, top bar and layout holder, AI Assist frame and toggle, Extensions version badges, Projects home badges and skeletons, Admin disabled headings, startup holder) were re-checked live after reload. Brand logo mats in the endpoint chooser stay native by design.

**Not covered:** the Knowledge store wizard beyond its first screen (needs an embedding model), endpoint creation past the type chooser, later AI onboarding steps, the Build Mode dropdown (not shown in the trial project), Ops Center Alerts, Errors, Voice, Endpoints, Flows and Handover tabs (locked behind an upgrade in the trial), and a live Original-mode sweep (the popup cannot be driven from the test tools; restore is covered by contracts).

**Remaining gaps:** populated card galleries other than flows and tables, and any screen not listed here. "Dark · some areas kept original" is still the expected popup label on project and workspace routes.

## Load flashes

Measured on 2026-12-01 in a signed-in Chrome with the System preference resolving dark. A same-origin window was sampled every 100 ms (50 ms for in-app navigation): the first opaque background under six viewport points was read from computed styles. This catches DOM paint; it cannot see frames before first paint or compositor-only frames.

| Moment | Before | After |
|---|---|---|
| Hard load: `/projects`, ai-agents-v2, flows, endpoints-v2, simulator-v2, bare `/admincenter` | No light frames | No light frames |
| Hard load: Admin Center dashboard | Screenshots were white from about 2 s to 7 s in an earlier run, while every computed background read dark | No light DOM frames. A white screenshot with dark computed styles is a frame before first paint, which CSS cannot reach |
| Hard load: knowledge-v2 | Fully white loading frame seen in an earlier run (empty layout holder before the AI Assist aside mounts) | Dark throughout. The startup canvas now also covers a lone empty holder |
| Hard load: retired project `/dashboard` (redirects to `/projects`) | White from 0.9 s to 9.5 s: the route was unsupported, so the canvas was dropped | Dark throughout. The canvas is kept through the redirect, like bare `/admincenter` |
| In-app navigation through flows, ai-agents-v2, knowledge-v2, endpoints-v2, simulator-v2, connections-v2, logs-v2, functions-v2 and `/projects` | Not measured | No light frames at 50 ms sampling |

Project cards on `/projects` carry a 3 px yellow colour stripe. That stripe is content, not a flash.

**Not measured or out of scope:** Insights opens on a page this sampler could not read after redirecting. Dialogs, menus, toasts and the AI Assist panel were not re-sampled in this pass; their paint is applied in the same mutation pass that mounts them. Frames before first paint come from the browser, not the page. iframes, Monaco, canvas and media are PROTECTED and never get filters. Original mode sets no startup attribute, so no startup rule can paint it dark.

## Live follow-up and known gaps

- **Dashboard startup repair verified, 2026-10-29:** a native reload filmstrip on `7185752a` revealed a 3.8-second white main-area interval. Pending-picker, empty-analytics and zero-dot chart phases were repaired in `e0ca18ad`. Its exported reload trace has 312 visually reviewed frames across eight sheets, all application surfaces dark through startup/loading and settlement; automated light-area checks flagged zero frames. Original restoration passed. This verifies the recorded dashboard journey; other routes and general hosted performance remain outside this result. See the [source checkpoint](STATUS-2026-10-29.md).
- **Resource-link focus repair verified live, 2026-10-29:** Tab focus on a Get Started link made old `e0ca18ad` reject the dashboard and turn white. Fixed `8b274cb5` retained dark canvas/card ownership through focus, focus movement, DevTools cleanup and popup use. Original restored native paint and removed markers; System was restored and focus checked again. This supplies a reliable reproduction and repair for the cleanup-time symptom. See the [source checkpoint](STATUS-2026-10-29.md).
- **Intent Trainer filter-preset menu repair verified live on 2026-10-29:** candidate `7185752a` retained dark styling through trigger hover, opening, keyboard focus and Escape. Original restored native colours and cleared paint markers; the prior System preference was restored. This closes the recorded settled-menu mismatch. See the [current source checkpoint](STATUS-2026-10-29.md) for evidence and remaining startup/performance limits.
- **Live sweep, 2026-12-01:** every project, Admin Center, Ops Center and Insights route was swept in a real Chrome with test items created and deleted. Fixes are in `main` with contracts. The sweep was stopped after these gap targets, so they are **not yet checked live**:
  - Node states on the chart: selected, multi-select box, disabled.
  - AI Agent saved and populated states beyond the knowledge store list.
  - Knowledge source detail: chunk list, chunk editor, source status.
  - Legacy `/endpoint/<id>` editors (Voice Copilot, Live Agent Assist).
  - Contact profiles detail and create, and the saved Agent Copilot config list.
  - Toasts across modules, global top-bar search with results.
  - Project dashboard widgets, Admin Center organisation settings and admin project list.
  - Insights transcript detail pane and Live Agent widgets.
  - Original mode, pause and light-OS System on the live app (covered by contracts only).
  - Hover and focus-visible states on table rows, buttons and tabs.
  - First navigation from a blank tab (possible browser-level white first paint).
- Screens missing from this list have not been captured. They may stay partly or fully light. A capture of a missing screen is a useful first contribution; [CONTRIBUTING.md](../CONTRIBUTING.md#screen-captures-adapter-work) explains how to make one.
- To find a refused family in a development build, read the `data-cg-refused` attribute on `<html>` (family and `adapters.js` line). Release builds never write it.
- The popup shows **Dark · some areas kept original** on every project or workspace route. On its own, that label does not mean anything on the page is light.
