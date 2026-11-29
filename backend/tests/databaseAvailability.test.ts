import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app";

let server: Server;
let baseUrl: string;

before(async () => {
  await mongoose.disconnect();

  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test API did not bind to a TCP port.");
  }

  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  await mongoose.disconnect();
});

test("health reports API and database status separately", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.api.status, "running");
  assert.equal(body.database.status, "unavailable");
});

test("registration and login return 503 when MongoDB is unavailable", async () => {
  for (const endpoint of ["/api/auth/register", "/api/auth/login"]) {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.success, false);
    assert.equal(body.code, "DATABASE_UNAVAILABLE");
  }
});

test("scan history returns 503 when MongoDB is unavailable", async () => {
  const response = await fetch(`${baseUrl}/api/scans?page=1`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.code, "DATABASE_UNAVAILABLE");
});

test("allows only configured or local development origins", async (t) => {
  for (const origin of ["http://localhost:5173", "http://127.0.0.1:5174"]) {
    await t.test(`allows ${origin}`, async () => {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type",
        },
      });

      assert.equal(response.status, 204);
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
    });
  }

  await t.test("rejects an arbitrary origin", async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://untrusted.example.invalid",
        "Access-Control-Request-Method": "POST",
      },
    });

    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});
