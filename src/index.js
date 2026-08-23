const ALLOWED_ORIGINS = [
  "https://pinpoint-diagnostics.com",
  "https://www.pinpoint-diagnostics.com",
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // --- 1. Redirect www → apex (permanent)
    if (url.hostname === "www.pinpoint-diagnostics.com") {
      url.hostname = "pinpoint-diagnostics.com";
      return Response.redirect(url.toString(), 308);
    }

    // --- 2. Contact form API endpoint
    if (url.pathname === "/api/contact" && request.method === "POST") {
      return handleContact(request, env);
    }

    // --- 3. Block all other non-GET/HEAD methods
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // --- 4. Serve static assets from /public
    return env.ASSETS.fetch(request);
  },
};

async function handleContact(request, env) {
  // Rate-limit check via env flag (Cloudflare handles true rate limiting via WAF rules)
  const contentType = request.headers.get("content-type") || "";

  let fields;
  try {
    if (contentType.includes("application/x-www-form-urlencoded")) {
      fields = Object.fromEntries(new URLSearchParams(await request.text()));
    } else if (contentType.includes("application/json")) {
      fields = await request.json();
    } else {
      return new Response("Unsupported content type", { status: 415 });
    }
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  // Honeypot — bots fill hidden fields humans never see
  if (fields.website || fields.bot_field) {
    // Silently redirect so bots think they succeeded
    return Response.redirect("https://pinpoint-diagnostics.com/thank-you.html", 303);
  }

  // Required field validation
  const name    = (fields.name    || "").trim();
  const email   = (fields.email   || "").trim();
  const phone   = (fields.phone   || "").trim();
  const message = (fields.message || "").trim();

  if (!name || !email || !message) {
    return Response.redirect(
      "https://pinpoint-diagnostics.com/contact.html?error=missing",
      303
    );
  }

  // Basic email format guard
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.redirect(
      "https://pinpoint-diagnostics.com/contact.html?error=email",
      303
    );
  }

  // Forward to Web3Forms — key stored as Cloudflare secret, never in HTML
  const accessKey = env.WEB3FORMS_KEY;
  if (!accessKey) {
    console.error("WEB3FORMS_KEY secret is not set");
    return Response.redirect(
      "https://pinpoint-diagnostics.com/contact.html?error=server",
      303
    );
  }

  const payload = {
    access_key:  accessKey,
    subject:     `New Contact Form Message from ${name} — Pinpoint Diagnostics`,
    from_name:   "Pinpoint Diagnostics Website",
    replyto:     email,
    to:          "eric@pinpoint-diagnostics.com",
    name,
    email,
    phone:       phone || "Not provided",
    message,
  };

  let web3Resp;
  try {
    web3Resp = await fetch("https://api.web3forms.com/submit", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });
  } catch (err) {
    console.error("Web3Forms fetch failed:", err);
    return Response.redirect(
      "https://pinpoint-diagnostics.com/contact.html?error=server",
      303
    );
  }

  if (!web3Resp.ok) {
    console.error("Web3Forms returned", web3Resp.status);
    return Response.redirect(
      "https://pinpoint-diagnostics.com/contact.html?error=server",
      303
    );
  }

  return Response.redirect("https://pinpoint-diagnostics.com/thank-you.html", 303);
}
