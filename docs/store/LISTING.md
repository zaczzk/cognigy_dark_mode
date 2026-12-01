# Chrome Web Store listing

Copy these into the [developer dashboard](https://chrome.google.com/webstore/devconsole). Upload the `cognigy-graphite-<version>-release.zip` from [Releases](https://github.com/zaczzk/cognigy_dark_mode/releases/latest), not `receipt.json`. The version in `extension/manifest.json` must be higher than any version the store has seen.

## Store listing tab

**Name** comes from `manifest.json`: `(Unofficial) Cognigy Dark Mode`.

**Summary** (the store reads it from the manifest `description`, 91 characters, limit 132):
> Unofficial dark theme for Cognigy.AI. Only colours change; layout and images stay the same.

**Category:** Developer Tools

**Language:** English

**Detailed description** (paste as plain text; the store has no Markdown):

```
A dark theme for the Cognigy.AI web app, including Cognigy's November 2026 layout. Only colours change: layout, type, spacing, controls and images stay exactly as Cognigy ships them.

WHAT YOU GET
• Three modes: System (default, follows your computer's light or dark setting), Dark (always dark) and Original (Cognigy's normal colours, restored exactly).
• A Higher contrast option that makes text, icons and borders stand out more.
• Themed screens: the new sidebar and top bar, Projects home, Flows, AI Agents, Knowledge, Connections, Extensions, Logs, the flow editor and its Edit Node panels, the AI Agent builder, interaction and AI Assist chat panels, dialogs, menus and popovers, Simulator, Trainer, settings, Admin Center and Insights.
• Anything not yet themed keeps Cognigy's normal colours, and images, avatars and code editor content are never recoloured.

SET UP
• trial.cognigy.ai works straight away.
• For any other Cognigy site, such as cognigy-au1.nicecxone.com, open it, click the toolbar icon and choose "Enable on this site". Chrome asks for access to that site only when you do this. It asks for that exact site only, including NiCE-hosted regional sites.
• Pause or remove a site any time from the popup.

PRIVATE BY DESIGN
• No network requests, no analytics, no remote code. All code and fonts are bundled in the extension.
• It stores only your site list and appearance choices, on your computer. It never stores page content or what you type.
• Only the pages under /projects, /project, /admincenter and /insights of sites you enabled are recoloured.

This is a preview: some screens are still partly light. Reports are welcome, please leave out private data.

Unofficial community project, not affiliated with NiCE Cognigy. "Cognigy" is a trademark of its owner and is used only to describe compatibility.

Source, privacy policy and issues: https://github.com/zaczzk/cognigy_dark_mode
```

**Graphics:**
- **Store icon (128x128):** `extension/icons/icon-128.png`.
- **Small promo tile (440x280, required):** run `node scripts/store-assets.cjs`. It writes `store-assets/promo-small-440x280.jpg` (and a popup screenshot) from the real UI. `store-assets/` stays out of git.
- **Screenshots** (1 required, up to 5; 1280x800 or 640x400, JPEG or 24-bit PNG): use the five unified-layout captures below. Store-ready 1280x800 PNG versions (scaled to 1280 wide, centred on a dark canvas; the flow editor and Edit Node shots come from 1920x1080 captures) are in `docs/images/store/`; upload those, because the store rejects other sizes. They already have names, emails and project titles replaced with placeholders. The popup image (`docs/images/popup-paper.png`, `popup-ink.png`) can be a sixth source if you drop one of these.

| # | File | Caption |
|---|---|---|
| 1 | `docs/images/store/store-projects-home.png` | Projects home in Dark mode, with the sidebar and top bar recoloured. |
| 2 | `docs/images/store/store-flows.png` | The Flows list: tables, tabs and badges stay readable, layout unchanged. |
| 3 | `docs/images/store/store-flow-editor.png` | The flow editor stage and its node categories on a dark canvas. |
| 4 | `docs/images/store/store-edit-node.png` | The Edit Node panel with dark inputs and menus. |
| 5 | `docs/images/store/store-admin-center.png` | The Admin Center dashboard in Dark mode. |

## Privacy practices tab

**Single purpose:**
> Applies a dark colour theme to the Cognigy.AI web app. It changes colours only.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's enabled sites, their System, Dark or Original choice and the Higher contrast setting in local extension storage. Nothing is synced or sent anywhere. |
| `activeTab` | When the user opens the popup, reads the current tab's address so the popup can show that site's mode and offer to enable the theme on it. |
| `scripting` | Registers and injects the extension's own bundled CSS and scripts on Cognigy pages the user has enabled, so the theme paints before the page first shows. No remote code is run. |
| Host `https://trial.cognigy.ai/*` | Cognigy's public trial, themed by default. Also the match for the extension's content script. |
| Optional host `https://*/*` | Cognigy runs on many regional and self-hosted company domains, so they can't be listed in advance. Nothing is requested at install. Access to one site is requested only when the user clicks Enable on it, and the theme runs only on sites the user enabled and only on its /projects, /project, /admincenter and /insights pages. NiCE-hosted regional sites (`cognigy-<region>.nicecxone.com`) are requested one exact origin at a time, never `*.nicecxone.com`. The public cognigy.com site is excluded. |

**Remote code:** No. All JavaScript, CSS and fonts are bundled in the package.

**Data usage:** tick no data categories. The extension collects none. It reads page structure and colours locally to decide what to recolour, and does not read field values or page text into storage or messages.

**Certifications:** tick all three: data is not sold to third parties, not used for unrelated purposes, and not used for creditworthiness or lending.

**Privacy policy URL:** https://github.com/zaczzk/cognigy_dark_mode/blob/main/PRIVACY.md

## Reviewer notes (Test instructions field)

The extension recolours the Cognigy.AI web app, which needs a Cognigy login. The free trial at https://trial.cognigy.ai works without extension setup: sign in, click the toolbar icon and confirm the mode is System or Dark. To test another site, open it and click **Enable on this site**. Choose **Original** to see the page restored exactly. The extension makes no network requests.

## Before you submit (owner only)

1. **Account setup.** Register as a developer and pay the one-time $5 fee. Turn on 2-step verification, verify the contact email, and complete the trader or non-trader declaration.
2. **Package.** Confirm the manifest version is new, then use the release zip (see top).
3. **Upload.** Upload the zip, fill in the fields above, add the graphics, and set visibility. Public is fine, or choose Unlisted to test with your team first. Then submit for review.

## Automated uploads after the first release

The store API can't create a new item, so the first upload is manual. After that, every `v*` tag uploads the new zip as a draft through the `publish-cws` job in `.github/workflows/release.yml`. You then submit it in the dashboard.

1. Create an OAuth client and a refresh token for the Chrome Web Store API. See [Google's guide](https://developer.chrome.com/docs/webstore/using-api).
2. Add 4 repository secrets: `CHROME_EXTENSION_ID`, `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET` and `CHROME_REFRESH_TOKEN`.
3. Bump `manifest.json` `version` for every release. The store rejects a version it has already seen.
