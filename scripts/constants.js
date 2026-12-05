export const MODULE_ID = "html-to-scene";
export const MODULE_TITLE = "HTML to Scene";
export const FRAME_ID = "html-to-scene-frame";
export const FLAG_SCOPE = "htmltoscene";

export const DEFAULTS = Object.freeze({
  enable: false,
  fileLoc: "",
  minUI: true,
  keepTop: true,
  keepPlayerList: false,
  keepBottomControls: 0,
  spaceRight: true,
  rightDisabled: false,
  hidePaused: false,
  hideSmallTime: false,
  hideBoard: false,
  passData: false,
  dataUpdateRate: 0,
  iFrameRefreshRate: 0,
  autoMacrosEnabled: false,
  selfReadyMacroName: "",
  iframeReadyMacroName: "",
  iframeUpdatedMacroName: ""
});

export const LEGACY_HOOKS = Object.freeze({
  ready: "htmlToSceneReady",
  frameReady: "htmlToSceneIFrameReady",
  frameUpdated: "htmlToSceneIFrameUpdated"
});

export const LEGACY_UPDATE_INTERVALS = Object.freeze({
  0: -1,
  1: 5000,
  2: 1000,
  3: 500,
  4: 250,
  5: 10
});
