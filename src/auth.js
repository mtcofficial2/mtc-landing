import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const EASY_PASSWORDS = new Set([
  "password",
  "admin",
  "changeme",
  "mtcadmin",
  "123456789012",
]);

export function assertPasswordPolicy(password) {
  if (typeof password !== "string" || password.length < 10 || password.length > 128) {
    throw new Error("ADMIN_PASSWORD must be 10 to 128 characters.");
  }
  if (EASY_PASSWORDS.has(password.toLowerCase())) {
    throw new Error("ADMIN_PASSWORD is too easy to guess.");
  }
}

export function createPasswordChecker(password) {
  assertPasswordPolicy(password);
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return function checkPassword(input) {
    const attempt = scryptSync(String(input ?? ""), salt, 64);
    return timingSafeEqual(hash, attempt);
  };
}

export function tokensEqual(a, b) {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}
