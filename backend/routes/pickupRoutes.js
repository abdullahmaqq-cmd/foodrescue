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

function formatPickup(r) {
  return {
    id: r.id,
    donationId: r.donationId,
    donationTitle: r.donation?.title || `Donation #${r.donationId}`,
    ngoId: r.ngoId,
    ngoName: r.ngo?.organization?.name || r.ngo?.name || "NGO",
    beneficiaryCenterId: r.beneficiaryCenterId,
    beneficiaryCenterName: r.beneficiaryCenter?.name || "Direct Distribution",
    volunteerId: r.volunteerId,
    volunteerName: r.volunteer?.name || null,
    requestedKg: r.requestedKg,
    status: r.status,
    pickupWindowStart: r.pickupWindowStart,
    pickupWindowEnd: r.pickupWindowEnd,
    pickupProofUrl: r.pickupProofUrl,
    deliveryProofUrl: r.deliveryProofUrl,
    cancelReason: r.cancelReason,
    acknowledgmentCode: r.acknowledgmentCode,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  };
}

// List pickup requests with normalized joins
router.get("/", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("PickupRequest");
    let requests = await repo.find({
      relations: ["donation", "ngo", "ngo.organization", "beneficiaryCenter", "volunteer"]
    });
    if (req.user.role === "ngo") {
      requests = requests.filter((r) => r.ngoId === req.user.id);
    } else if (req.user.role === "volunteer") {
      requests = requests.filter((r) => r.volunteerId === req.user.id || r.status === "Accepted");
    }
    requests.sort((a, b) => b.id - a.id);
    res.json(requests.map(formatPickup));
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

    const ngo = await userRepo.findOne({ where: { id: req.user.id }, relations: ["organization"] });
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

    const request = pickupRepo.create({
      donationId: donation.id,
      ngoId: req.user.id,
      beneficiaryCenterId: beneficiaryCenterId ? Number(beneficiaryCenterId) : null,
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
      `${ngo?.organization?.name || req.user.name} requested ${qty} kg of "${donation.title}".`,
      "pickup"
    );

    const full = await pickupRepo.findOne({
      where: { id: saved.id },
      relations: ["donation", "ngo", "ngo.organization", "beneficiaryCenter", "volunteer"]
    });
    res.status(201).json({ message: "Pickup request created", data: formatPickup(full) });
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
    const orgRepo = AppDataSource.getRepository("Organization");

    const pr = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["donation", "ngo", "ngo.organization"]
    });
    if (!pr) return res.status(404).json({ error: "Pickup request not found" });

    const oldStatus = pr.status;
    pr.status = status;

    if (volunteerId) {
      const vol = await userRepo.findOne({ where: { id: Number(volunteerId) } });
      if (vol) {
        pr.volunteerId = vol.id;
        await addNotification(vol.id, "Pickup Assigned", `You are assigned to pick up "${pr.donation?.title || pr.donationId}".`, "assignment");
      }
    }

    if ((status === "Cancelled" || status === "Failed") && oldStatus !== "Cancelled" && oldStatus !== "Failed") {
      pr.cancelReason = cancelReason || "Not specified";
      if (pr.donation) {
        pr.donation.remainingKg = Number((pr.donation.remainingKg + pr.requestedKg).toFixed(2));
        pr.donation.status = "Available";
        await donationRepo.save(pr.donation);
      }
      if (pr.ngo?.organization) {
        pr.ngo.organization.cancelledCount = (pr.ngo.organization.cancelledCount || 0) + 1;
        await orgRepo.save(pr.ngo.organization);
      }
    }

    if (status === "Completed") {
      pr.acknowledgmentCode = `FR-ACK-${pr.id}-${Date.now().toString().slice(-4)}`;
      if (pr.donation) {
        if (pr.donation.remainingKg === 0) pr.donation.status = "Completed";
        await donationRepo.save(pr.donation);
        const donor = await userRepo.findOne({ where: { id: pr.donation.donorId }, relations: ["organization"] });
        if (donor?.organization) {
          donor.organization.completedCount = (donor.organization.completedCount || 0) + 1;
          await orgRepo.save(donor.organization);
        }
      }
      if (pr.ngo?.organization) {
        pr.ngo.organization.completedCount = (pr.ngo.organization.completedCount || 0) + 1;
        await orgRepo.save(pr.ngo.organization);
      }
    }

    await pickupRepo.save(pr);
    await addAuditLog({
      entityType: "PickupRequest",
      entityId: pr.id,
      action: "Status changed",
      fromStatus: oldStatus,
      toStatus: status,
      actor: req.user,
      note: cancelReason || ""
    });

    const full = await pickupRepo.findOne({
      where: { id: pr.id },
      relations: ["donation", "ngo", "ngo.organization", "beneficiaryCenter", "volunteer"]
    });
    res.json({ message: "Status updated", data: formatPickup(full) });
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
    const userRepo = AppDataSource.getRepository("User");

    const volunteer = await userRepo.findOne({ where: { id: req.user.id }, relations: ["organization"] });
    const startLat = volunteer?.organization?.latitude ?? 31.5204;
    const startLng = volunteer?.organization?.longitude ?? 74.3587;

    const allRequests = await pickupRepo.find({
      relations: ["donation", "donation.donor", "donation.donor.organization"]
    });
    const active = allRequests.filter(
      (r) => (r.volunteerId === req.user.id || req.user.role === "admin") &&
        ["Assigned", "Collected", "Accepted"].includes(r.status)
    );

    const stops = active
      .filter((r) => r.donation)
      .map((r) => {
        const org = r.donation.donor?.organization;
        return {
          requestId: r.id,
          donationTitle: r.donation.title,
          pickupAddress: org?.address || org?.city || "Lahore",
          latitude: org?.latitude ?? 31.5204,
          longitude: org?.longitude ?? 74.3587,
          status: r.status,
          requestedKg: r.requestedKg
        };
      });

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
