import { EntitySchema } from "typeorm";

export const DeliveryProof = new EntitySchema({
  name: "DeliveryProof",
  tableName: "delivery_proofs",
  columns: {
    id: { primary: true, type: "int", generated: true },
    pickup_id: { type: "int" },
    uploaded_by: { type: "int" },
    confirmed_by: { type: "int", nullable: true },
    proof_type: { type: "varchar", default: "pickup" }, // pickup or delivery
    file_url: { type: "varchar" },
    uploaded_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    pickup: {
      type: "many-to-one",
      target: "Pickup",
      joinColumn: { name: "pickup_id" },
      onDelete: "CASCADE"
    },
    uploader: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "uploaded_by" },
      onDelete: "CASCADE"
    },
    confirmer: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "confirmed_by" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
