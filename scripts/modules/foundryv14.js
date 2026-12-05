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
    this.patchUI();
    this.patchDebugMode();
  }

  static patchInitialization() {
    const originalInit = HTMLToScene.init;
    HTMLToScene.init = function (...args) {
      // Register settings synchronously during Foundry's init hook. Template
      // loading is asynchronous and must not delay or race core registration.
      const result = originalInit.apply(this, args);
      const handlebars = globalThis.foundry?.applications?.handlebars;
      const load = handlebars?.loadTemplates ?? globalThis.loadTemplates;
      if (typeof load !== "function") {
        console.error("HTML to Scene | Foundry's Handlebars template loader is unavailable.");
        return result;
      }
      load.call(handlebars, [SCENE_SETTINGS_TEMPLATE])
        .then((templates) => {
          HTMLToSceneV14.sceneSettingsTemplate = templates?.[0] ?? null;
        })
        .catch((error) => {
          console.error("HTML to Scene | Failed to load the scene settings template.", error);
        });
      return result;
    };
  }

  static registerSceneConfigTab() {
    const SceneConfig = globalThis.foundry?.applications?.sheets?.SceneConfig;
    const tabs = SceneConfig?.TABS?.sheet?.tabs;
    if (!Array.isArray(tabs) || tabs.some((tab) => tab.id === "htmltoscene")) return;
    tabs.push({ id: "htmltoscene", icon: "fa-solid fa-file-code", label: "htmltoscene.scenesettings.tab" });
  }

  static patchSceneConfiguration() {
    HTMLToScene.renderSceneConfig = (application, element, context) => {
      const root =
        element instanceof HTMLElement
          ? element
          : element?.[0] instanceof HTMLElement
            ? element[0]
            : application?.element;

      if (!root) return;

      const renderer = HTMLToSceneV14.sceneSettingsTemplate;
      if (typeof renderer !== "function") {
        console.error(
          "HTML to Scene | The scene settings template was not loaded. Re-enable the module or refresh the world."
        );
        return;
      }

      const scene = application?.document ?? context?.document;
      const savedFlags = scene?.flags?.htmltoscene ?? {};
      const settings = {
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
      };

      const template = document.createElement("template");
      template.innerHTML = renderer(settings).trim();

      const panel =
        template.content.querySelector(".tab[data-tab='htmltoscene']") ??
        template.content.firstElementChild;

      if (!panel) return;

      // Mount the module settings in their own native SceneConfig tab.
      panel.classList.remove("tab");
      panel.removeAttribute("data-tab");
      panel.querySelectorAll("script").forEach((script) => script.remove());
      panel.querySelectorAll("[onclick]").forEach((node) => {
        node.removeAttribute("onclick");
      });

      const navigation = root.querySelector('.tabs[data-group="sheet"], nav[data-group="sheet"]');
      const basicsTab = Array.from(root.querySelectorAll('[data-tab="basics"]')).find(
        (node) => !node.matches("button, a, [role='tab']")
      );
      const basicsSection = basicsTab?.closest("section.tab") ?? basicsTab;
      if (!navigation || !basicsSection) {
        console.error("HTML to Scene | Could not find SceneConfig's native sheet tab navigation.");
        return;
      }

      if (!navigation.querySelector('[data-tab="htmltoscene"]')) {
        const tabButton = document.createElement("button");
        tabButton.type = "button";
        tabButton.className = "item";
        tabButton.dataset.action = "tab";
        tabButton.dataset.group = "sheet";
        tabButton.dataset.tab = "htmltoscene";
        tabButton.innerHTML =
          '<i class="fa-solid fa-file-code" aria-hidden="true"></i> ' +
          game.i18n.localize("htmltoscene.scenesettings.tab");
        navigation.append(tabButton);
      }

      const tabPanel = document.createElement("section");
      tabPanel.className = "tab";
      tabPanel.dataset.group = "sheet";
      tabPanel.dataset.tab = "htmltoscene";
      tabPanel.append(panel);
      basicsSection.parentElement.insertBefore(tabPanel, basicsSection.nextSibling);

      const heading = document.createElement("h3");
      heading.className = "form-header";
      heading.innerHTML =
        '<i class="fa-solid fa-file-code" aria-hidden="true"></i> ' +
        game.i18n.localize("htmltoscene.modulename");
      panel.prepend(heading);
      panel.classList.add("html-to-scene-v14-settings");

      this.bindSceneSettings(panel, application);
    };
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
