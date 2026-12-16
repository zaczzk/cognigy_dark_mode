# Architecture

This is a Manifest V3 extension with no build step and no dependencies. Every file in `extension/` ships exactly as written, except `build.js`, which the packager rewrites.

## Runtime flow

```
manifest.json
 ├─ content_scripts (trial.cognigy.ai, document_start): sites.js + bootstrap.js   ← tiny route gate
 └─ background: worker.js                                                          ← sole writer of site registry

worker.js ── registers per-site scripts with chrome.scripting ──▶ on approved app routes:
   startup-{dark|system}.js + startup.css   paint the app canvas and existing narrow startup structures
   entry-{dark|system}.js + startup.css     canvas only on / and /login, so the redirect into the app does not flash white
   sites.js, bootstrap.js, build.js, core.js, adapters.js, content.js
   palette.css, application.css

bootstrap.js ── validates registry entry + route ──▶ CogGraphiteStart() in content.js
content.js   ── one MutationObserver → owners map mutations to component families
             ── CogGraphiteAdapters.qualify(doc, loc, own, onlyFamilies)
adapters.js  ── reads DOM + computed colours, collects plans, rejects failing families,
                then one commit loop calls own(el, name, value, family)
application.css ── paints [data-cg-*] markers with palette.css tokens (--cg-*)
```

## Design token layer

The Nov 2026 UI defines its whole palette as CSS custom properties, one copy per microfrontend, under `@scope([data-scope="…-microfrontend"])` plus `c26-foundation` (about 300 names: `--neutral-*`, `--primary-*`, `--card`, status and hue scales). `startup.css` overrides about 60 of them on `[data-scope="c26-foundation"]` and `[data-scope$="-microfrontend"]` roots, inside `@layer cg-dark`, while `data-cg-startup` is set and `data-cg-native-read` is not (adapters therefore still read native values). This is pure CSS: it applies when the stylesheet loads, costs no JavaScript, and covers any new page built from the same design system. Pale tints are `color-mix`ed from the app's own hue tokens. What it cannot reach are colours the app hard-codes (for example `bg-white`, which uses `--color-white` and is also the ink of `text-white`); the adapters paint those. To cover a new token, add it to both copies (dark and system) in `startup.css`.

## Cascade layer `cg-dark`

The Nov 2026 Cognigy UI is built with Tailwind, whose `!` utilities sit in a CSS layer. A layered `!important` declaration beats an unlayered `!important` one, so theme paint written without a layer lost to the app. `startup.css` declares `@layer cg-dark;` first, and `application.css` wraps all its rules in `@layer cg-dark{...}`. Every declaration inside is `!important`, which makes the theme win over the app's layered rules keyed on `data-cg-*` markers (application.css) or on `data-cg-startup` plus `[data-scope]` roots (startup.css tokens). Do not add unlayered theme rules.

## Modes

`core.js` accepts three saved modes per site: `native` (shown as Original), `dark` and `system`. A site with no saved record defaults to `system`, and a malformed record fails back to `native`. `requestedDark(mode, osDark)` is true for `dark`, or for `system` when `prefers-color-scheme: dark` matches. The controller clears all paint and reports status `forced` when `forced-colors: active`, and `unsupported` when the browser lacks the Navigation API or nothing could be painted. The **Higher contrast** choice is a separate global record (`cogDepth.contrast.v1`).

## Component families in the unified layout

The Nov 2026 Cognigy UI is built from shared Tailwind and shadcn components with Radix portals. Three families cover most of it:

- `c26-page`: the content of `<main>` on project pages (module lists and tables, create panels, the flow editor stage, AI Agent builder tabs and the refreshed Admin Center and Insights pages). Every known light surface is repainted and every text leaf must carry known ink, otherwise the family writes no markers (token colours still apply inside the unified layout).
- `global`: popovers, menus, dialogs and native confirmation portals. Portals are routed back to the family through `data-cg-owner`.
- `chat`: the interaction panel and the AI Assist panel.

Media artwork, Monaco editor content and the admin voice and telephony pages are never painted.

## Diagnostics

`content.js` writes `data-cg-refused` on `<html>` (for example `inspector@1650`: family and `adapters.js` line) only when `build.candidateId==='development'`, that is, in source builds. The packager freezes a real candidate ID, so release builds never write it. In every build, `GET_STATUS` returns `refusedFamilies`, `activeFamilies` and `reasonCodes`.

## Performance contracts

`tests/browser/performance-contracts.js` runs the real controller and adapters over synthetic pages (a 2,000-row list, a 1,500-node flow, a 500-mutation portal burst). It asserts structurally that marker writes per pass stay bounded and that a portal mutation re-runs only the families the `owners` map names. Qualification time is advisory and never fails the run. Cost is kept down by design: one MutationObserver, reads before writes, one commit loop, no polling and no network access.

## Startup exception

`startup.css` paints before `qualify()` has run, so it cannot use markers. It selects existing structure directly: the design-token block on `[data-scope]` roots and the `bg-white` rules, and canvas backgrounds on `html`, `body`, `#app-container`, `#platform-agent-app-wrapper` and the projects banner. The token block and the wrapper and banner rules switch off under `data-cg-native-read`; the `html`/`body`/`#app-container` canvas rules do not. Everything switches off on Original, because `data-cg-startup` is removed.

## Files

| File | Role |
|---|---|
| `core.js` | Pure helpers: mode parsing (`native` / `dark` / `system`), the preference key `cogDepth.v1.<site>`, and `routeFamily()`, which gives a route name for status. Unit-tested. |
| `sites.js` | Pure enrolment contract: validates hostnames and path prefixes, excludes the public cognigy.com, and maps a URL to its logical app path. |
| `worker.js` | Service worker. Owns the site registry (`cogDepth.sites.v1` in `chrome.storage.local`) and reconciles registered content scripts with the granted permissions. Handles `SITES_LIST`, `SITE_ENABLE`, `SITE_PAUSE`, `SITE_REMOVE` and `SYNC_STARTUP` from the popup, and `CG_ACTIVATE` / `CG_VERIFIED` from pages. |
| `bootstrap.js` | Per-page gate. Does nothing outside admitted routes (`/projects`, `/project`, `/admincenter`, `/insights`). Starts or stops the controller on navigation and when the registry changes. Answers `CG_ENSURE`. |
| `content.js` | Controller. Contains `own(el, name, value, family='palette', transition)`, which is the only marker writer. Also holds the mutation-to-family routing (`owners`), colour-transition guards during rechecks, and exact restoration. Answers `GET_STATUS` with `refusedFamilies`, `activeFamilies` and `reasonCodes`. |
| `adapters.js` | Most of the code: the positive registry of known Cognigy surfaces, grouped by component family. See [AGENTS.md](../AGENTS.md#adapters). |
| `application.css`, `palette.css` | Paint rules keyed only on `data-cg-*` markers, and the colour tokens. |
| `popup.*`, `site-ui.js` | Toolbar popup. Its two views are the current site's appearance and the saved-sites manager. |
| `build.js` | Build identity. In source its candidate is `development`; the packager freezes a real ID. |

## Releases and the dev install (maintainers)

- `python scripts/package-extension.py --label <name>` freezes `extension/` into `releases/<name>/`, writing a zip and a `receipt.json` with SHA-256 hashes. It never overwrites an existing release.
- `python scripts/stage-chrome-development.py --release <name>` copies a frozen release into `chrome-development/extension/`. That is a stable unpacked path, so Chrome keeps the same extension ID and settings across updates.
  - The script refuses to run if that folder was hand-edited. Revert any edits first.
- Both folders are local-only. Keep at most two release checkpoints, and publish zips as GitHub Releases.

[STATUS-2026-10-29.md](STATUS-2026-10-29.md) is a historical checkpoint from 0.14.100; use [COVERAGE.md](COVERAGE.md) for what is verified now. The broad unqualified page-frame fallbacks added on 2026-10-28 were removed because they overrode adapter refusals and native opt-outs. Startup CSS does not establish that every route or transition is flash-free.
