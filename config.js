/**
 * CodeForge AI — config.js
 * Loads live config and exposes helpers.
 */
(function (global) {
  let cfg = null;

  async function load() {
    if (cfg) return cfg;
    if (global.CodeForgeAPI) {
      cfg = await global.CodeForgeAPI.getConfig();
    } else {
      cfg = await fetch("config.json").then((r) => r.json());
    }
    return cfg;
  }

  function get() {
    return cfg || {};
  }

  function priceForFiles(files) {
    const c = get();
    return (Number(files) || 0) * (c.pricePerFile || 200);
  }

  function whatsappLink(extra) {
    const c = get();
    const num = (c.whatsappNumber || "+2348012345678").replace(/\D/g, "");
    const text = encodeURIComponent(
      (c.whatsappMessage || "Hello CodeForge AI") + (extra ? "\n" + extra : "")
    );
    return "https://wa.me/" + num + "?text=" + text;
  }

  global.CodeForgeConfig = { load, get, priceForFiles, whatsappLink };
})(typeof window !== "undefined" ? window : global);
