import assert from "node:assert/strict";
import { test } from "node:test";
import { formatMongoErrorDetails } from "../src/config/mongoErrorDetails";

test("reports nested MongoDB driver errors without exposing messages or addresses", () => {
  const networkCause = Object.assign(new Error("PRIVATE_CAUSE_MESSAGE"), {
    code: "ECONNREFUSED",
  });
  const serverError = Object.assign(
    new Error("PRIVATE_DRIVER_MESSAGE"),
    {
      name: "MongoNetworkError",
      code: "ECONNREFUSED",
      cause: networkCause,
    },
  );
  class TopologyDescription {
    servers = new Map([["PRIVATE_HOST_SENTINEL:27017", { error: serverError }]]);
  }
  const topology = new TopologyDescription();
  const selectionError = Object.assign(
    new Error("PRIVATE_ROOT_MESSAGE"),
    {
      name: "MongooseServerSelectionError",
      code: "ECONNREFUSED",
      cause: topology,
      reason: topology,
    },
  );

  const details = formatMongoErrorDetails(selectionError);

  assert.match(details, /constructor=Error, name=MongooseServerSelectionError, code=ECONNREFUSED/);
  assert.match(details, /cause=TopologyDescription, reason=TopologyDescription, topologyServers=absent/);
  assert.match(details, /root\.cause\{constructor=TopologyDescription.*topologyServers=1\}/);
  assert.match(details, /constructor=Error, name=MongoNetworkError, code=ECONNREFUSED/);
  assert.match(details, /constructor=Error, name=Error, code=ECONNREFUSED/);
  assert.doesNotMatch(details, /PRIVATE_/);
});

test("reports native socket metadata while omitting addresses and error messages", () => {
  const error = Object.assign(
    new Error("PRIVATE_MESSAGE"),
    {
      code: "ECONNREFUSED",
      errno: -4078,
      syscall: "connect",
      port: 27017,
      address: "192.0.2.25",
    },
  );

  assert.equal(
    formatMongoErrorDetails(error),
    "MongoDB connection error details (sanitized): root{constructor=Error, name=Error, code=ECONNREFUSED, errno=-4078, syscall=connect, port=27017, cause=absent, reason=absent, topologyServers=absent}",
  );
});

test("explains authentication failures without including server messages", () => {
  const privateMessage = "PRIVATE_AUTH_MESSAGE";
  const serverError = Object.assign(new Error(privateMessage), {
    code: 8000,
    codeName: "AuthenticationFailed",
  });

  const details = formatMongoErrorDetails(serverError);

  assert.match(details, /Authentication failed \(MongoDB code 8000\)/);
  assert.match(details, /Atlas was reached/);
  assert.match(details, /percent-encode reserved characters/);
  assert.match(details, /authSource/);
  assert.doesNotMatch(details, /PRIVATE_AUTH_MESSAGE/);
});
