import { DEFAULTS, TEXT_LIMITS, publicContent } from "./validate.js";

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%230C2340'/%3E%3Cpath d='M8 23V9l8 9 8-9v14' fill='none' stroke='%23fff' stroke-width='2'/%3E%3C/svg%3E";

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function shell({ title, robots, css, body, description }) {
  const robotsTag = robots ? `\n  <meta name="robots" content="${robots}">` : "";
  const descriptionTag = description
    ? `\n  <meta name="description" content="${escapeHtml(description)}">`
    : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#ffffff">
  <meta name="referrer" content="strict-origin-when-cross-origin">${descriptionTag}${robotsTag}
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="${FAVICON}">
  <style>${css}</style>
</head>
<body>
${body}
</body>
</html>`;
}

const PUBLIC_CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
html { background: #fff; }
body {
  margin: 0;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #121212;
  font-family: system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
body::before {
  content: "";
  display: block;
  height: 3px;
  background: #0c2340;
  flex: none;
}
main {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  width: min(100%, 40rem);
  margin: 0 auto;
  padding: 4.5rem 1.5rem 3rem;
}
.mark {
  margin: 0;
  max-width: 100%;
  color: #0c2340;
  font-family: "Palatino Linotype", Palatino, "Iowan Old Style", Georgia, serif;
  font-size: clamp(3.5rem, 16vw, 6.5rem);
  font-weight: 500;
  line-height: 0.9;
  letter-spacing: 0.42em;
  text-indent: 0.42em;
  overflow-wrap: anywhere;
}
.mark[data-fit="tight"] {
  font-size: clamp(2rem, 9vw, 3.25rem);
  letter-spacing: 0.08em;
  text-indent: 0.08em;
}
.rule {
  display: block;
  width: 2rem;
  height: 1px;
  margin: 1.4rem auto 0;
  background: #0c2340;
}
h1 {
  margin: 1.35rem 0 0;
  max-width: min(24rem, 100%);
  color: #0c2340;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-indent: 0.22em;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
h1[data-fit="tight"] {
  font-size: 1.05rem;
  letter-spacing: 0.02em;
  text-indent: 0;
}
.intro {
  margin: 1.05rem 0 0;
  max-width: min(28rem, 100%);
  color: #121212;
  font-size: 1.0625rem;
  font-weight: 400;
  line-height: 1.6;
  letter-spacing: 0;
  text-indent: 0;
  overflow-wrap: anywhere;
}
.action { width: min(100%, 18.75rem); margin-top: 2rem; }
.visit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 3.5rem;
  padding: 0.9rem 1.25rem;
  border: 0;
  border-radius: 2px;
  background: #0c2340;
  color: #fff;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-indent: 0.16em;
  text-align: center;
  text-decoration: none;
  overflow-wrap: anywhere;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
a.visit, a.visit:visited { color: #fff; }
a.visit:focus-visible, button.visit:focus-visible {
  outline: 2px solid #0c2340;
  outline-offset: 3px;
}
a.visit:active { background: #06101c; }
button.visit:disabled { opacity: 0.45; cursor: default; }
.disclosure {
  margin: 2.5rem 0 0;
  max-width: min(28rem, 100%);
  color: #4d4d4d;
  font-size: 0.8125rem;
  line-height: 1.6;
  letter-spacing: 0;
  text-indent: 0;
  overflow-wrap: anywhere;
}
footer {
  border-top: 1px solid #e3e7ec;
  padding: 1rem 1.5rem calc(1rem + env(safe-area-inset-bottom));
  text-align: center;
}
footer p {
  margin: 0 auto;
  max-width: min(32rem, 100%);
  color: #121212;
  font-size: 0.75rem;
  line-height: 1.5;
  letter-spacing: 0.04em;
  text-indent: 0;
  overflow-wrap: anywhere;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
::selection { background: #0c2340; color: #fff; }
@media (max-width: 380px) {
  .mark[data-fit="wide"] { font-size: 3.25rem; letter-spacing: 0.32em; text-indent: 0.32em; }
  main { padding-top: 3.25rem; }
}
a.visit {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  cursor: pointer;
  animation: invite 2.8s ease-in-out infinite;
}
a.visit::after {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 42%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
  transform: translateX(-180%);
  animation: shine 2.8s ease-in-out infinite;
  pointer-events: none;
}
@keyframes invite {
  0%, 100% {
    transform: translateY(0) scale(1);
    box-shadow: 0 8px 22px rgba(12, 35, 64, 0.18);
  }
  50% {
    transform: translateY(-3px) scale(1.035);
    box-shadow: 0 16px 36px rgba(12, 35, 64, 0.34);
  }
}
@keyframes shine {
  0%, 42% { transform: translateX(-180%); }
  78%, 100% { transform: translateX(340%); }
}
@media (hover: hover) and (pointer: fine) {
  a.visit:hover {
    animation-play-state: paused;
    transform: translateY(-3px) scale(1.04);
    background: #14345c;
    box-shadow: 0 16px 36px rgba(12, 35, 64, 0.34);
  }
}
@media (prefers-reduced-motion: reduce) {
  a.visit { animation: none; transform: none; box-shadow: none; }
  a.visit::after { content: none; }
}
`;

const ADMIN_CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
html { background: #fff; }
body {
  margin: 0;
  min-height: 100dvh;
  background: #fff;
  color: #121212;
  font-family: system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
body::before {
  content: "";
  display: block;
  height: 3px;
  background: #0c2340;
}
.wrap, .login {
  width: min(100%, 32rem);
  margin: 0 auto;
  padding: 1.75rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
}
.login { width: min(100%, 24rem); margin-top: 10vh; }
.admin-mark {
  margin: 0;
  color: #0c2340;
  font-family: "Palatino Linotype", Palatino, Georgia, serif;
  font-size: 2rem;
  font-weight: 500;
  letter-spacing: 0.38em;
  text-indent: 0.38em;
  text-align: center;
  line-height: 1;
}
.admin-kicker {
  margin: 0.45rem 0 0;
  color: #4d4d4d;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-indent: 0.16em;
  text-transform: uppercase;
  text-align: center;
}
.note {
  margin: 1.25rem 0 0;
  color: #4d4d4d;
  font-size: 0.9rem;
  line-height: 1.5;
  text-align: center;
}
.alert {
  margin: 1rem 0 0;
  padding: 0.85rem 0.9rem;
  font-size: 0.92rem;
  line-height: 1.45;
}
.alert.error { background: #f7f1f1; color: #6e1c18; }
.alert.ok { background: #f2f6f4; color: #0e3b28; }
.field { display: block; margin-top: 1.15rem; }
.field span, .live h2, .kicker {
  display: block;
  margin: 0 0 0.4rem;
  color: #0c2340;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.kicker { margin-top: 1.35rem; }
.help, .url-line, .live p {
  margin: 0.4rem 0 0;
  color: #4d4d4d;
  font-size: 0.82rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
input[type="url"], input[type="text"], input[type="password"], textarea {
  width: 100%;
  min-height: 3.25rem;
  padding: 0.75rem 0.85rem;
  border: 1px solid #cfd5dc;
  border-radius: 2px;
  background: #fff;
  color: #121212;
  font: inherit;
  font-size: 1rem;
  touch-action: manipulation;
}
textarea { min-height: 6.5rem; resize: vertical; line-height: 1.45; }
input[readonly] { background: #f6f7f8; color: #4d4d4d; }
input:focus-visible, textarea:focus-visible, .btn:focus-visible {
  outline: 2px solid #0c2340;
  outline-offset: 2px;
  border-color: #0c2340;
}
.preview-page {
  margin-top: 0.75rem;
  padding: 1.6rem 1rem 1.15rem;
  border: 1px solid #e3e7ec;
  text-align: center;
  pointer-events: none;
}
.preview-page .mark {
  margin: 0;
  color: #0c2340;
  font-family: "Palatino Linotype", Palatino, Georgia, serif;
  font-size: 2.6rem;
  font-weight: 500;
  line-height: 0.9;
  letter-spacing: 0.36em;
  text-indent: 0.36em;
}
.preview-page .rule {
  display: block;
  width: 1.5rem;
  height: 1px;
  margin: 0.9rem auto 0;
  background: #0c2340;
}
.preview-page .mark[data-fit="tight"] {
  font-size: 1.55rem;
  letter-spacing: 0.06em;
  text-indent: 0.06em;
}
.preview-page h2 {
  margin: 0.9rem 0 0;
  color: #0c2340;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  text-transform: none;
  overflow-wrap: anywhere;
}
.preview-page h2[data-fit="tight"] {
  letter-spacing: 0.02em;
  text-indent: 0;
  font-size: 0.85rem;
}
.preview-page .intro {
  margin: 0.7rem auto 0;
  max-width: 18rem;
  color: #121212;
  font-size: 0.82rem;
  line-height: 1.5;
}
.preview-page .visit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(100%, 15rem);
  min-height: 2.7rem;
  margin: 1rem auto 0;
  padding: 0.55rem 0.8rem;
  background: #0c2340;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-indent: 0.14em;
  text-align: center;
  overflow-wrap: anywhere;
}
.preview-page .visit.is-off { opacity: 0.45; }
.preview-page .disclosure, .preview-page .mini-footer {
  margin: 0.9rem auto 0;
  max-width: 18rem;
  color: #4d4d4d;
  font-size: 0.68rem;
  line-height: 1.45;
}
.preview-page .mini-footer { color: #121212; }
.actions {
  position: sticky;
  bottom: 0;
  display: grid;
  gap: 0.65rem;
  margin-top: 1.25rem;
  padding: 0.85rem 0 calc(0.85rem + env(safe-area-inset-bottom));
  background: linear-gradient(to top, #fff 72%, rgba(255, 255, 255, 0));
}
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.75rem 1rem;
  border: 1px solid #0c2340;
  border-radius: 2px;
  font: inherit;
  font-size: 0.98rem;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.btn.primary { background: #0c2340; color: #fff; }
.btn.secondary, .btn.quiet { background: #fff; color: #0c2340; }
.btn.quiet { border-color: #cfd5dc; color: #121212; }
.btn:active { transform: translateY(1px); }
.stack { display: grid; gap: 0.65rem; margin-top: 0.75rem; }
.live {
  margin-top: 0.5rem;
  padding-top: 1rem;
  border-top: 1px solid #e3e7ec;
}
.live h2 { margin-bottom: 0.2rem; color: #4d4d4d; }
.live p strong {
  display: block;
  margin-top: 0.7rem;
  color: #4d4d4d;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.mono {
  font-family: ui-monospace, "Cascadia Code", "Segoe UI Mono", monospace;
  font-size: 0.84rem;
  color: #121212;
}
::selection { background: #0c2340; color: #fff; }
@media (hover: hover) and (pointer: fine) {
  .btn.primary:hover { background: #08182c; }
  .btn.secondary:hover, .btn.quiet:hover { background: #f7f8f9; }
}
@keyframes invite {
  0%, 100% {
    transform: translateY(0) scale(1);
    box-shadow: 0 8px 22px rgba(12, 35, 64, 0.18);
  }
  50% {
    transform: translateY(-3px) scale(1.035);
    box-shadow: 0 16px 36px rgba(12, 35, 64, 0.34);
  }
}
@keyframes shine {
  0%, 42% { transform: translateX(-180%); }
  78%, 100% { transform: translateX(340%); }
}
.preview-page .visit:not(.is-off) {
  position: relative;
  overflow: hidden;
  animation: invite 2.8s ease-in-out infinite;
}
.preview-page .visit:not(.is-off)::after {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 42%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
  transform: translateX(-180%);
  animation: shine 2.8s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .btn:active { transform: none; }
  .preview-page .visit { animation: none; box-shadow: none; }
  .preview-page .visit::after { content: none; }
}
`;

function fit(value, wideUntil) {
  return value.length <= wideUntil ? "wide" : "tight";
}

function publicMain(settings, { compact }) {
  const page = publicContent(settings);
  let control;
  if (compact) {
    const off = page.destinationUrl ? "" : " is-off";
    control = `<span class="visit${off}">${escapeHtml(page.buttonText)}</span>`;
  } else if (page.destinationUrl) {
    control = `<a class="visit" href="${escapeHtml(page.destinationUrl)}" rel="sponsored" aria-describedby="disclosure">${escapeHtml(page.buttonText)}</a>`;
  } else {
    control = `<button class="visit" type="button" disabled>${escapeHtml(page.buttonText)}<span class="sr-only">The website link is not available yet.</span></button>`;
  }

  const heading = compact ? "h2" : "h1";
  const footer = compact ? `<p class="mini-footer">${escapeHtml(page.footer)}</p>` : "";

  return `<p class="mark" data-fit="${fit(page.brand, 6)}">${escapeHtml(page.brand)}</p>
<span class="rule" aria-hidden="true"></span>
<${heading} data-fit="${fit(page.headline, 24)}">${escapeHtml(page.headline)}</${heading}>
<p class="intro">${escapeHtml(page.intro)}</p>
<div class="action">${control}</div>
<p class="disclosure"${compact ? "" : ' id="disclosure"'}>${escapeHtml(page.disclosure)}</p>
${footer}`;
}

function textField({ name, label, value, help, max, multiline }) {
  const control = multiline
    ? `<textarea name="${name}" maxlength="${max}" required rows="4">${escapeHtml(value)}</textarea>`
    : `<input name="${name}" type="text" maxlength="${max}" required value="${escapeHtml(value)}">`;
  return `<label class="field"><span>${label}</span>
    ${control}
    <p class="help">${help}</p>
  </label>`;
}

export function renderPublicPage(settings) {
  const page = publicContent(settings);
  const body = `<main>
${publicMain(settings, { compact: false })}
</main>
<footer><p>${escapeHtml(page.footer)}</p></footer>`;

  return shell({
    title: page.brand,
    description: page.intro,
    robots: "",
    css: PUBLIC_CSS,
    body,
  });
}

export function renderLoginPage({ error, brand = DEFAULTS.brand }) {
  const alert = error ? `<p class="alert error" role="alert">${escapeHtml(error)}</p>` : "";
  const body = `<main class="login">
<p class="admin-mark">${escapeHtml(brand)}</p>
<p class="admin-kicker">Admin</p>
${alert}
<form method="post" action="/admin/login" accept-charset="UTF-8">
  <label class="field"><span>Account</span>
    <input name="username" type="text" value="owner" autocomplete="username" readonly>
  </label>
  <label class="field"><span>Password</span>
    <input name="password" type="password" autocomplete="current-password" maxlength="128" required autofocus>
  </label>
  <div class="stack">
    <button class="btn primary" type="submit">Sign in</button>
  </div>
</form>
</main>`;

  return shell({
    title: `Admin · ${brand}`,
    robots: "noindex, nofollow",
    css: ADMIN_CSS,
    body,
  });
}

function formatUpdated(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return `${new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Kampala",
    }).format(date)} Kampala`;
  } catch {
    return iso;
  }
}

const CONTENT_KEYS = ["brand", "headline", "intro", "buttonText", "destinationUrl", "disclosure", "footer"];

function pickField(form, draft, settings, key, draftOk) {
  if (form && Object.prototype.hasOwnProperty.call(form, key)) return form[key];
  if (draftOk && Object.prototype.hasOwnProperty.call(draft, key)) return draft[key];
  return settings[key] ?? "";
}

export function renderAdminPage({ settings, csrf, error, success, form, draft }) {
  const live = publicContent(settings);
  const draftOk = Boolean(draft?.brand && draft?.destinationUrl);
  const previewSource = draftOk ? draft : settings;
  const preview = publicContent(previewSource);
  const changed = draftOk && CONTENT_KEYS.some((key) => preview[key] !== live[key]);
  const kicker = changed ? "Preview — not live until you save" : "Live on the public site";
  const fields = Object.fromEntries(CONTENT_KEYS.map((key) => [key, pickField(form, draft, settings, key, draftOk)]));
  const opens = preview.destinationUrl ? `Opens: ${preview.destinationUrl}` : "Opens: no address yet";
  const alert = error
    ? `<p class="alert error" role="alert">${escapeHtml(error)}</p>`
    : success
      ? `<p class="alert ok" role="status">${escapeHtml(success)}</p>`
      : "";
  const discard = draftOk && changed
    ? `<form method="post" action="/admin/discard" accept-charset="UTF-8">
  <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
  <button class="btn quiet" type="submit">Discard preview</button>
</form>`
    : "";
  const liveRows = [
    ["Brand", live.brand, false],
    ["Headline", live.headline, false],
    ["Welcome message", live.intro, false],
    ["Button label", live.buttonText, false],
    ["Opens", live.destinationUrl || "No link yet. The public button stays inactive until you publish an HTTPS address.", Boolean(live.destinationUrl)],
    ["Disclosure", live.disclosure, false],
    ["Footer", live.footer, false],
  ];

  const body = `<main class="wrap">
<p class="admin-mark">${escapeHtml(live.brand)}</p>
<p class="admin-kicker">Admin</p>
<p class="note">Visible only to you. Saving updates the public page immediately.</p>
${alert}
<section id="preview" aria-label="Page preview">
  <p class="kicker">${escapeHtml(kicker)}</p>
  <div class="preview-page">
    ${publicMain(previewSource, { compact: true })}
    <p class="url-line">${escapeHtml(opens)}</p>
  </div>
</section>
<form method="post" action="/admin/publish" accept-charset="UTF-8" autocomplete="off">
  <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
  ${textField({ name: "brand", label: "Brand name", value: fields.brand, max: TEXT_LIMITS.brand, help: "The large name at the top of the page." })}
  ${textField({ name: "headline", label: "Headline", value: fields.headline, max: TEXT_LIMITS.headline, help: "The line under the name." })}
  ${textField({ name: "intro", label: "Welcome message", value: fields.intro, max: TEXT_LIMITS.intro, multiline: true, help: "The sentence under the headline." })}
  ${textField({ name: "buttonText", label: "Button label", value: fields.buttonText, max: TEXT_LIMITS.buttonText, help: "The text on the only button." })}
  <label class="field"><span>Destination URL</span>
    <input name="destinationUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="2000" required value="${escapeHtml(fields.destinationUrl)}">
    <p class="help">Paste the full HTTPS address. The button opens it directly.</p>
  </label>
  ${textField({ name: "disclosure", label: "Disclosure", value: fields.disclosure, max: TEXT_LIMITS.disclosure, multiline: true, help: "The note under the button." })}
  ${textField({ name: "footer", label: "Footer", value: fields.footer, max: TEXT_LIMITS.footer, multiline: true, help: "The line at the bottom of the page." })}
  <div class="actions">
    <button class="btn secondary" type="submit" formaction="/admin/preview" formmethod="post">Preview</button>
    <button class="btn primary" type="submit">Save and publish</button>
  </div>
</form>
${discard}
<section class="live" aria-label="Published version">
  <h2>Live now</h2>
  ${liveRows.map(([label, value, mono]) => `<p><strong>${label}</strong> <span class="${mono ? "mono" : ""}">${escapeHtml(value)}</span></p>`).join("\n  ")}
  <p><strong>Updated</strong> ${escapeHtml(formatUpdated(settings.updatedAt) || "Just now")}</p>
</section>
<form class="stack" method="post" action="/admin/logout" accept-charset="UTF-8">
  <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
  <button class="btn quiet" type="submit">Sign out</button>
</form>
</main>`;

  return shell({
    title: `Admin · ${live.brand}`,
    robots: "noindex, nofollow",
    css: ADMIN_CSS,
    body,
  });
}

export function renderStatusPage({ title, heading, text, brand = DEFAULTS.brand, footer = DEFAULTS.footer }) {
  const body = `<main>
<p class="mark" data-fit="${fit(brand, 6)}">${escapeHtml(brand)}</p>
<span class="rule" aria-hidden="true"></span>
<h1>${escapeHtml(heading)}</h1>
<p class="intro">${escapeHtml(text)}</p>
</main>
<footer><p>${escapeHtml(footer)}</p></footer>`;

  return shell({
    title,
    robots: "noindex, nofollow",
    css: PUBLIC_CSS,
    body,
  });
}
