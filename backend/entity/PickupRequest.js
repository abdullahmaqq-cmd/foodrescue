import { EntitySchema } from "typeorm";

export const PickupRequest = new EntitySchema({
  name: "PickupRequest",
  tableName: "pickup_requests",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donationId: { type: "int" },
    ngoId: { type: "int" },
    beneficiaryCenterId: { type: "int", nullable: true },
    volunteerId: { type: "int", nullable: true },
    requestedKg: { type: "float" },
    status: { type: "varchar", default: "Requested" },
    pickupWindowStart: { type: "varchar", nullable: true },
    pickupWindowEnd: { type: "varchar", nullable: true },
    pickupProofUrl: { type: "varchar", nullable: true },
    deliveryProofUrl: { type: "varchar", nullable: true },
    cancelReason: { type: "varchar", nullable: true },
    acknowledgmentCode: { type: "varchar", nullable: true },
    createdAt: { type: "timestamp", createDate: true },
    updatedAt: { type: "timestamp", updateDate: true }
  },
  relations: {
    donation: {
      type: "many-to-one",
      target: "Donation",
      joinColumn: { name: "donationId" },
      onDelete: "CASCADE"
    },
    ngo: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "ngoId" },
      onDelete: "CASCADE"
    },
    beneficiaryCenter: {
      type: "many-to-one",
      target: "Organization",
      joinColumn: { name: "beneficiaryCenterId" },
      nullable: true,
      onDelete: "SET NULL"
    },
    volunteer: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "volunteerId" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
