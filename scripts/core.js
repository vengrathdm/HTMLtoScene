import { MODULE_TITLE, LEGACY_HOOKS } from "./constants.js";
import { registerSettings } from "./settings.js";
import { registerSceneConfig, getSceneSettings } from "./scene-config.js";
import { SceneViewController } from "./scene-view.js";
import { registerFrameBridge } from "./frame-bridge.js";

function executeMacro(key) {
  const settings = getSceneSettings(canvas.scene);
  if (!settings.enable || !settings.autoMacrosEnabled) return;
  const name = String(settings[key] ?? "").trim();
  if (!name) return;
  const macro = game.macros?.getName(name);
  if (!macro) {
    console.warn(`[${MODULE_TITLE}] Configured macro "${name}" was not found.`);
    return;
  }
  Promise.resolve(macro.execute()).catch(error =>
    console.error(`[${MODULE_TITLE}] Macro "${name}" failed`, error)
  );
}

function waitForHTMLAccessAndExecute(key) {
  const settings = getSceneSettings(canvas.scene);
  if (!settings.enable || !settings.autoMacrosEnabled || !settings[key]) return;
  const frame = SceneViewController.frame;
  if (!frame) return;
  const execute = () => executeMacro(key);
  if (SceneViewController.bridgeReady) return execute();
  frame.addEventListener("load", () => {
    if (SceneViewController.bridgeReady) execute();
  }, { once: true });
}

Hooks.once("init", () => {
  console.log(`[${MODULE_TITLE}] Initializing for Foundry VTT 14`);
  registerSettings();
  registerSceneConfig();
  registerFrameBridge();
});

Hooks.once("ready", () => {
  SceneViewController.initialize();
  console.log(`[${MODULE_TITLE}] Ready`);
});

Hooks.on("canvasReady", () => SceneViewController.activateForCurrentScene());
Hooks.on("canvasTearDown", () => SceneViewController.deactivate());
Hooks.on("updateScene", scene => {
  if (scene.id === canvas.scene?.id) SceneViewController.activateForCurrentScene();
});
Hooks.on("collapseSidebar", () => SceneViewController.updateDimensions());
Hooks.on("canvasPan", () => SceneViewController.updateDimensions());
Hooks.on("pauseGame", () => SceneViewController.updatePauseIndicator());
Hooks.on("renderSmallTimeApp", () => SceneViewController.updateSmallTime());
Hooks.on("diceSoNiceReady", () => SceneViewController.positionForDiceOverlay());
Hooks.on("lightingRefresh", () => SceneViewController.updateSceneControls());

Hooks.on(LEGACY_HOOKS.ready, () => waitForHTMLAccessAndExecute("selfReadyMacroName"));
Hooks.on(LEGACY_HOOKS.frameReady, () => {
  executeMacro("iframeReadyMacroName");
});
Hooks.on(LEGACY_HOOKS.frameUpdated, () => executeMacro("iframeUpdatedMacroName"));

Hooks.on(LEGACY_HOOKS.ready, (...args) => Hooks.callAll("htmlToScene:ready", ...args));
Hooks.on(LEGACY_HOOKS.frameReady, (...args) => Hooks.callAll("htmlToScene:iframeReady", ...args));
Hooks.on(LEGACY_HOOKS.frameUpdated, (...args) => Hooks.callAll("htmlToScene:iframeUpdated", ...args));
