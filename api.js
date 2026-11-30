/**
 * CodeForge AI — LIVE api.js
 * Single bridge between frontend and Railway backend.
 * All other JS files call this. Never call APIs directly from pages.
 */
(function (global) {
  const DEFAULT_API = "https://codeforgeai-railway.up.railway.app";
  let configCache = null;
  let jwt = localStorage.getItem("cf_jwt") || null;

  function getApiBase() {
    if (configCache && configCache.apiBase) return configCache.apiBase;
    return DEFAULT_API;
  }

  async function request(path, options = {}) {
    const url = getApiBase() + path;
    const headers = Object.assign(
      { "Content-Type": "application/json", Accept: "application/json" },
      options.headers || {}
    );
    if (jwt) headers["Authorization"] = "Bearer " + jwt;

    let lastError = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          method: options.method || "GET",
          headers,
          body: options.body ? JSON.stringify(options.body) : undefined,
          credentials: "omit"
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const err = new Error(data.message || data.error || "Request failed");
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      } catch (e) {
        lastError = e;
        if (attempt < 3) await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
    throw lastError || new Error("No Network — Retry");
  }

  const api = {
    setToken(token) {
      jwt = token;
      if (token) localStorage.setItem("cf_jwt", token);
      else localStorage.removeItem("cf_jwt");
    },
    getToken() {
      return jwt;
    },

    async getConfig() {
      try {
        const local = await fetch("config.json").then((r) => r.json());
        configCache = local;
        // Try live override from backend
        try {
          const live = await request("/api/config");
          if (live && live.data) {
            configCache = Object.assign({}, local, live.data);
          }
        } catch (_) {}
        return configCache;
      } catch (e) {
        console.error("config load failed", e);
        return {
          pricePerFile: 200,
          whatsappNumber: "+2348012345678",
          supportGmail: "support@codeforge.ng",
          apiBase: DEFAULT_API,
          nigeriaOnly: true,
          maintenance: false
        };
      }
    },

    async checkNigeria() {
      try {
        const geo = await fetch("https://ipapi.co/json/", { cache: "no-store" }).then((r) =>
          r.json()
        );
        const isNG = (geo.country_code || geo.country || "").toUpperCase() === "NG";
        return {
          allowed: isNG,
          country: geo.country_name || geo.country || "Unknown",
          code: geo.country_code || "",
          city: geo.city || "",
          ip: geo.ip || "",
          network: geo.org || ""
        };
      } catch (e) {
        // Fail open only for admin testing; normal users should see retry
        return { allowed: false, error: "No Network — Retry", country: "Unknown" };
      }
    },

    async loginGoogle(idToken) {
      const data = await request("/api/auth/google", {
        method: "POST",
        body: { idToken }
      });
      if (data.token) this.setToken(data.token);
      return data;
    },

    async loginPassword(email, password) {
      const data = await request("/api/auth/login", {
        method: "POST",
        body: { email, password }
      });
      if (data.token) this.setToken(data.token);
      return data;
    },

    async getUser() {
      return request("/api/user/me");
    },

    async createProject(payload) {
      return request("/api/projects", { method: "POST", body: payload });
    },

    async getPrototype(payload) {
      return request("/api/prototype", { method: "POST", body: payload });
    },

    async getProject(id) {
      return request("/api/projects/" + id);
    },

    async getMyProjects() {
      return request("/api/projects/mine");
    },

    async verifyPayment(reference, projectId) {
      return request("/api/payments/verify", {
        method: "POST",
        body: { reference, projectId }
      });
    },

    async sendFeedback(payload) {
      return request("/api/feedback", { method: "POST", body: payload });
    },

    async getDevices() {
      return request("/api/devices");
    },

    async saveDevice(device) {
      return request("/api/devices", { method: "POST", body: device });
    },

    async joinWaitlist(email, country) {
      return request("/api/waitlist", { method: "POST", body: { email, country } });
    },

    async adminGet(path) {
      return request("/api/admin" + path);
    },

    async adminPost(path, body) {
      return request("/api/admin" + path, { method: "POST", body });
    }
  };

  global.CodeForgeAPI = api;
})(typeof window !== "undefined" ? window : global);
