import {MODULE_TITLE} from "./constants.js";
import {registerSettings} from "./settings.js";
import {registerSceneConfig} from "./scene-config.js";
import {SceneViewController} from "./scene-view.js";
import {registerFrameBridge} from "./frame-bridge.js";
import {getSceneSettings} from "./scene-config.js";
function runLegacyMacro(key){const s=getSceneSettings(canvas.scene);if(!s.enable||!s.autoMacrosEnabled)return;const name=String(s[key]??"").trim();if(!name)return;const macro=game.macros.getName(name);if(macro)Promise.resolve(macro.execute()).catch(error=>console.error(`[${MODULE_TITLE}] Macro "${name}" failed`,error));}
Hooks.once("init",()=>{console.log(`[${MODULE_TITLE}] Initializing`);registerSettings();registerSceneConfig();registerFrameBridge();});
Hooks.once("ready",()=>{SceneViewController.initialize();console.log(`[${MODULE_TITLE}] Ready`);});
Hooks.on("canvasReady",()=>SceneViewController.activateForCurrentScene());
Hooks.on("canvasTearDown",()=>SceneViewController.deactivate());
Hooks.on("updateScene",scene=>{if(scene.id===canvas.scene?.id)SceneViewController.activateForCurrentScene();});
Hooks.on("collapseSidebar",()=>SceneViewController.updateDimensions());
Hooks.on("canvasPan",()=>SceneViewController.updateDimensions());
Hooks.on("pauseGame",()=>SceneViewController.updatePauseIndicator());
Hooks.on("renderSmallTimeApp",()=>SceneViewController.updateSmallTime());
// Legacy hook names retained for existing macros.
Hooks.on("htmlToSceneReady",(...a)=>Hooks.callAll("htmlToScene:ready",...a));
Hooks.on("htmlToSceneIFrameReady",(...a)=>{Hooks.callAll("htmlToScene:iframeReady",...a);runLegacyMacro("selfReadyMacroName");runLegacyMacro("iframeReadyMacroName");});
Hooks.on("htmlToSceneIFrameUpdated",(...a)=>{Hooks.callAll("htmlToScene:iframeUpdated",...a);runLegacyMacro("iframeUpdatedMacroName");});
