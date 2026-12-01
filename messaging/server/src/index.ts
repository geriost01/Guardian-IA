import { PostgresMessagingRepository } from "./database.js";
import { buildServer } from "./server.js";

const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;
const port = Number(process.env.PORT || 8788);
const production = process.env.NODE_ENV === "production";
const origins = (process.env.APP_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);

if (!databaseUrl) throw new Error("Configura DATABASE_URL.");
if (!jwtSecret || jwtSecret.length < 32) throw new Error("Configura JWT_SECRET con al menos 32 caracteres.");
if (production && (!origins.length || origins.some(origin => !origin.startsWith("https://")))) {
  throw new Error("En producción configura APP_ORIGINS con el origen HTTPS exacto de Guardián.");
}

const repository = new PostgresMessagingRepository(databaseUrl);
await repository.migrate();
const app = await buildServer({ repository, jwtSecret, allowedOrigins: origins, logger: true });
await app.listen({ host: "0.0.0.0", port });

const shutdown = async () => {
  await app.close();
  await repository.close();
  process.exit(0);
};
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
