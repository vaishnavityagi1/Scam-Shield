
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import jwt from "jsonwebtoken";
import { protect, AuthRequest } from "../src/middleware/auth.middleware";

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
  let statusCode = 200;
  let responseBody: unknown;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  };

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => responseBody,
  };
}

function createRequest(token?: string): AuthRequest {
  return {
    headers: token
      ? { authorization: token }
      : {},
  } as AuthRequest;
}

test("rejects requests without an authorization header", () => {
  process.env.JWT_SECRET = TEST_SECRET;

  const req = createRequest();
  const response = createResponse();
  let nextCalled = false;

  protect(req, response.res as any, () => {
    nextCalled = true;
  });

  assert.equal(response.getStatus(), 401);
  assert.equal(nextCalled, false);
});

test("rejects authorization headers without Bearer prefix", () => {
  process.env.JWT_SECRET = TEST_SECRET;

  const req = createRequest("Basic sometoken");
  const response = createResponse();
  let nextCalled = false;

  protect(req, response.res as any, () => {
    nextCalled = true;
  });

  assert.equal(response.getStatus(), 401);
  assert.equal(nextCalled, false);
});

test("returns 500 when JWT_SECRET is missing", () => {
  delete process.env.JWT_SECRET;

  const req = createRequest("Bearer sometoken");
  const response = createResponse();

  protect(req, response.res as any, () => {});

  assert.equal(response.getStatus(), 500);
});

test("rejects invalid tokens", () => {
  process.env.JWT_SECRET = TEST_SECRET;

  const req = createRequest("Bearer invalid-token");
  const response = createResponse();
  let nextCalled = false;

  protect(req, response.res as any, () => {
    nextCalled = true;
  });

  assert.equal(response.getStatus(), 401);
  assert.equal(nextCalled, false);
});

test("rejects expired tokens", () => {
  process.env.JWT_SECRET = TEST_SECRET;

  const expiredToken = jwt.sign(
    { userId: "user123" },
    TEST_SECRET,
    { expiresIn: -1 }
  );

  const req = createRequest(`Bearer ${expiredToken}`);
  const response = createResponse();
  let nextCalled = false;

  protect(req, response.res as any, () => {
    nextCalled = true;
  });

  assert.equal(response.getStatus(), 401);
  assert.equal(nextCalled, false);
});

test("accepts valid tokens and attaches userId to request", () => {
  process.env.JWT_SECRET = TEST_SECRET;

  const token = jwt.sign(
    { userId: "user123" },
    TEST_SECRET,
    { expiresIn: "1h" }
  );

  const req = createRequest(`Bearer ${token}`);
  const response = createResponse();
  let nextCalled = false;

  protect(req, response.res as any, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.userId, "user123");
  assert.equal(response.getStatus(), 200);
});
