import { EntitySchema } from "typeorm";

export const PickupRequest = new EntitySchema({
  name: "PickupRequest",
  tableName: "pickup_requests",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    donationId: {
      type: "int"
    },
    donationTitle: {
      type: "varchar",
      nullable: true
    },
    ngoId: {
      type: "int"
    },
    ngoName: {
      type: "varchar",
      nullable: true
    },
    beneficiaryCenterId: {
      type: "int",
      nullable: true
    },
    beneficiaryCenterName: {
      type: "varchar",
      nullable: true
    },
    volunteerId: {
      type: "int",
      nullable: true
    },
    volunteerName: {
      type: "varchar",
      nullable: true
    },
    requestedKg: {
      type: "float"
    },
    status: {
      type: "varchar",
      default: "Requested"
    },
    pickupWindowStart: {
      type: "varchar",
      nullable: true
    },
    pickupWindowEnd: {
      type: "varchar",
      nullable: true
    },
    pickupProofUrl: {
      type: "varchar",
      nullable: true
    },
    deliveryProofUrl: {
      type: "varchar",
      nullable: true
    },
    cancelReason: {
      type: "varchar",
      nullable: true
    },
    acknowledgmentCode: {
      type: "varchar",
      nullable: true
    },
    createdAt: {
      type: "timestamp",
      createDate: true
    },
    updatedAt: {
      type: "timestamp",
      updateDate: true
    }
  }
});
