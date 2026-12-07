import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULTS, validateButtonText, validateHttpsUrl, validateSettings } from "../src/validate.js";

test("accepts a normal HTTPS affiliate address", () => {
  const result = validateHttpsUrl("https://Example.com/offer?x=1&y=2");
  assert.equal(result.ok, true);
  assert.equal(result.href, "https://example.com/offer?x=1&y=2");
});

test("rejects insecure and non-public addresses", () => {
  const samples = [
    ["", "Enter the website address."],
    ["http://example.com", "Only HTTPS addresses can be saved."],
    ["javascript:alert(1)", "Only HTTPS addresses can be saved."],
    ["https://user:pass@example.com/", "Remove the username and password from the address."],
    ["https://127.0.0.1/admin", "Use a public website address."],
    ["https://localhost/secret", "Use a public website address."],
    ["https://printer.local/status", "Use a public website address."],
    ["https://192.168.1.20/", "Use a public website address."],
    ["https://example.com/has space", "Enter a valid HTTPS website address."],
    ["https://example.test/page", "Use a public website address."],
  ];

  for (const [input, error] of samples) {
    const result = validateHttpsUrl(input);
    assert.equal(result.ok, false, input);
    assert.equal(result.error, error, input);
  }
});

test("accepts the default label and rejects markup", () => {
  assert.deepEqual(validateButtonText("  VISIT   WEBSITE "), { ok: true, value: "VISIT WEBSITE" });
  assert.equal(validateButtonText("").ok, false);
  assert.equal(validateButtonText("<script>").ok, false);
  assert.equal(validateButtonText("A".repeat(49)).ok, false);
  const saved = validateSettings({ ...DEFAULTS, buttonText: "SHOP NOW", destinationUrl: "https://shop.example/deal" });
  assert.equal(saved.ok, true);
  assert.equal(saved.content.buttonText, "SHOP NOW");
  assert.equal(saved.content.headline, DEFAULTS.headline);
  assert.equal(validateSettings({ ...DEFAULTS, destinationUrl: "http://shop.example/deal" }).ok, false);
  assert.equal(validateSettings({ ...DEFAULTS, destinationUrl: "https://shop.example/deal", headline: "<b>Hi</b>" }).ok, false);
});
