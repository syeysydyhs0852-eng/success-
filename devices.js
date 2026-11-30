/**
 * CodeForge AI — devices.js
 * Tracks real device info and sends to backend.
 */
(function (global) {
  function detect() {
    const w = window.innerWidth || screen.width;
    const h = window.innerHeight || screen.height;
    const ua = navigator.userAgent || "";
    let type = "phone";
    if (w >= 1440) type = "desktop";
    else if (w >= 1024) type = "laptop";
    else if (w >= 768) type = "tablet";

    let model = "Unknown";
    if (/iPhone/i.test(ua)) model = "iPhone";
    else if (/Samsung|SM-/i.test(ua)) model = "Samsung";
    else if (/Tecno/i.test(ua)) model = "Tecno";
    else if (/Infinix/i.test(ua)) model = "Infinix";
    else if (/Redmi|Xiaomi/i.test(ua)) model = "Redmi";
    else if (/Windows/i.test(ua)) model = "Windows PC";
    else if (/Macintosh/i.test(ua)) model = "Mac";

    const network =
      (navigator.connection && (navigator.connection.effectiveType || navigator.connection.type)) ||
      "unknown";

    return {
      width: w,
      height: h,
      size: w + "x" + h,
      type,
      model,
      os: /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : "Other",
      browser: /Chrome/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : /Firefox/i.test(ua) ? "Firefox" : "Other",
      network,
      userAgent: ua.slice(0, 200),
      lastSeen: new Date().toISOString()
    };
  }

  async function track() {
    const d = detect();
    try {
      if (global.CodeForgeAPI && global.CodeForgeAPI.getToken()) {
        await global.CodeForgeAPI.saveDevice(d);
      }
    } catch (_) {}
    return d;
  }

  global.CodeForgeDevices = { detect, track };
})(typeof window !== "undefined" ? window : global);
