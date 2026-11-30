/**
 * CodeForge AI — app.js (Main Boss)
 * Runs on every page: network, Nigeria, login, config, top/bottom bars, feedback, WhatsApp.
 */
(function () {
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  let currentUser = null;
  let siteConfig = null;

  function showNetworkError() {
    let box = $("#cf-network-error");
    if (!box) {
      box = document.createElement("div");
      box.id = "cf-network-error";
      box.innerHTML =
        '<div style="position:fixed;inset:0;background:rgba(10,25,49,0.92);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;">' +
        '<div style="background:#fff;border-radius:16px;padding:28px;max-width:360px;text-align:center;box-shadow:0 8px 32px rgba(0,0,0,0.2);">' +
        '<div style="font-size:28px;margin-bottom:12px;">📡</div>' +
        '<h2 style="color:#0A1931;margin:0 0 8px;font-size:20px;">No Network</h2>' +
        '<p style="color:#555;margin:0 0 20px;font-size:14px;">Check your MTN / Glo / Airtel connection and try again.</p>' +
        '<button id="cf-retry-net" style="background:#FFC107;color:#0A1931;border:none;padding:12px 28px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;">Retry</button>' +
        "</div></div>";
      document.body.appendChild(box);
      $("#cf-retry-net").onclick = () => location.reload();
    }
    box.style.display = "block";
  }

  function hideNetworkError() {
    const box = $("#cf-network-error");
    if (box) box.style.display = "none";
  }

  function setLoading(on) {
    let bar = $("#cf-load-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cf-load-bar";
      bar.style.cssText =
        "position:fixed;top:0;left:0;height:3px;background:#FFC107;z-index:99998;width:0;transition:width 0.3s;";
      document.body.appendChild(bar);
    }
    if (on) {
      bar.style.width = "30%";
      setTimeout(() => (bar.style.width = "70%"), 200);
    } else {
      bar.style.width = "100%";
      setTimeout(() => {
        bar.style.width = "0";
        bar.style.transition = "none";
        setTimeout(() => (bar.style.transition = "width 0.3s"), 50);
      }, 300);
    }
  }

  function injectChrome() {
    // Top bar
    if (!$("#cf-topbar")) {
      const nav = document.createElement("header");
      nav.id = "cf-topbar";
      nav.innerHTML = `
        <div class="cf-top-inner">
          <a href="index.html" class="cf-logo"><span class="cf-logo-c">C</span> CodeForge AI</a>
          <nav class="cf-nav">
            <a href="index.html" data-page="home">Home</a>
            <a href="new-project.html" data-page="new">New Project</a>
            <a href="pricing.html" data-page="pricing">Pricing</a>
            <a href="examples.html" data-page="examples">Examples</a>
            <a href="dashboard.html" data-page="dashboard">Dashboard</a>
            <a href="help.html" data-page="help">Help</a>
          </nav>
          <div class="cf-top-right">
            <button id="cf-theme-toggle" title="Dark mode" style="background:none;border:none;color:inherit;cursor:pointer;font-size:18px;">🌙</button>
            <a href="notifications.html" class="cf-bell" title="Notifications">🔔<span id="cf-notif-dot" style="display:none;"></span></a>
            <a href="login.html" id="cf-auth-btn" class="cf-auth-btn">Login</a>
            <button id="cf-menu-btn" class="cf-menu-btn" aria-label="Menu">☰</button>
          </div>
        </div>
        <div id="cf-mobile-menu" class="cf-mobile-menu" style="display:none;">
          <a href="index.html">Home</a>
          <a href="new-project.html">New Project</a>
          <a href="pricing.html">Pricing</a>
          <a href="examples.html">Examples</a>
          <a href="dashboard.html">Dashboard</a>
          <a href="help.html">Help</a>
          <a href="profile.html">Profile</a>
        </div>
      `;
      document.body.insertBefore(nav, document.body.firstChild);
    }

    // WhatsApp + Feedback fixed buttons
    if (!$("#cf-wa-btn")) {
      const wa = document.createElement("a");
      wa.id = "cf-wa-btn";
      wa.href = "#";
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.innerHTML = "💬 WhatsApp";
      wa.className = "cf-float-wa";
      document.body.appendChild(wa);
    }
    if (!$("#cf-fb-btn")) {
      const fb = document.createElement("button");
      fb.id = "cf-fb-btn";
      fb.innerHTML = "Feedback";
      fb.className = "cf-float-fb";
      document.body.appendChild(fb);
    }

    // Feedback modal
    if (!$("#cf-fb-modal")) {
      const modal = document.createElement("div");
      modal.id = "cf-fb-modal";
      modal.style.display = "none";
      modal.innerHTML = `
        <div class="cf-modal-backdrop">
          <div class="cf-modal-card">
            <h3>Send Feedback</h3>
            <select id="cf-fb-type">
              <option value="bug">Bug</option>
              <option value="idea">Idea</option>
              <option value="complaint">Complaint</option>
              <option value="praise">Praise</option>
            </select>
            <textarea id="cf-fb-msg" rows="4" placeholder="Say anything — bug, idea, complaint, praise..."></textarea>
            <div style="display:flex;gap:10px;margin-top:12px;">
              <button id="cf-fb-send" class="cf-btn-gold">Send</button>
              <button id="cf-fb-close" class="cf-btn-navy">Close</button>
            </div>
            <p id="cf-fb-status" style="font-size:13px;margin-top:8px;"></p>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
  }

  function applyTheme() {
    const dark = localStorage.getItem("cf_dark") === "1";
    document.documentElement.classList.toggle("cf-dark", dark);
    const btn = $("#cf-theme-toggle");
    if (btn) btn.textContent = dark ? "☀️" : "🌙";
  }

  function updateAuthUI() {
    const btn = $("#cf-auth-btn");
    if (!btn) return;
    if (currentUser) {
      btn.textContent = currentUser.name || currentUser.email?.split("@")[0] || "Profile";
      btn.href = "profile.html";
    } else {
      btn.textContent = "Login";
      btn.href = "login.html";
    }
  }

  function wireEvents() {
    const menuBtn = $("#cf-menu-btn");
    const mobile = $("#cf-mobile-menu");
    if (menuBtn && mobile) {
      menuBtn.onclick = () => {
        mobile.style.display = mobile.style.display === "none" ? "flex" : "none";
      };
    }

    const themeBtn = $("#cf-theme-toggle");
    if (themeBtn) {
      themeBtn.onclick = () => {
        const next = localStorage.getItem("cf_dark") === "1" ? "0" : "1";
        localStorage.setItem("cf_dark", next);
        applyTheme();
      };
    }

    const wa = $("#cf-wa-btn");
    if (wa && siteConfig) {
      wa.href = window.CodeForgeConfig.whatsappLink();
    }

    const fbBtn = $("#cf-fb-btn");
    const modal = $("#cf-fb-modal");
    if (fbBtn && modal) {
      fbBtn.onclick = () => (modal.style.display = "block");
      $("#cf-fb-close").onclick = () => (modal.style.display = "none");
      $("#cf-fb-send").onclick = async () => {
        const type = $("#cf-fb-type").value;
        const message = $("#cf-fb-msg").value.trim();
        const status = $("#cf-fb-status");
        if (!message) {
          status.textContent = "Please type a message";
          return;
        }
        status.textContent = "Sending...";
        try {
          await window.CodeForgeAPI.sendFeedback({ type, message });
          status.textContent = "Thank you — sent to owner.";
          $("#cf-fb-msg").value = "";
          setTimeout(() => (modal.style.display = "none"), 1500);
        } catch (e) {
          status.textContent = e.message || "Failed — try again";
        }
      };
    }

    // Highlight active nav
    const path = location.pathname.split("/").pop() || "index.html";
    $$(".cf-nav a").forEach((a) => {
      const href = a.getAttribute("href");
      if (href === path || (path === "" && href === "index.html")) {
        a.classList.add("active");
      }
    });
  }

  async function boot() {
    setLoading(true);
    injectChrome();
    applyTheme();

    try {
      // Network + config
      siteConfig = await window.CodeForgeConfig.load();
      if (siteConfig.maintenance && !location.pathname.includes("admin")) {
        document.body.innerHTML =
          '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A1931;color:#fff;text-align:center;padding:20px;"><div><h1>Updating</h1><p>We are updating CodeForge AI. Back in a few minutes.</p></div></div>';
        return;
      }

      // Nigeria check (skip on blocked / waitlist / admin for testing)
      const isSpecial =
        /blocked|waitlist|admin|login/.test(location.pathname) ||
        location.search.includes("admin_bypass");
      if (siteConfig.nigeriaOnly && !isSpecial) {
        const geo = await window.CodeForgeAPI.checkNigeria();
        if (!geo.allowed) {
          location.href = "blocked.html";
          return;
        }
      }

      // Auth
      if (window.CodeForgeAPI.getToken()) {
        try {
          const res = await window.CodeForgeAPI.getUser();
          currentUser = res.data || res;
        } catch (_) {
          window.CodeForgeAPI.setToken(null);
        }
      }
      updateAuthUI();

      // Device track
      if (window.CodeForgeDevices) {
        window.CodeForgeDevices.track().catch(() => {});
      }

      wireEvents();
      hideNetworkError();
      document.dispatchEvent(new CustomEvent("cf:ready", { detail: { user: currentUser, config: siteConfig } }));
    } catch (e) {
      console.error(e);
      showNetworkError();
    } finally {
      setLoading(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  // Expose for pages
  window.CodeForgeApp = {
    getUser: () => currentUser,
    getConfig: () => siteConfig,
    setLoading,
    showNetworkError
  };
})();
