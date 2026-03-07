import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDb } from "./index.js";

const dbUrl = process.env.DATABASE_URL || "file:./data/sem-agency.db";
const db = createDb(dbUrl);
migrate(db, { migrationsFolder: "./drizzle" });
console.log("Migrations complete.");
