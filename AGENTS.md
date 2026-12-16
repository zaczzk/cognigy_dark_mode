# AGENTS.md

Instructions for AI coding agents working in this repo. Humans: [CONTRIBUTING.md](CONTRIBUTING.md) has the same rules plus setup.

## What this is

A Chrome Manifest V3 extension that recolours the Cognigy.AI web app dark. Plain JavaScript and CSS, no build step, no dependencies. The shipped code is `extension/`. Runtime flow and file roles: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Working style

- Work autonomously. Decide, record the decision in the commit message, and continue. Pushing a branch and merging to `main` under the conditions below is pre-authorised; anything else irreversible or outside this repo needs a human.
- Fix the cause, not the symptom. Before adding a component rule, ask whether a design token, a shared selector or an existing slot already covers the case. Many one-off patches are a sign the approach is wrong.
- Prefer designs that survive the app changing slightly (new pages, renamed classes, new components) without re-validating every screen.
- Push and merge when unit tests, the contract build and the headless contracts pass. Never force-push `main`.
- Bump `extension/manifest.json` `version` only when preparing a release, once, at the end of the work.
- `chrome-development/extension/` (if present) and `releases/` are generated, hash-verified copies. Regenerate them with the packaging scripts; never hand-edit them.
- Never reformat `adapters.js`. Its dense style is intentional, and whole-file diffs are unreviewable.

## Commands

| Task | Command |
|---|---|
| Unit tests (Node 22+) | `node --test "tests/*.test.cjs"` |
| Build browser contract pages | `node tests/browser/build.cjs` |
| Run browser contracts headless (needs Chrome) | `node tests/browser/run-headless.cjs` |

## Invariants

- **Colour only.** Never change geometry, typography, opacity, shadow geometry or motion timing. Never apply filters or blend modes to media or its ancestors.
- **Privacy.** Required permissions are `storage`, `activeTab` and `scripting`; host access is `trial.cognigy.ai` plus the optional per-site `https://*/*` grant. No new network calls. Never read input values or page text into storage or messages. `tests/extension.test.cjs` asserts the permissions; change it only in the same commit as a permission change a feature genuinely needs, and say why in the message.
- **Cheap at runtime.** `content.js` has one MutationObserver, at most one 250 ms settled-retry timer per refused family, and a few targeted event listeners (pointer, focus, change, visibility) that requalify specific owners. Do not add observers, timers, polling or per-frame work. The token layer needs no JavaScript to apply; each `qualify()` pass still toggles `data-cg-native-read`, which restyles every `[data-scope]` subtree, so keep passes narrow (`owners`) rather than adding full passes.
- **Exact restoration.** Original mode, pause, route exit and teardown must leave the page exactly as native. Everything is gated on root markers and removed with them.
- **Never commit** captures of real accounts (`*-fixture.html`, `*-fixture-source.json`), screenshots other than the sanitised `docs/images/ui-*.jpg`, `docs/images/popup-*.png` and `docs/images/store/*.png`, `evidence/`, `releases/`, `baselines/`, `chrome-development/`, `_bmad*`, generated `tests/browser/*.generated.*` and `composed-*` files. `.gitignore` is default-deny at the repo root and in `tests/`, but `docs/`, `extension/`, `scripts/` and `.github/` are allowlisted whole, so never save captures or screenshots there; a new tracked file at the root or in `tests/` needs an explicit `!` rule.
- README screenshots must be sanitised first: placeholder names (`example@nice.com`, last name `Example`), no real project or item titles, no test items.

## How painting works (in order of preference)

1. **Design tokens (baseline).** The Nov 2026 UI ships one copy of its palette per microfrontend (`@scope([data-scope="…-microfrontend"])` and `c26-foundation`): `--neutral-*`, `--primary-*`, `--card`, `--popover`, status and hue scales. `startup.css` overrides about 60 of those names (neutral and primary scales, `--card`, `--popover`, `--muted`, `--accent`, `--sidebar`, borders, pale hue tints, status and alpha-text colours) on `[data-scope="c26-foundation"]` and `[data-scope$="-microfrontend"]` roots while `data-cg-startup` is set (and not during `data-cg-native-read`, so adapters still read native values). Everything token-driven is dark as soon as the CSS loads, with no JavaScript pass, so a slow load, or a family refusal inside the unified layout, degrades to dark instead of white (an unsupported route or an adapter exception still drops `data-cg-startup` and shows native). Tints are `color-mix`ed from the app's own hue tokens so brand-colour changes follow. A new page built from the same design system needs no work. Two `bg-white` rules cover the Tailwind utility the palette cannot reach. To cover a new token, add it to the block in `startup.css`; the `dark` and `system` copies must stay identical (a unit test enforces it). Contracts under `tests/browser` do not load `startup.css`, so check token changes in the live app with the audit below.
2. **Adapters (refinement).** Colours the app hard-codes rather than takes from tokens (for example Tailwind `bg-white`, `text-white` on buttons, inline styles, the old MUI pages, Admin Center, Insights) are painted by `adapters.js` through `data-cg-*` markers and `application.css` slots. See the next section.
3. **Native.** Media artwork, Monaco and iframes are never painted.

## Adapters

Two kinds of "family", do not confuse them:
- **Route names** come from `core.js` `routeFamily()` (for example `flow-chart`, `admin`). Used for status and diagnostics only.
- **Component families** do the work. They are listed in `content.js` `families`: c26-page, shell, banner, dashboard, settings, list, agents, menu, chart, inspector, chat, global, admin, insights, project-index, utility.

Rules for adapter code:
- **Identify by structure.** Use IDs, `data-test`, `data-slot`, roles and ancestry. Computed colour only guards that native paint is the expected light value, or chooses the text role of an element already identified.
- **Refuse rather than loosen.** If a family sees something unexpected it calls `rejected.add(family)` and writes no markers. Inside the unified layout the token baseline still applies, so a refused region is dark but unrefined; hard-coded colours there (literal grays, MUI ink) can be low contrast, so treat every refusal as a bug to fix. Outside `[data-scope]` roots (old MUI pages, Admin Center, Insights) and on routes `qualify()` does not support, a refusal is still native. Do not loosen a selector to match everything. Find refusals with `data-cg-refused` and `data-cg-region`.
- **Reads before writes.** Collect all plans first; a single commit loop at the end of `qualify()` calls `own(...)`. Never call `own` from an adapter.
- Paint only through markers: `application.css` selects `data-cg-*` markers (`data-cg-slot` is a token list, match with `~=`; `data-cg-text` is one role, match with `=`), all inside `@layer cg-dark` with `!important`. Use existing `--cg-*` palette tokens; add one only if none fits.

A block in `qualify()` looks like this (canonical small example: search `Native confirmation portal`):

```js
if(enabled('global')) {
  family='global';
  const dialog=unique(doc,'…stable hooks…');
  if(dialog && /* exact expected structure */) {
    boundaries.push([panel,family]);
    plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
    if(!surface(panel,'overlay'))rejected.add(family);
    controls(panel); text(el); slot(el,'primary');
  }
}
```

Helpers near the top of `qualify()`: `plan`, `slot`, `surface`, `text`, `controls`, `unique`.

New screen, dialog or menu that the tokens do not already cover:
1. `adapters.js`: add the block in the right family. A new route must match the `route` regex in `qualify()` (search `const route=/^\/project`).
2. `content.js`: the `owners` list maps DOM mutations to families; a new portal must match an `owners` selector or be tagged with `plan(el,'data-cg-owner',family)`.
3. `application.css`: a rule per slot. Roles: text, secondary, muted, error, icon, accent, on-button, native-dark, native-success.
4. Verify against a capture or the live app in both Dark and Original.

Other markers: `data-cg-owner` (routes portal mutations), `data-cg-native` (adapters skip the subtree; token colours still reach it through inheritance), `data-cg-palette`, `data-cg-startup` / `data-cg-native-read` (startup plumbing), `data-cg-placeholder-guard` (placeholder colour-transition guard), `data-cg-build`, and `data-cg-refused` / `data-cg-region` (development builds only: refused family and the `adapters.js` line).

## Debugging

Load `extension/` unpacked (a development build) and read `document.documentElement.getAttribute('data-cg-refused')` first. The popup shows only a status label; "Dark · some areas kept original" appears on every project route and does not by itself mean a refusal. For full detail run `chrome.tabs.sendMessage(<tabId>,{type:'GET_STATUS',requestId:1})` from the popup's DevTools (`refusedFamilies`, `activeFamilies`, `reasonCodes`).

To audit a page without the adapters, remove `data-cg-palette` from `<html>` (app paint off, until the next qualify pass re-adds it) with `data-cg-startup` set, and scan for bright opaque backgrounds and low-contrast text. That shows exactly what the token layer covers on its own.
