# HTML to Scene — Foundry VTT 14

HTML to Scene displays a trusted HTML page or an embeddable website over a Foundry scene. This repository is a modernization of the original [Javiondox/html-to-scene](https://github.com/Javiondox/html-to-scene) project.

**Target:** Foundry Virtual Tabletop 14  
**Module ID:** `html-to-scene`  
**Status:** V14 development build; automated syntax and JSON checks run in GitHub Actions, but live Foundry testing is still required.

## Installation

1. Download the repository using **Code → Download ZIP**.
2. Extract it into your Foundry user data directory under `Data/modules/`.
3. Rename the extracted folder to exactly `html-to-scene`, so the manifest is at `Data/modules/html-to-scene/module.json`.
4. Restart Foundry, open a disposable test world, and enable **HTML to Scene** in Manage Modules.

The module is not yet published as a release or install manifest. Do not use it in a live game until it has been tested in your Foundry V14 installation.

## Configure a scene

Open a scene's configuration and select the **HTML to Scene** tab. Enable the module for that scene and enter a path or URL. For a local page, use a Foundry-served path such as `/modules/my-content/index.html`; do not use a desktop filesystem path or a `file://` URL. For an external site, use an HTTPS URL and confirm that the site permits iframe embedding.

The scene configuration retains the original `flags.htmltoscene` namespace. Existing scene flag values are read using the original keys, including `enable`, `fileLoc`, `minUI`, `keepTop`, `keepPlayerList`, `keepBottomControls`, `spaceRight`, `rightDisabled`, `hidePaused`, `hideSmallTime`, `hideBoard`, `passData`, `dataUpdateRate`, `iFrameRefreshRate`, and the three macro-name fields.

## Interface options

Minimal interface mode can hide the left controls, top scene navigation, right sidebar, and bottom controls. The player list can be retained independently. Bottom controls support all eight original combinations: none, hotbar, cameras, hotbar plus cameras, hotbar plus FPS, cameras plus FPS, all three, or FPS only. The iframe can reserve the right sidebar's width when the sidebar is visible.

Additional options can hide the pause indicator, SmallTime clock, or Foundry board. The module restores the UI element styles it recorded when the HTML scene is deactivated. UI themes and other modules can alter Foundry's DOM, so restoration and layout must be checked with the specific modules and theme in use.

## Legacy HTML and macro compatibility

The optional **legacy Foundry API access** setting exposes a same-origin `FoundryVTT` compatibility object inside the iframe. It provides the original style of access, for example:

```js
const F = FoundryVTT;
console.log(F.game.user.name);
console.log(F.updateRate);
F.iFrameReady;   // Signals that the HTML page has initialized.
F.iFrameUpdated; // Signals that page data has changed.
```

The object exposes a curated set of Foundry globals and constructors where available. It is a compatibility bridge, not a guarantee that every old Foundry class or internal API behaves identically in V14. Cross-origin pages cannot use this bridge because of browser same-origin restrictions. When the bridge is available, the parent Foundry page also exposes the iframe document as `window.HTMLAccess` for trusted legacy macros.

The data-update interval preserves the original choices: disabled, 5 seconds, 1 second, 500 ms, 250 ms, or 10 ms. The 10 ms option can cause substantial CPU usage. Iframe auto-refresh is independently configurable from never to every 5 seconds.

When enabled, the configured world macros are looked up by name and executed for scene-ready, iframe-ready, and iframe-updated callbacks. The scene-ready macro waits for the same-origin legacy bridge to become available, so it requires **legacy Foundry API access** to be enabled. The iframe-ready and iframe-updated callbacks can be signalled by the HTML page through `FoundryVTT.iFrameReady` and `FoundryVTT.iFrameUpdated`, respectively, or by the documented same-origin `postMessage` bridge. The legacy hook names are retained:
- `htmlToSceneReady`
- `htmlToSceneIFrameReady`
- `htmlToSceneIFrameUpdated`

The namespaced aliases `htmlToScene:ready`, `htmlToScene:iframeReady`, and `htmlToScene:iframeUpdated` are also emitted.

For pages that do not use the legacy `FoundryVTT` object, the iframe can signal callbacks with same-origin messages:

```js
window.parent.postMessage(
  { channel: "html-to-scene", version: 1, type: "ready" },
  window.location.origin
);

window.parent.postMessage(
  { channel: "html-to-scene", version: 1, type: "updated", payload: { status: "updated" } },
  window.location.origin
);
```

Only messages from the active iframe and the Foundry page's own origin are accepted. Do not send secrets in the payload.

## Security

An iframe runs executable HTML and JavaScript. Only load pages you control or trust. Enabling the legacy bridge gives that page access to the Foundry game object and selected application globals with the current user's permissions. Never enable it for an untrusted external website. External pages remain subject to browser same-origin policy and may refuse to load in an iframe through their CSP or X-Frame-Options headers.

## Validation and test checklist

A Node-based CI workflow checks JavaScript syntax and JSON validity on pushes and pull requests. These checks do not replace testing inside Foundry. Before relying on the module, verify the following in a disposable V14 world:

- The module activates without console errors and the scene configuration tab opens, saves, and reloads all settings.
- A local Foundry-served HTML file and an iframe-compatible HTTPS page both load.
- Switching between enabled and disabled scenes creates/removes the iframe and restores the original UI.
- Every bottom-control combination, player list, scene navigation, right sidebar, pause indicator, SmallTime, and board option behaves as expected.
- Resizing the browser and collapsing/expanding the sidebar keeps the iframe correctly sized.
- Same-origin legacy access, refresh intervals, and each macro callback work as documented.
- Dice So Nice, SmallTime, UI themes, and other modules do not produce layering or restoration conflicts.

## Credits and license

Original project by Javiondox. This modernization retains the original MIT license; see [LICENSE](LICENSE).
