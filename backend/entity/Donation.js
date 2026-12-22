import { EntitySchema } from "typeorm";

export const Donation = new EntitySchema({
  name: "Donation",
  tableName: "donations",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donor_org_id: { type: "int" },
    created_by: { type: "int" },
    food_name: { type: "varchar" },
    category: { type: "varchar", default: "Cooked Meals" },
    total_quantity: { type: "float" },
    remaining_quantity: { type: "float" },
    unit: { type: "varchar", default: "kg" },
    prepared_at: { type: "timestamp", nullable: true },
    pickup_deadline: { type: "timestamp" },
    expires_at: { type: "timestamp", nullable: true },
    allergens: { type: "varchar", default: "None" },
    handling_instructions: { type: "varchar", default: "Keep covered and cool" },
    pickup_address: { type: "text", nullable: true },
    city: { type: "varchar", default: "Lahore" },
    latitude: { type: "float", default: 31.5204 },
    longitude: { type: "float", default: 74.3587 },
    status: { type: "varchar", default: "available" }, // available, closed, expired, unsafe
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    donor_org: {
      type: "many-to-one",
      target: "Organization",
      joinColumn: { name: "donor_org_id" },
      onDelete: "CASCADE"
    },
    creator: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "created_by" },
      onDelete: "CASCADE"
    },
    images: {
      type: "one-to-many",
      target: "DonationImage",
      inverseSide: "donation"
    }
  }
});
