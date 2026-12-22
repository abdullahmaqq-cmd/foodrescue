import { AppDataSource } from "../data-source.js";

// Simple Haversine formula to calculate distance in km between two coordinates
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad((lat2 ?? lat1) - lat1);
  const dLon = toRad((lon2 ?? lon1) - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2 ?? lat1)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

// 1 kg of rescued food ≈ 2.5 meals
export function calculateMeals(quantityKg) {
  return Math.max(0, Math.round(Number(quantityKg || 0) * 2.5));
}

export async function addAuditLog({ entityType, entityId, action, fromStatus, toStatus, actor, note }) {
  const auditRepo = AppDataSource.getRepository("AuditLog");
  const entry = auditRepo.create({
    entityType,
    entityId,
    action,
    fromStatus: fromStatus || null,
    toStatus: toStatus || null,
    actorId: actor ? actor.id : null,
    note: note || ""
  });
  await auditRepo.save(entry);
}

export async function addNotification(userId, title, message, type = "info") {
  if (!userId) return;
  const notifRepo = AppDataSource.getRepository("Notification");
  const entry = notifRepo.create({ userId, title, message, type, isRead: false });
  await notifRepo.save(entry);
}

// Automatically mark expired or unsafe donations as Expired
export async function closeExpiredDonations() {
  const donationRepo = AppDataSource.getRepository("Donation");
  const donations = await donationRepo.find();
  const now = new Date();
  let closedCount = 0;

  for (const d of donations) {
    if (d.status === "Available" && (new Date(d.pickupDeadline) < now || !d.isSafe)) {
      const oldStatus = d.status;
      d.status = d.isSafe ? "Expired" : "Closed-Unsafe";
      await donationRepo.save(d);
      await addAuditLog({
        entityType: "Donation",
        entityId: d.id,
        action: "Auto-close listing",
        fromStatus: oldStatus,
        toStatus: d.status,
        actor: null,
        note: d.isSafe ? "Pickup deadline passed" : "Marked unsafe"
      });
      closedCount++;
    }
  }
  return closedCount;
}

// Helper to format a normalized User (with organization relation) for API responses
export function formatUser(u) {
  if (!u) return null;
  const { passwordHash, organization, ...rest } = u;
  return {
    ...rest,
    organizationName: organization?.name || u.name,
    city: organization?.city || "Lahore",
    address: organization?.address || "",
    latitude: organization?.latitude ?? 31.5204,
    longitude: organization?.longitude ?? 74.3587,
    capacityKg: organization?.capacityKg ?? 100,
    completedCount: organization?.completedCount ?? 0,
    cancelledCount: organization?.cancelledCount ?? 0
  };
}

// Helper to format a normalized Donation (with donor.organization, category, safety) for API responses
export function formatDonation(d) {
  if (!d) return null;
  const org = d.donor?.organization;
  return {
    id: d.id,
    donorId: d.donorId,
    donorName: org?.name || d.donor?.name || "Unknown Donor",
    title: d.title,
    foodType: d.category?.name || "Cooked Meals",
    categoryId: d.categoryId,
    quantityKg: d.quantityKg,
    remainingKg: d.remainingKg,
    mealEquivalent: d.mealEquivalent,
    preparationTime: d.preparationTime,
    pickupDeadline: d.pickupDeadline,
    allergens: d.safety?.allergens || "None",
    handlingInstructions: d.safety?.handlingInstructions || "Keep covered and cool",
    city: org?.city || "Lahore",
    pickupAddress: org?.address || "",
    latitude: org?.latitude ?? 31.5204,
    longitude: org?.longitude ?? 74.3587,
    photoUrl: d.photoUrl,
    status: d.status,
    isSafe: d.isSafe,
    createdAt: d.createdAt
  };
}
