import express from "express";
import { AppDataSource } from "../data-source.js";
import { authMiddleware, requireRoles } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { addAuditLog, addNotification, calculateDistanceKm } from "../utils/helpers.js";

const router = express.Router();

const ALLOWED_STATUSES = [
  "Requested",
  "Accepted",
  "Assigned",
  "Collected",
  "Delivered",
  "Completed",
  "Cancelled",
  "Failed"
];

// List pickup requests
router.get("/", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("PickupRequest");
    let requests = await repo.find();
    if (req.user.role === "ngo") {
      requests = requests.filter((r) => r.ngoId === req.user.id);
    } else if (req.user.role === "volunteer") {
      requests = requests.filter((r) => r.volunteerId === req.user.id || r.status === "Accepted");
    }
    requests.sort((a, b) => b.id - a.id);
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// NGO requests/reserves a donation (supports partial allocation)
router.post("/", authMiddleware, requireRoles("ngo", "admin"), async (req, res) => {
  try {
    const { donationId, requestedKg, beneficiaryCenterId, pickupWindowStart, pickupWindowEnd } = req.body;
    const donationRepo = AppDataSource.getRepository("Donation");
    const userRepo = AppDataSource.getRepository("User");
    const pickupRepo = AppDataSource.getRepository("PickupRequest");

    const ngo = await userRepo.findOne({ where: { id: req.user.id } });
    if (req.user.role === "ngo" && (!ngo || !ngo.isVerified)) {
      return res.status(403).json({ error: "Your NGO must be verified by Admin before reserving donations." });
    }

    const donation = await donationRepo.findOne({ where: { id: Number(donationId) } });
    if (!donation) return res.status(404).json({ error: "Donation not found" });
    if (donation.status !== "Available" && donation.status !== "Partially Reserved") {
      return res.status(400).json({ error: "Donation is no longer available" });
    }

    const qty = Number(requestedKg);
    if (!qty || qty <= 0 || qty > donation.remainingKg) {
      return res.status(400).json({ error: `Requested quantity must be between 1 and ${donation.remainingKg} kg` });
    }

    let center = null;
    if (beneficiaryCenterId) {
      center = await userRepo.findOne({ where: { id: Number(beneficiaryCenterId) } });
    }

    const request = pickupRepo.create({
      donationId: donation.id,
      donationTitle: donation.title,
      ngoId: req.user.id,
      ngoName: ngo?.organizationName || req.user.name,
      beneficiaryCenterId: center ? center.id : null,
      beneficiaryCenterName: center ? (center.organizationName || center.name) : "Direct Distribution",
      requestedKg: qty,
      status: "Requested",
      pickupWindowStart: pickupWindowStart || "",
      pickupWindowEnd: pickupWindowEnd || ""
    });

    const saved = await pickupRepo.save(request);

    donation.remainingKg = Number((donation.remainingKg - qty).toFixed(2));
    donation.status = donation.remainingKg === 0 ? "Reserved" : "Partially Reserved";
    await donationRepo.save(donation);

    await addAuditLog({
      entityType: "PickupRequest",
      entityId: saved.id,
      action: "Donation reserved",
      toStatus: "Requested",
      actor: req.user,
      note: `${qty} kg from donation #${donation.id}`
    });

    await addNotification(
      donation.donorId,
      "New Pickup Request",
      `${saved.ngoName} requested ${qty} kg of "${donation.title}".`,
      "pickup"
    );

    res.status(201).json({ message: "Pickup request created", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update pickup workflow status (and optional volunteer assignment)
router.patch("/:id/status", authMiddleware, async (req, res) => {
  try {
    const { status, volunteerId, cancelReason } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${ALLOWED_STATUSES.join(", ")}` });
    }

    const pickupRepo = AppDataSource.getRepository("PickupRequest");
    const donationRepo = AppDataSource.getRepository("Donation");
    const userRepo = AppDataSource.getRepository("User");

    const pr = await pickupRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!pr) return res.status(404).json({ error: "Pickup request not found" });

    const oldStatus = pr.status;
    pr.status = status;

    if (volunteerId) {
      const vol = await userRepo.findOne({ where: { id: Number(volunteerId) } });
      if (vol) {
        pr.volunteerId = vol.id;
        pr.volunteerName = vol.name;
        await addNotification(vol.id, "Pickup Assigned", `You are assigned to pick up "${pr.donationTitle}".`, "assignment");
      }
    }

    if ((status === "Cancelled" || status === "Failed") && oldStatus !== "Cancelled" && oldStatus !== "Failed") {
      pr.cancelReason = cancelReason || "Not specified";
      const donation = await donationRepo.findOne({ where: { id: pr.donationId } });
      if (donation) {
        donation.remainingKg = Number((donation.remainingKg + pr.requestedKg).toFixed(2));
        donation.status = "Available";
        await donationRepo.save(donation);
      }
      const ngo = await userRepo.findOne({ where: { id: pr.ngoId } });
      if (ngo) {
        ngo.cancelledCount = (ngo.cancelledCount || 0) + 1;
        await userRepo.save(ngo);
      }
    }

    if (status === "Completed") {
      pr.acknowledgmentCode = `FR-ACK-${pr.id}-${Date.now().toString().slice(-4)}`;
      const donation = await donationRepo.findOne({ where: { id: pr.donationId } });
      if (donation) {
        if (donation.remainingKg === 0) donation.status = "Completed";
        await donationRepo.save(donation);
        const donor = await userRepo.findOne({ where: { id: donation.donorId } });
        if (donor) {
          donor.completedCount = (donor.completedCount || 0) + 1;
          await userRepo.save(donor);
        }
      }
      const ngo = await userRepo.findOne({ where: { id: pr.ngoId } });
      if (ngo) {
        ngo.completedCount = (ngo.completedCount || 0) + 1;
        await userRepo.save(ngo);
      }
    }

    const saved = await pickupRepo.save(pr);
    await addAuditLog({
      entityType: "PickupRequest",
      entityId: saved.id,
      action: "Status changed",
      fromStatus: oldStatus,
      toStatus: status,
      actor: req.user,
      note: cancelReason || ""
    });

    res.json({ message: "Status updated", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload pickup proof or delivery proof photo
router.post("/:id/proof", authMiddleware, upload.single("proof"), async (req, res) => {
  try {
    const type = req.body.type === "delivery" ? "delivery" : "pickup";
    if (!req.file) return res.status(400).json({ error: "Proof image file is required" });

    const pickupRepo = AppDataSource.getRepository("PickupRequest");
    const pr = await pickupRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!pr) return res.status(404).json({ error: "Pickup request not found" });

    const url = `/uploads/${req.file.filename}`;
    if (type === "delivery") {
      pr.deliveryProofUrl = url;
    } else {
      pr.pickupProofUrl = url;
    }

    const saved = await pickupRepo.save(pr);
    await addAuditLog({
      entityType: "PickupRequest",
      entityId: saved.id,
      action: `Uploaded ${type} proof`,
      actor: req.user,
      note: url
    });

    res.json({ message: `${type} proof uploaded`, data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Optimized multi-pickup route for a volunteer (nearest-neighbor heuristic)
router.get("/volunteer/route", authMiddleware, async (req, res) => {
  try {
    const pickupRepo = AppDataSource.getRepository("PickupRequest");
    const donationRepo = AppDataSource.getRepository("Donation");
    const userRepo = AppDataSource.getRepository("User");

    const volunteer = await userRepo.findOne({ where: { id: req.user.id } });
    const startLat = volunteer?.latitude || 31.5204;
    const startLng = volunteer?.longitude || 74.3587;

    const allRequests = await pickupRepo.find();
    const active = allRequests.filter(
      (r) => (r.volunteerId === req.user.id || req.user.role === "admin") &&
        ["Assigned", "Collected", "Accepted"].includes(r.status)
    );

    const stops = [];
    for (const r of active) {
      const d = await donationRepo.findOne({ where: { id: r.donationId } });
      if (d) {
        stops.push({
          requestId: r.id,
          donationTitle: d.title,
          pickupAddress: d.pickupAddress || d.city,
          latitude: d.latitude,
          longitude: d.longitude,
          status: r.status,
          requestedKg: r.requestedKg
        });
      }
    }

    // Greedy nearest-neighbor order
    const ordered = [];
    let currentLat = startLat;
    let currentLng = startLng;
    let remaining = [...stops];
    let totalDistanceKm = 0;

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = calculateDistanceKm(currentLat, currentLng, remaining[0].latitude, remaining[0].longitude);
      for (let i = 1; i < remaining.length; i++) {
        const dist = calculateDistanceKm(currentLat, currentLng, remaining[i].latitude, remaining[i].longitude);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      totalDistanceKm += bestDist;
      ordered.push({ ...next, legDistanceKm: bestDist });
      currentLat = next.latitude;
      currentLng = next.longitude;
    }

    res.json({
      totalStops: ordered.length,
      totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
      route: ordered
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
