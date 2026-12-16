# (Unofficial) Cognigy Dark Mode

[![CI](https://github.com/zaczzk/cognigy_dark_mode/actions/workflows/ci.yml/badge.svg)](https://github.com/zaczzk/cognigy_dark_mode/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/zaczzk/cognigy_dark_mode)](https://github.com/zaczzk/cognigy_dark_mode/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **Unofficial.** A community project, not made, endorsed or supported by NiCE Cognigy.

## TL;DR

- A Chrome extension that turns Cognigy.AI dark.
- Colours only. Layout, text and images are unchanged.
- No tracking, no network calls, nothing you type is stored.
- Install from the [latest release](https://github.com/zaczzk/cognigy_dark_mode/releases/latest), load it unpacked, done.

![Projects home in dark mode](docs/images/ui-projects-home.jpg)

## Install

1. Download and unzip the [latest release](https://github.com/zaczzk/cognigy_dark_mode/releases/latest).
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick the unzipped folder.
3. Pin the icon.

Update: unzip the new release over the same folder, click **Reload** on `chrome://extensions`, refresh Cognigy.

Needs Chrome 120+.

## Use

- `trial.cognigy.ai` works straight away.
- Other Cognigy sites (e.g. `cognigy-au1.nicecxone.com`): open the site, click the icon, **Enable on this site**.
- Modes: **System** (default, follows your OS), **Dark**, **Original**. Optional **Higher contrast**.

## Screenshots

Names and emails are placeholders.

![Flow editor](docs/images/ui-flow-editor.jpg)

![Edit Node panel](docs/images/ui-edit-node.jpg)

| | |
|---|---|
| ![Flows list](docs/images/ui-flows.jpg) | ![Admin Center](docs/images/ui-admin-center.jpg) |

## Coverage

Projects, Flows and the flow editor, AI Agents, Knowledge, Simulator, Endpoints and other project pages, Admin Center and Insights, including Cognigy's new (Nov 2026) layout. Unrecognised screens in the new layout are darkened by its colour tokens but may keep some light elements; older screens the extension does not recognise stay in Cognigy's normal colours. [Known gaps](docs/COVERAGE.md).

## Troubleshooting

| Problem | Fix |
|---|---|
| Still light in **System** | Your OS is in light mode. Pick **Dark**. |
| **Reload this page to connect** | Reload the Cognigy tab. |
| Something is still white | [Open an issue](https://github.com/zaczzk/cognigy_dark_mode/issues). No private data. |
| Can't enable Developer mode | Your Chrome is managed. Ask IT. |

## Privacy

Permissions: `storage`, `activeTab`, `scripting`. Saves only your site list and settings, locally. [Privacy policy](PRIVACY.md).

## Contribute

```bash
node --test "tests/*.test.cjs"
node tests/browser/build.cjs
node tests/browser/run-headless.cjs
```

Colour changes only, no new permissions. See [CONTRIBUTING](CONTRIBUTING.md) and [Architecture](docs/ARCHITECTURE.md).

## License

[MIT](LICENSE). Font: [Be Vietnam Pro](extension/fonts/OFL.txt) (OFL). "Cognigy" and "NiCE" are trademarks of their owners.
