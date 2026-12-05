import { HTMLToScene } from "../classes/HTMLToScene.js";

const SCENE_SETTINGS_TEMPLATE =
  "modules/html-to-scene/templates/sceneSettings.html";

/**
 * Foundry VTT 14 compatibility layer.
 *
 * The module's scene settings are added as a dedicated native ApplicationV2
 * tab on SceneConfig. The UI helpers below use the DOM directly so the module
 * no longer depends on Foundry's legacy global jQuery object.
 */
class HTMLToSceneV14 {
  static sceneSettingsTemplate = null;
  static resizeHandlerInstalled = false;
  static tileViewportLayer = null;
  static tileViewportFrames = new Map();
  static tileViewportHooksInstalled = false;

  static install() {
    Object.defineProperties(HTMLToScene, {
      flags: { configurable: true, get() { return globalThis.canvas?.scene?.flags ?? {}; } },
      viewportMode: { configurable: true, get() { return this.flags.htmltoscene?.viewportMode === "fixed" ? "fixed" : "full"; } },
      viewportWidth: { configurable: true, get() { return Math.max(1, Number(this.flags.htmltoscene?.viewportWidth) || 1920); } },
      viewportHeight: { configurable: true, get() { return Math.max(1, Number(this.flags.htmltoscene?.viewportHeight) || 1080); } }
    });

    this.registerSceneConfigTab();
    this.patchInitialization();
    this.patchSceneConfiguration();
    this.patchSceneRendering();
    this.installTileViewports();
    this.patchUI();
    this.patchDebugMode();
  }

  static patchInitialization() {
    const originalInit = HTMLToScene.init;
    HTMLToScene.init = function (...args) {
      // Foundry's application classes are available by the init hook.
      HTMLToSceneV14.registerSceneConfigTab();
      HTMLToSceneV14.patchSceneConfiguration();
      return originalInit.apply(this, args);
    };
  }

  static registerSceneConfigTab() {
    const SceneConfig = globalThis.foundry?.applications?.sheets?.SceneConfig;
    if (!SceneConfig) return;

    // Extend SceneConfig's native ApplicationV2 tab and part registries.
    // The part template itself renders the settings; no DOM relocation hook
    // is required.
    const tabs = SceneConfig.TABS ?? {};
    const sheet = tabs.sheet ?? { tabs: [], initial: "basics" };
    const entries = sheet.tabs ?? [];
    if (!entries.some((tab) => tab.id === "htmltoscene")) {
      SceneConfig.TABS = {
        ...tabs,
        sheet: {
          ...sheet,
          tabs: [
            ...entries,
            {
              id: "htmltoscene",
              icon: "fa-solid fa-file-code",
              label: "htmltoscene.scenesettings.tab"
            }
          ]
        }
      };
    }

    const parts = SceneConfig.PARTS ?? {};
    if (!parts.htmltoscene) {
      // Keep the HTML Canvas content before SceneConfig's footer so the
      // settings appear above the Save Changes button.
      const orderedParts = Object.entries(parts);
      const footerIndex = orderedParts.findIndex(([id]) => id === "footer");
      const htmlToScenePart = [
        "htmltoscene",
        {
          template: SCENE_SETTINGS_TEMPLATE,
          scrollable: [".htmltoscene-panel"]
        }
      ];
      if (footerIndex < 0) orderedParts.push(htmlToScenePart);
      else orderedParts.splice(footerIndex, 0, htmlToScenePart);
      SceneConfig.PARTS = Object.fromEntries(orderedParts);
    }
  }

  static patchSceneConfiguration() {
    const SceneConfig = globalThis.foundry?.applications?.sheets?.SceneConfig;
    const prototype = SceneConfig?.prototype;
    if (!prototype) return;

    // Add this module's saved scene flags to the native Handlebars context.
    // SceneConfig then renders the settings as a first-class ApplicationV2
    // part and submits their flags through its normal document form handler.
    const originalPrepareContext = prototype._prepareContext;
    if (typeof originalPrepareContext === "function" && !originalPrepareContext._htmlToSceneWrapped) {
      const wrappedPrepareContext = async function (options) {
        const context = await originalPrepareContext.call(this, options);
        const savedFlags = this.document?.flags?.htmltoscene ?? {};
        Object.assign(context, {
          enable: false,
          fileLoc: "",
          minUI: true,
          keepTop: true,
          keepPlayerList: false,
          keepBottomControls: 0,
          spaceRight: true,
          rightDisabled: false,
          viewportMode: "full",
          viewportWidth: 1920,
          viewportHeight: 1080,
          hidePaused: false,
          hideSmallTime: false,
          hideBoard: false,
          passData: false,
          dataUpdateRate: 0,
          iFrameRefreshRate: 0,
          autoMacrosEnabled: false,
          selfReadyMacroName: "",
          iframeReadyMacroName: "",
          iframeUpdatedMacroName: "",
          ...savedFlags
        });
        return context;
      };
      wrappedPrepareContext._htmlToSceneWrapped = true;
      prototype._prepareContext = wrappedPrepareContext;
    }

    // Re-attach the module's conditional control behavior after each render.
    const originalOnRender = prototype._onRender;
    if (typeof originalOnRender === "function" && !originalOnRender._htmlToSceneWrapped) {
      const wrappedOnRender = async function (context, options) {
        await originalOnRender.call(this, context, options);
        const panel = this.element?.querySelector(".htmltoscene-panel");
        if (panel) HTMLToSceneV14.bindSceneSettings(panel, this);
      };
      wrappedOnRender._htmlToSceneWrapped = true;
      prototype._onRender = wrappedOnRender;
    }
  }

  static bindSceneSettings(panel, application) {
    const query = (name) =>
      panel.querySelector('[name="flags.htmltoscene.' + name + '"]');

    const enabled = query("enable");
    const minimalUI = query("minUI");
    const passData = query("passData");
    const autoMacros = query("autoMacrosEnabled");
    const dataRate = panel.querySelector("#dataUpdateRateID");
    const macroSettings = panel.querySelector(".htmltosceneAutoMacros");
    const viewportMode = query("viewportMode");
    const viewportDimensions = panel.querySelector(".htmltosceneFixedDimensions");
    const viewportWidth = query("viewportWidth");
    const viewportHeight = query("viewportHeight");
    const editable = application?.isEditable !== false;

    const sync = () => {
      const isEnabled = editable && Boolean(enabled?.checked);
      panel.querySelectorAll(".htmltosceneEnabledOnly").forEach((input) => {
        input.disabled = !isEnabled;
      });
      panel.querySelectorAll(".htmltosceneMinUIOnly").forEach((input) => {
        input.disabled = !isEnabled || !minimalUI?.checked;
      });
      if (dataRate) dataRate.disabled = !isEnabled || !passData?.checked;
      const fixedMode = viewportMode?.value === "fixed";
      if (viewportMode) viewportMode.disabled = !isEnabled;
      if (viewportDimensions) viewportDimensions.style.display = fixedMode ? "flex" : "none";
      [viewportWidth, viewportHeight].forEach((input) => { if (input) input.disabled = !isEnabled || !fixedMode; });
      if (macroSettings) {
        macroSettings.style.display =
          isEnabled && autoMacros?.checked ? "flex" : "none";
        macroSettings.querySelectorAll("input").forEach((input) => {
          input.disabled = !isEnabled;
        });
      }
    };

    [enabled, minimalUI, passData, autoMacros, viewportMode].forEach((input) => {
      input?.addEventListener("change", sync);
    });
    sync();
  }

  static getExternalPageUrl(value) {
    try {
      const url = new URL(String(value ?? "").trim());
      if (url.protocol !== "https:" || !url.hostname) return null;
      return url;
    } catch {
      return null;
    }
  }

  static patchSceneRendering() {
    HTMLToScene.createIframe = function (height, width) {
      const pageUrl = HTMLToSceneV14.getExternalPageUrl(this.fileLoc);
      if (!pageUrl) {
        globalThis.ui?.notifications?.error(
          "HTML to Scene | Enter a valid HTTPS URL for an externally hosted HTML page in this scene's settings."
        );
        return null;
      }

      const iframe = document.createElement("iframe");
      iframe.id = "html-to-scene";
      iframe.src = pageUrl.href;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      // Keep all navigation inside this browsing context. In particular,
      // sandboxing blocks links/scripts from navigating Foundry's top window
      // or requesting fullscreen. No allow-top-navigation or allow-popups.
      // Omitting allow-same-origin gives the iframe an opaque origin, which
      // prevents same-origin content from removing this sandbox at runtime.
      iframe.setAttribute("sandbox", "allow-scripts allow-forms allow-downloads");
      iframe.setAttribute("frameborder", "0");
      iframe.title = "HTML to Scene";
      iframe.style.position = "absolute";
      iframe.style.left = "0";
      iframe.style.top = "0";
      iframe.style.width = width;
      iframe.style.height = height;
      iframe.style.border = "0";
      this._iFrameNode = iframe;
      return iframe;
    };

    HTMLToScene.replace = function () {
      if (!this.enabled) { this.restoreUI(); this._lastSceneWasHTML = false; return; }
      this._lastSceneWasHTML = true;
      this.stopActiveIntervals();
      this.setUI();
      this._iFrameWrapperNode?.remove();
      this._iFrameNode?.remove();
      this._iFrameWrapperNode = null;
      this._iFrameNode = null;
      const fixedMode = this.viewportMode === "fixed";
      const width = !fixedMode && this.spaceRight ? this.calcSpacedWidth() + "px" : "100%";
      const iframe = this.createIframe(fixedMode ? this.viewportHeight + "px" : "100%", fixedMode ? this.viewportWidth + "px" : width);
      if (!iframe) { this.restoreUI(); this._lastSceneWasHTML = false; return; }
      let elementToInsert = iframe;
      if (fixedMode) {
        const viewport = document.createElement("div");
        viewport.id = "html-to-scene-viewport";
        Object.assign(viewport.style, { position: "fixed", overflow: "hidden", pointerEvents: "none", margin: "0", padding: "0" });
        Object.assign(iframe.style, { position: "absolute", left: "0", top: "0", transformOrigin: "0 0", pointerEvents: "auto" });
        viewport.append(iframe);
        const panToggle = document.createElement("button");
        panToggle.type = "button";
        panToggle.textContent = game.i18n.localize("htmltoscene.scenesettings.panCanvas.enable");
        panToggle.title = game.i18n.localize("htmltoscene.scenesettings.panCanvas.enable");
        panToggle.setAttribute("aria-pressed", "false");
        Object.assign(panToggle.style, { position: "absolute", left: "8px", top: "8px", zIndex: "2", pointerEvents: "auto", padding: "6px 9px", border: "1px solid #777", borderRadius: "4px", background: "rgba(20, 20, 20, 0.88)", color: "#fff", fontSize: "12px", cursor: "pointer" });
        panToggle.addEventListener("click", () => {
          const panMode = iframe.style.pointerEvents !== "none";
          iframe.style.pointerEvents = panMode ? "none" : "auto";
          panToggle.textContent = game.i18n.localize(panMode ? "htmltoscene.scenesettings.panCanvas.interact" : "htmltoscene.scenesettings.panCanvas.enable");
          panToggle.title = panToggle.textContent;
          panToggle.setAttribute("aria-pressed", String(panMode));
        });
        viewport.append(panToggle);
        this._iFrameWrapperNode = viewport;
        elementToInsert = viewport;
      }
      const anchorId = this._diceSoNiceInstalled ? "dice-box-canvas" : "pause";
      const anchor = document.getElementById(anchorId);
      if (anchor?.parentElement) anchor.parentElement.insertBefore(elementToInsert, anchor);
      else document.body.append(elementToInsert);
      this.updateDimensions();
      // V14 serves local HTML as text/plain. Only HTTPS-hosted pages are supported.
      // The external origin receives no access to Foundry data or the iframe document.
      Hooks.call("htmlToSceneReady", this);
      if (this.iFrameRefreshRate > 0) this._refreshingInterval = setInterval(() => this.refreshIFrame(), this.iFrameRefreshRate);
    };

    HTMLToScene.isSidebarVisible = function () {
      if (this.rightDisabled) return false;
      const sidebar = document.getElementById("ui-right");
      if (!sidebar) return false;
      const style = getComputedStyle(sidebar);
      const rect = sidebar.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && rect.width > 0 && rect.right > 0 && rect.left < window.innerWidth;
    };

    HTMLToScene.calcSpacedWidth = function () {
      const viewportWidth = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
      const sidebar = document.getElementById("ui-right");
      if (!this.isSidebarVisible() || !sidebar) return viewportWidth;
      return Math.max(0, Math.min(viewportWidth, sidebar.getBoundingClientRect().left));
    };

    HTMLToScene.updateFixedViewport = function () {
      const wrapper = this._iFrameWrapperNode;
      const iframe = this._iFrameNode;
      const canvas = globalThis.canvas;
      const canvasView = canvas?.app?.view ?? canvas?.app?.renderer?.canvas ?? canvas?.app?.renderer?.view;
      if (!wrapper || !iframe || !canvasView || typeof canvas?.clientCoordinatesFromCanvas !== "function") return;
      const bounds = canvasView.getBoundingClientRect();
      const origin = canvas.clientCoordinatesFromCanvas({ x: 0, y: 0 });
      const scale = canvas.stage?.scale;
      if (!bounds.width || !bounds.height || !origin || !scale) { wrapper.style.display = "none"; return; }
      wrapper.style.display = "block";
      wrapper.style.left = bounds.left + "px";
      wrapper.style.top = bounds.top + "px";
      wrapper.style.width = bounds.width + "px";
      wrapper.style.height = bounds.height + "px";
      iframe.style.width = this.viewportWidth + "px";
      iframe.style.height = this.viewportHeight + "px";
      const offsetX = origin.x - bounds.left;
      const offsetY = origin.y - bounds.top;
      iframe.style.transform = "matrix(" + [scale.x, 0, 0, scale.y, offsetX, offsetY].join(", ") + ")";
    };

    HTMLToScene.updateDimensions = function () {
      if (!this.enabled) return;
      if (this.viewportMode === "fixed") { this.updateFixedViewport(); return; }
      const iframe = this._iFrameNode;
      if (!iframe) return;
      iframe.style.width = this.spaceRight ? this.calcSpacedWidth() + "px" : "100%";
      iframe.style.height = "100%";
    };

    if (!HTMLToSceneV14.resizeHandlerInstalled) {
      window.addEventListener("resize", () => { if (HTMLToScene.enabled) HTMLToScene.updateDimensions(); });
      HTMLToSceneV14.resizeHandlerInstalled = true;
    }

    HTMLToScene.pauseControl = function () {
      if (!this.enabled) return;
      this.nodeVisibility(
        document.getElementById("pause"),
        game.paused ? "visible" : "hidden"
      );
    };

    HTMLToScene.refreshIFrame = function () {
      const iframe = document.getElementById("html-to-scene");
      if (iframe) iframe.src = iframe.src;
    };

    // The legacy helpers require same-origin document access and cannot
    // operate on externally hosted pages. Disable their waiting macros to
    // avoid polling forever for the unavailable HTMLAccess object.
    HTMLToScene.passDataToIFrame = function () {
      console.warn("HTML to Scene | Foundry data sharing is unavailable for externally hosted pages.");
    };
    HTMLToScene.htmlAccessSetter = function () {};
    HTMLToScene.htmlToSceneReadyMacro = function () {};
    HTMLToScene.htmlToSceneIFrameReadyMacro = function () {};
    HTMLToScene.htmlToSceneIFrameUpdatedMacro = function () {};

    HTMLToScene.swapPosition = function (nodeId) {
      const otherNode = document.getElementById(nodeId);
      const iframeLayer = this._iFrameWrapperNode ?? this._iFrameNode;
      if (!otherNode || !iframeLayer) return;
      const zIndex = Number.parseInt(
        getComputedStyle(otherNode).getPropertyValue("z-index"),
        10
      );
      if (Number.isFinite(zIndex)) {
        iframeLayer.style.zIndex = String(zIndex - 1);
      }
    };
  }


  /**
   * Add a per-Tile HTTPS URL field and render one iframe overlay for each
   * configured Tile. The overlay follows the Tile's Pixi world transform.
   */
  static installTileViewports() {
    if (this.tileViewportHooksInstalled) return;

    Hooks.on("renderApplicationV2", (application, element) => {
      const TileConfig = globalThis.foundry?.applications?.sheets?.TileConfig;
      const isTileConfig = TileConfig
        ? application instanceof TileConfig
        : application?.constructor?.name === "TileConfig";
      if (isTileConfig && application?.document?.documentName === "Tile") {
        this.addTileViewportField(application, element);
      }
    });

    Hooks.on("canvasReady", () => this.refreshTileViewports());
    Hooks.on("canvasDraw", () => this.refreshTileViewports());
    Hooks.on("canvasPan", () => this.updateTileViewports());
    Hooks.on("refreshObject", (placeable) => {
      if (placeable?.document?.documentName === "Tile") this.updateTileViewports();
    });
    Hooks.on("createTile", () => this.refreshTileViewports());
    Hooks.on("updateTile", () => this.refreshTileViewports());
    Hooks.on("deleteTile", (tileDocument) => {
      this.removeTileViewport(tileDocument?.id);
      this.updateTileViewports();
    });
    Hooks.on("canvasTearDown", () => this.removeTileViewportLayer());
    window.addEventListener("resize", () => this.updateTileViewports());

    this.tileViewportHooksInstalled = true;
  }

  static addTileViewportField(application, element) {
    if (!element || element.querySelector?.(".htmltoscene-tile-url")) return;

    const form = element.matches?.("form") ? element : element.querySelector?.("form");
    const tab = form?.querySelector(".tab") ?? form;
    if (!tab) return;

    const group = document.createElement("div");
    group.className = "form-group htmltoscene-tile-url";

    const label = document.createElement("label");
    label.textContent = game.i18n.localize("htmltoscene.tileViewport.label");

    const input = document.createElement("input");
    input.type = "url";
    input.name = "flags.html-to-scene.url";
    input.placeholder = game.i18n.localize("htmltoscene.tileViewport.placeholder");
    input.value = application.document?.getFlag?.("html-to-scene", "url") ?? "";
    input.autocomplete = "url";
    input.disabled = application.isEditable === false;

    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = game.i18n.localize("htmltoscene.tileViewport.hint");

    group.append(label, input, hint);
    tab.append(group);
  }

  static ensureTileViewportLayer() {
    if (this.tileViewportLayer?.isConnected) return this.tileViewportLayer;

    const layer = document.createElement("div");
    layer.id = "html-to-scene-tile-viewports";
    Object.assign(layer.style, {
      position: "fixed",
      overflow: "hidden",
      pointerEvents: "none",
      margin: "0",
      padding: "0",
      zIndex: "2"
    });
    document.body.append(layer);
    this.tileViewportLayer = layer;
    return layer;
  }

  static getTilePlaceables() {
    const canvas = globalThis.canvas;
    // Foundry V14 exposes embedded placeables through the named canvas layer.
    // Keep the legacy accessor as a fallback for older core versions.
    const layer = canvas?.getLayerByEmbeddedName?.("Tile");
    return layer?.placeables ?? canvas?.tiles?.placeables ?? canvas?.tiles?.tiles ?? [];
  }

  static refreshTileViewports() {
    const canvas = globalThis.canvas;
    const tiles = this.getTilePlaceables();
    const activeIds = new Set();

    for (const tile of tiles) {
      const tileDocument = tile?.document;
      const id = tileDocument?.id;
      if (!id) continue;

      let rawUrl = "";
      try {
        rawUrl = tileDocument.getFlag("html-to-scene", "url") ?? "";
      } catch {
        rawUrl = tileDocument.flags?.["html-to-scene"]?.url ?? "";
      }
      const pageUrl = this.getExternalPageUrl(rawUrl);
      if (!pageUrl || tile.isVisible === false) continue;

      activeIds.add(id);
      let entry = this.tileViewportFrames.get(id);
      if (!entry) {
        const iframe = globalThis.document.createElement("iframe");
        iframe.id = "html-to-scene-tile-" + id;
        iframe.title = "HTML viewport tile " + id;
        iframe.src = pageUrl.href;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.setAttribute("sandbox", "allow-scripts allow-forms allow-downloads");
        iframe.setAttribute("frameborder", "0");
        Object.assign(iframe.style, {
          position: "absolute",
          display: "block",
          border: "0",
          margin: "0",
          padding: "0",
          transformOrigin: "center center",
          pointerEvents: "auto",
          background: "transparent"
        });
        const button = globalThis.document.createElement("button");
        button.type = "button";
        button.className = "htmltoscene-tile-pan-toggle";
        button.textContent = game.i18n.localize("htmltoscene.tileViewport.pan");
        button.title = button.textContent;
        Object.assign(button.style, {
          position: "absolute",
          zIndex: "3",
          pointerEvents: "auto",
          padding: "3px 7px",
          border: "1px solid #777",
          borderRadius: "3px",
          background: "rgba(20, 20, 20, 0.88)",
          color: "#fff",
          fontSize: "11px",
          lineHeight: "1.4",
          cursor: "pointer"
        });
        button.addEventListener("click", () => {
          const panMode = iframe.style.pointerEvents !== "none";
          iframe.style.pointerEvents = panMode ? "none" : "auto";
          button.textContent = game.i18n.localize(
            panMode ? "htmltoscene.tileViewport.interact" : "htmltoscene.tileViewport.pan"
          );
          button.title = button.textContent;
          button.setAttribute("aria-pressed", String(panMode));
        });
        const layer = this.ensureTileViewportLayer();
        layer.append(iframe, button);
        entry = { iframe, button, url: pageUrl.href };
        this.tileViewportFrames.set(id, entry);
      } else if (entry.url !== pageUrl.href) {
        entry.iframe.src = pageUrl.href;
        entry.url = pageUrl.href;
      }
    }

    for (const id of this.tileViewportFrames.keys()) {
      if (!activeIds.has(id)) this.removeTileViewport(id);
    }
    this.updateTileViewports();
  }

  static updateTileViewports() {
    const canvas = globalThis.canvas;
    const layer = this.tileViewportLayer;
    if (!layer || !layer.isConnected || !canvas?.clientCoordinatesFromCanvas) return;

    // The overlay is fixed to the browser viewport. Foundry's conversion
    // method accounts for the canvas stage pan, zoom, and canvas placement.
    Object.assign(layer.style, {
      display: "block",
      left: "0",
      top: "0",
      width: "100vw",
      height: "100vh"
    });

    for (const tile of this.getTilePlaceables()) {
      const id = tile?.document?.id;
      const entry = this.tileViewportFrames.get(id);
      const doc = tile?.document;
      if (!entry || !doc || tile.isVisible === false) continue;

      const width = Number(doc.width);
      const height = Number(doc.height);
      if (!(width > 0) || !(height > 0)) {
        entry.iframe.style.display = "none";
        entry.button.style.display = "none";
        continue;
      }

      // Tile document x/y describe the unrotated top-left corner. Rotation
      // is around the Tile's center, so transform its corners in scene space
      // before converting them to browser client coordinates.
      const angle = (Number(doc.rotation) || 0) * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const cx = Number(doc.x) + width / 2;
      const cy = Number(doc.y) + height / 2;
      const toClient = (x, y) => {
        const dx = x - width / 2;
        const dy = y - height / 2;
        return canvas.clientCoordinatesFromCanvas({
          x: cx + dx * cos - dy * sin,
          y: cy + dx * sin + dy * cos
        });
      };

      const p0 = toClient(0, 0);
      const p1 = toClient(width, 0);
      const p3 = toClient(0, height);
      if (![p0?.x, p0?.y, p1?.x, p1?.y, p3?.x, p3?.y].every(Number.isFinite)) {
        entry.iframe.style.display = "none";
        entry.button.style.display = "none";
        continue;
      }

      // A CSS matrix maps the iframe's native Tile-sized rectangle onto the
      // transformed screen-space Tile, including rotation and zoom.
      const a = (p1.x - p0.x) / width;
      const b = (p1.y - p0.y) / width;
      const cc = (p3.x - p0.x) / height;
      const d = (p3.y - p0.y) / height;
      Object.assign(entry.iframe.style, {
        display: "block",
        position: "absolute",
        width: width + "px",
        height: height + "px",
        left: "0",
        top: "0",
        transformOrigin: "0 0",
        transform: "matrix(" + [a, b, cc, d, p0.x, p0.y].join(",") + ")",
        opacity: String(Math.max(0, Math.min(1, Number(doc.alpha ?? 1))))
      });
      Object.assign(entry.button.style, {
        display: "block",
        position: "absolute",
        left: (p0.x + 4) + "px",
        top: (p0.y + 4) + "px"
      });
    }
  }

  static removeTileViewport(id) {
    const entry = this.tileViewportFrames.get(id);
    if (!entry) return;
    entry.iframe.remove();
    entry.button?.remove();
    this.tileViewportFrames.delete(id);
  }

  static removeTileViewportLayer() {
    for (const entry of this.tileViewportFrames.values()) {
      entry.iframe.remove();
      entry.button?.remove();
    }
    this.tileViewportFrames.clear();
    this.tileViewportLayer?.remove();
    this.tileViewportLayer = null;
  }

  static patchUI() {
    HTMLToScene.nodeVisibility = function (node, visibility) {
      const element =
        typeof node === "string" ? document.querySelector(node) : node;
      if (!(element instanceof HTMLElement)) return;

      if (
        visibility === "visible" &&
        element.id === "logo" &&
        !this.showFoundryLogo
      ) {
        return;
      }

      if (visibility === "visible" || visibility === "hidden") {
        element.style.visibility = visibility;
      } else if (visibility === "toggle") {
        element.style.visibility =
          element.style.visibility === "hidden" ? "visible" : "hidden";
      }
    };

    HTMLToScene.isDOMNodeShown = function (element) {
      if (!(element instanceof HTMLElement)) return false;
      const style = getComputedStyle(element);
      return style.visibility !== "hidden" && style.display !== "none";
    };

    HTMLToScene.getBottomStatus = function () {
      const hotbar = this.isDOMNodeShown(document.getElementById("hotbar"));
      const camera = this.isDOMNodeShown(
        document.getElementById("camera-views")
      );
      const fps = this.isDOMNodeShown(document.getElementById("fps"));
      const status = Number(hotbar) + Number(camera) * 2 + Number(fps) * 3;
      return !hotbar && !camera && fps ? 7 : status;
    };

    HTMLToScene.setBottomStatus = function (status) {
      const states = {
        0: [false, false, false],
        1: [true, false, false],
        2: [false, true, false],
        3: [true, true, false],
        4: [true, false, true],
        5: [false, true, true],
        6: [true, true, true],
        7: [false, false, true]
      };
      const [hotbar, camera, fps] = states[status] ?? states[0];
      this.nodeVisibility(document.getElementById("hotbar"), hotbar ? "visible" : "hidden");
      this.nodeVisibility(
        document.getElementById("camera-views"),
        camera ? "visible" : "hidden"
      );
      this.nodeVisibility(document.getElementById("fps"), fps ? "visible" : "hidden");
    };

    HTMLToScene.getLeftStatus = function () {
      const logo = this.isDOMNodeShown(document.getElementById("logo"));
      const controls = this.isDOMNodeShown(document.getElementById("controls"));
      const players = this.isDOMNodeShown(document.getElementById("players"));
      const status = Number(logo) + Number(controls) * 2 + Number(players) * 3;
      return !logo && !controls && players ? 7 : status;
    };

    HTMLToScene.setLeftStatus = function (status) {
      const states = {
        0: [false, false, false],
        1: [true, false, false],
        2: [false, true, false],
        3: [true, true, false],
        4: [true, false, true],
        5: [false, true, true],
        6: [true, true, true],
        7: [false, false, true]
      };
      const [logo, controls, players] = states[status] ?? states[0];
      this.nodeVisibility(document.getElementById("logo"), logo ? "visible" : "hidden");
      this.nodeVisibility(
        document.getElementById("controls"),
        controls ? "visible" : "hidden"
      );
      this.nodeVisibility(
        document.getElementById("players"),
        players ? "visible" : "hidden"
      );
    };

    HTMLToScene.setUI = function () {
      if (!this._lastSceneWasHTML) {
        this._oldBottomStatus = this.getBottomStatus();
        this._oldLeftStatus = this.getLeftStatus();
      }

      if (this.minUI) {
        this.setLeftStatus(0);
        this.setBottomStatus(0);
        this.nodeVisibility(
          document.getElementById("ui-right"),
          this.rightDisabled ? "hidden" : "visible"
        );
        this.nodeVisibility(
          document.getElementById("ui-top"),
          this.rightDisabled || this.keepTop ? "visible" : "hidden"
        );
      } else {
        this.setLeftStatus(this._oldLeftStatus);
        this.setBottomStatus(this._oldBottomStatus);
        this.nodeVisibility(document.getElementById("ui-top"), "visible");
        this.nodeVisibility(
          document.getElementById("ui-right"),
          this.rightDisabled ? "hidden" : "visible"
        );
      }

      this.nodeVisibility(
        document.getElementById("pause"),
        this.hidePaused ? "hidden" : game.paused ? "visible" : "hidden"
      );
      if (this.keepTop) {
        this.nodeVisibility(document.getElementById("ui-top"), "visible");
      }
      if (this.keepPlayerList) {
        this.nodeVisibility(document.getElementById("ui-left"), "visible");
        this.setLeftStatus(7);
      }

      this.nodeVisibility(document.getElementById("ui-bottom"), "visible");
      this.setBottomStatus(this.keepBottomControls);

      const board = document.getElementById("board");
      if (board) board.style.display = this.hideBoard ? "none" : "";

      this.updateSmallTime();
    };

    HTMLToScene.restoreUI = function () {
      this._iFrameWrapperNode?.remove();
      this._iFrameWrapperNode = null;
      this._iFrameNode?.remove();
      this._iFrameNode = null;
      this.FoundryVTTAccess = null;
      this.HTMLAccess = null;

      [
        "#ui-left",
        "#ui-bottom",
        "#hotbar",
        "#ui-top",
        "#ui-right"
      ].forEach((selector) => this.nodeVisibility(selector, "visible"));

      if (game.paused) {
        this.nodeVisibility(document.getElementById("pause"), "visible");
      } else {
        this.nodeVisibility(document.getElementById("pause"), "hidden");
      }

      const board = document.getElementById("board");
      if (board) board.style.display = "";
      const smallTime = document.getElementById("smalltime-app");
      if (smallTime) smallTime.style.display = "";

      this.stopActiveIntervals();
      this.setBottomStatus(this._oldBottomStatus);
      this.setLeftStatus(this._oldLeftStatus);
    };

    HTMLToScene.updateSmallTime = function () {
      const smallTime = document.getElementById("smalltime-app");
      if (!smallTime) return;
      smallTime.style.display =
        this.enabled && this.hideSmallTime ? "none" : "";
    };

    HTMLToScene.updateSceneControls = function () {
      if (!this.enabled) return;

      if (this.keepPlayerList) {
        this.nodeVisibility(document.getElementById("ui-left"), "visible");
        this.setLeftStatus(7);
      } else {
        this.setLeftStatus(this.minUI ? 0 : this._oldLeftStatus);
      }

      this.setBottomStatus(this.minUI ? this.keepBottomControls : this._oldBottomStatus);
    };
  }

  static patchDebugMode() {
    HTMLToScene.debugMode = function () {
      const debug =
        game?.user?.name === "debug" ||
        Boolean(globalThis.CONFIG?.debug?.moduleDebug);
      if (debug) {
        if (globalThis.CONFIG?.debug) globalThis.CONFIG.debug.hooks = true;
        window.HTMLToScene = this;
      }
      return debug;
    };
  }
}

export { HTMLToSceneV14 };
