import { EntitySchema } from "typeorm";

export const Volunteer = new EntitySchema({
  name: "Volunteer",
  tableName: "volunteers",
  columns: {
    id: { primary: true, type: "int", generated: true },
    user_id: { type: "int", unique: true },
    vehicle_type: { type: "varchar", default: "Bike" }, // Bike, Car, Van
    is_available: { type: "boolean", default: true },
    base_latitude: { type: "float", nullable: true },
    base_longitude: { type: "float", nullable: true },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    user: {
      type: "one-to-one",
      target: "User",
      joinColumn: { name: "user_id" },
      onDelete: "CASCADE"
    }
  }
});
