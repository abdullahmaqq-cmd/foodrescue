import express from "express";
import { AppDataSource } from "../data-source.js";
import { authMiddleware, requireRoles } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import {
  addAuditLog,
  addNotification,
  calculateDistanceKm,
  closeExpiredDonations,
  formatDonation
} from "../utils/helpers.js";

const router = express.Router();

// Get all donations with search, filter, sort, pagination, and distance
router.get("/", async (req, res) => {
  try {
    await closeExpiredDonations();
    const donationRepo = AppDataSource.getRepository("Donation");
    const rows = await donationRepo.find({ relations: ["donor_org", "creator", "images"] });
    let items = rows.map(formatDonation);

    const { search, foodType, status, city, sort, lat, lng, page = 1, limit = 20 } = req.query;

    if (search) {
      const q = search.toLowerCase();
      items = items.filter((d) =>
        d.title.toLowerCase().includes(q) ||
        (d.donorName || "").toLowerCase().includes(q) ||
        (d.city || "").toLowerCase().includes(q)
      );
    }
    if (foodType && foodType !== "All") items = items.filter((d) => d.foodType === foodType);
    if (status && status !== "All") items = items.filter((d) => d.status === status);
    if (city && city !== "All") items = items.filter((d) => (d.city || "").toLowerCase() === city.toLowerCase());

    const userLat = lat ? Number(lat) : null;
    const userLng = lng ? Number(lng) : null;
    items = items.map((d) => ({
      ...d,
      distanceKm: userLat !== null && userLng !== null ? calculateDistanceKm(userLat, userLng, d.latitude, d.longitude) : null
    }));

    if (sort === "expiry") items.sort((a, b) => new Date(a.pickupDeadline) - new Date(b.pickupDeadline));
    else if (sort === "quantity") items.sort((a, b) => b.remainingKg - a.remainingKg);
    else if (sort === "distance" && userLat !== null) items.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    else items.sort((a, b) => b.id - a.id);

    const total = items.length;
    const start = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
    res.json({ total, page: Number(page), limit: Number(limit), data: items.slice(start, start + Number(limit)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new surplus-food donation (donor or admin)
router.post("/", authMiddleware, requireRoles("donor", "admin"), upload.single("photo"), async (req, res) => {
  try {
    const { title, foodType, quantityKg, unit, pickupDeadline, allergens, handlingInstructions, city, pickupAddress, latitude, longitude } = req.body;
    if (!title || !quantityKg || !pickupDeadline) {
      return res.status(400).json({ error: "Title, quantityKg, and pickupDeadline are required" });
    }

    const orgRepo = AppDataSource.getRepository("Organization");
    const donationRepo = AppDataSource.getRepository("Donation");
    const imageRepo = AppDataSource.getRepository("DonationImage");
    const userRepo = AppDataSource.getRepository("User");

    let org = await orgRepo.findOne({ where: { owner_user_id: req.user.id } });
    if (!org) {
      org = await orgRepo.save(orgRepo.create({
        owner_user_id: req.user.id,
        name: req.user.name,
        org_type: "donor",
        verification_status: "approved",
        city: city || "Lahore",
        address: pickupAddress || ""
      }));
    }

    const qty = Number(quantityKg);
    const saved = await donationRepo.save(donationRepo.create({
      donor_org_id: org.id,
      created_by: req.user.id,
      food_name: title,
      category: foodType || "Cooked Meals",
      total_quantity: qty,
      remaining_quantity: qty,
      unit: unit || "kg",
      prepared_at: new Date(),
      pickup_deadline: new Date(pickupDeadline),
      expires_at: new Date(pickupDeadline),
      allergens: allergens || "None",
      handling_instructions: handlingInstructions || "Keep covered and cool",
      pickup_address: pickupAddress || org.address || "",
      city: city || org.city || "Lahore",
      latitude: Number(latitude) || org.latitude || 31.5204,
      longitude: Number(longitude) || org.longitude || 74.3587,
      status: "available"
    }));

    if (req.file) {
      await imageRepo.save(imageRepo.create({ donation_id: saved.id, file_url: `/uploads/${req.file.filename}` }));
    }

    await addAuditLog({ actorId: req.user.id, entityType: "donation", entityId: saved.id, oldValue: null, newValue: "available" });

    const allUsers = await userRepo.find();
    for (const u of allUsers.filter((x) => x.role === "ngo")) {
      await addNotification(u.id, `New donation: ${saved.food_name} (${qty} ${saved.unit}) in ${saved.city}.`, "donation");
    }

    const full = await donationRepo.findOne({ where: { id: saved.id }, relations: ["donor_org", "creator", "images"] });
    res.status(201).json({ message: "Donation created", data: formatDonation(full) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Smart donor-to-NGO matching using distance, capacity, and expiry urgency
router.get("/:id/matches", async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const orgRepo = AppDataSource.getRepository("Organization");
    const d = await donationRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!d) return res.status(404).json({ error: "Donation not found" });

    const ngos = (await orgRepo.find()).filter((o) => o.org_type === "ngo");
    const hoursLeft = Math.max(0.5, (new Date(d.pickup_deadline) - new Date()) / 3600000);

    const matches = ngos.map((ngo) => {
      const distanceKm = calculateDistanceKm(d.latitude, d.longitude, ngo.latitude, ngo.longitude);
      const capacityFit = ngo.capacity_kg >= d.remaining_quantity ? 100 : Math.round((ngo.capacity_kg / d.remaining_quantity) * 100);
      const distanceScore = Math.max(0, 100 - distanceKm * 5);
      const verifiedBonus = ngo.verification_status === "approved" ? 15 : 0;
      const urgencyBonus = hoursLeft < 6 ? 10 : 0;
      const score = Math.round(distanceScore * 0.5 + capacityFit * 0.35 + verifiedBonus + urgencyBonus);
      return {
        ngoId: ngo.id,
        ngoName: ngo.name,
        city: ngo.city,
        isVerified: ngo.verification_status === "approved",
        capacityKg: ngo.capacity_kg,
        distanceKm,
        score
      };
    });

    matches.sort((a, b) => b.score - a.score);
    res.json({ donationId: d.id, hoursUntilExpiry: Number(hoursLeft.toFixed(1)), matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Edit a donation listing (Module 2 - Abdullah)
router.put("/:id", authMiddleware, requireRoles("donor", "admin"), async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const d = await donationRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!d) return res.status(404).json({ error: "Donation not found" });
    if (req.user.role !== "admin" && d.created_by !== req.user.id) {
      return res.status(403).json({ error: "Only the listing owner or admin can edit" });
    }
    const oldVal = `${d.food_name}:${d.status}`;
    if (req.body.title) d.food_name = req.body.title;
    if (req.body.allergens !== undefined) d.allergens = req.body.allergens;
    if (req.body.handlingInstructions !== undefined) d.handling_instructions = req.body.handlingInstructions;
    if (req.body.status) d.status = req.body.status;
    await donationRepo.save(d);
    await addAuditLog({ actorId: req.user.id, entityType: "donation", entityId: d.id, oldValue: oldVal, newValue: `${d.food_name}:${d.status}` });
    res.json({ message: "Donation updated", data: d });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Close or mark a donation unsafe (Module 2 - Abdullah)
router.patch("/:id/close", authMiddleware, requireRoles("donor", "admin"), async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const d = await donationRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!d) return res.status(404).json({ error: "Donation not found" });
    const oldStatus = d.status;
    d.status = req.body.status === "unsafe" ? "unsafe" : "closed";
    await donationRepo.save(d);
    await addAuditLog({ actorId: req.user.id, entityType: "donation", entityId: d.id, oldValue: oldStatus, newValue: d.status });
    res.json({ message: `Donation marked ${d.status}`, data: d });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
