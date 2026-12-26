import { EntitySchema } from "typeorm";

export const Pickup = new EntitySchema({
  name: "Pickup",
  tableName: "pickups",
  columns: {
    id: { primary: true, type: "int", generated: true },
    allocation_id: { type: "int", unique: true },
    volunteer_id: { type: "int", nullable: true },
    beneficiary_id: { type: "int", nullable: true },
    scheduled_start: { type: "timestamp", nullable: true },
    scheduled_end: { type: "timestamp", nullable: true },
    status: { type: "varchar", default: "Requested" }, // Requested, Accepted, Assigned, Collected, Delivered, Completed, Cancelled, Failed
    volunteer_request_status: { type: "varchar", nullable: true }, // pending, approved, rejected
    donor_status: { type: "varchar", nullable: true }, // handed_over
    volunteer_status: { type: "varchar", nullable: true }, // picked_up, delivered
    beneficiary_status: { type: "varchar", nullable: true }, // received
    cancel_reason: { type: "varchar", nullable: true },
    failed_reason: { type: "varchar", nullable: true },
    collected_at: { type: "timestamp", nullable: true },
    delivered_at: { type: "timestamp", nullable: true },
    completed_at: { type: "timestamp", nullable: true },
    acknowledgment_code: { type: "varchar", nullable: true },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    allocation: {
      type: "one-to-one",
      target: "Allocation",
      joinColumn: { name: "allocation_id" },
      onDelete: "CASCADE"
    },
    volunteer: {
      type: "many-to-one",
      target: "Volunteer",
      joinColumn: { name: "volunteer_id" },
      nullable: true,
      onDelete: "SET NULL"
    },
    beneficiary: {
      type: "many-to-one",
      target: "Beneficiary",
      joinColumn: { name: "beneficiary_id" },
      nullable: true,
      onDelete: "SET NULL"
    },
    proofs: {
      type: "one-to-many",
      target: "DeliveryProof",
      inverseSide: "pickup"
    }
  }
});
