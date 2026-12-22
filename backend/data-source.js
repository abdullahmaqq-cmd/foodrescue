import "reflect-metadata";
import dotenv from "dotenv";
import { DataSource } from "typeorm";
import { Organization } from "./entity/Organization.js";
import { FoodCategory } from "./entity/FoodCategory.js";
import { User } from "./entity/User.js";
import { Donation } from "./entity/Donation.js";
import { DonationSafety } from "./entity/DonationSafety.js";
import { PickupRequest } from "./entity/PickupRequest.js";
import { AuditLog } from "./entity/AuditLog.js";
import { Notification } from "./entity/Notification.js";

dotenv.config();

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USERNAME || "postgres",
  password: process.env.DB_PASSWORD || "YOUR_PASSWORD",
  database: process.env.DB_NAME || "foodrescue",
  synchronize: true,
  logging: false,
  entities: [
    Organization,
    FoodCategory,
    User,
    Donation,
    DonationSafety,
    PickupRequest,
    AuditLog,
    Notification
  ]
});
