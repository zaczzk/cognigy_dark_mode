# (Unofficial) Cognigy Dark Mode

A dark theme for Cognigy.AI, as a Chrome extension. Only colours change; layout, controls and images stay the same.

[![CI](https://github.com/zaczzk/cognigy_dark_mode/actions/workflows/ci.yml/badge.svg)](https://github.com/zaczzk/cognigy_dark_mode/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/zaczzk/cognigy_dark_mode)](https://github.com/zaczzk/cognigy_dark_mode/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Preview release. Needs Chrome 120 or newer.

## Install

1. Download the `.zip` from the [latest release](https://github.com/zaczzk/cognigy_dark_mode/releases/latest).
2. Unzip it to a folder you'll keep.
3. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the folder that contains `manifest.json`.
4. Pin the extension icon to your toolbar.

**To update:** unzip the new release over the same folder, click **Reload** on `chrome://extensions`, then refresh your Cognigy tabs. (Cloned the repo instead? Run `git pull`.)

## Use it

`trial.cognigy.ai` works straight away. For any other Cognigy site, including NiCE-hosted ones like `cognigy-au1.nicecxone.com`:

1. Open the site in a tab and click the extension icon.
2. Click **Enable on this site** and approve access. For NiCE-hosted sites, Chrome asks once for `*.nicecxone.com`, so later regions need no prompt. The theme still runs only on sites you enable.

It starts in **System** mode, so Cognigy follows your computer's light or dark setting. To change that:

| Mode | Result |
|---|---|
| **System** (default) | Matches your computer's light or dark setting. |
| **Dark** | Always dark. |
| **Original** | Cognigy's normal colours. |

**Higher contrast** makes text, icons and borders stand out more. It is one setting for all sites. Pause or remove saved sites in the popup's **Saved sites** view (headed **Your applications**).

![Extension popup](docs/images/popup-paper.png)

## Screenshots

Dark mode on Cognigy's unified layout. Names, emails and project titles are replaced with placeholder text.

![Projects home](docs/images/ui-projects-home.jpg)

![Flows list](docs/images/ui-flows.jpg)

![Flow editor](docs/images/ui-flow-editor.jpg)

![Edit Node panel](docs/images/ui-edit-node.jpg)

![Admin Center dashboard](docs/images/ui-admin-center.jpg)

## What it covers

Flows, AI Agents, Knowledge, Simulator, Trainer, settings, Admin Center, Insights and the project list. Only `/projects`, `/project/…`, `/admincenter` and `/insights` pages are recoloured. Anything not yet themed keeps Cognigy's normal colours.

Cognigy's November 2026 unified layout is covered too: the sidebar shell and top bar, module pages (`c26-page` family), dialogs, popovers and menus (`global`), and the interaction and AI Assist chat panels (`chat`). Admin voice and telephony pages, Monaco editor content, and images and avatars stay original by design.

Colour only: layout, type, spacing, shadows and motion are never touched, and Original restores the page exactly.

Still a preview. See the [known gaps](docs/COVERAGE.md).

## Troubleshooting

| You see… | Do this |
|---|---|
| No toolbar icon | Click the puzzle-piece menu and pin **(Unofficial) Cognigy Dark Mode**. |
| **Reload this page to connect** | Reload the Cognigy tab. |
| Light page in **System** mode | Your computer is set to light. Choose **Dark**. |
| **Dark · some areas kept original** | Normal on project and workspace pages. It does not mean anything is light. |
| **System colours active** | Windows high-contrast or forced-colours mode is on. The theme stays off so Chrome's own colours apply. |
| **Page not supported** | The page is outside the themed routes, or Chrome is too old (needs 120+). |
| Something is still white in **Dark** | [Report it](https://github.com/zaczzk/cognigy_dark_mode/issues) with the version and steps. Leave out private data. |
| Can't turn on Developer mode | Your organisation's Chrome policy blocks it. Ask your IT team. |

## Privacy

- No network requests, analytics or remote code.
- Saves only your site list and appearance choices, on your computer.
- Never stores page content or what you type.
- Permissions: `storage`, `activeTab`, `scripting` and `trial.cognigy.ai`. Other sites are granted only when you enable them. See the [privacy policy](PRIVACY.md).

## Contribute

Needs Node 22+, Chrome, and Python 3.10+ for packaging. No install step.

```bash
node --test "tests/*.test.cjs"
node tests/browser/build.cjs
node tests/browser/run-headless.cjs
```

The headless run covers the control and adapter contracts, the unified-layout workspace contracts and synthetic performance contracts (marker writes per pass stay bounded; timings are advisory only).

To run from source, load the repo's `extension/` folder as above. CI tests every PR and `main`. Tagged releases publish a zip with SHA-256 checksums.

**Rules:** change colours only, keep Original identical to stock Cognigy, no image filters, no new permissions or network calls. Theme paint lives in the `cg-dark` CSS layer and is keyed only on `data-cg-*` markers.

[Contributor guide](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Agent instructions](AGENTS.md)

## License

[MIT](LICENSE). Uses the [Be Vietnam Pro](extension/fonts/OFL.txt) font (OFL). Unofficial community project, not affiliated with NiCE Cognigy. "Cognigy" is its owner's trademark.
