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

function formatPickup(p) {
  const req = p.allocation?.request;
  const donation = req?.donation;
  const pickupProof = (p.proofs || []).find((x) => x.proof_type === "pickup");
  const deliveryProof = (p.proofs || []).find((x) => x.proof_type === "delivery");
  return {
    id: p.id,
    allocationId: p.allocation_id,
    donationId: donation?.id || null,
    donationTitle: donation?.food_name || "Donation",
    ngoName: req?.ngo_org?.name || "NGO",
    requestedKg: p.allocation?.allocated_quantity || 0,
    volunteerName: p.volunteer?.user?.name || null,
    beneficiaryName: p.beneficiary?.name || "Direct Distribution",
    status: p.status,
    scheduledStart: p.scheduled_start,
    scheduledEnd: p.scheduled_end,
    pickupProofUrl: pickupProof?.file_url || null,
    deliveryProofUrl: deliveryProof?.file_url || null,
    cancelReason: p.cancel_reason || p.failed_reason || null,
    acknowledgmentCode: p.acknowledgment_code || null,
    createdAt: p.created_at
  };
}

// List pickups (joined through allocation -> donation_request -> donation / ngo_org)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("Pickup");
    const rows = await repo.find({
      relations: [
        "allocation",
        "allocation.request",
        "allocation.request.donation",
        "allocation.request.ngo_org",
        "volunteer",
        "volunteer.user",
        "beneficiary",
        "proofs"
      ]
    });
    rows.sort((a, b) => b.id - a.id);
    res.json(rows.map(formatPickup));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// NGO requests a donation -> creates donation_request + allocation + pickup inside a DB transaction
router.post("/", authMiddleware, requireRoles("ngo", "admin"), async (req, res) => {
  try {
    const { donationId, requestedKg, pickupWindowStart, pickupWindowEnd } = req.body;
    const qty = Number(requestedKg);
    if (!donationId || !qty || qty <= 0) {
      return res.status(400).json({ error: "donationId and positive requestedKg are required" });
    }

    const result = await AppDataSource.transaction(async (manager) => {
      const org = await manager.getRepository("Organization").findOne({ where: { owner_user_id: req.user.id } });
      if (req.user.role === "ngo" && (!org || org.verification_status !== "approved")) {
        throw new Error("Your NGO must be approved by Admin before requesting donations.");
      }

      const donation = await manager.getRepository("Donation").findOne({ where: { id: Number(donationId) } });
      if (!donation) throw new Error("Donation not found");
      if (donation.status !== "available" || donation.remaining_quantity < qty) {
        throw new Error(`Requested quantity exceeds available remaining (${donation.remaining_quantity} ${donation.unit}).`);
      }

      const dr = await manager.getRepository("DonationRequest").save(manager.getRepository("DonationRequest").create({
        donation_id: donation.id,
        ngo_org_id: org ? org.id : donation.donor_org_id,
        decided_by: req.user.id,
        requested_quantity: qty,
        status: "approved",
        decided_at: new Date()
      }));

      const alloc = await manager.getRepository("Allocation").save(manager.getRepository("Allocation").create({
        request_id: dr.id,
        allocated_quantity: qty
      }));

      const pickup = await manager.getRepository("Pickup").save(manager.getRepository("Pickup").create({
        allocation_id: alloc.id,
        scheduled_start: pickupWindowStart ? new Date() : new Date(),
        scheduled_end: pickupWindowEnd ? new Date(Date.now() + 2 * 3600 * 1000) : new Date(Date.now() + 2 * 3600 * 1000),
        status: "Requested"
      }));

      donation.remaining_quantity = Number((donation.remaining_quantity - qty).toFixed(2));
      if (donation.remaining_quantity === 0) donation.status = "closed";
      await manager.getRepository("Donation").save(donation);

      await addAuditLog({
        actorId: req.user.id,
        entityType: "pickup",
        entityId: pickup.id,
        oldValue: null,
        newValue: `Requested:${qty}kg`
      });

      await addNotification(donation.created_by, `New allocation of ${qty} ${donation.unit} for "${donation.food_name}".`, "pickup");
      return pickup;
    });

    res.status(201).json({ message: "Donation allocated and pickup scheduled", data: result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update pickup workflow status
router.patch("/:id/status", authMiddleware, async (req, res) => {
  try {
    const { status, cancelReason } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${ALLOWED_STATUSES.join(", ")}` });
    }

    const pickupRepo = AppDataSource.getRepository("Pickup");
    const p = await pickupRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!p) return res.status(404).json({ error: "Pickup not found" });

    const oldStatus = p.status;
    p.status = status;
    if (status === "Collected") p.collected_at = new Date();
    if (status === "Delivered") p.delivered_at = new Date();
    if (status === "Completed") {
      p.completed_at = new Date();
      p.acknowledgment_code = `FR-ACK-${p.id}-${Date.now().toString().slice(-4)}`;
    }
    if (status === "Cancelled") p.cancel_reason = cancelReason || "Cancelled";
    if (status === "Failed") p.failed_reason = cancelReason || "Failed pickup";

    const saved = await pickupRepo.save(p);
    await addAuditLog({
      actorId: req.user.id,
      entityType: "pickup",
      entityId: saved.id,
      oldValue: oldStatus,
      newValue: status
    });

    res.json({ message: "Status updated", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload pickup or delivery proof into delivery_proofs table
router.post("/:id/proof", authMiddleware, upload.single("proof"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Proof image is required" });
    const proof_type = req.body.type === "delivery" ? "delivery" : "pickup";
    const proofRepo = AppDataSource.getRepository("DeliveryProof");

    const saved = await proofRepo.save(proofRepo.create({
      pickup_id: Number(req.params.id),
      uploaded_by: req.user.id,
      confirmed_by: proof_type === "delivery" ? req.user.id : null,
      proof_type,
      file_url: `/uploads/${req.file.filename}`
    }));

    await addAuditLog({
      actorId: req.user.id,
      entityType: "delivery_proof",
      entityId: saved.id,
      oldValue: null,
      newValue: proof_type
    });

    res.json({ message: `${proof_type} proof uploaded`, data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Optimized multi-pickup route for volunteers (nearest-neighbor heuristic)
router.get("/volunteer/route", authMiddleware, async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("Pickup");
    const rows = await repo.find({
      relations: ["allocation", "allocation.request", "allocation.request.donation"]
    });
    const stops = rows
      .filter((p) => ["Assigned", "Collected", "Accepted"].includes(p.status) && p.allocation?.request?.donation)
      .map((p) => {
        const d = p.allocation.request.donation;
        return {
          requestId: p.id,
          donationTitle: d.food_name,
          pickupAddress: d.pickup_address || d.city,
          latitude: d.latitude,
          longitude: d.longitude,
          status: p.status,
          requestedKg: p.allocation.allocated_quantity
        };
      });

    let currentLat = 31.5204;
    let currentLng = 74.3587;
    let remaining = [...stops];
    const ordered = [];
    let totalDistanceKm = 0;

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = calculateDistanceKm(currentLat, currentLng, remaining[0].latitude, remaining[0].longitude);
      for (let i = 1; i < remaining.length; i++) {
        const dist = calculateDistanceKm(currentLat, currentLng, remaining[i].latitude, remaining[i].longitude);
        if (dist < bestDist) { bestDist = dist; bestIdx = i; }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      totalDistanceKm += bestDist;
      ordered.push({ ...next, legDistanceKm: bestDist });
      currentLat = next.latitude;
      currentLng = next.longitude;
    }

    res.json({ totalStops: ordered.length, totalDistanceKm: Number(totalDistanceKm.toFixed(2)), route: ordered });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List volunteers & availability (Module 3 - Taha)
router.get("/volunteers", authMiddleware, async (req, res) => {
  try {
    const vols = await AppDataSource.getRepository("Volunteer").find({ relations: ["user"] });
    res.json(vols.map((v) => ({
      id: v.id,
      userId: v.user_id,
      name: v.user?.name || "Volunteer",
      vehicleType: v.vehicle_type,
      isAvailable: v.is_available
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List & add beneficiary distribution centers (Module 3 - Taha)
router.get("/beneficiaries", authMiddleware, async (req, res) => {
  try {
    const rows = await AppDataSource.getRepository("Beneficiary").find();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/beneficiaries", authMiddleware, requireRoles("admin", "ngo", "beneficiary"), async (req, res) => {
  try {
    const { name, contactPerson, address, city, latitude, longitude } = req.body;
    if (!name) return res.status(400).json({ error: "Center name is required" });
    const saved = await AppDataSource.getRepository("Beneficiary").save(
      AppDataSource.getRepository("Beneficiary").create({
        name,
        contact_person: contactPerson || "",
        address: address || "",
        city: city || "Lahore",
        latitude: Number(latitude) || 31.5204,
        longitude: Number(longitude) || 74.3587
      })
    );
    res.status(201).json({ message: "Beneficiary center added", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
