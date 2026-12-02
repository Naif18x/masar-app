import "dotenv/config";
import app from "./app";
import { logger } from "./lib/logger";
import { bootstrap } from "./bootstrap";

const processEnv = (globalThis as any).process?.env ?? {};
const port = Number(processEnv["PORT"] ?? "8080");

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${processEnv["PORT"]}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  bootstrap();
});
