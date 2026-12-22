import { EntitySchema } from "typeorm";

export const DonationImage = new EntitySchema({
  name: "DonationImage",
  tableName: "donation_images",
  columns: {
    id: { primary: true, type: "int", generated: true },
    donation_id: { type: "int" },
    file_url: { type: "varchar" },
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    donation: {
      type: "many-to-one",
      target: "Donation",
      joinColumn: { name: "donation_id" },
      onDelete: "CASCADE"
    }
  }
});
