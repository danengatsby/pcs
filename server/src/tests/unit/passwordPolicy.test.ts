import assert from "node:assert/strict";
import { test } from "node:test";
import { signupSchema } from "../../modules/auth/validation.js";

function accepts(password: string): boolean {
  return signupSchema.safeParse({ fullName: "Titular Test", email: "titular@example.test", password }).success;
}

test("password policy accepts 6+ characters with a letter and a digit", () => {
  assert.equal(accepts("abc123"), true);
  assert.equal(accepts("Parola2026"), true);
  assert.equal(accepts("a1b2c3!?"), true);
});

test("password policy rejects short, letter-only and digit-only passwords", () => {
  assert.equal(accepts("ab12"), false);
  assert.equal(accepts("abc12"), false);
  assert.equal(accepts("abcdefgh"), false);
  assert.equal(accepts("12345678"), false);
});
