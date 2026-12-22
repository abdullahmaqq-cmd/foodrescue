import { EntitySchema } from "typeorm";

export const FoodCategory = new EntitySchema({
  name: "FoodCategory",
  tableName: "food_categories",
  columns: {
    id: { primary: true, type: "int", generated: true },
    name: { type: "varchar", unique: true }
  }
});
