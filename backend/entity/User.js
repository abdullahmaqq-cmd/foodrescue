import { EntitySchema } from "typeorm";

export const User = new EntitySchema({
  name: "User",
  tableName: "users",
  columns: {
    id: { primary: true, type: "int", generated: true },
    name: { type: "varchar" },
    email: { type: "varchar", unique: true },
    passwordHash: { type: "varchar" },
    role: { type: "varchar", default: "donor" },
    phone: { type: "varchar", nullable: true },
    organizationId: { type: "int", nullable: true },
    isVerified: { type: "boolean", default: false },
    createdAt: { type: "timestamp", createDate: true }
  },
  relations: {
    organization: {
      type: "many-to-one",
      target: "Organization",
      joinColumn: { name: "organizationId" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
