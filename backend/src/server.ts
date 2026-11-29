
import "dotenv/config";

import app from "./app";
import { connectDatabase } from "./config/database";
import { formatMongoErrorDetails } from "./config/mongoErrorDetails";

const PORT = Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  console.log("Connecting to MongoDB...");

  try {
    await connectDatabase();
  } catch (error) {
    console.error(
      "MongoDB unavailable; starting API with database-dependent routes returning 503:",
      formatMongoErrorDetails(error)
    );
  }

  console.log("About to call app.listen()");

  const server = app.listen(PORT, () => {
    console.log(`ScamShield API running at http://localhost:${PORT}`);
    console.log("SERVER LISTENING:", server.listening);
  });

  server.on("close", () => {
    console.log("SERVER CLOSED");
  });

  server.on("error", (error) => {
    console.error("SERVER ERROR:", formatMongoErrorDetails(error));
  });
};

startServer().catch((error) => {
  console.error("SERVER STARTUP FAILED:", formatMongoErrorDetails(error));
});
