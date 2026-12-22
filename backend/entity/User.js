import { EntitySchema } from "typeorm";

export const User = new EntitySchema({
  name: "User",
  tableName: "users",
  columns: {
    id: { primary: true, type: "int", generated: true },
    name: { type: "varchar" },
    email: { type: "varchar", unique: true },
    password_hash: { type: "varchar" },
    role: { type: "varchar", default: "donor" }, // donor, ngo, volunteer, beneficiary, admin
    phone: { type: "varchar", nullable: true },
    is_active: { type: "boolean", default: true },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  }
});
