import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source.js";

dotenv.config();

async function seed() {
  await AppDataSource.initialize();
  const orgRepo = AppDataSource.getRepository("Organization");
  const catRepo = AppDataSource.getRepository("FoodCategory");
  const userRepo = AppDataSource.getRepository("User");
  const donationRepo = AppDataSource.getRepository("Donation");
  const safetyRepo = AppDataSource.getRepository("DonationSafety");
  const pickupRepo = AppDataSource.getRepository("PickupRequest");
  const auditRepo = AppDataSource.getRepository("AuditLog");
  const notifRepo = AppDataSource.getRepository("Notification");

  // 1. Seed FoodCategory lookup table
  const categoryNames = ["Cooked Meals", "Bakery", "Fruits & Vegetables", "Dairy", "Dry Rations"];
  const cats = {};
  for (const name of categoryNames) {
    let c = await catRepo.findOne({ where: { name } });
    if (!c) c = await catRepo.save(catRepo.create({ name }));
    cats[name] = c;
  }

  // 2. Seed Organizations
  async function ensureOrg(data) {
    let existing = await orgRepo.findOne({ where: { name: data.name } });
    if (existing) return existing;
    return await orgRepo.save(orgRepo.create(data));
  }

  const orgHQ = await ensureOrg({ name: "FoodRescue HQ", type: "admin", city: "Lahore", isVerified: true });
  const orgDonor1 = await ensureOrg({ name: "Ali Catering & Banquet", type: "donor", city: "Lahore", address: "Gulberg III, Lahore", latitude: 31.5204, longitude: 74.3587, isVerified: true, completedCount: 4 });
  const orgDonor2 = await ensureOrg({ name: "Green Oven Bakery", type: "donor", city: "Islamabad", address: "F-10 Markaz, Islamabad", latitude: 33.6844, longitude: 73.0479, isVerified: true, completedCount: 3 });
  const orgNgo1 = await ensureOrg({ name: "Al-Khidmat Food Drive", type: "ngo", city: "Lahore", latitude: 31.5497, longitude: 74.3436, capacityKg: 250, isVerified: true, completedCount: 5 });
  const orgNgo2 = await ensureOrg({ name: "Hope Welfare Foundation", type: "ngo", city: "Karachi", latitude: 24.8607, longitude: 67.0011, capacityKg: 300, isVerified: true, completedCount: 3 });
  const orgNgo3 = await ensureOrg({ name: "Edhi Meal Network", type: "ngo", city: "Islamabad", latitude: 33.6938, longitude: 73.0652, capacityKg: 200, isVerified: true, completedCount: 2 });
  const orgVol1 = await ensureOrg({ name: "City Volunteer Fleet", type: "volunteer", city: "Lahore", latitude: 31.515, longitude: 74.35, isVerified: true });
  const orgVol2 = await ensureOrg({ name: "Islamabad Relief Drivers", type: "volunteer", city: "Islamabad", latitude: 33.68, longitude: 73.05, isVerified: true });
  const orgShelter = await ensureOrg({ name: "Model Town Community Shelter", type: "beneficiary", city: "Lahore", isVerified: true });

  // 3. Seed Users linked to Organizations via FK
  const passwordHash = await bcrypt.hash("123456", 10);
  async function ensureUser(data) {
    let existing = await userRepo.findOne({ where: { email: data.email } });
    if (existing) return existing;
    return await userRepo.save(userRepo.create({ ...data, passwordHash }));
  }

  const admin = await ensureUser({ name: "Admin User", email: "admin@foodrescue.local", role: "admin", organizationId: orgHQ.id, isVerified: true });
  const donor1 = await ensureUser({ name: "Ali Raza", email: "ali.donor@foodrescue.local", role: "donor", organizationId: orgDonor1.id, isVerified: true });
  const donor2 = await ensureUser({ name: "Sara Khan", email: "sara.donor@foodrescue.local", role: "donor", organizationId: orgDonor2.id, isVerified: true });
  const ngo1 = await ensureUser({ name: "Ayesha Malik", email: "ayesha.ngo@foodrescue.local", role: "ngo", organizationId: orgNgo1.id, isVerified: true });
  await ensureUser({ name: "Bilal Ahmed", email: "bilal.ngo@foodrescue.local", role: "ngo", organizationId: orgNgo2.id, isVerified: true });
  const ngo3 = await ensureUser({ name: "Hina Tariq", email: "hina.ngo@foodrescue.local", role: "ngo", organizationId: orgNgo3.id, isVerified: true });
  const vol1 = await ensureUser({ name: "Usman Driver", email: "usman.vol@foodrescue.local", role: "volunteer", organizationId: orgVol1.id, isVerified: true });
  const vol2 = await ensureUser({ name: "Zainab Rider", email: "zainab.vol@foodrescue.local", role: "volunteer", organizationId: orgVol2.id, isVerified: true });
  await ensureUser({ name: "Model Town Shelter", email: "shelter@foodrescue.local", role: "beneficiary", organizationId: orgShelter.id, isVerified: true });

  // 4. Seed Donations + 1:1 DonationSafety
  const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

  async function addDonation(dData, safetyData) {
    const saved = await donationRepo.save(donationRepo.create(dData));
    await safetyRepo.save(safetyRepo.create({ donationId: saved.id, ...safetyData }));
    return saved;
  }

  const d1 = await addDonation(
    { donorId: donor1.id, categoryId: cats["Cooked Meals"].id, title: "Fresh Biryani Trays (Wedding Surplus)", quantityKg: 45, remainingKg: 20, mealEquivalent: 113, pickupDeadline: hoursFromNow(5), status: "Partially Reserved", isSafe: true },
    { allergens: "Dairy, Spices", handlingInstructions: "Keep hot and covered", storageTemp: "60C" }
  );

  await addDonation(
    { donorId: donor2.id, categoryId: cats["Bakery"].id, title: "Assorted Bakery Bread & Buns", quantityKg: 30, remainingKg: 30, mealEquivalent: 75, pickupDeadline: hoursFromNow(8), status: "Available", isSafe: true },
    { allergens: "Gluten", handlingInstructions: "Keep dry", storageTemp: "Room temp" }
  );

  const d3 = await addDonation(
    { donorId: donor1.id, categoryId: cats["Fruits & Vegetables"].id, title: "Seasonal Fruit Crates", quantityKg: 60, remainingKg: 0, mealEquivalent: 150, pickupDeadline: hoursFromNow(24), status: "Completed", isSafe: true },
    { allergens: "None", handlingInstructions: "Store in cool area", storageTemp: "10C" }
  );

  const d4 = await addDonation(
    { donorId: donor2.id, categoryId: cats["Dry Rations"].id, title: "Packaged Dry Rations (Rice & Lentils)", quantityKg: 100, remainingKg: 0, mealEquivalent: 250, pickupDeadline: hoursFromNow(48), status: "Completed", isSafe: true },
    { allergens: "None", handlingInstructions: "Dry storage", storageTemp: "Room temp" }
  );

  await addDonation(
    { donorId: donor1.id, categoryId: cats["Dairy"].id, title: "Fresh Yogurt & Milk Packs", quantityKg: 25, remainingKg: 25, mealEquivalent: 63, pickupDeadline: hoursFromNow(4), status: "Available", isSafe: true },
    { allergens: "Dairy", handlingInstructions: "Refrigerate immediately", storageTemp: "4C" }
  );

  // 5. Seed PickupRequests (no redundant strings!)
  await pickupRepo.save(pickupRepo.create({
    donationId: d3.id, ngoId: ngo1.id, beneficiaryCenterId: orgShelter.id, volunteerId: vol1.id,
    requestedKg: 60, status: "Completed", pickupWindowStart: "Yesterday 14:00", pickupWindowEnd: "Yesterday 16:00", acknowledgmentCode: "FR-ACK-301"
  }));

  await pickupRepo.save(pickupRepo.create({
    donationId: d4.id, ngoId: ngo3.id, volunteerId: vol2.id,
    requestedKg: 100, status: "Completed", pickupWindowStart: "Yesterday 10:00", pickupWindowEnd: "Yesterday 12:00", acknowledgmentCode: "FR-ACK-302"
  }));

  await pickupRepo.save(pickupRepo.create({
    donationId: d1.id, ngoId: ngo1.id, volunteerId: vol1.id,
    requestedKg: 25, status: "Assigned", pickupWindowStart: "Today 16:00", pickupWindowEnd: "Today 18:00"
  }));

  // 6. Seed AuditLog & Notification
  await auditRepo.save(auditRepo.create({
    entityType: "PickupRequest", entityId: d3.id, action: "Status changed",
    fromStatus: "Delivered", toStatus: "Completed", actorId: admin.id,
    note: "Verified delivery of 60 kg seasonal fruits"
  }));

  await notifRepo.save(notifRepo.create({
    userId: ngo1.id, title: "Urgent Donation Nearby",
    message: "Fresh Yogurt & Milk Packs (25 kg) expires in 4 hours in Lahore.",
    type: "donation", isRead: false
  }));

  console.log("Normalized 3NF mock data seeded successfully!");
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
