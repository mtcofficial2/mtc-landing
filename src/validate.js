import { isIP } from "node:net";

export const DEFAULTS = {
  brand: "MTC",
  headline: "WELCOME TO MTC",
  intro: "Welcome! Click the button below to visit our official website.",
  buttonText: "VISIT WEBSITE",
  disclosure:
    "Disclosure: We may earn a commission when you visit or purchase through our affiliate link, at no additional cost to you.",
  footer: "© 2026 MTC. All rights reserved.",
};

export const TEXT_LIMITS = {
  brand: 20,
  headline: 90,
  intro: 400,
  buttonText: 48,
  disclosure: 500,
  footer: 180,
};

const TEXT_LABELS = {
  brand: "brand name",
  headline: "headline",
  intro: "welcome message",
  buttonText: "button label",
  disclosure: "disclosure",
  footer: "footer",
};

export const DEFAULT_BUTTON_TEXT = DEFAULTS.buttonText;

const BLOCKED_TLDS = new Set([
  "local",
  "localhost",
  "internal",
  "invalid",
  "home",
  "lan",
  "localdomain",
  "test",
  "onion",
]);

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
]);

/**
 * Public affiliate destinations have to be ordinary HTTPS websites.
 * Local hosts, IP addresses, and embedded passwords are rejected.
 */
export function validateHttpsUrl(input) {
  if (typeof input !== "string") {
    return { ok: false, error: "Enter the website address." };
  }

  const raw = input.trim();
  if (!raw) return { ok: false, error: "Enter the website address." };
  if (raw.length > 2000) return { ok: false, error: "That address is too long." };
  if (/\s/.test(raw) || /[<>"'\\]/.test(raw)) {
    return { ok: false, error: "Enter a valid HTTPS website address." };
  }
  if (!/^https:\/\//i.test(raw)) {
    return { ok: false, error: "Only HTTPS addresses can be saved." };
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: "Enter a valid HTTPS website address." };
  }

  if (url.protocol !== "https:") {
    return { ok: false, error: "Only HTTPS addresses can be saved." };
  }
  if (url.username || url.password) {
    return { ok: false, error: "Remove the username and password from the address." };
  }

  const scheme = raw.slice("https://".length);
  const slash = scheme.search(/[/?#]/);
  const authority = slash === -1 ? scheme : scheme.slice(0, slash);
  if (authority.includes("@")) {
    return { ok: false, error: "Remove the username and password from the address." };
  }

  const host = url.hostname.toLowerCase();
  if (!host || host.includes(":") || isIP(host) || BLOCKED_HOSTS.has(host)) {
    return { ok: false, error: "Use a public website address." };
  }
  if (host.endsWith(".") || host.startsWith(".") || !host.includes(".")) {
    return { ok: false, error: "Enter a valid HTTPS website address." };
  }

  const labels = host.split(".");
  const labelOk = labels.every((label) =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
  );
  const tld = labels.at(-1) || "";
  if (!labelOk || !/^[a-z]{2,24}$/i.test(tld) || BLOCKED_TLDS.has(tld)) {
    return { ok: false, error: "Use a public website address." };
  }

  if (url.href.length > 2000) {
    return { ok: false, error: "That address is too long." };
  }

  return { ok: true, href: url.href };
}

export function validatePlainText(input, { label, max }) {
  if (typeof input !== "string") {
    return { ok: false, error: `Enter the ${label}.` };
  }

  const value = input.replace(/\s+/g, " ").trim();
  if (!value) return { ok: false, error: `Enter the ${label}.` };
  if (value.length > max) {
    return { ok: false, error: `The ${label} must be ${max} characters or fewer.` };
  }
  if (/[<>]/.test(value) || /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/.test(value)) {
    return { ok: false, error: `The ${label} cannot include HTML or hidden characters.` };
  }

  return { ok: true, value };
}

export function validateButtonText(input) {
  return validatePlainText(input, { label: TEXT_LABELS.buttonText, max: TEXT_LIMITS.buttonText });
}

export function validateSettings(input = {}) {
  const url = validateHttpsUrl(input.destinationUrl);
  if (!url.ok) return url;

  const content = { destinationUrl: url.href };
  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    const result = validatePlainText(input[key], { label: TEXT_LABELS[key], max });
    if (!result.ok) return result;
    content[key] = result.value;
  }

  return { ok: true, content };
}

export function publicContent(settings = {}) {
  const content = { destinationUrl: safeDestination(settings.destinationUrl) };
  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    const result = validatePlainText(settings[key], { label: TEXT_LABELS[key], max });
    content[key] = result.ok ? result.value : DEFAULTS[key];
  }
  return content;
}

export function safeDestination(input) {
  const result = validateHttpsUrl(input);
  return result.ok ? result.href : "";
}

export function safeButtonText(input) {
  const result = validateButtonText(input);
  return result.ok ? result.value : DEFAULTS.buttonText;
}
