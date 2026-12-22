import { EntitySchema } from "typeorm";

export const DonationRequest = new EntitySchema({
  name: "DonationRequest",
  tableName: "donation_requests",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donation_id: { type: "int" },
    ngo_org_id: { type: "int" },
    decided_by: { type: "int", nullable: true },
    requested_quantity: { type: "float" },
    status: { type: "varchar", default: "pending" }, // pending, approved, rejected, cancelled
    decided_at: { type: "timestamp", nullable: true },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    donation: {
      type: "many-to-one",
      target: "Donation",
      joinColumn: { name: "donation_id" },
      onDelete: "CASCADE"
    },
    ngo_org: {
      type: "many-to-one",
      target: "Organization",
      joinColumn: { name: "ngo_org_id" },
      onDelete: "CASCADE"
    },
    decider: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "decided_by" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
