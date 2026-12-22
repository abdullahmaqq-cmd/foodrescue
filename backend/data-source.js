import "reflect-metadata";
import dotenv from "dotenv";
import path from "path";
import { DataSource } from "typeorm";
import { User } from "./entity/User.js";
import { Organization } from "./entity/Organization.js";
import { OrganizationDocument } from "./entity/OrganizationDocument.js";
import { Donation } from "./entity/Donation.js";
import { DonationImage } from "./entity/DonationImage.js";
import { DonationRequest } from "./entity/DonationRequest.js";
import { Allocation } from "./entity/Allocation.js";
import { Volunteer } from "./entity/Volunteer.js";
import { Beneficiary } from "./entity/Beneficiary.js";
import { Pickup } from "./entity/Pickup.js";
import { DeliveryProof } from "./entity/DeliveryProof.js";
import { Notification } from "./entity/Notification.js";
import { AuditLog } from "./entity/AuditLog.js";

dotenv.config();
dotenv.config({ path: path.resolve("../.env.local") });

// Exact 13-table ERD in parent-to-child order
const entities = [
  User,
  Organization,
  OrganizationDocument,
  Donation,
  DonationImage,
  DonationRequest,
  Allocation,
  Volunteer,
  Beneficiary,
  Pickup,
  DeliveryProof,
  Notification,
  AuditLog
];

const dbConfig = process.env.DATABASE_URL
  ? {
      type: "postgres",
      url: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      synchronize: true,
      logging: false,
      entities
    }
  : {
      type: "postgres",
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || "postgres",
      password: process.env.DB_PASSWORD || "YOUR_PASSWORD",
      database: process.env.DB_NAME || "foodrescue",
      synchronize: true,
      logging: false,
      entities
    };

export const AppDataSource = new DataSource(dbConfig);
