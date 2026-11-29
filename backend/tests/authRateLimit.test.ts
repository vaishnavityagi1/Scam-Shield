
import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { createServer } from "node:http";
import { AddressInfo } from "node:net";
import { authRateLimiter } from "../src/middleware/authRateLimit.middleware";

test("auth rate limiter allows 10 requests and blocks the 11th", async () => {
  const app = express();

  app.set("trust proxy", false);

  app.get("/login", authRateLimiter, (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Request allowed"
    });
  });

  const server = createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/login`;

    for (let i = 0; i < 10; i++) {
      const response = await fetch(url);
      assert.equal(response.status, 200);
    }

    const blockedResponse = await fetch(url);

    assert.equal(blockedResponse.status, 429);

    const body = await blockedResponse.json() as {
      success: boolean;
      code: string;
    };

    assert.equal(body.success, false);
    assert.equal(body.code, "AUTH_RATE_LIMIT_EXCEEDED");
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});
