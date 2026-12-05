import { FLAG_SCOPE, DEFAULTS } from "./constants.js";

const TAB_ID = "htmltoscene";

export function getSceneSettings(scene) {
  return foundry.utils.mergeObject(
    foundry.utils.deepClone(DEFAULTS),
    foundry.utils.deepClone(scene?.flags?.[FLAG_SCOPE] ?? {}),
    { inplace: false }
  );
}

export function registerSceneConfig() {
  // Foundry V14 uses ApplicationV2 tabs declared on the SceneConfig class.
  const SceneConfig = foundry.applications?.sheets?.SceneConfig;
  if (SceneConfig?.TABS?.sheet?.tabs && SceneConfig?.PARTS) {
    const tabs = foundry.utils.deepClone(SceneConfig.TABS);
    const parts = foundry.utils.deepClone(SceneConfig.PARTS);
    if (!tabs.sheet.tabs.some(tab => tab.id === TAB_ID)) {
      tabs.sheet.tabs.push({
        id: TAB_ID,
        icon: "fa-solid fa-file-code",
        label: "HTML to Scene"
      });
      SceneConfig.TABS = tabs;
    }
    // ApplicationV2 requires a matching PARTS entry for every tab. Without
    // this, navigation renders but the selected tab has no content container.
    if (!parts[TAB_ID]) {
      parts[TAB_ID] = {
        template: "modules/html-to-scene/templates/scene-config.hbs",
        scrollable: []
      };
      SceneConfig.PARTS = parts;
    }
  } else {
    console.error("[HTML to Scene] Could not register the SceneConfig tab: Foundry SceneConfig.TABS was unavailable.");
  }

  Hooks.on("renderSceneConfig", (app, element) => {
    const root = element instanceof HTMLElement ? element : app.element;
    if (!root) return;

    // The custom ApplicationV2 PARTS template creates the tab's real content
    // container. Populate that container rather than appending an orphan tab.
    const pane = root.querySelector(`[data-tab="${TAB_ID}"][data-group="sheet"]`)
      ?? app.element?.querySelector(`[data-tab="${TAB_ID}"][data-group="sheet"]`);
    if (!pane) {
      console.warn("[HTML to Scene] The SceneConfig tab content part was not rendered.");
      return;
    }
    pane.dataset.htmlToScenePane = "true";
    pane.innerHTML = fields(getSceneSettings(app.document));

    // Keep a defensive click handler for themes or systems that customize tabs.
    const tab = root.querySelector(`[data-tab="${TAB_ID}"][data-group="sheet"]`);
    tab?.addEventListener("click", event => {
      event.preventDefault();
      app.changeTab?.(TAB_ID, "sheet");
    });
  });
}

function fields(s) {
  const base = "htmltoscene.scenesettings.";
  const localize = (key, fallback) => {
    const value = game.i18n.localize(base + key);
    return value === base + key ? fallback : value;
  };
  const checkbox = (key, label, help = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${escapeHTML(label)}</label>
      <input id="htmltoscene-${key}" type="checkbox" name="flags.${FLAG_SCOPE}.${key}" data-dtype="Boolean" ${s[key] ? "checked" : ""}>
      ${help ? `<p class="notes">${escapeHTML(help)}</p>` : ""}
    </div>`;
  const text = (key, label, help = "", placeholder = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${escapeHTML(label)}</label>
      <input id="htmltoscene-${key}" type="text" name="flags.${FLAG_SCOPE}.${key}" data-dtype="String" value="${escapeHTML(s[key] ?? "")}" ${placeholder ? `placeholder="${escapeHTML(placeholder)}"` : ""}>
      ${help ? `<p class="notes">${escapeHTML(help)}</p>` : ""}
    </div>`;
  const select = (key, label, options, help = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${escapeHTML(label)}</label>
      <select id="htmltoscene-${key}" name="flags.${FLAG_SCOPE}.${key}" data-dtype="Number">
        ${options.map(([value, name]) => `<option value="${value}" ${Number(s[key]) === value ? "selected" : ""}>${escapeHTML(name)}</option>`).join("")}
      </select>
      ${help ? `<p class="notes">${escapeHTML(help)}</p>` : ""}
    </div>`;

  const bottom = [
    [0, "defaultnone", "Hide all bottom controls"], [1, "macrobaronly", "Hotbar only"],
    [2, "camerasonly", "Camera controls only"], [3, "both", "Hotbar and camera controls"],
    [4, "macroplusfps", "Hotbar and FPS"], [5, "cameraplusfps", "Camera controls and FPS"],
    [6, "bothplusfps", "Hotbar, camera controls and FPS"], [7, "fpsonly", "FPS only"]
  ].map(([value, key, fallback]) => [value, localize(`keepBottomControls.values.${key}`, fallback)]);
  const dataRates = [
    [0, "default", "Do not refresh automatically"], [1, "fivesec", "Every 5 seconds"],
    [2, "onesec", "Every second"], [3, "halfsec", "Every 500 milliseconds"],
    [4, "cuarterofasec", "Every 250 milliseconds"], [5, "realtime", "Every 10 milliseconds"]
  ].map(([value, key, fallback]) => [value, localize(`dataUpdateRate.values.${key}`, fallback)]);
  const refreshRates = [
    [0, "defaultnone", "Never"], [60000, "oneminute", "Every minute"],
    [30000, "thirtyseconds", "Every 30 seconds"], [15000, "fifteenseconds", "Every 15 seconds"],
    [10000, "tenseconds", "Every 10 seconds"], [5000, "fiveseconds", "Every 5 seconds"]
  ].map(([value, key, fallback]) => [value, localize(`iFrameRefreshRate.values.${key}`, fallback)]);

  return `
    <p class="notes">${localize("fileLoc.hint", "Use a Foundry-served HTML path or an embeddable HTTP(S) URL.")}</p>
    ${checkbox("enable", localize("enable.name", "Enable HTML to Scene"), localize("enable.desc", "Enable HTML content for this scene."))}
    ${text("fileLoc", localize("fileLoc.name", "HTML file or URL"), localize("fileLoc.tip", "Use trusted, embeddable content."), localize("pathPlaceholder", ""))}
    <h3>${localize("uisettings", "Interface settings")}</h3>
    ${checkbox("minUI", localize("minUI.name", "Minimal Foundry interface"), localize("minUI.desc", "Hide selected Foundry interface elements."))}
    ${checkbox("keepTop", localize("keepTop.name", "Keep scene navigation visible"), localize("keepTop.desc", "Keep the scene navigation visible."))}
    ${checkbox("keepPlayerList", localize("keepPlayerList.name", "Keep player list visible"), localize("keepPlayerList.desc", "Keep the player list visible."))}
    ${select("keepBottomControls", localize("keepBottomControls.name", "Bottom controls"), bottom, localize("keepBottomControls.desc", "Choose which bottom controls remain visible."))}
    ${checkbox("spaceRight", localize("spaceRight.name", "Reserve right sidebar space"), `${localize("spaceRight.desc", "Reserve space for the right sidebar.")} ${localize("spaceRight.tip", "")}`)}
    ${checkbox("rightDisabled", localize("rightDisabled.name", "Hide right sidebar"), `${localize("rightDisabled.desc", "Hide the right sidebar.")} ${localize("rightDisabled.tip", "")}`)}
    <h3>${localize("miscsettings", "Display settings")}</h3>
    ${checkbox("hidePaused", localize("hidePaused.name", "Hide pause indicator"), localize("hidePaused.desc", "Hide the pause indicator."))}
    ${checkbox("hideSmallTime", localize("hideSmallTime.name", "Hide SmallTime clock"), localize("hideSmallTime.desc", "Hide the SmallTime clock."))}
    ${checkbox("hideBoard", localize("hideBoard.name", "Hide Foundry board"), `${localize("hideBoard.desc", "Hide the Foundry board.")} ${localize("hideBoard.tip", "")}`)}
    <h3>${localize("advsettings", "Advanced settings")}</h3>
    ${select("iFrameRefreshRate", localize("iFrameRefreshRate.name", "Iframe auto-refresh"), refreshRates, `${localize("iFrameRefreshRate.desc", "Force a full iframe reload.")} ${localize("iFrameRefreshRate.tip", "")}`)}
    ${checkbox("passData", localize("passData.name", "Enable legacy Foundry API bridge"), `${localize("passData.desc", "Expose a compatibility object to trusted same-origin HTML.")} ${localize("passData.tip", "")}`)}
    ${select("dataUpdateRate", localize("dataUpdateRate.name", "Legacy API refresh interval"), dataRates, `${localize("dataUpdateRate.desc", "Set how often the compatibility object is recreated.")} ${localize("dataUpdateRate.tip", "")}`)}
    ${checkbox("autoMacrosEnabled", localize("autoMacros.name", "Automated macros"), localize("autoMacros.desc", "Run macros on legacy lifecycle callbacks."))}
    ${text("selfReadyMacroName", localize("autoMacros.htmltosceneReadyMacro", "Scene-ready macro name"))}
    ${text("iframeReadyMacroName", localize("autoMacros.iframeReadyMacro", "Iframe-ready macro name"))}
    ${text("iframeUpdatedMacroName", localize("autoMacros.iframeUpdatedMacro", "Iframe-updated macro name"))}
    <p class="notes">${localize("rememberjsexecution", "Only load HTML and JavaScript that you trust.")}</p>
  `;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}
