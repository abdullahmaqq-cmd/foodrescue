import { EntitySchema } from "typeorm";

export const Organization = new EntitySchema({
  name: "Organization",
  tableName: "organizations",
  columns: {
    id: { primary: true, type: "int", generated: true },
    name: { type: "varchar" },
    type: { type: "varchar", default: "donor" }, // donor, ngo, beneficiary, volunteer_fleet
    city: { type: "varchar", default: "Lahore" },
    address: { type: "varchar", nullable: true },
    latitude: { type: "float", default: 31.5204 },
    longitude: { type: "float", default: 74.3587 },
    capacityKg: { type: "float", default: 100 },
    isVerified: { type: "boolean", default: false },
    completedCount: { type: "int", default: 0 },
    cancelledCount: { type: "int", default: 0 },
    createdAt: { type: "timestamp", createDate: true }
  }
});
