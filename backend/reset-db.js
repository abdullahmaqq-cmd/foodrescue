import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const client = new pg.Client({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USERNAME || "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "foodrescue"
});

try {
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  console.log("Reset public schema for fresh 3NF tables.");
} finally {
  await client.end();
}
