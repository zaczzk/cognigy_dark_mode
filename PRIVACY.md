# Privacy policy

(Unofficial) Cognigy Dark Mode is a Chrome extension that changes the colours of the Cognigy.AI web app. It is an unofficial project, not affiliated with NiCE Cognigy.

## What it collects

Nothing. The extension makes no network requests, has no analytics and loads no remote code. No data leaves your computer.

## What it stores

Using Chrome's local extension storage, on your computer only, it keeps:

- the sites you enabled (hostname and optional app path)
- your appearance choice for each site (System, Dark or Original) and the Higher contrast setting

It never stores or sends page content, what you type, account details or record IDs. Removing a site, or uninstalling the extension, deletes its settings.

## What it does on the page

On the Cognigy pages you enabled, the extension reads the page's structure and colours in your browser to decide what to recolour, and adds `data-cg-*` attributes and its own stylesheet to the page. Original mode and pausing remove them again. It does not read field values or page text into storage or messages. The messages between its parts carry only internal revision tokens, a site hostname, a mode and a status (including the names of theme families it kept original). Source builds (the unpacked `extension/` folder) also write a `data-cg-refused` and `data-cg-region` attribute on the page for debugging; it stays in the page and is never stored or sent, and packaged releases do not write it.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Saves your site list and appearance choices locally. |
| `activeTab` | Lets the popup see which site is open when you click the icon, so it can offer to enable it. |
| `scripting` | Registers and injects the extension's own bundled theme files on the Cognigy sites you enabled. Nothing is fetched or run from elsewhere. |
| `trial.cognigy.ai` | The public Cognigy trial works without setup. |
| Other sites (optional) | Cognigy runs on many regional and company domains. Access is asked for only when you click **Enable** on a site. Chrome asks for that exact site only, including NiCE-hosted sites such as `cognigy-au1.nicecxone.com`. The extension runs only on the sites you enabled. |

You can remove any site in the popup, or revoke access on `chrome://extensions`.

## Contact

Questions: [open an issue](https://github.com/zaczzk/cognigy_dark_mode/issues).
