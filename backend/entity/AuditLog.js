import { EntitySchema } from "typeorm";

export const AuditLog = new EntitySchema({
  name: "AuditLog",
  tableName: "audit_logs",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    entityType: {
      type: "varchar"
    },
    entityId: {
      type: "int"
    },
    action: {
      type: "varchar"
    },
    fromStatus: {
      type: "varchar",
      nullable: true
    },
    toStatus: {
      type: "varchar",
      nullable: true
    },
    actorId: {
      type: "int",
      nullable: true
    },
    actorName: {
      type: "varchar",
      nullable: true
    },
    note: {
      type: "varchar",
      nullable: true
    },
    createdAt: {
      type: "timestamp",
      createDate: true
    }
  }
});
