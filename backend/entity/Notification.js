import { EntitySchema } from "typeorm";

export const Notification = new EntitySchema({
  name: "Notification",
  tableName: "notifications",
  columns: {
    id: { primary: true, type: "int", generated: true },
    userId: { type: "int" },
    title: { type: "varchar" },
    message: { type: "varchar" },
    type: { type: "varchar", default: "info" },
    isRead: { type: "boolean", default: false },
    createdAt: { type: "timestamp", createDate: true }
  },
  relations: {
    user: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "userId" },
      onDelete: "CASCADE"
    }
  }
});
