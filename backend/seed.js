import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source.js";

dotenv.config();

async function seed() {
  await AppDataSource.initialize();
  const userRepo = AppDataSource.getRepository("User");
  const donationRepo = AppDataSource.getRepository("Donation");
  const pickupRepo = AppDataSource.getRepository("PickupRequest");
  const auditRepo = AppDataSource.getRepository("AuditLog");
  const notifRepo = AppDataSource.getRepository("Notification");

  const passwordHash = await bcrypt.hash("123456", 10);

  // Helper to get or create user by email
  async function ensureUser(data) {
    let existing = await userRepo.findOne({ where: { email: data.email } });
    if (existing) return existing;
    const u = userRepo.create({ ...data, passwordHash });
    return await userRepo.save(u);
  }

  const admin = await ensureUser({
    name: "Admin User",
    email: "admin@foodrescue.local",
    role: "admin",
    organizationName: "FoodRescue HQ",
    city: "Lahore",
    isVerified: true
  });

  const donor1 = await ensureUser({
    name: "Ali Raza",
    email: "ali.donor@foodrescue.local",
    role: "donor",
    organizationName: "Ali Catering & Banquet",
    city: "Lahore",
    latitude: 31.5204,
    longitude: 74.3587,
    isVerified: true,
    completedCount: 4
  });

  const donor2 = await ensureUser({
    name: "Sara Khan",
    email: "sara.donor@foodrescue.local",
    role: "donor",
    organizationName: "Green Oven Bakery",
    city: "Islamabad",
    latitude: 33.6844,
    longitude: 73.0479,
    isVerified: true,
    completedCount: 3
  });

  const ngo1 = await ensureUser({
    name: "Ayesha Malik",
    email: "ayesha.ngo@foodrescue.local",
    role: "ngo",
    organizationName: "Al-Khidmat Food Drive",
    city: "Lahore",
    latitude: 31.5497,
    longitude: 74.3436,
    capacityKg: 250,
    isVerified: true,
    completedCount: 5
  });

  const ngo2 = await ensureUser({
    name: "Bilal Ahmed",
    email: "bilal.ngo@foodrescue.local",
    role: "ngo",
    organizationName: "Hope Welfare Foundation",
    city: "Karachi",
    latitude: 24.8607,
    longitude: 67.0011,
    capacityKg: 300,
    isVerified: true,
    completedCount: 3
  });

  const ngo3 = await ensureUser({
    name: "Hina Tariq",
    email: "hina.ngo@foodrescue.local",
    role: "ngo",
    organizationName: "Edhi Meal Network",
    city: "Islamabad",
    latitude: 33.6938,
    longitude: 73.0652,
    capacityKg: 200,
    isVerified: true,
    completedCount: 2
  });

  const vol1 = await ensureUser({
    name: "Usman Driver",
    email: "usman.vol@foodrescue.local",
    role: "volunteer",
    organizationName: "City Volunteer Fleet",
    city: "Lahore",
    latitude: 31.515,
    longitude: 74.35,
    isVerified: true
  });

  const vol2 = await ensureUser({
    name: "Zainab Rider",
    email: "zainab.vol@foodrescue.local",
    role: "volunteer",
    organizationName: "Islamabad Relief Drivers",
    city: "Islamabad",
    latitude: 33.68,
    longitude: 73.05,
    isVerified: true
  });

  await ensureUser({
    name: "Model Town Shelter",
    email: "shelter@foodrescue.local",
    role: "beneficiary",
    organizationName: "Model Town Community Shelter",
    city: "Lahore",
    isVerified: true
  });

  const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

  const d1 = await donationRepo.save(donationRepo.create({
    donorId: donor1.id,
    donorName: donor1.organizationName,
    title: "Fresh Biryani Trays (Wedding Surplus)",
    foodType: "Cooked Meals",
    quantityKg: 45,
    remainingKg: 20,
    mealEquivalent: 113,
    pickupDeadline: hoursFromNow(5),
    allergens: "Dairy, Spices",
    handlingInstructions: "Keep hot and covered",
    city: "Lahore",
    pickupAddress: "Gulberg III, Lahore",
    latitude: 31.5102,
    longitude: 74.3441,
    status: "Partially Reserved",
    isSafe: true
  }));

  const d2 = await donationRepo.save(donationRepo.create({
    donorId: donor2.id,
    donorName: donor2.organizationName,
    title: "Assorted Bakery Bread & Buns",
    foodType: "Bakery",
    quantityKg: 30,
    remainingKg: 30,
    mealEquivalent: 75,
    pickupDeadline: hoursFromNow(8),
    allergens: "Gluten",
    handlingInstructions: "Keep dry",
    city: "Islamabad",
    pickupAddress: "F-10 Markaz, Islamabad",
    latitude: 33.693,
    longitude: 73.012,
    status: "Available",
    isSafe: true
  }));

  const d3 = await donationRepo.save(donationRepo.create({
    donorId: donor1.id,
    donorName: donor1.organizationName,
    title: "Seasonal Fruit Crates",
    foodType: "Fruits & Vegetables",
    quantityKg: 60,
    remainingKg: 0,
    mealEquivalent: 150,
    pickupDeadline: hoursFromNow(24),
    allergens: "None",
    handlingInstructions: "Store in cool area",
    city: "Lahore",
    pickupAddress: "Johar Town, Lahore",
    latitude: 31.4697,
    longitude: 74.2728,
    status: "Completed",
    isSafe: true
  }));

  const d4 = await donationRepo.save(donationRepo.create({
    donorId: donor2.id,
    donorName: donor2.organizationName,
    title: "Packaged Dry Rations (Rice & Lentils)",
    foodType: "Dry Rations",
    quantityKg: 100,
    remainingKg: 0,
    mealEquivalent: 250,
    pickupDeadline: hoursFromNow(48),
    allergens: "None",
    handlingInstructions: "Dry storage",
    city: "Islamabad",
    pickupAddress: "G-9 Markaz, Islamabad",
    latitude: 33.6884,
    longitude: 73.0309,
    status: "Completed",
    isSafe: true
  }));

  const d5 = await donationRepo.save(donationRepo.create({
    donorId: donor1.id,
    donorName: donor1.organizationName,
    title: "Fresh Yogurt & Milk Packs",
    foodType: "Dairy",
    quantityKg: 25,
    remainingKg: 25,
    mealEquivalent: 63,
    pickupDeadline: hoursFromNow(4),
    allergens: "Dairy",
    handlingInstructions: "Refrigerate immediately",
    city: "Lahore",
    pickupAddress: "DHA Phase 5, Lahore",
    latitude: 31.4622,
    longitude: 74.4055,
    status: "Available",
    isSafe: true
  }));

  await pickupRepo.save(pickupRepo.create({
    donationId: d3.id,
    donationTitle: d3.title,
    ngoId: ngo1.id,
    ngoName: ngo1.organizationName,
    volunteerId: vol1.id,
    volunteerName: vol1.name,
    requestedKg: 60,
    status: "Completed",
    pickupWindowStart: "Yesterday 14:00",
    pickupWindowEnd: "Yesterday 16:00",
    acknowledgmentCode: "FR-ACK-301"
  }));

  await pickupRepo.save(pickupRepo.create({
    donationId: d4.id,
    donationTitle: d4.title,
    ngoId: ngo3.id,
    ngoName: ngo3.organizationName,
    volunteerId: vol2.id,
    volunteerName: vol2.name,
    requestedKg: 100,
    status: "Completed",
    pickupWindowStart: "Yesterday 10:00",
    pickupWindowEnd: "Yesterday 12:00",
    acknowledgmentCode: "FR-ACK-302"
  }));

  await pickupRepo.save(pickupRepo.create({
    donationId: d1.id,
    donationTitle: d1.title,
    ngoId: ngo1.id,
    ngoName: ngo1.organizationName,
    volunteerId: vol1.id,
    volunteerName: vol1.name,
    requestedKg: 25,
    status: "Assigned",
    pickupWindowStart: "Today 16:00",
    pickupWindowEnd: "Today 18:00"
  }));

  await auditRepo.save(auditRepo.create({
    entityType: "PickupRequest",
    entityId: d3.id,
    action: "Status changed",
    fromStatus: "Delivered",
    toStatus: "Completed",
    actorId: admin.id,
    actorName: admin.name,
    note: "Verified delivery of 60 kg seasonal fruits"
  }));

  await notifRepo.save(notifRepo.create({
    userId: ngo1.id,
    title: "Urgent Donation Nearby",
    message: "Fresh Yogurt & Milk Packs (25 kg) expires in 4 hours in DHA Phase 5, Lahore.",
    type: "donation",
    isRead: false
  }));

  console.log("Mock data seeded successfully!");
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
