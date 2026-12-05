import { HTMLToScene } from '../classes/HTMLToScene.js';

/**
 * @module html-to-scene.HTMLToSceneHooks
 */

class HTMLToSceneHooks {
	static hook() {
		Hooks.once('init', (...args) => HTMLToScene.init(...args));
		Hooks.once('ready', (...args) => HTMLToScene.debugMode());

		Hooks.on('canvasReady', (...args) => HTMLToScene.replace(...args));
		Hooks.on('updateScene', (...args) => HTMLToScene.replace(...args));

		Hooks.on('canvasPan', () => HTMLToScene.updateDimensions());

		Hooks.on('renderSmallTimeApp', () => HTMLToScene.updateSmallTime());
		Hooks.on('diceSoNiceReady', () => {
			HTMLToScene.swapPosition('dice-box-canvas');
			HTMLToScene._diceSoNiceInstalled = true;
		});
		Hooks.on('lightingRefresh', () => HTMLToScene.updateSceneControls()); //renderSceneControls happens before the scene data is loaded

		// SceneConfig is an ApplicationV2 in Foundry V14. ApplicationV2
		// dispatches renderApplicationV2 rather than the legacy
		// renderSceneConfig hook, so listen for the V2 event and filter the
		// application type before mounting this module's settings.
		Hooks.on('renderApplicationV2', (application, element, context) => {
			const SceneConfig = globalThis.foundry?.applications?.sheets?.SceneConfig;
			if (SceneConfig && application instanceof SceneConfig) {
				HTMLToScene.renderSceneConfig(application, element, context);
			}
		});

		Hooks.on('collapseSidebar', () => HTMLToScene.updateDimensions());

		Hooks.on('pauseGame', () => HTMLToScene.pauseControl());

		/**
		 * Own hooks
		 */

		Hooks.on('htmlToSceneReady', () => HTMLToScene.htmlToSceneReadyMacro());

		Hooks.on('htmlToSceneIFrameReady', () => HTMLToScene.htmlAccessSetter());

		Hooks.on('htmlToSceneIFrameReady', () =>
			HTMLToScene.htmlToSceneIFrameReadyMacro()
		);

		Hooks.on('htmlToSceneIFrameUpdated', () =>
			HTMLToScene.htmlToSceneIFrameUpdatedMacro()
		);
	}
}

export { HTMLToSceneHooks };
