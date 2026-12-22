import { EntitySchema } from "typeorm";

export const Donation = new EntitySchema({
  name: "Donation",
  tableName: "donations",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donorId: { type: "int" },
    categoryId: { type: "int", nullable: true },
    title: { type: "varchar" },
    quantityKg: { type: "float" },
    remainingKg: { type: "float" },
    mealEquivalent: { type: "int", default: 0 },
    preparationTime: { type: "varchar", nullable: true },
    pickupDeadline: { type: "timestamp" },
    photoUrl: { type: "varchar", nullable: true },
    status: { type: "varchar", default: "Available" },
    isSafe: { type: "boolean", default: true },
    createdAt: { type: "timestamp", createDate: true }
  },
  relations: {
    donor: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "donorId" },
      onDelete: "CASCADE"
    },
    category: {
      type: "many-to-one",
      target: "FoodCategory",
      joinColumn: { name: "categoryId" },
      nullable: true,
      onDelete: "SET NULL"
    },
    safety: {
      type: "one-to-one",
      target: "DonationSafety",
      inverseSide: "donation"
    }
  }
});
