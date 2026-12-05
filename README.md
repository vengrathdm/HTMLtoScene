# Maintainer's note

This repository is a Foundry VTT 14 adaptation of the original **HTML to Scene** module by [Javiondox](https://github.com/Javiondox/html-to-scene). I have retained the original project documentation below and adapted the code for Foundry VTT 14 compatibility.

I am a second maintainer, not the original author. I do not fully understand the original codebase or all of its internal behavior, and I have not independently audited every feature. My work has focused on making the module run in Foundry VTT 14. **I do not recommend using this module for games or workflows where reliability, security, or support are important. Use it at your own risk.**

---

# HTML TO SCENE <a href='https://ko-fi.com/rollingjaviondox' target='_blank'><img height='35' style='border:0px;height:25px;' src='https://theme.zdassets.com/theme_assets/2141020/171bb773b32c4a72bcc2edfee4d01cbc00d8a004.png' border='0' alt='Buy Me a Coffee at ko-fi.com'/></a>

A FoundryVTT module that allows embedding HTML files on scenes, or some pages that allow iframing.

## Versioning

This fork uses the version format `[FoundryGeneration].[FoundryBuild].[Release]`. For example, `14.367.01` means Foundry VTT generation 14, build 367, release 01. The final component is a two-digit, zero-padded release counter; increment it for each subsequent release on the same Foundry build, and reset it to `01` when the Foundry build component changes.

## Foundry VTT compatibility

This fork targets Foundry VTT 14. The scene-wide HTML to Scene options are available in the Scene Configuration **HTML Canvas** tab. Scene-specific options continue to be stored in the `htmltoscene` scene flags. **On Foundry VTT 14, this version requires an externally hosted HTTPS HTML page.** Foundry intentionally serves local HTML files as plain text, so local HTML files cannot be rendered in the scene iframe.

## Some images

![FoundryVTT's website inside FoundryVTT](exampleimage004.png)
> [FoundryVTT website](https://foundryvtt.com/)

![aidedd.org's map](exampleimage005.png)
> Map from [aidedd.org](https://www.aidedd.org/atlas/index.php?map=R&l=1)

## Usage

Host your HTML page on an HTTPS web server (for example, GitHub Pages or your own web host). Confirm that the host allows the page to be embedded in an iframe; `X-Frame-Options` or Content Security Policy `frame-ancestors` rules can prevent embedding. Then go to your world and enable the module. The HTML to Scene settings are in the Scene Configuration **Basics** tab.

Enter the full HTTPS URL in the HTML page field. Enable the module for that scene and configure the UI options as required. **Page Placement** offers two modes: **Full Canvas** fills the available screen area, while **Fixed Resolution** places a page of the configured pixel dimensions at scene coordinates `(0, 0)`. Fixed-resolution pages follow canvas pan and zoom and can be panned completely out of view. Use the **Pan Canvas** toggle to temporarily pass mouse input through the page to Foundry, then switch back to **Interact with Page**. The external page is displayed only; this V14 implementation does not expose Foundry game data or the iframe document to the other origin.

## Tile HTML viewports

Each Foundry Tile can have its own **HTML Viewport URL** in the Tile Configuration window. Enter an externally hosted HTTPS page and update the Tile. The page is rendered over the Tile using the Tile mesh's scene transform, so it follows the Tile's position, size, rotation, canvas pan, and zoom. Each Tile can use a different URL. While the Tiles layer is active, pointer input passes through to Foundry so Tiles can be selected and moved; outside Tile editing, the iframe receives pointer input. As with the scene-wide HTML iframe, external pages are sandboxed and do not receive access to Foundry game data.

Tile viewports are HTML overlays above the canvas rather than native Pixi Tile textures. They do not inherit Foundry lighting, vision, occlusion, or elevation compositing, and their stacking relative to other canvas objects may differ from native Tiles.

![HTMLToScene Options](moduleoptions.png)

Here is the full list of options. Including those not included in the image.

|N|Name|Description|
|:--|:---|:---|
|1|Enable|Enables the module in the current scene. You must enter a full HTTPS URL to an externally hosted HTML page. Local file paths are not supported on Foundry VTT 14. |
|2|Minimal User Interface|Removes unnecessary FoundryVTT's UI elements while a HTML file is being displayed. It removes the controls at the left and bottom and the scene changer.|
|3|Keep Scene Changer|Keeps the Scene Changer at the top in ANY case.|
|4|Keep Player List|The same, but for the player list.|
|5|Keep Bottom Controls|The same, but this one allows you to select if you want to show any combination of the following: the macro hotbar, cameras, FoundryVTT's fps meter (Keep in mind that the fps meter given by Foundry doesn't have to be fully accurate to the fps of the iframe).|
|6|Respect Sidebar's Space| Keeps the Full Canvas iframe within the visible area to the left of the sidebar. The available width is recalculated when the sidebar is collapsed or expanded. 
|7|Page Placement| Selects Full Canvas or Fixed Resolution. Fixed Resolution anchors the page at scene coordinates `(0, 0)` and follows canvas pan and zoom. 
|8|Fixed Page Resolution| Sets the width and height in scene pixels when Fixed Resolution is selected.
|9|Hide Sidebar| Hides the sidebar from the UI. It will enable the Scene Changer back to allow you some way of going back. |
|10|Hide 'Game Paused' | Hides the 'Game Paused' when enabled |
|11|Hide 'SmallTime' | Hides [unsoluble's SmallTime clock](https://github.com/unsoluble/smalltime) (if active) |
|-|Hide FoundryVTT's Board| Hides FoundryVTT's canvas (the board). Using `display:none` to gain some performace. |
|-|Enable Helpers For Two-Way Communication | See [Two-Way communication helpers](https://github.com/Javiondox/html-to-scene/wiki/Two-way-communication-helpers)|
|-|FoundryVTTAccess Update Rate | Controls the speed in what the injected object "FoundryVTT" (In the HTML) is updated. See [Two-Way communication helpers](https://github.com/Javiondox/html-to-scene/wiki/Two-way-communication-helpers)|
|-|IFrame Refreshing | Allows and controls the speed in which the iframe is forcefully reloaded. (On high speeds and/or big proyects can cause out of memory errors on the tab)|
|-|Automated Macros | It allows you to use macros on different hooks. See [Hooks](https://github.com/Javiondox/html-to-scene/wiki/Hooks) |

## Limitations and warnings

As it is loaded as an iframe, FoundryVTT doesn't have a way to sync them between players without the use of advanced techniques: The page will be delivered to everyone on the same scene at the same time, but further interactions with it won't be synced between players.

You should know your players' download speed (and your upload speed) and know how optimized is the file or application you are trying to load. Bundling big files will take time to show up, as you should know by now; just that nothing will indicate the download progress (unless you program that on the iframe).

Also, giving focus to the iframe (clicking on it), will "absorb" your inputs. You will need to click something of FoundryVTT's interface to gain access to your hotkeys back. (You can test it easily trying to pause the game)

**DO NOT** introduce files that you don't fully trust. Most DMs use FoundryVTT's electron client that is (in essence) an older build of Google Chromium (In what Google Chrome bases of). That makes you vulnerable. And if you run that file during a game, your players too. If you still don't get it, let me explain it in a simpler way: You're using an old version of the world's most widely used browser and giving full code execution on your machine.

Also, **for your own safety, try to not log in to other websites using this module's features**, by the same reasons. Login using other browser tab (if you aren't using the electron client), other modules could theorically have a keylogger and register your keystrokes.

## Use cases (Ideas)

- You can make custom landing pages with fully animated elements, shaders and/or 3D graphics even.

- You can link your wiki or other tools INSIDE FoundryVTT. (And even host it with _Address_:_Port_/Relative/Path/to/your.html) (You don't need the module for the last bit).

- You can play other games inside FoundryVTT (Even 3D ones) if exported to HTML. You could use it for making more advanced puzzles! (Tested with Godot Engine)

- You can make custom websites for fake organizations for sci-fi games.

... and more, the sky is the limit!

![A game running inside FoundryVTT](exampleimage001.png)
> Godot Engine platformer 2D demo

![A website FoundryVTT](exampleimage002.png)
> [Xenonion](https://xenonion.com/) fake Stellaris-related news

![StackOverflowError](exampleimage003.png)
> VSCode

## Thanks

Special thanks to [zeel01](https://github.com/zeel01) for allowing me to learn how to make the interfaces on FoundryVTT properly and copy some code of [pin-fixer](https://github.com/zeel01/pin-fixer) for that purpose.

Thanks to the amazing people on the FoundryVTT and the League of Extraordinary FoundryVTT Developers discords for some help and tips.
