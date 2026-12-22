import { EntitySchema } from "typeorm";

export const AuditLog = new EntitySchema({
  name: "AuditLog",
  tableName: "audit_logs",
  columns: {
    id: { primary: true, type: "int", generated: true },
    actor_id: { type: "int", nullable: true },
    entity_type: { type: "varchar" },
    entity_id: { type: "int" },
    old_value: { type: "varchar", nullable: true },
    new_value: { type: "varchar", nullable: true },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    actor: {
      type: "many-to-one",
      target: "User",
      joinColumn: { name: "actor_id" },
      nullable: true,
      onDelete: "SET NULL"
    }
  }
});
