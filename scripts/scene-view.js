import { MODULE_ID, FRAME_ID, LEGACY_HOOKS, LEGACY_UPDATE_INTERVALS } from "./constants.js";
import { getSceneSettings } from "./scene-config.js";

const UI_SELECTORS = [
  "#ui-left", "#ui-bottom", "#ui-top", "#ui-right", "#board", "#pause",
  "#smalltime-app", "#logo", "#controls", "#players", "#hotbar",
  "#camera-views", "#fps"
];

function visible(node) {
  if (!node) return false;
  return getComputedStyle(node).visibility !== "hidden" && getComputedStyle(node).display !== "none";
}

export class SceneViewController {
  static frame = null;
  static activeSceneId = null;
  static activeSource = null;
  static timers = new Set();
  static original = new Map();
  static dataTimer = null;
  static refreshTimer = null;
  static bridgeReady = false;
  static bridgeRequested = false;

  static initialize() {
    window.addEventListener("resize", () => this.updateDimensions(), { passive: true });
  }

  static get settings() {
    return getSceneSettings(canvas.scene);
  }

  static activateForCurrentScene() {
    const scene = canvas.scene;
    if (!scene) return this.deactivate();
    const settings = getSceneSettings(scene);
    if (!settings.enable || !String(settings.fileLoc ?? "").trim()) return this.deactivate();

    let src;
    try {
      src = this.resolveSource(settings.fileLoc);
    } catch (error) {
      console.error(`[${MODULE_ID}] Invalid iframe source`, error);
      ui.notifications.error("HTML to Scene: enter a valid local path or HTTP(S) URL.");
      return this.deactivate();
    }

    if (this.activeSceneId === scene.id && this.frame?.isConnected && this.activeSource === src) {
      if (settings.passData && !this.bridgeRequested) {
        this.bridgeRequested = true;
        this.installLegacyBridge(this.frame);
        if (this.bridgeReady) Hooks.callAll(LEGACY_HOOKS.ready, this);
      } else if (!settings.passData && this.bridgeRequested) {
        try { delete this.frame.contentWindow.FoundryVTT; } catch {}
        delete window.HTMLAccess;
        this.bridgeReady = false;
        this.bridgeRequested = false;
      }
      this.apply(settings);
      this.startTimers(settings);
      return;
    }

    this.deactivate();
    this.activeSceneId = scene.id;
    this.activeSource = src;

    const frame = document.createElement("iframe");
    frame.id = FRAME_ID;
    frame.title = "HTML to Scene scene content";
    frame.setAttribute("frameborder", "0");
    frame.setAttribute("allow", "fullscreen; autoplay; clipboard-read; clipboard-write");
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    Object.assign(frame.style, {
      position: "absolute",
      top: "0",
      left: "0",
      zIndex: "1",
      border: "0"
    });
    frame.addEventListener("load", () => {
      if (this.frame !== frame) return;
      this.bridgeReady = false;
      if (this.settings.passData) {
        this.bridgeRequested = true;
        this.installLegacyBridge(frame);
      }
    });
    frame.addEventListener("error", () => {
      ui.notifications.error("HTML to Scene could not load the configured content. Check the path and browser console.");
    });

    this.frame = frame;
    const diceCanvas = game.modules?.get("dice-so-nice")?.active
      ? document.getElementById("dice-box-canvas")
      : null;
    const pauseOverlay = document.getElementById("pause");
    const insertionPoint = diceCanvas ?? pauseOverlay;
    if (insertionPoint?.parentElement === document.body) {
      document.body.insertBefore(frame, insertionPoint);
    } else {
      document.body.append(frame);
    }
    frame.src = src;
    this.captureUI();
    this.apply(settings);
    this.startTimers(settings);
    Hooks.callAll(LEGACY_HOOKS.ready, this);
  }

  static resolveSource(value) {
    const raw = String(value).trim();
    if (!raw) throw new Error("Empty source");
    if (/^(javascript|data|file|vbscript):/i.test(raw)) throw new Error("Unsupported URL scheme");
    if (/^https?:\/\//i.test(raw)) return new URL(raw).href;
    if (raw.startsWith("//")) throw new Error("Protocol-relative URLs are not supported; use https://");
    // Foundry-served paths such as /modules/example/page.html and relative module paths are supported.
    return raw;
  }

  static captureUI() {
    for (const selector of UI_SELECTORS) {
      const node = document.querySelector(selector);
      if (node && !this.original.has(selector)) {
        this.original.set(selector, {
          visibility: node.style.visibility,
          display: node.style.display
        });
      }
    }
  }

  static setVisibility(selector, isVisible) {
    const node = document.querySelector(selector);
    if (node) node.style.visibility = isVisible ? "visible" : "hidden";
  }

  static setDisplay(selector, isVisible) {
    const node = document.querySelector(selector);
    if (node) node.style.display = isVisible ? (this.original.get(selector)?.display || "") : "none";
  }

  static apply(settings) {
    this.captureUI();
    if (settings.minUI) {
      this.setVisibility("#ui-left", Boolean(settings.keepPlayerList));
      this.setVisibility("#logo", false);
      this.setVisibility("#controls", false);
      this.setVisibility("#players", Boolean(settings.keepPlayerList));
      this.setVisibility("#ui-top", Boolean(settings.keepTop));
      this.setVisibility("#ui-right", !settings.rightDisabled);
      this.applyBottomControls(Number(settings.keepBottomControls) || 0);
    } else {
      this.restoreSelectorVisibility([
        "#ui-left", "#ui-bottom", "#ui-top", "#ui-right", "#logo", "#controls",
        "#players", "#hotbar", "#camera-views", "#fps"
      ]);
      this.setVisibility("#ui-top", true);
      this.setVisibility("#ui-bottom", true);
      if (settings.rightDisabled) this.setVisibility("#ui-right", false);
    }

    if (settings.keepPlayerList) {
      this.setVisibility("#ui-left", true);
      this.setVisibility("#logo", false);
      this.setVisibility("#controls", false);
      this.setVisibility("#players", true);
    }
    if (!game.settings.get(MODULE_ID, "showFoundryLogo")) this.setVisibility("#logo", false);

    if (settings.hidePaused) this.setVisibility("#pause", false);
    else this.setVisibility("#pause", Boolean(game.paused));
    this.setVisibility("#smalltime-app", !settings.hideSmallTime);
    this.setDisplay("#board", !settings.hideBoard);
    this.updateDimensions();
  }

  static restoreSelectorVisibility(selectors) {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      const old = this.original.get(selector);
      if (node && old) node.style.visibility = old.visibility;
    }
  }

  static applyBottomControls(value) {
    const code = Math.max(0, Math.min(7, Number(value) || 0));
    this.setVisibility("#ui-bottom", true);
    this.setVisibility("#hotbar", Boolean(code & 1));
    this.setVisibility("#camera-views", Boolean(code & 2));
    this.setVisibility("#fps", Boolean(code & 4));
  }

  static updateDimensions() {
    if (!this.frame?.isConnected) return;
    const settings = this.settings;
    const right = document.querySelector("#ui-right");
    const reserve = settings.spaceRight && !settings.rightDisabled && visible(right)
      ? (right?.getBoundingClientRect().width ?? 0)
      : 0;
    this.frame.style.width = `calc(100vw - ${reserve}px)`;
    this.frame.style.height = "100vh";
  }

  static updatePauseIndicator() {
    if (!this.activeSceneId) return;
    this.setVisibility("#pause", !this.settings.hidePaused && Boolean(game.paused));
  }

  static updateSmallTime() {
    if (!this.activeSceneId) return;
    this.setVisibility("#smalltime-app", !this.settings.hideSmallTime);
  }

  static updateSceneControls() {
    if (!this.activeSceneId) return;
    this.apply(this.settings);
  }

  static positionForDiceOverlay() {
    if (!this.frame?.isConnected) return;
    const diceCanvas = document.getElementById("dice-box-canvas");
    if (diceCanvas?.parentElement === document.body) {
      document.body.insertBefore(this.frame, diceCanvas);
    }
  }

  static updateRateInMs() {
    return LEGACY_UPDATE_INTERVALS[Number(this.settings.dataUpdateRate)] ?? -1;
  }

  static startTimers(settings) {
    this.stopTimers();
    const refreshMs = Number(settings.iFrameRefreshRate);
    if (Number.isFinite(refreshMs) && refreshMs >= 5000) {
      this.refreshTimer = setInterval(() => {
        if (this.frame?.isConnected) this.frame.contentWindow.location.reload();
      }, refreshMs);
    }
    const updateMs = this.updateRateInMs();
    if (settings.passData && updateMs >= 0) {
      this.dataTimer = setInterval(() => this.refreshLegacyBridge(), updateMs);
    }
  }

  static stopTimers() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    if (this.dataTimer) clearInterval(this.dataTimer);
    this.refreshTimer = null;
    this.dataTimer = null;
  }

  static refreshLegacyBridge() {
    if (!this.frame?.isConnected || !this.settings.passData) return;
    try {
      this.frame.contentWindow.FoundryVTT = this.createLegacyInterface();
    } catch (error) {
      console.warn(`[${MODULE_ID}] Could not refresh the legacy iframe bridge`, error);
    }
  }

  static createLegacyInterface() {
    const names = [
      "game", "Document", "ClientDatabaseBackend", "DocumentCollection", "WorldCollection",
      "CompendiumCollection", "Actor", "Actors", "ActorSheet", "ActorDirectory", "ChatMessage",
      "Messages", "ChatLog", "Combat", "CombatEncounters", "CombatTracker", "Item", "Items",
      "ItemSheet", "ItemDirectory", "Folder", "Folders", "FolderConfig", "JournalEntry",
      "Journal", "JournalSheet", "JournalDirectory", "Macro", "Macros", "MacroConfig",
      "MacroDirectory", "Playlist", "Playlists", "PlaylistConfig", "PlaylistDirectory",
      "RollTable", "RollTables", "RollTableConfig", "RollTableDirectory", "Scene", "Scenes",
      "SceneConfig", "SceneDirectory", "SceneNavigation", "ClientSettings", "Settings", "User",
      "Users", "UserConfig", "PlayerList", "Application", "ApplicationV2", "FormApplication",
      "DocumentSheet", "DocumentSheetV2", "Dialog", "ContextMenu", "FilePicker", "Tabs",
      "TextEditor", "DragDrop", "Roll", "RollTerm", "MersenneTwister", "DiceTerm", "MathTerm",
      "NumericTerm", "OperatorTerm", "PoolTerm", "StringTerm", "Die", "Coin", "FateDie",
      "AudioHelper", "ImageHelper", "Sound", "VideoHelper", "Game", "GameTime", "AVMaster",
      "AVClient", "SimplePeerAVClient", "Hooks", "KeyboardManager", "SocketInterface", "CONFIG"
    ];
    const api = {};
    for (const name of names) {
      Object.defineProperty(api, name, {
        enumerable: true,
        get: () => window[name] ?? globalThis[name]
      });
    }
    Object.defineProperties(api, {
      updateRate: { enumerable: true, get: () => this.updateRateInMs() },
      iFrameReady: { enumerable: true, get: () => { Hooks.callAll(LEGACY_HOOKS.frameReady, this); return true; } },
      iFrameUpdated: { enumerable: true, get: () => { Hooks.callAll(LEGACY_HOOKS.frameUpdated, this); return true; } }
    });
    return api;
  }

  static installLegacyBridge(frame) {
    try {
      const frameURL = new URL(frame.src, window.location.href);
      if (frameURL.origin !== window.location.origin) {
        ui.notifications.warn("HTML to Scene: the legacy Foundry API bridge requires a same-origin page. The iframe will load without it.");
        return;
      }
      frame.contentWindow.FoundryVTT = this.createLegacyInterface();
      window.HTMLAccess = frame.contentDocument;
      this.bridgeReady = true;
    } catch (error) {
      console.warn(`[${MODULE_ID}] Legacy bridge unavailable`, error);
      ui.notifications.warn("HTML to Scene: browser security prevented the legacy bridge from connecting.");
    }
  }

  static deactivate() {
    this.stopTimers();
    this.frame?.remove();
    this.frame = null;
    this.activeSceneId = null;
    this.activeSource = null;
    this.bridgeReady = false;
    this.bridgeRequested = false;
    for (const [selector, old] of this.original) {
      const node = document.querySelector(selector);
      if (!node) continue;
      node.style.visibility = old.visibility;
      node.style.display = old.display;
    }
    this.original.clear();
    delete window.HTMLAccess;
  }
}
