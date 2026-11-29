import { setServers } from "node:dns";
import { isIP } from "node:net";
import mongoose from "mongoose";

export const connectDatabase = async (): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing from your .env file");
  }

  const configuredDnsServers = process.env.MONGODB_DNS_SERVERS?.trim();
  if (configuredDnsServers) {
    const dnsServers = configuredDnsServers.split(",").map((server) => server.trim());

    if (dnsServers.some((server) => !server || isIP(server) === 0)) {
      throw new Error(
        "MONGODB_DNS_SERVERS must contain comma-separated IP addresses"
      );
    }

    setServers(dnsServers);
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000
  });

  console.log("MongoDB connected successfully");
};