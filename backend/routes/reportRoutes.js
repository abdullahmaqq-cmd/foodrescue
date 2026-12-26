import express from "express";
import { AppDataSource } from "../data-source.js";
import { authMiddleware } from "../middleware/auth.js";
import { calculateMeals } from "../utils/helpers.js";

const router = express.Router();

// Public anonymized impact dashboard
router.get("/public-impact", async (req, res) => {
  try {
    const donations = await AppDataSource.getRepository("Donation").find();
    const donationRequests = await AppDataSource.getRepository("DonationRequest").find();
    const pickups = await AppDataSource.getRepository("Pickup").find({ relations: ["allocation"] });
    const orgs = await AppDataSource.getRepository("Organization").find();
    const vols = await AppDataSource.getRepository("Volunteer").find();

    const totalKgPosted = donations.reduce((sum, d) => sum + Number(d.total_quantity || 0), 0);
    const completedPickups = pickups.filter((p) => p.status === "Completed");
    const totalKgRescued = completedPickups.reduce((sum, p) => sum + Number(p.allocation?.allocated_quantity || 0), 0);
    const mealsDistributed = calculateMeals(totalKgRescued);
    const co2PreventedKg = Number((totalKgRescued * 2.5).toFixed(1));
    const now = new Date();
    const urgentExpiries = donations.filter(
      (d) => d.status === "available" && (new Date(d.pickup_deadline) - now) / 3600000 <= 12
    ).length;

    res.json({
      totalDonations: donations.length,
      activeDonations: donations.filter((d) => d.status === "available").length,
      totalRequests: donationRequests.length,
      approvedRequests: donationRequests.filter((r) => r.status === "approved").length,
      completedDeliveries: completedPickups.length,
      urgentExpiries,
      totalKgPosted: Number(totalKgPosted.toFixed(1)),
      totalKgRescued: Number(totalKgRescued.toFixed(1)),
      mealsDistributed,
      co2PreventedKg,
      verifiedNgos: orgs.filter((o) => o.org_type === "ngo" && o.verification_status === "approved").length,
      activeDonors: orgs.filter((o) => o.org_type === "donor").length,
      activeVolunteers: vols.length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Report 2: Pickup and Fulfilment Performance Report
router.get("/fulfilment-performance", async (req, res) => {
  try {
    const pickups = await AppDataSource.getRepository("Pickup").find();
    const total = pickups.length;
    const completed = pickups.filter((p) => p.status === "Completed").length;
    const cancelled = pickups.filter((p) => p.status === "Cancelled").length;
    const failed = pickups.filter((p) => p.status === "Failed").length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    res.json({ totalPickups: total, completed, cancelled, failed, completionRatePercent: completionRate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Audit trail history
router.get("/audit-logs", authMiddleware, async (req, res) => {
  try {
    const logs = await AppDataSource.getRepository("AuditLog").find({ relations: ["actor"] });
    logs.sort((a, b) => b.id - a.id);
    res.json(logs.slice(0, 100).map((l) => ({
      id: l.id,
      entityType: l.entity_type,
      entityId: l.entity_id,
      action: `${l.entity_type} updated`,
      fromStatus: l.old_value,
      toStatus: l.new_value,
      actorName: l.actor?.name || "System",
      note: "",
      createdAt: l.created_at
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Notifications for current user
router.get("/notifications", authMiddleware, async (req, res) => {
  try {
    const rows = await AppDataSource.getRepository("Notification").find({ where: { user_id: req.user.id } });
    rows.sort((a, b) => b.id - a.id);
    res.json(rows.map((n) => ({
      id: n.id,
      title: n.type,
      message: n.message,
      type: n.type,
      isRead: n.is_read,
      createdAt: n.created_at
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/notifications/:id/read", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("Notification");
    const n = await repo.findOne({ where: { id: Number(req.params.id), user_id: req.user.id } });
    if (!n) return res.status(404).json({ error: "Notification not found" });
    n.is_read = true;
    await repo.save(n);
    res.json({ message: "Marked as read" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Report 1: Monthly Food Rescue Impact CSV Report
router.get("/monthly-csv", async (req, res) => {
  try {
    const donations = await AppDataSource.getRepository("Donation").find();
    const header = "ID,FoodName,Category,TotalQty,RemainingQty,Unit,City,Status,PickupDeadline\n";
    const rows = donations
      .map((d) =>
        `${d.id},"${d.food_name}","${d.category}",${d.total_quantity},${d.remaining_quantity},"${d.unit}","${d.city}","${d.status}","${new Date(d.pickup_deadline).toISOString()}"`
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
