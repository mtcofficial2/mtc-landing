import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertPasswordPolicy, createPasswordChecker, tokensEqual } from "./auth.js";
import {
  LOGIN_LIMIT,
  LOGIN_WINDOW_MS,
  SESSION_TTL_MS,
  clearAttempts,
  countRecentAttempts,
  createSession,
  deleteSession,
  getSession,
  getSettings,
  openDatabase,
  prune,
  recordAttempt,
  saveSettings,
  updateSessionState,
} from "./db.js";
import { renderAdminPage, renderLoginPage, renderPublicPage, renderStatusPage } from "./render.js";
import { publicContent, validateSettings } from "./validate.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const PUBLIC_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
const ADMIN_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'";

export function loadEnv(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function isHttps(req, trustProxy) {
  if (req.socket?.encrypted) return true;
  if (!trustProxy) return false;
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return proto === "https";
}

function securityHeaders({ csp, https, robots }) {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Content-Security-Policy": csp,
    "Cache-Control": "no-store, private",
    "CDN-Cache-Control": "no-store",
  };
  if (robots) headers["X-Robots-Tag"] = robots;
  if (https) headers["Strict-Transport-Security"] = "max-age=15552000; includeSubDomains";
  return headers;
}

function send(res, status, body, headers, method) {
  const payload = Buffer.from(body);
  res.writeHead(status, {
    ...headers,
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": String(payload.length),
  });
  res.end(method === "HEAD" ? undefined : payload);
}

function redirect(res, status, location, headers = {}) {
  res.writeHead(status, {
    Location: location,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end();
}

function readCookies(req) {
  const header = req.headers.cookie;
  if (!header || typeof header !== "string") return {};
  const out = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function sessionCookie(id, { secure, maxAge }) {
  const parts = [
    `mtc_session=${encodeURIComponent(id)}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function readBody(req, limit = 48_000) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const succeed = (value) => {
      if (settled) return;
      settled = true;
      resolvePromise(value);
    };
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const error = new Error("too large");
        error.status = 413;
        fail(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => succeed(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });
}

async function readForm(req) {
  const type = String(req.headers["content-type"] || "");
  if (!type.toLowerCase().includes("application/x-www-form-urlencoded")) {
    const error = new Error("unsupported");
    error.status = 415;
    throw error;
  }
  const raw = await readBody(req);
  return Object.fromEntries(new URLSearchParams(raw));
}

function clientIp(req, trustProxy) {
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0 && forwarded.length < 300) {
      const ip = forwarded.split(",")[0].trim();
      if (ip) return ip.slice(0, 80);
    }
  }
  return req.socket?.remoteAddress || "unknown";
}

function pathnameOf(req) {
  let url;
  try {
    url = new URL(req.url || "/", "http://127.0.0.1");
  } catch {
    return null;
  }
  const pathname = url.pathname;
  if (pathname.includes("%") || pathname.includes("\\") || pathname.includes("//") || pathname.includes("..")) {
    return null;
  }
  return pathname;
}

function httpsRedirect(req, trustProxy, publicOrigin) {
  const configured = publicOrigin;
  const path = req.url && req.url.startsWith("/") ? req.url : "/";
  if (configured) {
    let origin;
    try {
      origin = new URL(configured);
    } catch {
      return null;
    }
    if (origin.protocol !== "https:") return null;
    return `${origin.origin}${path}`;
  }

  const rawHost = trustProxy && req.headers["x-forwarded-host"]
    ? String(req.headers["x-forwarded-host"]).split(",")[0].trim()
    : String(req.headers.host || "");
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost) || rawHost.includes("..")) return null;
  return `https://${rawHost}${path}`;
}

function currentSession(req, db) {
  const id = readCookies(req).mtc_session;
  if (!id) return null;
  return getSession(db, id);
}

const FORM_LIMITS = {
  brand: 40,
  headline: 120,
  intro: 500,
  buttonText: 80,
  destinationUrl: 2000,
  disclosure: 600,
  footer: 240,
};

function stickyForm(body) {
  const form = {};
  for (const [key, max] of Object.entries(FORM_LIMITS)) {
    form[key] = String(body[key] ?? "").slice(0, max);
  }
  return form;
}

function takeFlash(db, session) {
  const state = session.state || {};
  const error = typeof state.error === "string" ? state.error : "";
  const success = typeof state.success === "string" ? state.success : "";
  if (error || success) {
    const next = { ...state, error: "", success: "" };
    updateSessionState(db, session.id, next);
    session.state = next;
  }
  return { error, success };
}

export function createApp(options) {
  assertPasswordPolicy(options.adminPassword);
  const db = openDatabase(options.dbPath);
  const checkPassword = createPasswordChecker(options.adminPassword);
  const trustProxy = Boolean(options.trustProxy);
  const quiet = Boolean(options.quiet);
  const production = Boolean(options.production);
  const publicOrigin = options.publicOrigin || "";

  function statusHtml({ title, heading, text }) {
    const content = publicContent(getSettings(db));
    return renderStatusPage({
      title,
      heading,
      text,
      brand: content.brand,
      footer: content.footer,
    });
  }

  function loginPage(error) {
    return renderLoginPage({ error, brand: publicContent(getSettings(db)).brand });
  }

  async function handle(req, res) {
    const pathname = pathnameOf(req);
    if (!quiet && pathname) {
      res.on("finish", () => {
        console.log(`[mtc] ${req.method} ${pathname} ${res.statusCode}`);
      });
    }

    const https = isHttps(req, trustProxy);
    if (production && !https) {
      const location = httpsRedirect(req, trustProxy, publicOrigin);
      if (!location) {
        send(res, 400, statusHtml({
          title: "Bad request",
          heading: "BAD REQUEST",
          text: "This request could not be read.",
        }), securityHeaders({ csp: PUBLIC_CSP, https: false, robots: "noindex, nofollow" }), req.method);
        return;
      }
      redirect(res, 301, location);
      return;
    }

    if (!pathname) {
      send(res, 404, statusHtml({
        title: "Page not found",
        heading: "PAGE NOT FOUND",
        text: "This address is not part of the site.",
      }), securityHeaders({ csp: PUBLIC_CSP, https, robots: "noindex, nofollow" }), req.method);
      return;
    }

    prune(db);

    if (req.method === "GET" && pathname === "/favicon.ico") {
      res.writeHead(204, { "Cache-Control": "public, max-age=86400" });
      res.end();
      return;
    }

    const publicHeaders = securityHeaders({ csp: PUBLIC_CSP, https, robots: "" });
    const adminHeaders = securityHeaders({
      csp: ADMIN_CSP,
      https,
      robots: "noindex, nofollow",
    });
    const secureCookie = https;

    if (pathname === "/" || pathname === "/index.html") {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "no-store" });
        res.end();
        return;
      }
      send(res, 200, renderPublicPage(getSettings(db)), publicHeaders, req.method);
      return;
    }

    if (pathname === "/admin/login") {
      if (req.method === "GET") {
        if (currentSession(req, db)) {
          redirect(res, 303, "/admin");
          return;
        }
        send(res, 200, loginPage(""), adminHeaders, req.method);
        return;
      }
      if (req.method === "POST") {
        const body = await readForm(req);
        const ip = clientIp(req, trustProxy);
        if (countRecentAttempts(db, ip, Date.now() - LOGIN_WINDOW_MS) >= LOGIN_LIMIT) {
          send(res, 429, loginPage("Too many attempts. Wait a few minutes and try again."), adminHeaders, req.method);
          return;
        }
        if (!checkPassword(body.password || "")) {
          recordAttempt(db, ip, Date.now());
          send(res, 200, loginPage("That password is not correct."), adminHeaders, req.method);
          return;
        }
        clearAttempts(db, ip);
        const session = createSession(db);
        redirect(res, 303, "/admin", {
          "Set-Cookie": sessionCookie(session.id, {
            secure: secureCookie,
            maxAge: Math.floor(SESSION_TTL_MS / 1000),
          }),
        });
        return;
      }
    }

    if (pathname === "/admin/") {
      redirect(res, 301, "/admin");
      return;
    }

    if (pathname === "/admin" && req.method === "GET") {
      const session = currentSession(req, db);
      if (!session) {
        redirect(res, 303, "/admin/login");
        return;
      }
      const flash = takeFlash(db, session);
      send(res, 200, renderAdminPage({
        settings: getSettings(db),
        csrf: session.csrf,
        error: flash.error,
        success: flash.success,
        form: session.state.form || null,
        draft: session.state.draft || null,
      }), adminHeaders, req.method);
      return;
    }

    if (
      (pathname === "/admin/preview" || pathname === "/admin/publish" || pathname === "/admin/discard" || pathname === "/admin/logout")
      && req.method === "POST"
    ) {
      const session = currentSession(req, db);
      if (!session) {
        redirect(res, 303, "/admin/login");
        return;
      }
      const body = await readForm(req);
      if (!tokensEqual(body.csrf, session.csrf)) {
        send(res, 403, statusHtml({
          title: "Form expired",
          heading: "FORM EXPIRED",
          text: "Go back and submit the form again.",
        }), adminHeaders, req.method);
        return;
      }

      if (pathname === "/admin/logout") {
        deleteSession(db, session.id);
        redirect(res, 303, "/admin/login", {
          "Set-Cookie": sessionCookie("", { secure: secureCookie, maxAge: 0 }),
        });
        return;
      }

      if (pathname === "/admin/discard") {
        updateSessionState(db, session.id, {
          ...session.state,
          draft: null,
          form: null,
          error: "",
          success: "Preview discarded.",
        });
        redirect(res, 303, "/admin");
        return;
      }

      const result = validateSettings(body);
      if (!result.ok) {
        updateSessionState(db, session.id, {
          ...session.state,
          form: stickyForm(body),
          error: result.error,
          success: "",
        });
        redirect(res, 303, "/admin");
        return;
      }

      if (pathname === "/admin/preview") {
        updateSessionState(db, session.id, {
          ...session.state,
          draft: result.content,
          form: result.content,
          error: "",
          success: "Preview updated below. Visitors cannot see it until you save.",
        });
        redirect(res, 303, "/admin#preview");
        return;
      }

      saveSettings(db, result.content);
      updateSessionState(db, session.id, {
        draft: null,
        form: null,
        error: "",
        success: "Saved. The public page is updated.",
      });
      redirect(res, 303, "/admin");
      return;
    }

    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      res.writeHead(405, { Allow: "GET, POST", "Cache-Control": "no-store" });
      res.end();
      return;
    }

    send(res, 404, statusHtml({
      title: "Page not found",
      heading: "PAGE NOT FOUND",
      text: "This address is not part of the site.",
    }), publicHeaders, req.method);
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (res.headersSent) return;
      const status = error.status || 500;
      if (status === 500) console.error("[mtc] request failed");
      const text = status === 413
        ? "That submission is too large."
        : status === 415
          ? "Submit the form from the admin page."
          : "Something went wrong.";
      const heading = status === 413 ? "TOO LARGE" : status === 415 ? "UNSUPPORTED" : "SOMETHING WENT WRONG";
      send(res, status, statusHtml({
        title: heading,
        heading,
        text,
      }), securityHeaders({
        csp: PUBLIC_CSP,
        https: isHttps(req, trustProxy),
        robots: "noindex, nofollow",
      }), req.method);
    });
  });

  return {
    server,
    db,
    listen(port = 0, host = "127.0.0.1") {
      return new Promise((resolveListen) => {
        server.listen(port, host, () => resolveListen(server.address()));
      });
    },
    close() {
      return new Promise((resolveClose, reject) => {
        server.close((error) => {
          try {
            db.close();
          } catch (closeError) {
            if (!error) error = closeError;
          }
          if (error) reject(error);
          else resolveClose();
        });
      });
    },
  };
}

function assertOrigin() {
  if (!process.env.PUBLIC_ORIGIN) return;
  let origin;
  try {
    origin = new URL(process.env.PUBLIC_ORIGIN);
  } catch {
    console.error("PUBLIC_ORIGIN must be a full HTTPS address, such as https://mtc.ug");
    process.exit(1);
  }
  if (origin.protocol !== "https:" || origin.username || origin.password) {
    console.error("PUBLIC_ORIGIN must be a public HTTPS address without a password.");
    process.exit(1);
  }
}

function main() {
  loadEnv(join(root, ".env"));
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  delete process.env.ADMIN_PASSWORD;
  try {
    assertPasswordPolicy(adminPassword);
  } catch (error) {
    console.error(error.message);
    console.error("Set ADMIN_PASSWORD in the .env file, then start again.");
    process.exit(1);
  }
  if (process.env.NODE_ENV === "production" && process.env.TRUST_PROXY !== "1") {
    console.error("Production expects TRUST_PROXY=1 when HTTPS is handled by a reverse proxy.");
    process.exit(1);
  }
  assertOrigin();

  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("PORT must be a number from 1 to 65535.");
    process.exit(1);
  }

  const dbPath = process.env.DATABASE_PATH
    ? resolve(root, process.env.DATABASE_PATH)
    : join(root, "data", "mtc.db");

  const app = createApp({
    dbPath,
    adminPassword,
    trustProxy: process.env.TRUST_PROXY === "1",
    production: process.env.NODE_ENV === "production",
    publicOrigin: process.env.PUBLIC_ORIGIN || "",
  });
  app.server.listen(port, host, () => {
    const shown = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
    console.log(`MTC is running at http://${shown}:${port}`);
    console.log(`Admin dashboard: http://${shown}:${port}/admin`);
  });
}

const entry = process.argv[1] ? resolve(process.argv[1]) : "";
if (entry && entry === fileURLToPath(import.meta.url)) {
  main();
}
