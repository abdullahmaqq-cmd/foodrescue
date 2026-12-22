import { EntitySchema } from "typeorm";

export const Donation = new EntitySchema({
  name: "Donation",
  tableName: "donations",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    donorId: {
      type: "int"
    },
    donorName: {
      type: "varchar",
      nullable: true
    },
    title: {
      type: "varchar"
    },
    foodType: {
      type: "varchar",
      default: "Cooked Meals"
    },
    quantityKg: {
      type: "float"
    },
    remainingKg: {
      type: "float"
    },
    mealEquivalent: {
      type: "int",
      default: 0
    },
    preparationTime: {
      type: "varchar",
      nullable: true
    },
    pickupDeadline: {
      type: "timestamp"
    },
    allergens: {
      type: "varchar",
      nullable: true
    },
    handlingInstructions: {
      type: "varchar",
      nullable: true
    },
    city: {
      type: "varchar",
      default: "Lahore"
    },
    pickupAddress: {
      type: "varchar",
      nullable: true
    },
    latitude: {
      type: "float",
      default: 31.5204
    },
    longitude: {
      type: "float",
      default: 74.3587
    },
    photoUrl: {
      type: "varchar",
      nullable: true
    },
    status: {
      type: "varchar",
      default: "Available"
    },
    isSafe: {
      type: "boolean",
      default: true
    },
    createdAt: {
      type: "timestamp",
      createDate: true
    }
  }
});
