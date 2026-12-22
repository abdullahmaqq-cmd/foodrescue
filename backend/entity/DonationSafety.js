import { EntitySchema } from "typeorm";

export const DonationSafety = new EntitySchema({
  name: "DonationSafety",
  tableName: "donation_safety",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donationId: { type: "int", unique: true },
    allergens: { type: "varchar", default: "None" },
    handlingInstructions: { type: "varchar", default: "Keep covered and cool" },
    storageTemp: { type: "varchar", nullable: true }
  },
  relations: {
    donation: {
      type: "one-to-one",
      target: "Donation",
      joinColumn: { name: "donationId" },
      onDelete: "CASCADE"
    }
  }
});
