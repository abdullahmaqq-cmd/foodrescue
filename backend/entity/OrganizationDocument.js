import { EntitySchema } from "typeorm";

export const OrganizationDocument = new EntitySchema({
  name: "OrganizationDocument",
  tableName: "organization_documents",
  columns: {
    id: { primary: true, type: "int", generated: true },
    organization_id: { type: "int" },
    doc_type: { type: "varchar" }, // registration_certificate, license, etc.
    file_url: { type: "varchar" },
    status: { type: "varchar", default: "pending" }, // pending, approved, rejected
    created_at: { type: "timestamp", createDate: true },
    updated_at: { type: "timestamp", updateDate: true }
  },
  relations: {
    organization: {
      type: "many-to-one",
      target: "Organization",
      joinColumn: { name: "organization_id" },
      onDelete: "CASCADE"
    }
  }
});
