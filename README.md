# HTML to Scene

Foundry Virtual Tabletop module for displaying trusted local HTML files or embeddable websites in place of a scene canvas.

This repository modernizes the original [Javiondox/html-to-scene](https://github.com/Javiondox/html-to-scene) project for Foundry VTT 14. The module ID remains `html-to-scene`; existing scene configuration remains under `flags.htmltoscene`, and the original hook names are retained for macro integrations.

## Development status

This is a V14 development build. It has not yet been validated inside a running Foundry VTT 14 installation. Test in a disposable world before using it in a live game.

## Scene configuration

Open a scene's configuration and select the **HTML to Scene** tab. Enable the feature and provide a local HTML path or an embeddable HTTP(S) URL. Interface visibility, refresh, and legacy macro options are configured there.

## Macro compatibility

When enabled, the configured scene-ready, iframe-ready, and iframe-updated macro names are looked up in the world macro collection and executed when their corresponding events occur. The legacy hooks `htmlToSceneReady`, `htmlToSceneIFrameReady`, and `htmlToSceneIFrameUpdated` remain available.

## Security

An iframe displays executable web content. Only use HTML files and websites you trust. External websites must permit iframe embedding. Browser same-origin policy prevents cross-origin pages from accessing Foundry's DOM or APIs. The optional legacy bridge is restricted to same-origin content and should only be enabled for trusted HTML; it exposes the Foundry game object to that page.

## Installation

For development, place this repository in `Data/modules/html-to-scene`, then enable **HTML to Scene** in a test world. A release ZIP and manifest URL should be published only after runtime testing.

## Credits and license

Original project by Javiondox. This modernization retains the original MIT license; see [LICENSE](LICENSE).
