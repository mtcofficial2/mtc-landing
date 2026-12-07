import assert from "node:assert/strict";
import { request } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApp } from "../src/server.js";
import { DEFAULTS } from "../src/validate.js";

const PASSWORD = "correct-horse-battery";
const DISCLOSURE =
  "Disclosure: We may earn a commission when you visit or purchase through our affiliate link, at no additional cost to you.";

function countTags(html, tag) {
  return (html.match(new RegExp(`<${tag}\\b`, "gi")) || []).length;
}

function cookiePair(setCookie) {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((value) => value.split(";")[0]).join("; ");
}

function rawRequest(port, { method = "GET", path = "/", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: "127.0.0.1",
        port,
        method,
        path,
        headers: {
          ...headers,
          ...(body != null
            ? {
                "content-type": "application/x-www-form-urlencoded",
                "content-length": Buffer.byteLength(body),
              }
            : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    if (body != null) req.write(body);
    req.end();
  });
}

async function launch() {
  const dir = mkdtempSync(join(tmpdir(), "mtc-"));
  const app = createApp({
    dbPath: join(dir, "mtc.db"),
    adminPassword: PASSWORD,
    quiet: true,
  });
  const address = await app.listen(0, "127.0.0.1");
  return { app, port: address.port };
}

function publishedBody(csrf, overrides = {}) {
  return new URLSearchParams({
    csrf,
    ...DEFAULTS,
    destinationUrl: "https://example.com/welcome",
    ...overrides,
  }).toString();
}

async function login(port) {
  const res = await rawRequest(port, {
    method: "POST",
    path: "/admin/login",
    body: new URLSearchParams({ username: "owner", password: PASSWORD }).toString(),
  });
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, "/admin");
  const cookie = cookiePair(res.headers["set-cookie"]);
  assert.match(cookie, /mtc_session=/);
  const dash = await rawRequest(port, { path: "/admin", headers: { cookie } });
  assert.equal(dash.status, 200);
  const csrf = dash.body.match(/name="csrf" value="([^"]+)"/)?.[1];
  assert.ok(csrf);
  return { cookie, csrf };
}

test("public page has the required copy and no live link until one is published", async () => {
  const { app, port } = await launch();
  try {
    const res = await rawRequest(port, { path: "/?url=https://evil.example/phish" });
    assert.equal(res.status, 200);
    assert.match(res.headers["cache-control"], /no-store/);
    assert.match(res.headers["content-security-policy"], /default-src 'none'/);
    assert.match(res.headers["content-security-policy"], /form-action 'none'/);
    assert.equal(res.headers["x-frame-options"], "DENY");
    assert.equal(countTags(res.body, "a"), 0);
    assert.equal(countTags(res.body, "button"), 1);
    assert.equal(countTags(res.body, "form"), 0);
    assert.equal((res.body.match(/<script/gi) || []).length, 0);
    assert.match(res.body, /<button class="visit" type="button" disabled>/);
    assert.match(res.body, />MTC</);
    assert.match(res.body, /<h1 data-fit="wide">WELCOME TO MTC<\/h1>/);
    assert.match(res.body, /Welcome! Click the button below to visit our official website\./);
    assert.match(res.body, new RegExp(DISCLOSURE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(res.body, /© 2026 MTC\. All rights reserved\./);
    assert.match(res.body, /@keyframes invite/);
    assert.match(res.body, /@keyframes shine/);
    assert.doesNotMatch(res.body, /evil\.example/);
    assert.doesNotMatch(res.body, /\/admin/);
    assert.doesNotMatch(res.body, /http-equiv="refresh"/);
    assert.equal(res.body.includes(PASSWORD), false);

    const missing = await rawRequest(port, { path: "/missing" });
    assert.equal(missing.status, 404);
    assert.equal(countTags(missing.body, "a"), 0);
    assert.equal(countTags(missing.body, "button"), 0);
  } finally {
    await app.close();
  }
});

test("admin can preview, publish, replace, and sign out without a rebuild", async () => {
  const { app, port } = await launch();
  try {
    const wrong = await rawRequest(port, {
      method: "POST",
      path: "/admin/login",
      body: new URLSearchParams({ password: "not-the-password" }).toString(),
    });
    assert.equal(wrong.status, 200);
    assert.match(wrong.body, /That password is not correct/);
    assert.equal(wrong.headers["set-cookie"], undefined);
    assert.equal(wrong.body.includes(PASSWORD), false);

    const locked = await rawRequest(port, { path: "/admin" });
    assert.equal(locked.status, 303);
    assert.equal(locked.headers.location, "/admin/login");

    const { cookie, csrf } = await login(port);
    const dash = await rawRequest(port, { path: "/admin", headers: { cookie } });
    assert.equal(countTags(dash.body, "a"), 0);
    assert.match(dash.body, /Save and publish/);
    assert.match(dash.body, /Preview/);

    const blocked = await rawRequest(port, {
      method: "POST",
      path: "/admin/publish",
      headers: { cookie },
      body: publishedBody("not-the-token", { destinationUrl: "https://evil.example/phish" }),
    });
    assert.equal(blocked.status, 403);

    const insecure = await rawRequest(port, {
      method: "POST",
      path: "/admin/publish",
      headers: { cookie },
      body: publishedBody(csrf, { destinationUrl: "http://example.com/offer" }),
    });
    assert.equal(insecure.status, 303);
    const insecurePage = await rawRequest(port, { path: "/admin", headers: { cookie } });
    assert.match(insecurePage.body, /Only HTTPS addresses can be saved/);
    const stillOff = await rawRequest(port);
    assert.equal(countTags(stillOff.body, "a"), 0);

    const preview = await rawRequest(port, {
      method: "POST",
      path: "/admin/preview",
      headers: { cookie },
      body: publishedBody(csrf, {
        buttonText: "SHOP NOW",
        headline: "PREVIEW ONLY",
        destinationUrl: "https://preview.example/item",
      }),
    });
    assert.equal(preview.status, 303);
    assert.equal(preview.headers.location, "/admin#preview");
    const previewPage = await rawRequest(port, { path: "/admin", headers: { cookie } });
    assert.match(previewPage.body, /Visitors cannot see it until you save/);
    assert.match(previewPage.body, /https:\/\/preview\.example\/item/);
    assert.equal(countTags(previewPage.body, "a"), 0);
    const duringPreview = await rawRequest(port);
    assert.equal(countTags(duringPreview.body, "a"), 0);
    assert.doesNotMatch(duringPreview.body, /preview\.example/);
    assert.doesNotMatch(duringPreview.body, /PREVIEW ONLY/);

    const published = await rawRequest(port, {
      method: "POST",
      path: "/admin/publish",
      headers: { cookie },
      body: publishedBody(csrf, {
        buttonText: "A & B",
        destinationUrl: "https://example.com/a?x=1&y=2",
      }),
    });
    assert.equal(published.status, 303);
    assert.equal(published.headers.location, "/admin");
    const live = await rawRequest(port);
    assert.equal(countTags(live.body, "a"), 1);
    assert.equal(countTags(live.body, "button"), 0);
    assert.equal(countTags(live.body, "form"), 0);
    assert.match(live.body, /href="https:\/\/example\.com\/a\?x=1&amp;y=2"/);
    assert.match(live.body, /rel="sponsored"/);
    assert.match(live.body, />A &amp; B</);
    assert.doesNotMatch(live.body, /target=/);
    assert.equal((live.body.match(/<script/gi) || []).length, 0);

    const replaced = await rawRequest(port, {
      method: "POST",
      path: "/admin/publish",
      headers: { cookie },
      body: publishedBody(csrf, {
        headline: "HELLO THERE",
        intro: "This is the new welcome message.",
        buttonText: "ENTER HERE",
        destinationUrl: "https://other.example/new",
        disclosure: "Disclosure: A simple affiliate note.",
        footer: "© 2026 MTC. Edited.",
      }),
    });
    assert.equal(replaced.status, 303);
    const next = await rawRequest(port);
    assert.match(next.body, /href="https:\/\/other\.example\/new"/);
    assert.match(next.body, />ENTER HERE</);
    assert.match(next.body, /<h1 data-fit="wide">HELLO THERE<\/h1>/);
    assert.match(next.body, /This is the new welcome message\./);
    assert.match(next.body, /Disclosure: A simple affiliate note\./);
    assert.match(next.body, /© 2026 MTC\. Edited\./);
    assert.doesNotMatch(next.body, /WELCOME TO MTC/);
    assert.doesNotMatch(next.body, /example\.com/);
    assert.equal(countTags(next.body, "a"), 1);

    const markup = await rawRequest(port, {
      method: "POST",
      path: "/admin/publish",
      headers: { cookie },
      body: publishedBody(csrf, {
        buttonText: '"><script>',
        destinationUrl: "https://example.com/",
      }),
    });
    assert.equal(markup.status, 303);
    const markupPage = await rawRequest(port, { path: "/admin", headers: { cookie } });
    assert.doesNotMatch(markupPage.body, /<script>/i);
    assert.match(markupPage.body, /cannot include HTML/);
    const unchanged = await rawRequest(port);
    assert.match(unchanged.body, /href="https:\/\/other\.example\/new"/);

    const out = await rawRequest(port, {
      method: "POST",
      path: "/admin/logout",
      headers: { cookie },
      body: new URLSearchParams({ csrf }).toString(),
    });
    assert.equal(out.status, 303);
    assert.equal(out.headers.location, "/admin/login");
    const after = await rawRequest(port, { path: "/admin", headers: { cookie } });
    assert.equal(after.status, 303);
    assert.equal(after.headers.location, "/admin/login");
    const stillLive = await rawRequest(port);
    assert.match(stillLive.body, /href="https:\/\/other\.example\/new"/);
  } finally {
    await app.close();
  }
});

test("login locks out after repeated failures", async () => {
  const { app, port } = await launch();
  try {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const res = await rawRequest(port, {
        method: "POST",
        path: "/admin/login",
        body: new URLSearchParams({ password: "wrong-password-1" }).toString(),
      });
      assert.equal(res.status, 200);
    }
    const limited = await rawRequest(port, {
      method: "POST",
      path: "/admin/login",
      body: new URLSearchParams({ password: PASSWORD }).toString(),
    });
    assert.equal(limited.status, 429);
    assert.match(limited.body, /Too many attempts/);
    assert.equal(limited.headers["set-cookie"], undefined);
  } finally {
    await app.close();
  }
});
