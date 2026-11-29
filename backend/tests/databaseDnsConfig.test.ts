import assert from "node:assert/strict";
import { getServers, setServers } from "node:dns";
import { networkInterfaces } from "node:os";
import { mock, test } from "node:test";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database";

const getTestIpAddress = (): string => {
  const addresses = Object.values(networkInterfaces()).flatMap(
    (interfaces) => interfaces ?? []
  );
  const address = addresses.find(
    (candidate) => candidate.family === "IPv4" && !candidate.internal
  ) ?? addresses.find((candidate) => candidate.family === "IPv4");

  if (!address) {
    throw new Error("A local IPv4 interface is required for this test.");
  }

  return address.address;
};

const withDatabaseConfig = async (
  dnsServers: string | undefined,
  run: (connectMock: ReturnType<typeof mock.method>) => Promise<void>
): Promise<void> => {
  const originalUri = process.env.MONGODB_URI;
  const originalDnsServers = process.env.MONGODB_DNS_SERVERS;
  const originalResolvers = getServers();
  const connectMock = mock.method(mongoose, "connect", async () => mongoose);
  const logMock = mock.method(console, "log", () => {});

  process.env.MONGODB_URI = "test-uri";
  if (dnsServers === undefined) {
    delete process.env.MONGODB_DNS_SERVERS;
  } else {
    process.env.MONGODB_DNS_SERVERS = dnsServers;
  }

  try {
    await run(connectMock);
  } finally {
    connectMock.mock.restore();
    logMock.mock.restore();
    setServers(originalResolvers);

    if (originalUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalUri;
    }

    if (originalDnsServers === undefined) {
      delete process.env.MONGODB_DNS_SERVERS;
    } else {
      process.env.MONGODB_DNS_SERVERS = originalDnsServers;
    }
  }
};

test("uses configured IP addresses before connecting", async () => {
  const testAddress = getTestIpAddress();
  const configuredServers = [testAddress, testAddress];

  await withDatabaseConfig(configuredServers.join(","), async (connectMock) => {
    await connectDatabase();

    const configuredServersApplied =
      JSON.stringify(getServers()) ===
      JSON.stringify([...new Set(configuredServers)]);
    assert.equal(
      configuredServersApplied,
      true,
      "configured DNS servers were not applied"
    );
    assert.equal(connectMock.mock.callCount(), 1);
  });
});

test("rejects invalid configured DNS addresses without connecting", async () => {
  await withDatabaseConfig("not-an-ip", async (connectMock) => {
    const originalResolvers = getServers();

    await assert.rejects(
      connectDatabase(),
      /MONGODB_DNS_SERVERS must contain comma-separated IP addresses/
    );

    assert.equal(
      JSON.stringify(getServers()) === JSON.stringify(originalResolvers),
      true,
      "invalid configuration changed the DNS server list"
    );
    assert.equal(connectMock.mock.callCount(), 0);
  });
});

test("preserves default DNS behavior when the setting is unset or blank", async () => {
  for (const dnsServers of [undefined, "  "]) {
    const originalResolvers = getServers();

    await withDatabaseConfig(dnsServers, async (connectMock) => {
      await connectDatabase();

      assert.deepEqual(getServers(), originalResolvers);
      assert.equal(connectMock.mock.callCount(), 1);
    });
  }
});
