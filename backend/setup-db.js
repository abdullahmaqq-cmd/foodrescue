import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const client = new pg.Client({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USERNAME || "postgres",
  password: process.env.DB_PASSWORD,
  database: "postgres"
});

const dbName = process.env.DB_NAME || "foodrescue";

try {
  await client.connect();
  const result = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (result.rowCount === 0) {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Created database: ${dbName}`);
  } else {
    console.log(`Database already exists: ${dbName}`);
  }
} catch (err) {
  console.error("PostgreSQL error:", err.message);
  process.exit(1);
} finally {
  await client.end();
}
