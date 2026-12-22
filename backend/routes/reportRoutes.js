import express from "express";
import { AppDataSource } from "../data-source.js";
import { authMiddleware } from "../middleware/auth.js";
import { calculateMeals } from "../utils/helpers.js";

const router = express.Router();

// Public anonymized impact dashboard
router.get("/public-impact", async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const pickupRepo = AppDataSource.getRepository("PickupRequest");
    const userRepo = AppDataSource.getRepository("User");

    const donations = await donationRepo.find();
    const pickups = await pickupRepo.find();
    const users = await userRepo.find();

    const totalKgPosted = donations.reduce((sum, d) => sum + Number(d.quantityKg || 0), 0);
    const completedPickups = pickups.filter((p) => p.status === "Completed");
    const totalKgRescued = completedPickups.reduce((sum, p) => sum + Number(p.requestedKg || 0), 0);
    const mealsDistributed = calculateMeals(totalKgRescued);
    const co2PreventedKg = Number((totalKgRescued * 2.5).toFixed(1));

    const now = new Date();
    const urgentExpiries = donations.filter(
      (d) => d.status === "Available" && (new Date(d.pickupDeadline) - now) / 3600000 <= 12
    ).length;

    res.json({
      totalDonations: donations.length,
      activeDonations: donations.filter((d) => d.status === "Available" || d.status === "Partially Reserved").length,
      urgentExpiries,
      totalKgPosted: Number(totalKgPosted.toFixed(1)),
      totalKgRescued: Number(totalKgRescued.toFixed(1)),
      mealsDistributed,
      co2PreventedKg,
      verifiedNgos: users.filter((u) => u.role === "ngo" && u.isVerified).length,
      activeDonors: users.filter((u) => u.role === "donor").length,
      activeVolunteers: users.filter((u) => u.role === "volunteer").length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Audit history
router.get("/audit-logs", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("AuditLog");
    const logs = await repo.find();
    logs.sort((a, b) => b.id - a.id);
    res.json(logs.slice(0, 100));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Notifications for current user
router.get("/notifications", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("Notification");
    const all = await repo.find({ where: { userId: req.user.id } });
    all.sort((a, b) => b.id - a.id);
    res.json(all);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/notifications/:id/read", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("Notification");
    const n = await repo.findOne({ where: { id: Number(req.params.id), userId: req.user.id } });
    if (!n) return res.status(404).json({ error: "Notification not found" });
    n.isRead = true;
    await repo.save(n);
    res.json({ message: "Marked as read" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Downloadable monthly CSV impact report
router.get("/monthly-csv", async (req, res) => {
  try {
    const donationRepo = AppDataSource.getRepository("Donation");
    const donations = await donationRepo.find();

    const header = "ID,Title,FoodType,QuantityKg,RemainingKg,Meals,City,Status,PickupDeadline\n";
    const rows = donations
      .map((d) =>
        `${d.id},"${d.title}","${d.foodType}",${d.quantityKg},${d.remainingKg},${d.mealEquivalent},"${d.city}","${d.status}","${new Date(d.pickupDeadline).toISOString()}"`
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=foodrescue-monthly-report.csv");
    res.send(header + rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
