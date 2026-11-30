/**
 * CodeForge AI — LIVE server.js (Railway)
 * Auth, payments webhook, projects queue, admin, anti-scam.
 * Secrets from process.env only.
 */
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { createClient } = require("@supabase/supabase-js");
const axios = require("axios");
const { v4: uuidv4 } = require("uuid");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_KEY || ""
);

const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-production";
const ADMIN_GMAIL = (process.env.ADMIN_GMAIL || "").toLowerCase();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    message: { error: "Too many requests — slow down" }
  })
);

// --- Helpers ---
function signToken(user) {
  return jwt.sign(
    { sub: user.id || user.email, email: user.email, isAdmin: user.isAdmin || false },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function auth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: "Access Denied — Admin only" });
  }
  next();
}

async function logActivity(email, ip, action) {
  try {
    await supabase.from("activity_log").insert({
      email,
      ip,
      action,
      created_at: new Date().toISOString()
    });
  } catch (_) {}
}

// --- Public config (safe) ---
app.get("/api/config", (req, res) => {
  res.json({
    data: {
      pricePerFile: Number(process.env.PRICE_PER_FILE) || 200,
      whatsappNumber: process.env.WHATSAPP_NUMBER || "+2348012345678",
      supportGmail: process.env.SUPPORT_GMAIL || "support@codeforge.ng",
      ownerGmail: process.env.OWNER_GMAIL || "owner@codeforge.ng",
      maintenance: process.env.MAINTENANCE === "true",
      nigeriaOnly: true
    }
  });
});

// --- Auth ---
app.post("/api/auth/google", async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: "Missing idToken" });

    // Verify with Google
    const g = await axios.get(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`
    );
    const email = (g.data.email || "").toLowerCase();
    if (!email) return res.status(400).json({ error: "Invalid Google token" });

    const isAdmin = email === ADMIN_GMAIL;

    // Upsert user
    let { data: user } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (!user) {
      const { data: created } = await supabase
        .from("users")
        .insert({
          email,
          name: g.data.name || email.split("@")[0],
          is_admin: isAdmin,
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      user = created;
    }

    const token = signToken({
      id: user.id,
      email,
      isAdmin: user.is_admin || isAdmin
    });
    await logActivity(email, req.ip, "login_google");
    res.json({
      token,
      data: {
        email,
        name: user.name,
        isAdmin: user.is_admin || isAdmin
      }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Google login failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required" });

    const { data: user } = await supabase
      .from("users")
      .select("*")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    if (!user || !user.password_hash) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const isAdmin = user.is_admin || user.email === ADMIN_GMAIL;
    const token = signToken({ id: user.id, email: user.email, isAdmin });
    await logActivity(user.email, req.ip, "login_password");
    res.json({
      token,
      data: { email: user.email, name: user.name, isAdmin }
    });
  } catch (e) {
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/user/me", auth, async (req, res) => {
  const { data: user } = await supabase
    .from("users")
    .select("id, email, name, phone, state, is_admin, created_at")
    .eq("email", req.user.email)
    .maybeSingle();
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({
    data: {
      ...user,
      isAdmin: user.is_admin || user.email === ADMIN_GMAIL
    }
  });
});

// --- Prototype (free, 1/day) ---
app.post("/api/prototype", auth, async (req, res) => {
  try {
    const { prompt, language } = req.body;
    if (!prompt) return res.status(400).json({ error: "Prompt required" });

    // Simple daily limit check
    const today = new Date().toISOString().slice(0, 10);
    const { count } = await supabase
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("user_email", req.user.email)
      .eq("type", "prototype")
      .gte("created_at", today);

    if ((count || 0) >= 1) {
      return res.status(429).json({
        error: "You used your free prototype today. Pay to unlock full project or try tomorrow."
      });
    }

    const id = uuidv4();
    await supabase.from("projects").insert({
      id,
      user_email: req.user.email,
      prompt,
      language: language || "javascript",
      files: 2,
      type: "prototype",
      status: "queued",
      progress: 0,
      created_at: new Date().toISOString()
    });

    // In production the worker picks this up.
    // For immediate feedback we return a queued response.
    res.json({
      data: {
        id,
        status: "queued",
        message: "Prototype queued. Worker will build 2 files in ~10 seconds."
      }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Prototype failed" });
  }
});

// --- Full project ---
app.post("/api/projects", auth, async (req, res) => {
  try {
    const { prompt, language, files } = req.body;
    const fileCount = Math.min(Math.max(Number(files) || 100, 10), 500);
    const price = fileCount * (Number(process.env.PRICE_PER_FILE) || 200);

    const id = uuidv4();
    await supabase.from("projects").insert({
      id,
      user_email: req.user.email,
      prompt,
      language: language || "javascript",
      files: fileCount,
      price,
      type: "full",
      status: "pending_payment",
      progress: 0,
      created_at: new Date().toISOString()
    });

    res.json({
      data: { id, price, files: fileCount, status: "pending_payment" }
    });
  } catch (e) {
    res.status(500).json({ error: "Create project failed" });
  }
});

app.get("/api/projects/mine", auth, async (req, res) => {
  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("user_email", req.user.email)
    .order("created_at", { ascending: false });
  res.json({ data: data || [] });
});

app.get("/api/projects/:id", auth, async (req, res) => {
  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (!data) return res.status(404).json({ error: "Not found" });
  if (data.user_email !== req.user.email && !req.user.isAdmin) {
    return res.status(403).json({ error: "Access denied" });
  }
  res.json({ data });
});

// --- Paystack webhook + verify ---
app.post("/api/payments/verify", auth, async (req, res) => {
  try {
    const { reference, projectId } = req.body;
    if (!reference || !projectId) {
      return res.status(400).json({ error: "reference and projectId required" });
    }

    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return res.status(500).json({ error: "Paystack not configured" });

    const verify = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      { headers: { Authorization: `Bearer ${secret}` } }
    );

    const tx = verify.data.data;
    if (tx.status !== "success") {
      return res.status(400).json({ error: "Payment not successful" });
    }

    // Amount check against project price (anti-scam)
    const { data: project } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (!project) return res.status(404).json({ error: "Project not found" });
    const expectedKobo = Math.round((project.price || 0) * 100);
    if (tx.amount < expectedKobo * 0.98) {
      await logActivity(req.user.email, req.ip, "price_tamper_attempt");
      return res.status(400).json({ error: "Price tampered — Payment rejected" });
    }

    await supabase.from("payments").insert({
      user_email: req.user.email,
      project_id: projectId,
      amount: tx.amount / 100,
      paystack_ref: reference,
      status: "paid",
      created_at: new Date().toISOString()
    });

    await supabase
      .from("projects")
      .update({ status: "queued", progress: 5 })
      .eq("id", projectId);

    await logActivity(req.user.email, req.ip, "payment_success");
    res.json({ data: { paid: true, reference } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Verify failed" });
  }
});

// Paystack webhook (signature check)
app.post("/webhook/paystack", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    const hash = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY || "")
      .update(JSON.stringify(req.body))
      .digest("hex");
    if (hash !== req.headers["x-paystack-signature"]) {
      await logActivity("unknown", req.ip, "fake_webhook_attempt");
      return res.status(400).send("Invalid signature");
    }
    // Process event...
    res.sendStatus(200);
  } catch {
    res.sendStatus(500);
  }
});

// --- Feedback ---
app.post("/api/feedback", auth, async (req, res) => {
  try {
    const { type, message } = req.body;
    if (!message) return res.status(400).json({ error: "Message required" });

    await supabase.from("feedback").insert({
      user_email: req.user.email,
      type: type || "idea",
      message,
      status: "new",
      created_at: new Date().toISOString()
    });

    // Send email via Resend if configured
    if (process.env.RESEND_API_KEY) {
      try {
        await axios.post(
          "https://api.resend.com/emails",
          {
            from: process.env.EMAIL_FROM || "support@codeforge.ng",
            to: process.env.OWNER_GMAIL || process.env.SUPPORT_GMAIL,
            subject: `New Feedback — ${type} — ${req.user.email}`,
            text: message
          },
          { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } }
        );
      } catch (_) {}
    }

    res.json({ data: { sent: true } });
  } catch (e) {
    res.status(500).json({ error: "Feedback failed" });
  }
});

// --- Devices ---
app.post("/api/devices", auth, async (req, res) => {
  try {
    await supabase.from("devices").insert({
      user_email: req.user.email,
      ...req.body,
      created_at: new Date().toISOString()
    });
    res.json({ data: { saved: true } });
  } catch {
    res.json({ data: { saved: false } });
  }
});

app.get("/api/devices", auth, async (req, res) => {
  const { data } = await supabase
    .from("devices")
    .select("*")
    .eq("user_email", req.user.email)
    .order("created_at", { ascending: false })
    .limit(20);
  res.json({ data: data || [] });
});

// --- Waitlist ---
app.post("/api/waitlist", async (req, res) => {
  const { email, country } = req.body;
  if (!email) return res.status(400).json({ error: "Email required" });
  await supabase.from("waitlist").insert({
    email,
    country: country || "Unknown",
    created_at: new Date().toISOString()
  });
  res.json({ data: { joined: true } });
});

// --- Admin ---
app.get("/api/admin/users", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("users").select("*").order("created_at", { ascending: false });
  res.json({ data: data || [] });
});
app.get("/api/admin/payments", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("payments").select("*").order("created_at", { ascending: false });
  res.json({ data: data || [] });
});
app.get("/api/admin/projects", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
  res.json({ data: data || [] });
});
app.get("/api/admin/feedback", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("feedback").select("*").order("created_at", { ascending: false });
  res.json({ data: data || [] });
});
app.get("/api/admin/devices", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("devices").select("*").order("created_at", { ascending: false }).limit(200);
  res.json({ data: data || [] });
});
app.get("/api/admin/waitlist", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("waitlist").select("*").order("created_at", { ascending: false });
  res.json({ data: data || [] });
});
app.get("/api/admin/activity", auth, adminOnly, async (req, res) => {
  const { data } = await supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(200);
  res.json({ data: data || [] });
});
app.get("/api/admin/test-connections", auth, adminOnly, async (req, res) => {
  const results = {
    claude: !!process.env.ANTHROPIC_API_KEY,
    openai: !!process.env.OPENAI_API_KEY,
    paystack: !!process.env.PAYSTACK_SECRET_KEY,
    supabase: !!process.env.SUPABASE_URL,
    resend: !!process.env.RESEND_API_KEY,
    cloudinary: !!process.env.CLOUDINARY_CLOUD_NAME
  };
  res.json({ data: results });
});
app.post("/api/admin/maintenance", auth, adminOnly, async (req, res) => {
  // In real deploy you would update a config table / Railway variable
  res.json({ data: { maintenance: !!req.body.maintenance } });
});
app.post("/api/admin/config", auth, adminOnly, async (req, res) => {
  res.json({ data: req.body });
});

// Health
app.get("/health", (req, res) => res.json({ ok: true, service: "codeforge-ai" }));

app.listen(PORT, () => {
  console.log(`CodeForge AI server live on port ${PORT}`);
});
