import { EntitySchema } from "typeorm";

export const Beneficiary = new EntitySchema({
  name: "Beneficiary",
  tableName: "beneficiaries",
  columns: {
    id: { primary: true, type: "int", generated: true },
    user_id: { type: "int", unique: true, nullable: true },
    name: { type: "varchar" },
    contact_person: { type: "varchar", nullable: true },
    address: { type: "text", nullable: true },
    city: { type: "varchar", default: "Lahore" },
    latitude: { type: "float", default: 31.5204 },
    longitude: { type: "float", default: 74.3587 },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    user: {
      type: "one-to-one",
      target: "User",
      joinColumn: { name: "user_id" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
