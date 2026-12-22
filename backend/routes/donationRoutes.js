import express from "express";
import { AppDataSource } from "../data-source.js";
import { authMiddleware, requireRoles } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import {
  addAuditLog,
  addNotification,
  calculateDistanceKm,
  calculateMeals,
  closeExpiredDonations,
  formatDonation
} from "../utils/helpers.js";

const router = express.Router();

// Get all donations with search, filter, sort, pagination, and distance
router.get("/", async (req, res) => {
  try {
    await closeExpiredDonations();

    const donationRepo = AppDataSource.getRepository("Donation");
    const rows = await donationRepo.find({
      relations: ["donor", "donor.organization", "category", "safety"]
    });

    let items = rows.map(formatDonation);

    const { search, foodType, status, minQty, city, sort, lat, lng, maxDistance, page = 1, limit = 20 } = req.query;

    if (search) {
      const q = search.toLowerCase();
      items = items.filter((d) =>
        d.title.toLowerCase().includes(q) ||
        (d.donorName || "").toLowerCase().includes(q) ||
        (d.city || "").toLowerCase().includes(q)
      );
    }
    if (foodType && foodType !== "All") {
      items = items.filter((d) => d.foodType === foodType);
    }
    if (status && status !== "All") {
      items = items.filter((d) => d.status === status);
    }
    if (city && city !== "All") {
      items = items.filter((d) => (d.city || "").toLowerCase() === city.toLowerCase());
    }
    if (minQty) {
      items = items.filter((d) => d.remainingKg >= Number(minQty));
    }

    const userLat = lat ? Number(lat) : null;
    const userLng = lng ? Number(lng) : null;
    items = items.map((d) => ({
      ...d,
      distanceKm: userLat !== null && userLng !== null
        ? calculateDistanceKm(userLat, userLng, d.latitude, d.longitude)
        : null
    }));

    if (maxDistance && userLat !== null && userLng !== null) {
      items = items.filter((d) => d.distanceKm <= Number(maxDistance));
    }

    if (sort === "expiry") {
      items.sort((a, b) => new Date(a.pickupDeadline) - new Date(b.pickupDeadline));
    } else if (sort === "quantity") {
      items.sort((a, b) => b.remainingKg - a.remainingKg);
    } else if (sort === "distance" && userLat !== null) {
      items.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else {
      items.sort((a, b) => b.id - a.id);
    }

    const total = items.length;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.max(1, Number(limit));
    const start = (pageNum - 1) * limitNum;
    const paginated = items.slice(start, start + limitNum);

    res.json({ total, page: pageNum, limit: limitNum, data: paginated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single donation
router.get("/:id", async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const item = await donationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["donor", "donor.organization", "category", "safety"]
    });
    if (!item) return res.status(404).json({ error: "Donation not found" });
    res.json(formatDonation(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new surplus-food donation (donor or admin)
router.post("/", authMiddleware, requireRoles("donor", "admin"), upload.single("photo"), async (req, res) => {
  try {
    const {
      title,
      foodType,
      quantityKg,
      preparationTime,
      pickupDeadline,
      allergens,
      handlingInstructions
    } = req.body;

    if (!title || !quantityKg || !pickupDeadline) {
      return res.status(400).json({ error: "Title, quantityKg, and pickupDeadline are required" });
    }

    const qty = Number(quantityKg);
    const donationRepo = AppDataSource.getRepository("Donation");
    const safetyRepo = AppDataSource.getRepository("DonationSafety");
    const catRepo = AppDataSource.getRepository("FoodCategory");
    const userRepo = AppDataSource.getRepository("User");

    const catName = foodType || "Cooked Meals";
    let category = await catRepo.findOne({ where: { name: catName } });
    if (!category) {
      category = await catRepo.save(catRepo.create({ name: catName }));
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const donation = donationRepo.create({
      donorId: req.user.id,
      categoryId: category.id,
      title,
      quantityKg: qty,
      remainingKg: qty,
      mealEquivalent: calculateMeals(qty),
      preparationTime: preparationTime || new Date().toISOString().slice(0, 16),
      pickupDeadline: new Date(pickupDeadline),
      photoUrl,
      status: "Available",
      isSafe: true
    });

    const saved = await donationRepo.save(donation);

    // Save 1:1 DonationSafety record
    await safetyRepo.save(safetyRepo.create({
      donationId: saved.id,
      allergens: allergens || "None",
      handlingInstructions: handlingInstructions || "Keep covered and cool"
    }));

    const full = await donationRepo.findOne({
      where: { id: saved.id },
      relations: ["donor", "donor.organization", "category", "safety"]
    });
    const formatted = formatDonation(full);

    await addAuditLog({
      entityType: "Donation",
      entityId: saved.id,
      action: "Donation posted",
      toStatus: "Available",
      actor: req.user,
      note: `${saved.quantityKg} kg (${saved.mealEquivalent} meals)`
    });

    // Notify NGOs about new donation
    const allUsers = await userRepo.find();
    const ngos = allUsers.filter((u) => u.role === "ngo");
    for (const ngo of ngos) {
      await addNotification(
        ngo.id,
        "New Nearby Donation",
        `${formatted.title} (${formatted.quantityKg} kg) posted by ${formatted.donorName} in ${formatted.city}.`,
        "donation"
      );
    }

    res.status(201).json({ message: "Donation created", data: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark donation unsafe or closed
router.patch("/:id/safety", authMiddleware, requireRoles("donor", "admin"), async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const donation = await donationRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!donation) return res.status(404).json({ error: "Donation not found" });

    const oldStatus = donation.status;
    donation.isSafe = Boolean(req.body.isSafe);
    if (!donation.isSafe) donation.status = "Closed-Unsafe";
    const saved = await donationRepo.save(donation);

    await addAuditLog({
      entityType: "Donation",
      entityId: saved.id,
      action: "Safety flag updated",
      fromStatus: oldStatus,
      toStatus: saved.status,
      actor: req.user,
      note: donation.isSafe ? "Marked safe" : "Marked unsafe"
    });

    res.json({ message: "Safety updated", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Smart donor-to-NGO matching using distance, capacity, and expiry urgency
router.get("/:id/matches", async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const userRepo = AppDataSource.getRepository("User");
    const rawDonation = await donationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["donor", "donor.organization", "category", "safety"]
    });
    if (!rawDonation) return res.status(404).json({ error: "Donation not found" });
    const donation = formatDonation(rawDonation);

    const users = await userRepo.find({ relations: ["organization"] });
    const ngos = users.filter((u) => u.role === "ngo");
    const hoursLeft = Math.max(0.5, (new Date(donation.pickupDeadline) - new Date()) / 3600000);

    const matches = ngos.map((ngo) => {
      const org = ngo.organization;
      const lat = org?.latitude ?? 31.5204;
      const lng = org?.longitude ?? 74.3587;
      const cap = org?.capacityKg ?? 100;
      const distanceKm = calculateDistanceKm(donation.latitude, donation.longitude, lat, lng);
      const capacityFit = cap >= donation.remainingKg ? 100 : Math.round((cap / donation.remainingKg) * 100);
      const distanceScore = Math.max(0, 100 - distanceKm * 5);
      const verifiedBonus = ngo.isVerified ? 15 : 0;
      const urgencyBonus = hoursLeft < 6 ? 10 : 0;
      const score = Math.round(distanceScore * 0.5 + capacityFit * 0.35 + verifiedBonus + urgencyBonus);

      return {
        ngoId: ngo.id,
        ngoName: org?.name || ngo.name,
        city: org?.city || "Lahore",
        isVerified: ngo.isVerified,
        capacityKg: cap,
        distanceKm,
        score
      };
    });

    matches.sort((a, b) => b.score - a.score);
    res.json({ donationId: donation.id, hoursUntilExpiry: Number(hoursLeft.toFixed(1)), matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
