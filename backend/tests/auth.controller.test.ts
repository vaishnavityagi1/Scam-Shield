
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { User } from "../src/models/User";
import {
  register,
  login,
  getMe
} from "../src/controllers/auth.controller";

const originalSecret = process.env.JWT_SECRET;
const TEST_SECRET = "test-secret-key-that-is-at-least-32-characters";

afterEach(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

function createResponse() {
  const result: {
    statusCode: number;
    body: any;
  } = {
    statusCode: 200,
    body: undefined
  };

  const res = {
    status(code: number) {
      result.statusCode = code;
      return this;
    },
    json(body: unknown) {
      result.body = body;
      return this;
    }
  };

  return {
    res: res as unknown as Response,
    result
  };
}

function createRequest(body: unknown = {}): Request {
  return { body } as Request;
}

function createNext() {
  let error: unknown;

  return {
    next: (receivedError?: unknown) => {
      error = receivedError;
    },
    getError: () => error
  };
}

test("register creates user and returns a valid JWT", async (t) => {
  process.env.JWT_SECRET = TEST_SECRET;

  t.mock.method(User, "findOne", async () => null);

  const createdUser = {
    _id: "user123",
    name: "Test User",
    email: "test@example.com",
    password: "hashed-password",
    createdAt: new Date()
  };

  let createCalled = false;

  t.mock.method(User, "create", async () => {
    createCalled = true;
    return createdUser;
  });

  const { res, result } = createResponse();
  const next = createNext();

  await register(
    createRequest({
      name: "Test User",
      email: "TEST@example.com",
      password: "password123"
    }),
    res,
    next.next
  );

  assert.equal(result.statusCode, 201);
  assert.equal(result.body.success, true);
  assert.equal(result.body.user.email, "test@example.com");
  assert.equal(createCalled, true);
  assert.equal(next.getError(), undefined);

  const decoded = jwt.verify(
    result.body.token,
    TEST_SECRET
  ) as jwt.JwtPayload;

  assert.equal(decoded.userId, "user123");
});

test("register returns 409 when email already exists", async (t) => {
  process.env.JWT_SECRET = TEST_SECRET;

  t.mock.method(User, "findOne", async () => ({
    email: "test@example.com"
  }));

  const { res, result } = createResponse();
  const next = createNext();

  await register(
    createRequest({
      name: "Test User",
      email: "test@example.com",
      password: "password123"
    }),
    res,
    next.next
  );

  assert.equal(result.statusCode, 409);
  assert.equal(result.body.success, false);
  assert.equal(next.getError(), undefined);
});

test("register does not query database when JWT secret is invalid", async (t) => {
  delete process.env.JWT_SECRET;

  let databaseQueried = false;

  t.mock.method(User, "findOne", async () => {
    databaseQueried = true;
    return null;
  });

  const { res } = createResponse();
  const next = createNext();

  await register(
    createRequest({
      name: "Test User",
      email: "test@example.com",
      password: "password123"
    }),
    res,
    next.next
  );

  assert.equal(databaseQueried, false);
  assert.ok(next.getError());
});

test("login accepts correct credentials and returns JWT", async (t) => {
  process.env.JWT_SECRET = TEST_SECRET;

  const hashedPassword = await bcrypt.hash("password123", 4);

  const user = {
    _id: "user123",
    name: "Test User",
    email: "test@example.com",
    password: hashedPassword,
    createdAt: new Date()
  };

  t.mock.method(User, "findOne", () => ({
    select: async () => user
  }));

  const { res, result } = createResponse();
  const next = createNext();

  await login(
    createRequest({
      email: "TEST@example.com",
      password: "password123"
    }),
    res,
    next.next
  );

  assert.equal(result.statusCode, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.user.id, "user123");
  assert.equal(next.getError(), undefined);

  const decoded = jwt.verify(
    result.body.token,
    TEST_SECRET
  ) as jwt.JwtPayload;

  assert.equal(decoded.userId, "user123");
});

test("login rejects incorrect password", async (t) => {
  process.env.JWT_SECRET = TEST_SECRET;

  const hashedPassword = await bcrypt.hash("correct-password", 4);

  const user = {
    _id: "user123",
    name: "Test User",
    email: "test@example.com",
    password: hashedPassword,
    createdAt: new Date()
  };

  t.mock.method(User, "findOne", () => ({
    select: async () => user
  }));

  const { res, result } = createResponse();
  const next = createNext();

  await login(
    createRequest({
      email: "test@example.com",
      password: "wrong-password"
    }),
    res,
    next.next
  );

  assert.equal(result.statusCode, 401);
  assert.equal(result.body.message, "Invalid email or password");
  assert.equal(next.getError(), undefined);
});

test("getMe returns profile without exposing password", async (t) => {
  const profile = {
    _id: "user123",
    name: "Test User",
    email: "test@example.com",
    createdAt: new Date()
  };

  t.mock.method(User, "findById", async () => profile);

  const { res, result } = createResponse();
  const next = createNext();

  await getMe(
    { userId: "user123" } as any,
    res,
    next.next
  );

  assert.equal(result.statusCode, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.user.email, "test@example.com");
  assert.equal("password" in result.body.user, false);
  assert.equal(next.getError(), undefined);
});

test("getMe returns 404 when user does not exist", async (t) => {
  t.mock.method(User, "findById", async () => null);

  const { res, result } = createResponse();
  const next = createNext();

  await getMe(
    { userId: "missing-user" } as any,
    res,
    next.next
  );

  assert.equal(result.statusCode, 404);
  assert.equal(result.body.success, false);
  assert.equal(next.getError(), undefined);
});
