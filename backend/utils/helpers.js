import { AppDataSource } from "../data-source.js";

// Haversine formula to calculate distance in km between two coordinates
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

// Estimated meal equivalent: 1 kg rescued food ≈ 2.5 meals
export function calculateMeals(quantityKg) {
  return Math.max(0, Math.round(Number(quantityKg || 0) * 2.5));
}

export async function addAuditLog({ actorId, entityType, entityId, oldValue, newValue }) {
  const repo = AppDataSource.getRepository("AuditLog");
  const entry = repo.create({
    actor_id: actorId || null,
    entity_type: entityType,
    entity_id: entityId,
    old_value: oldValue !== undefined && oldValue !== null ? String(oldValue) : null,
    new_value: newValue !== undefined && newValue !== null ? String(newValue) : null
  });
  await repo.save(entry);
}

export async function addNotification(userId, message, type = "info") {
  if (!userId) return;
  const repo = AppDataSource.getRepository("Notification");
  await repo.save(repo.create({ user_id: userId, type, message, is_read: false }));
}

// Automatically mark expired donations
export async function closeExpiredDonations() {
  const donationRepo = AppDataSource.getRepository("Donation");
  const donations = await donationRepo.find();
  const now = new Date();
  let closedCount = 0;

  for (const d of donations) {
    if (d.status === "available" && new Date(d.pickup_deadline) < now) {
      const oldStatus = d.status;
      d.status = "expired";
      await donationRepo.save(d);
      await addAuditLog({
        actorId: null,
        entityType: "donation",
        entityId: d.id,
        oldValue: oldStatus,
        newValue: "expired"
      });
      closedCount++;
    }
  }
  return closedCount;
}

// Format a donation row into a clean response object for the React frontend
export function formatDonation(d) {
  const firstImage = d.images && d.images.length > 0 ? d.images[0].file_url : null;
  return {
    id: d.id,
    donorId: d.created_by,
    donorOrgId: d.donor_org_id,
    donorName: d.donor_org?.name || d.creator?.name || "Donor",
    title: d.food_name,
    food_name: d.food_name,
    foodType: d.category,
    category: d.category,
    quantityKg: d.total_quantity,
    remainingKg: d.remaining_quantity,
    unit: d.unit || "kg",
    mealEquivalent: calculateMeals(d.total_quantity),
    preparationTime: d.prepared_at,
    pickupDeadline: d.pickup_deadline,
    expiresAt: d.expires_at,
    allergens: d.allergens || "None",
    handlingInstructions: d.handling_instructions || "Keep covered and cool",
    city: d.city || "Lahore",
    pickupAddress: d.pickup_address || "",
    latitude: d.latitude ?? 31.5204,
    longitude: d.longitude ?? 74.3587,
    photoUrl: firstImage,
    status: d.status,
    createdAt: d.created_at
  };
}
