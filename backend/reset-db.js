import dotenv from "dotenv";
import path from "path";
import pg from "pg";

dotenv.config();
dotenv.config({ path: path.resolve("../.env.local") });

const client = process.env.DATABASE_URL
  ? new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
  : new pg.Client({
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USERNAME || "postgres",
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || "foodrescue"
    });

try {
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  console.log("Reset public schema for exact 13-table FoodRescue ERD.");
} finally {
  await client.end();
}
