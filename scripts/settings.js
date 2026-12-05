import { MODULE_ID } from "./constants.js";

export function registerSettings() {
  const minimalUIActive = Boolean(game.modules?.get("minimal-ui")?.active);
  game.settings.register(MODULE_ID, "showFoundryLogo", {
    name: game.i18n.localize("htmltoscene.worldsettings.showLogo.name"),
    hint: game.i18n.localize("htmltoscene.worldsettings.showLogo.hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: !minimalUIActive
  });
}
