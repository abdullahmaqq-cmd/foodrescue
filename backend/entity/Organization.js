import { EntitySchema } from "typeorm";

export const Organization = new EntitySchema({
  name: "Organization",
  tableName: "organizations",
  columns: {
    id: { primary: true, type: "int", generated: true },
    owner_user_id: { type: "int" },
    reviewed_by: { type: "int", nullable: true },
    name: { type: "varchar" },
    org_type: { type: "varchar", default: "donor" }, // donor or ngo
    verification_status: { type: "varchar", default: "pending" }, // pending, approved, rejected, correction_requested
    address: { type: "text", nullable: true },
    city: { type: "varchar", default: "Lahore" },
    latitude: { type: "float", default: 31.5204 },
    longitude: { type: "float", default: 74.3587 },
    capacity_kg: { type: "float", default: 100 },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    owner: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "owner_user_id" },
      onDelete: "CASCADE"
    },
    reviewer: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "reviewed_by" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
