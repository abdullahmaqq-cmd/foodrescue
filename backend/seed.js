import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source.js";

dotenv.config();

async function seed() {
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository("User");
  const orgRepo = AppDataSource.getRepository("Organization");
  const docRepo = AppDataSource.getRepository("OrganizationDocument");
  const donationRepo = AppDataSource.getRepository("Donation");
  const reqRepo = AppDataSource.getRepository("DonationRequest");
  const allocRepo = AppDataSource.getRepository("Allocation");
  const volRepo = AppDataSource.getRepository("Volunteer");
  const benRepo = AppDataSource.getRepository("Beneficiary");
  const pickupRepo = AppDataSource.getRepository("Pickup");
  const notifRepo = AppDataSource.getRepository("Notification");
  const auditRepo = AppDataSource.getRepository("AuditLog");

  const password_hash = await bcrypt.hash("123456", 10);

  async function ensureUser(data) {
    let existing = await userRepo.findOne({ where: { email: data.email } });
    if (existing) return existing;
    return await userRepo.save(userRepo.create({ ...data, password_hash, is_active: true }));
  }

  // 1. Users (all 5 roles, matching Group 9 members & demo accounts)
  const admin = await ensureUser({ name: "Muneeb Admin", email: "admin@foodrescue.local", role: "admin", phone: "0300-1111111" });
  const donor1 = await ensureUser({ name: "Ali Raza", email: "ali.donor@foodrescue.local", role: "donor", phone: "0300-2222222" });
  const donor2 = await ensureUser({ name: "Sara Khan", email: "sara.donor@foodrescue.local", role: "donor", phone: "0300-3333333" });
  const ngo1 = await ensureUser({ name: "Ayesha Malik", email: "ayesha.ngo@foodrescue.local", role: "ngo", phone: "0300-4444444" });
  const ngo2 = await ensureUser({ name: "Bilal Ahmed", email: "bilal.ngo@foodrescue.local", role: "ngo", phone: "0300-5555555" });
  const ngo3 = await ensureUser({ name: "Hina Tariq", email: "hina.ngo@foodrescue.local", role: "ngo", phone: "0300-6666666" });
  const volUser1 = await ensureUser({ name: "Usman Driver", email: "usman.vol@foodrescue.local", role: "volunteer", phone: "0300-7777777" });
  const volUser2 = await ensureUser({ name: "Zainab Rider", email: "zainab.vol@foodrescue.local", role: "volunteer", phone: "0300-8888888" });
  const benUser = await ensureUser({ name: "Model Town Shelter", email: "shelter@foodrescue.local", role: "beneficiary", phone: "0300-9999999" });

  // 2. Organizations
  async function ensureOrg(data) {
    let existing = await orgRepo.findOne({ where: { name: data.name } });
    if (existing) return existing;
    return await orgRepo.save(orgRepo.create(data));
  }

  const orgDonor1 = await ensureOrg({ owner_user_id: donor1.id, reviewed_by: admin.id, name: "Ali Catering & Banquet", org_type: "donor", verification_status: "approved", address: "Gulberg III, Lahore", city: "Lahore", latitude: 31.5102, longitude: 74.3441 });
  const orgDonor2 = await ensureOrg({ owner_user_id: donor2.id, reviewed_by: admin.id, name: "Green Oven Bakery", org_type: "donor", verification_status: "approved", address: "F-10 Markaz, Islamabad", city: "Islamabad", latitude: 33.6930, longitude: 73.0120 });
  const orgNgo1 = await ensureOrg({ owner_user_id: ngo1.id, reviewed_by: admin.id, name: "Al-Khidmat Food Drive", org_type: "ngo", verification_status: "approved", address: "Garden Town, Lahore", city: "Lahore", latitude: 31.5005, longitude: 74.3230, capacity_kg: 250 });
  const orgNgo2 = await ensureOrg({ owner_user_id: ngo2.id, reviewed_by: admin.id, name: "Hope Welfare Foundation", org_type: "ngo", verification_status: "approved", address: "Clifton, Karachi", city: "Karachi", latitude: 24.8138, longitude: 67.0299, capacity_kg: 300 });
  const orgNgo3 = await ensureOrg({ owner_user_id: ngo3.id, reviewed_by: admin.id, name: "Edhi Meal Network", org_type: "ngo", verification_status: "approved", address: "G-9 Markaz, Islamabad", city: "Islamabad", latitude: 33.6884, longitude: 73.0309, capacity_kg: 200 });

  // 3. Organization Documents
  await docRepo.save(docRepo.create({ organization_id: orgNgo1.id, doc_type: "registration_certificate", file_url: "/uploads/sample-cert.pdf", status: "approved" }));

  // 4. Volunteers & Beneficiaries
  const vol1 = await volRepo.save(volRepo.create({ user_id: volUser1.id, vehicle_type: "Van", is_available: true, base_latitude: 31.515, base_longitude: 74.35 }));
  const vol2 = await volRepo.save(volRepo.create({ user_id: volUser2.id, vehicle_type: "Car", is_available: true, base_latitude: 33.68, base_longitude: 73.05 }));
  const ben1 = await benRepo.save(benRepo.create({ user_id: benUser.id, name: "Model Town Community Shelter", contact_person: "Imran", address: "Block K, Model Town, Lahore", city: "Lahore", latitude: 31.4834, longitude: 74.3152 }));

  const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

  // 5. Donations
  const d1 = await donationRepo.save(donationRepo.create({
    donor_org_id: orgDonor1.id, created_by: donor1.id,
    food_name: "Fresh Biryani Trays (Wedding Surplus)", category: "Cooked Meals",
    total_quantity: 45, remaining_quantity: 20, unit: "kg",
    prepared_at: hoursFromNow(-2), pickup_deadline: hoursFromNow(5), expires_at: hoursFromNow(10),
    allergens: "Dairy, Spices", handling_instructions: "Keep hot and covered",
    pickup_address: "Gulberg III, Lahore", city: "Lahore", latitude: 31.5102, longitude: 74.3441, status: "available"
  }));

  await donationRepo.save(donationRepo.create({
    donor_org_id: orgDonor2.id, created_by: donor2.id,
    food_name: "Assorted Bakery Bread & Buns", category: "Bakery",
    total_quantity: 30, remaining_quantity: 30, unit: "kg",
    prepared_at: hoursFromNow(-1), pickup_deadline: hoursFromNow(8), expires_at: hoursFromNow(24),
    allergens: "Gluten", handling_instructions: "Keep dry",
    pickup_address: "F-10 Markaz, Islamabad", city: "Islamabad", latitude: 33.6930, longitude: 73.0120, status: "available"
  }));

  const d3 = await donationRepo.save(donationRepo.create({
    donor_org_id: orgDonor1.id, created_by: donor1.id,
    food_name: "Seasonal Fruit Crates", category: "Fruits & Vegetables",
    total_quantity: 60, remaining_quantity: 0, unit: "kg",
    prepared_at: hoursFromNow(-10), pickup_deadline: hoursFromNow(24), expires_at: hoursFromNow(72),
    allergens: "None", handling_instructions: "Store in cool area",
    pickup_address: "Johar Town, Lahore", city: "Lahore", latitude: 31.4697, longitude: 74.2728, status: "closed"
  }));

  const d4 = await donationRepo.save(donationRepo.create({
    donor_org_id: orgDonor2.id, created_by: donor2.id,
    food_name: "Packaged Dry Rations (Rice & Lentils)", category: "Dry Rations",
    total_quantity: 100, remaining_quantity: 0, unit: "kg",
    prepared_at: hoursFromNow(-12), pickup_deadline: hoursFromNow(48), expires_at: hoursFromNow(720),
    allergens: "None", handling_instructions: "Dry storage",
    pickup_address: "G-9 Markaz, Islamabad", city: "Islamabad", latitude: 33.6884, longitude: 73.0309, status: "closed"
  }));

  await donationRepo.save(donationRepo.create({
    donor_org_id: orgDonor1.id, created_by: donor1.id,
    food_name: "Fresh Yogurt & Milk Packs", category: "Dairy",
    total_quantity: 25, remaining_quantity: 25, unit: "kg",
    prepared_at: hoursFromNow(-1), pickup_deadline: hoursFromNow(4), expires_at: hoursFromNow(12),
    allergens: "Dairy", handling_instructions: "Refrigerate immediately",
    pickup_address: "DHA Phase 5, Lahore", city: "Lahore", latitude: 31.4622, longitude: 74.4055, status: "available"
  }));

  // 6. Donation Requests -> Allocations -> Pickups
  const req1 = await reqRepo.save(reqRepo.create({ donation_id: d3.id, ngo_org_id: orgNgo1.id, decided_by: donor1.id, requested_quantity: 60, status: "approved", decided_at: hoursFromNow(-8) }));
  const alloc1 = await allocRepo.save(allocRepo.create({ request_id: req1.id, allocated_quantity: 60 }));
  await pickupRepo.save(pickupRepo.create({
    allocation_id: alloc1.id, volunteer_id: vol1.id, beneficiary_id: ben1.id,
    scheduled_start: hoursFromNow(-7), scheduled_end: hoursFromNow(-5),
    status: "Completed", collected_at: hoursFromNow(-6), delivered_at: hoursFromNow(-5), completed_at: hoursFromNow(-5),
    acknowledgment_code: "FR-ACK-301"
  }));

  const req2 = await reqRepo.save(reqRepo.create({ donation_id: d4.id, ngo_org_id: orgNgo3.id, decided_by: donor2.id, requested_quantity: 100, status: "approved", decided_at: hoursFromNow(-10) }));
  const alloc2 = await allocRepo.save(allocRepo.create({ request_id: req2.id, allocated_quantity: 100 }));
  await pickupRepo.save(pickupRepo.create({
    allocation_id: alloc2.id, volunteer_id: vol2.id, beneficiary_id: ben1.id,
    scheduled_start: hoursFromNow(-9), scheduled_end: hoursFromNow(-7),
    status: "Completed", collected_at: hoursFromNow(-8), delivered_at: hoursFromNow(-7), completed_at: hoursFromNow(-7),
    acknowledgment_code: "FR-ACK-302"
  }));

  const req3 = await reqRepo.save(reqRepo.create({ donation_id: d1.id, ngo_org_id: orgNgo1.id, decided_by: donor1.id, requested_quantity: 25, status: "approved", decided_at: hoursFromNow(-1) }));
  const alloc3 = await allocRepo.save(allocRepo.create({ request_id: req3.id, allocated_quantity: 25 }));
  await pickupRepo.save(pickupRepo.create({
    allocation_id: alloc3.id, volunteer_id: vol1.id, beneficiary_id: ben1.id,
    scheduled_start: hoursFromNow(1), scheduled_end: hoursFromNow(3), status: "Assigned"
  }));

  // 7. Notifications & Audit Logs
  await notifRepo.save(notifRepo.create({
    user_id: ngo1.id, type: "urgent_expiry",
    message: "Fresh Yogurt & Milk Packs (25 kg) expires in 4 hours in DHA Phase 5, Lahore.", is_read: false
  }));
  await auditRepo.save(auditRepo.create({
    actor_id: admin.id, entity_type: "pickup", entity_id: 1,
    old_value: "Delivered", new_value: "Completed"
  }));

  console.log("13-table FoodRescue ERD seeded successfully!");
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
