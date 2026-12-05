import { MODULE_TITLE } from "./constants.js";
import { registerSettings } from "./settings.js";
import { registerSceneConfig } from "./scene-config.js";
import { SceneViewController } from "./scene-view.js";
import { registerFrameBridge } from "./frame-bridge.js";
Hooks.once("init",()=>{console.log(`[${MODULE_TITLE}] Initializing`);registerSettings();registerSceneConfig();registerFrameBridge();});
Hooks.once("ready",()=>{SceneViewController.initialize();console.log(`[${MODULE_TITLE}] Ready`);});
Hooks.on("canvasReady",()=>SceneViewController.activateForCurrentScene());
Hooks.on("canvasTearDown",()=>SceneViewController.deactivate());
Hooks.on("updateScene",scene=>{if(scene.id===canvas.scene?.id)SceneViewController.activateForCurrentScene();});
Hooks.on("collapseSidebar",()=>SceneViewController.updateDimensions());
Hooks.on("canvasPan",()=>SceneViewController.updateDimensions());
Hooks.on("pauseGame",()=>SceneViewController.updatePauseIndicator());
Hooks.on("renderSmallTimeApp",()=>SceneViewController.updateSmallTime());
// Preserve public hook names used by existing macros and integrations.
Hooks.on("htmlToSceneReady",(...args)=>Hooks.callAll("htmlToScene:ready",...args));
Hooks.on("htmlToSceneIFrameReady",(...args)=>Hooks.callAll("htmlToScene:iframeReady",...args));
Hooks.on("htmlToSceneIFrameUpdated",(...args)=>Hooks.callAll("htmlToScene:iframeUpdated",...args));
