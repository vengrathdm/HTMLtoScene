import { FLAG_SCOPE, DEFAULTS } from "./constants.js";

export function getSceneSettings(scene) {
  return foundry.utils.mergeObject(
    foundry.utils.deepClone(DEFAULTS),
    foundry.utils.deepClone(scene?.flags?.[FLAG_SCOPE] ?? {}),
    { inplace: false }
  );
}

export function registerSceneConfig() {
  Hooks.on("renderSceneConfig", (app, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];
    const nav = root?.querySelector("nav.tabs");
    const form = root?.querySelector("form");
    if (!root || !nav || !form || root.querySelector("[data-html-to-scene-tab]")) return;

    const id = "htmltoscene";
    const tab = document.createElement("a");
    tab.className = "item";
    tab.dataset.tab = id;
    tab.dataset.group = "sheet";
    tab.dataset.htmlToSceneTab = "true";
    tab.innerHTML = '<i class="fas fa-file-code" aria-hidden="true"></i> HTML to Scene';
    nav.append(tab);

    const pane = document.createElement("div");
    pane.className = "tab html-to-scene-settings";
    pane.dataset.tab = id;
    pane.dataset.group = "sheet";
    pane.innerHTML = fields(getSceneSettings(app.document));
    const tabContainer = root.querySelector(".tab[data-tab]")?.parentElement ?? form;
    tabContainer.append(pane);

    tab.addEventListener("click", event => {
      event.preventDefault();
      if (typeof app.changeTab === "function") app.changeTab(id, "sheet");
    });
  });
}

function fields(s) {
  const checkbox = (key, label, help = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${label}</label>
      <input id="htmltoscene-${key}" type="checkbox" name="flags.${FLAG_SCOPE}.${key}" data-dtype="Boolean" ${s[key] ? "checked" : ""}>
      ${help ? `<p class="notes">${help}</p>` : ""}
    </div>`;
  const text = (key, label, help = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${label}</label>
      <input id="htmltoscene-${key}" type="text" name="flags.${FLAG_SCOPE}.${key}" data-dtype="String" value="${escapeHTML(s[key] ?? "")}">
      ${help ? `<p class="notes">${help}</p>` : ""}
    </div>`;
  const select = (key, label, options, help = "") => `
    <div class="form-group">
      <label for="htmltoscene-${key}">${label}</label>
      <select id="htmltoscene-${key}" name="flags.${FLAG_SCOPE}.${key}" data-dtype="Number">
        ${options.map(([value, name]) => `<option value="${value}" ${Number(s[key]) === value ? "selected" : ""}>${name}</option>`).join("")}
      </select>
      ${help ? `<p class="notes">${help}</p>` : ""}
    </div>`;

  return `
    <p class="notes">Use only trusted HTML files and websites. External sites must allow iframe embedding. Local paths should be served by Foundry (for example, /modules/your-module/page.html).</p>
    ${checkbox("enable", "Enable HTML content for this scene")}
    ${text("fileLoc", "HTML path or embeddable HTTP(S) URL")}
    <h3>Foundry interface</h3>
    ${checkbox("minUI", "Use minimal Foundry interface")}
    ${checkbox("keepTop", "Keep scene navigation visible")}
    ${checkbox("keepPlayerList", "Keep player list visible")}
    ${select("keepBottomControls", "Bottom controls to keep visible", [
      [0, "None"], [1, "Hotbar only"], [2, "Camera controls only"], [3, "Hotbar and camera controls"],
      [4, "Hotbar and FPS"], [5, "Camera controls and FPS"], [6, "Hotbar, camera controls and FPS"], [7, "FPS only"]
    ])}
    ${checkbox("spaceRight", "Reserve space for the right sidebar")}
    ${checkbox("rightDisabled", "Hide the right sidebar")}
    <h3>Display</h3>
    ${checkbox("hidePaused", "Hide the pause indicator")}
    ${checkbox("hideSmallTime", "Hide the SmallTime clock")}
    ${checkbox("hideBoard", "Hide the Foundry canvas board")}
    <h3>Iframe and compatibility</h3>
    ${select("iFrameRefreshRate", "Automatically reload the iframe", [
      [0, "Never"], [60000, "Every minute"], [30000, "Every 30 seconds"], [15000, "Every 15 seconds"],
      [10000, "Every 10 seconds"], [5000, "Every 5 seconds"]
    ])}
    ${checkbox("passData", "Enable legacy Foundry API access (same-origin only)", "Exposes selected Foundry globals and the HTMLAccess document reference to trusted same-origin HTML. Do not enable for untrusted content.")}
    ${select("dataUpdateRate", "Refresh legacy API reference", [
      [0, "Disabled"], [1, "Every 5 seconds"], [2, "Every second"], [3, "Every 500 ms"],
      [4, "Every 250 ms"], [5, "Every 10 ms (high CPU usage)"]
    ])}
    ${checkbox("autoMacrosEnabled", "Enable legacy macro callbacks", "Macros execute with the permissions of the current user. Only select trusted macros.")}
    ${text("selfReadyMacroName", "Scene-ready macro name")}
    ${text("iframeReadyMacroName", "Iframe-ready macro name")}
    ${text("iframeUpdatedMacroName", "Iframe-updated macro name")}
    <p class="notes">Changing these settings takes effect when the scene is next activated or re-rendered.</p>
  `;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}
