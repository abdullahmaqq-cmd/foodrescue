import { EntitySchema } from "typeorm";

export const User = new EntitySchema({
  name: "User",
  tableName: "users",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    name: {
      type: "varchar"
    },
    email: {
      type: "varchar",
      unique: true
    },
    passwordHash: {
      type: "varchar"
    },
    role: {
      type: "varchar",
      default: "donor"
    },
    organizationName: {
      type: "varchar",
      nullable: true
    },
    phone: {
      type: "varchar",
      nullable: true
    },
    city: {
      type: "varchar",
      default: "Lahore"
    },
    address: {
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
    capacityKg: {
      type: "float",
      default: 100
    },
    isVerified: {
      type: "boolean",
      default: false
    },
    completedCount: {
      type: "int",
      default: 0
    },
    cancelledCount: {
      type: "int",
      default: 0
    },
    createdAt: {
      type: "timestamp",
      createDate: true
    }
  }
});
