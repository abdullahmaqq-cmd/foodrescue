import { EntitySchema } from "typeorm";

export const Allocation = new EntitySchema({
  name: "Allocation",
  tableName: "allocations",
  columns: {
    id: { primary: true, type: "int", generated: true },
    request_id: { type: "int" },
    allocated_quantity: { type: "float" },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    request: {
      type: "many-to-one",
      target: "DonationRequest",
      joinColumn: { name: "request_id" },
      onDelete: "CASCADE"
    }
  }
});
