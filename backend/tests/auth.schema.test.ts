
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  registerSchema,
  loginSchema,
} from "../src/schemas/auth.schema";

test("register accepts valid user details", () => {
  const result = registerSchema.safeParse({
    name: "Vaishnavi",
    email: "VAISHNAVI@example.com",
    password: "password123",
  });

  assert.equal(result.success, true);

  if (result.success) {
    assert.equal(result.data.name, "Vaishnavi");
    assert.equal(result.data.email, "vaishnavi@example.com");
  }
});

test("register trims name and email", () => {
  const result = registerSchema.safeParse({
    name: "  Vaishnavi  ",
    email: "  TEST@example.com  ",
    password: "password123",
  });

  assert.equal(result.success, true);

  if (result.success) {
    assert.equal(result.data.name, "Vaishnavi");
    assert.equal(result.data.email, "test@example.com");
  }
});

test("register rejects short names", () => {
  const result = registerSchema.safeParse({
    name: "A",
    email: "test@example.com",
    password: "password123",
  });

  assert.equal(result.success, false);
});

test("register rejects invalid email", () => {
  const result = registerSchema.safeParse({
    name: "Vaishnavi",
    email: "invalid-email",
    password: "password123",
  });

  assert.equal(result.success, false);
});

test("register rejects passwords shorter than 8 characters", () => {
  const result = registerSchema.safeParse({
    name: "Vaishnavi",
    email: "test@example.com",
    password: "short",
  });

  assert.equal(result.success, false);
});

test("register rejects passwords longer than 72 characters", () => {
  const result = registerSchema.safeParse({
    name: "Vaishnavi",
    email: "test@example.com",
    password: "a".repeat(73),
  });

  assert.equal(result.success, false);
});

test("login accepts valid credentials", () => {
  const result = loginSchema.safeParse({
    email: "TEST@example.com",
    password: "password123",
  });

  assert.equal(result.success, true);

  if (result.success) {
    assert.equal(result.data.email, "test@example.com");
  }
});

test("login rejects invalid email", () => {
  const result = loginSchema.safeParse({
    email: "wrong-email",
    password: "password123",
  });

  assert.equal(result.success, false);
});

test("login rejects short passwords", () => {
  const result = loginSchema.safeParse({
    email: "test@example.com",
    password: "123",
  });

  assert.equal(result.success, false);
});
