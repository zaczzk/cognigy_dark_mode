# Contributing

Thanks for helping. This project is small, but it is careful on purpose: it runs inside other people's production tooling. Please read the rules below before you write code.

## The rules

1. **Colours only.** Do not change position, size, spacing, typography, border width, radius, opacity, shadow geometry or animation timing.
2. **Never alter media.** No `filter`, `invert`, `mix-blend-mode` or opacity on images, SVG artwork, video, canvas or their ancestors. Adapters recolour only monochrome UI icons they have positively identified. The token layer recolours anything the app draws from its own tokens, including SVG using `var(--…)`; if artwork must stay native, check it does not read app tokens.
3. **Unproven means unrefined, not white.** Design tokens darken the app's own palette at the source. If an adapter cannot prove an element is the surface it expects, it leaves that element to the token baseline instead of guessing. Do not loosen a selector to force a match. Unreadable text is a regression.
4. **Privacy.** Do not add permissions, network requests, remote code, analytics, polling or `<all_urls>` behaviour. The only broad grant is the optional `https://*/*` host permission, which Chrome asks for per site when a user clicks Enable. Never read field values, project text or record IDs into storage or messages.
5. **Restore exactly.** Choosing Original, pausing or navigating away must remove every `data-cg-*` marker and inline style the extension added.
6. **Tokens first, then markers, always in the layer.** Prefer overriding a design token in `startup.css`. For hard-coded colours, rules in `application.css` select `data-cg-*` markers. Both sit inside `@layer cg-dark{...}` with `!important` so they outrank the app's own layered utilities. Do not add unlayered theme rules. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#design-token-layer).

[AGENTS.md](AGENTS.md) explains how adapters are written and which files a new screen touches. It is worth reading even if you're not an AI.

## Setup

- You need Chrome 120 or later, Node 22 or later, and Python 3.10 or later (for fixture conversion and packaging).
- There is no `npm install` and no bundler.
- Load `extension/` unpacked from `chrome://extensions`. After editing a file, click the extension's reload button and then reload the Cognigy tab.

## Tests

```bash
node --test "tests/*.test.cjs"
```

These unit tests cover the settings contract, routing, the popup, site management and worker reconciliation. They also assert the manifest permissions (`storage`, `activeTab`, `scripting`), so a permission change must edit that test in the same commit and explain why.

The controller and adapter contracts use DOM built by the tests themselves, so they need no captures. With Chrome installed:

```bash
node tests/browser/build.cjs
node tests/browser/run-headless.cjs   # optional: path to Chrome, or set CHROME_PATH
```

`build.cjs` writes three generated pages (`contracts`, `workspace-contracts`, `performance-contracts`) and `run-headless.cjs` runs all three:

| Page | What it checks |
|---|---|
| `contracts` | Controller and adapter behaviour on the established screens, including Original restoration. |
| `workspace-contracts` | The Nov 2026 unified layout: `c26-page`, `global` and `chat` surfaces, one contract per fix. |
| `performance-contracts` | Synthetic pages (2,000 rows, 1,500 nodes, a 500-mutation portal burst). Hard assertions are structural: marker writes per pass stay bounded, and a portal mutation re-runs only the families `owners` maps to it. Timings are reported against a generous budget and never fail the run. |

The workspace and performance pages do not load `startup.css`, so they do not exercise the design-token layer. Check token changes in the live app.

The generated `tests/browser/*.generated.*` files are not committed. CI runs the unit and headless suites on every push and PR.

### Screen captures (adapter work)

To check a specific Cognigy screen, run the real controller and adapters against a capture of it. Captures come from real accounts, so **each contributor makes their own and never commits them**.

1. Open the target screen in Cognigy and set the extension to **Original**.
2. Paste the contents of `scripts/capture-native-dom.js` into the DevTools console as `copy(JSON.stringify((<pasted>)()))`. This copies the capture to your clipboard.
3. Save the clipboard to the repo root as `<area>-<screen>-fixture-source.json`. `<area>` must be `admin`, `insights`, `projects` or `authoring`.
4. Convert the capture:

   ```bash
   python build-fixture.py <area>-<screen>-fixture-source.json <area>-<screen>-fixture.html
   ```

5. Run `node tests/browser/build.cjs`.
6. Serve the repo root, for example with `python -m http.server`, and open `/tests/browser/composed-<area>-<screen>.html`.
7. Click **Dark**, then **Check composition**.

The capture script strips scripts, input values, iframes, video and editor text, and removes record IDs from the URL path. It does **not** strip visible names, emails, IDs inside the markup, or project content. Treat every capture as private.

## Making a change

1. Branch from `main`. Keep each PR to one surface or one fix.
2. Add or extend a unit test when you change `core.js`, `sites.js`, `worker.js`, `popup.js` or `site-ui.js`. Add or extend a browser contract when you change an adapter.
3. For adapter changes, say in the PR which screen and states you checked, in both Dark and Original.
4. Leave `extension/manifest.json` `version` alone unless you are preparing a release.
5. The `.gitignore` is an allowlist, so a new file is ignored until you add an explicit `!` rule for it.

Component families are listed in `content.js` `families`: c26-page, shell, banner, dashboard, settings, list, agents, menu, chart, inspector, chat, global, admin, insights, project-index, utility. The unified-layout work lives mostly in `c26-page` (module pages), `global` (dialogs, popovers, menus) and `chat` (interaction and AI Assist panels).

To see why a family stayed native, load `extension/` unpacked (a development build) and read the `data-cg-refused` attribute on `<html>`. It names each refused family and the `adapters.js` line, for example `inspector@1650`. It is written only when `build.candidateId==='development'`, and the packager's frozen build never sets it. This gated diagnostic is intentional and stays in the source; remove any other diagnostics before you open a PR. For the status response with `refusedFamilies` and `reasonCodes`, see [AGENTS.md](AGENTS.md#debugging).

### PR checklist

- [ ] `node --test "tests/*.test.cjs"` passes
- [ ] `node tests/browser/run-headless.cjs` passes (after `node tests/browser/build.cjs`)
- [ ] No new permissions, network calls, observers or timers
- [ ] Original mode restores the page exactly
- [ ] Images, avatars and editor content are untouched
- [ ] No captures, screenshots or diagnostics committed (the gated `data-cg-refused` is the one exception)
- [ ] New theme CSS is a token override in `startup.css` or a marker rule in `application.css`, inside `@layer cg-dark`

## CI/CD and Automation

GitHub Actions automates continuous testing, package builds, and releases:

- **CI (`.github/workflows/ci.yml`)**:
  - Runs on every push to `main` and on pull requests.
  - Executes unit tests (`node --test "tests/*.test.cjs"`) on Node 22.
  - Runs headless browser tests against Google Chrome.
  - Freezes and validates candidate packaging (`python3 scripts/package-extension.py --label ci`).
  - Uploads the packaged extension zip artifact for immediate review and testing.
- **Release (`.github/workflows/release.yml`)**:
  - Triggers on tag pushes matching `v*` (e.g. `git tag v0.14.100 && git push origin v0.14.100`) or via manual `workflow_dispatch`.
  - Runs full unit and browser test suites.
  - Packages the frozen release zip archive and SHA-256 hash receipt (`receipt.json`).
  - Automatically creates a GitHub Release with changelog notes and attaches the zip archive and receipt.
  - *(Optional)* Deploys to the Chrome Web Store if repository secrets `CHROME_EXTENSION_ID`, `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET`, and `CHROME_REFRESH_TOKEN` are configured.

## Releasing (maintainers)

Store submission steps and the listing text are in [docs/store/LISTING.md](docs/store/LISTING.md).

Automated release:
1. Bump the version in `extension/manifest.json` on `main`.
2. Tag and push:
   ```bash
   git tag v0.14.100
   git push origin v0.14.100
   ```
   The `Release` GitHub Action handles testing, packaging, and publishing the release assets.

Manual local release / verification:
```bash
python scripts/package-extension.py --label <short-label>
python scripts/stage-chrome-development.py --release <short-label>
```

The zip is named `cognigy-graphite-<version>-<label>.zip`. Freeze `releases/<label>/` (zip plus hash receipt), stage it to the stable dev install, verify it in the live app, and attach the zip to a GitHub release. Keep at most two local release checkpoints.
