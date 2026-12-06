(() => {
  "use strict";
  const key = "phasmo-workbench-theme";
  const designKey = "phasmo-field-design";
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const preview = root.dataset.design === "workbench";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let choice = "system";
  let design = preview ? "workbench" : "classic";
  try {
    const saved = localStorage.getItem(key);
    if (saved === "light" || saved === "dark") choice = saved;
    if (!preview && localStorage.getItem(designKey) === "workbench") design = "workbench";
  } catch { /* Keep system mode if storage is blocked. */ }

  function apply() {
    root.dataset.design = design;
    if (design === "workbench") {
      const dark = choice === "dark" || (choice === "system" && system.matches);
      root.dataset.workbenchTheme = dark ? "dark" : "light";
      themeColor.content = dark ? "#1d3039" : "#263f4a";
    } else {
      delete root.dataset.workbenchTheme;
      themeColor.content = "#183e32";
    }
  }

  // Apply before the stylesheets load so a saved dark theme doesn't flash light.
  apply();
  system.addEventListener("change", apply);
  window.addEventListener("DOMContentLoaded", () => {
    const select = document.getElementById("workbench-theme");
    const designSelect = document.getElementById("field-design");
    select.value = choice;
    const themeLabel = select.closest("label");
    themeLabel.hidden = design !== "workbench";
    select.addEventListener("change", () => {
      choice = select.value;
      apply();
      try { localStorage.setItem(key, choice); } catch { /* Apply for this visit. */ }
    });
    if (designSelect) {
      designSelect.value = design;
      designSelect.closest("label").hidden = false;
      designSelect.addEventListener("change", () => {
        design = designSelect.value;
        apply();
        themeLabel.hidden = design !== "workbench";
        try { localStorage.setItem(designKey, design); } catch { /* Apply for this visit. */ }
        window.dispatchEvent(new Event("phasmo-design-change"));
      });
    }
  });
})();
