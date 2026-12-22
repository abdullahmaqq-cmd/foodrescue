import { EntitySchema } from "typeorm";

export const Notification = new EntitySchema({
  name: "Notification",
  tableName: "notifications",
  columns: {
    id: { primary: true, type: "int", generated: true },
    user_id: { type: "int" },
    type: { type: "varchar", default: "info" },
    message: { type: "varchar" },
    is_read: { type: "boolean", default: false },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    user: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "user_id" },
      onDelete: "CASCADE"
    }
  }
});
