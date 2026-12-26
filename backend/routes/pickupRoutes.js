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
    donorId: donation?.created_by || null,
    donorName: donation?.donor_org?.name || "Donor",
    pickupAddress: donation?.pickup_address || "",
    city: donation?.city || "Lahore",
    latitude: donation?.latitude ?? 31.5204,
    longitude: donation?.longitude ?? 74.3587,
    ngoName: req?.ngo_org?.name || "NGO",
    beneficiaryOwnerId: req?.ngo_org?.owner_user_id || null,
    beneficiaryAddress: req?.ngo_org?.address || "",
    beneficiaryCity: req?.ngo_org?.city || donation?.city || "Lahore",
    beneficiaryLat: req?.ngo_org?.latitude ?? 31.5204,
    beneficiaryLng: req?.ngo_org?.longitude ?? 74.3587,
    requestedKg: p.allocation?.allocated_quantity || 0,
    volunteerId: p.volunteer_id || null,
    volunteerName: p.volunteer?.user?.name || null,
    volunteerLat: p.volunteer?.base_latitude ?? 31.5204,
    volunteerLng: p.volunteer?.base_longitude ?? 74.3587,
    beneficiaryName: p.beneficiary?.name || "Direct Distribution",
    status: p.status,
    volunteerRequestStatus: p.volunteer_request_status || null,
    donorStatus: p.donor_status || null,
    volunteerStatus: p.volunteer_status || null,
    beneficiaryStatus: p.beneficiary_status || null,
    isOnTheWay:
      p.donor_status === "handed_over" &&
      (p.volunteer_status === "picked_up" || p.volunteer_status === "delivered") &&
      p.beneficiary_status !== "received",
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
        "allocation.request.donation.donor_org",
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

// Volunteer requests to deliver a pickup (goes to Admin for allocation)
router.patch("/:id/volunteer", authMiddleware, requireRoles("volunteer"), async (req, res) => {
  try {
    const pickupRepo = AppDataSource.getRepository("Pickup");
    const volRepo = AppDataSource.getRepository("Volunteer");
    const userRepo = AppDataSource.getRepository("User");

    const p = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["allocation", "allocation.request", "allocation.request.donation", "allocation.request.ngo_org"]
    });
    if (!p) return res.status(404).json({ error: "Pickup not found" });
    if (!['Requested', 'Accepted'].includes(p.status) || p.volunteer_request_status === "approved") {
      return res.status(400).json({ error: "A volunteer is already allocated to this delivery" });
    }
    if (p.volunteer_request_status === "pending") {
      return res.status(400).json({ error: "A volunteer request is already pending admin approval for this delivery" });
    }

    let vol = await volRepo.findOne({ where: { user_id: req.user.id } });
    if (!vol) {
      vol = await volRepo.save(volRepo.create({
        user_id: req.user.id,
        vehicle_type: "Bike/Car",
        is_available: true
      }));
    }

    p.volunteer_id = vol.id;
    p.volunteer_request_status = "pending";
    const saved = await pickupRepo.save(p);

    await addAuditLog({
      actorId: req.user.id,
      entityType: "pickup",
      entityId: saved.id,
      oldValue: "Requested",
      newValue: `VolunteerRequested:${req.user.name}`
    });

    const donation = p.allocation?.request?.donation;
    const allUsers = await userRepo.find();
    for (const u of allUsers.filter((x) => x.role === "admin")) {
      await addNotification(u.id, `Volunteer ${req.user.name} requested to deliver "${donation?.food_name}".`, "pickup");
    }

    res.json({ message: "Volunteer request sent to Admin for allocation", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin approves (allocates) or rejects a volunteer's delivery request
router.patch("/:id/volunteer/decide", authMiddleware, requireRoles("admin"), async (req, res) => {
  try {
    const { action } = req.body;
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ error: "Action must be 'approve' or 'reject'" });
    }

    const pickupRepo = AppDataSource.getRepository("Pickup");
    const p = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["allocation", "allocation.request", "allocation.request.donation", "allocation.request.ngo_org", "volunteer", "volunteer.user"]
    });
    if (!p) return res.status(404).json({ error: "Pickup not found" });
    if (p.volunteer_request_status !== "pending") {
      return res.status(400).json({ error: "No pending volunteer request for this pickup" });
    }

    const donation = p.allocation?.request?.donation;
    const volunteerUserId = p.volunteer?.user_id;
    const volunteerName = p.volunteer?.user?.name || "Volunteer";

    if (action === "reject") {
      p.volunteer_id = null;
      p.volunteer_request_status = null;
      const saved = await pickupRepo.save(p);

      await addAuditLog({
        actorId: req.user.id,
        entityType: "pickup",
        entityId: saved.id,
        oldValue: `VolunteerRequested:${volunteerName}`,
        newValue: "VolunteerRejected"
      });
      if (volunteerUserId) {
        await addNotification(volunteerUserId, `Your request to deliver "${donation?.food_name}" was rejected by Admin.`, "pickup");
      }
      return res.json({ message: "Volunteer request rejected", data: saved });
    }

    // Approve and allocate to the volunteer
    p.volunteer_request_status = "approved";
    p.status = "Assigned";
    const saved = await pickupRepo.save(p);

    await addAuditLog({
      actorId: req.user.id,
      entityType: "pickup",
      entityId: saved.id,
      oldValue: `VolunteerRequested:${volunteerName}`,
      newValue: `Assigned:${volunteerName}`
    });

    const beneficiaryOwnerId = p.allocation?.request?.ngo_org?.owner_user_id;
    if (volunteerUserId) {
      await addNotification(volunteerUserId, `Admin allocated delivery of "${donation?.food_name}" to you! Check your Deliveries page.`, "pickup");
    }
    if (beneficiaryOwnerId) {
      await addNotification(beneficiaryOwnerId, `Volunteer ${volunteerName} was allocated to deliver "${donation?.food_name}".`, "pickup");
    }
    if (donation?.created_by) {
      await addNotification(donation.created_by, `Volunteer ${volunteerName} will pick up "${donation?.food_name}".`, "pickup");
    }

    res.json({ message: `Delivery allocated to ${volunteerName}`, data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Donor confirms handover to volunteer (donor only, allowed once a volunteer is assigned)
router.patch("/:id/handover", authMiddleware, requireRoles("donor"), async (req, res) => {
  try {
    const pickupRepo = AppDataSource.getRepository("Pickup");
    const p = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["allocation", "allocation.request", "allocation.request.donation", "allocation.request.ngo_org", "volunteer"]
    });
    if (!p) return res.status(404).json({ error: "Pickup not found" });
    if (!p.volunteer_id) {
      return res.status(400).json({ error: "Cannot handover until a volunteer is assigned to this request" });
    }
    if (req.user.role !== "admin" && p.allocation?.request?.donation?.created_by !== req.user.id) {
      return res.status(403).json({ error: "Only the donor of this donation can mark handover" });
    }

    p.donor_status = "handed_over";
    const saved = await pickupRepo.save(p);

    await addAuditLog({
      actorId: req.user.id,
      entityType: "pickup",
      entityId: saved.id,
      oldValue: "donor:pending",
      newValue: "donor:handed_over"
    });

    const donationTitle = p.allocation?.request?.donation?.food_name || "Donation";
    if (p.volunteer?.user_id) {
      await addNotification(p.volunteer.user_id, `Donor marked handover for "${donationTitle}".`, "pickup");
    }
    const benOwnerId = p.allocation?.request?.ngo_org?.owner_user_id;
    if (benOwnerId && (p.volunteer_status === "picked_up" || p.volunteer_status === "delivered")) {
      await addNotification(benOwnerId, `Your delivery "${donationTitle}" is on the way!`, "pickup");
    }

    res.json({ message: "Marked as handed over to volunteer", data: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Beneficiary / NGO confirms delivery received (auto-completes if volunteer already marked Delivered)
router.patch("/:id/received", authMiddleware, requireRoles("beneficiary", "ngo"), async (req, res) => {
  try {
    const pickupRepo = AppDataSource.getRepository("Pickup");
    const p = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["allocation", "allocation.request", "allocation.request.donation", "allocation.request.ngo_org", "volunteer"]
    });
    if (!p) return res.status(404).json({ error: "Pickup not found" });

    if (p.donor_status !== "handed_over" || !["picked_up", "delivered"].includes(p.volunteer_status)) {
      return res.status(400).json({ error: "Delivery can only be marked received after donor handover and volunteer pickup" });
    }
    if (req.user.role !== "admin" && p.allocation?.request?.ngo_org?.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: "Only the requesting beneficiary/NGO can mark this received" });
    }

    p.beneficiary_status = "received";
    const oldStatus = p.status;

    // Auto-complete when BOTH volunteer is delivered and beneficiary is received
    if (p.volunteer_status === "delivered") {
      p.status = "Completed";
      p.completed_at = new Date();
      p.acknowledgment_code = `FR-ACK-${p.id}-${Date.now().toString().slice(-4)}`;
    }

    const saved = await pickupRepo.save(p);
    await addAuditLog({
      actorId: req.user.id,
      entityType: "pickup",
      entityId: saved.id,
      oldValue: oldStatus,
      newValue: saved.status === "Completed" ? "Completed" : "beneficiary:received"
    });

    const donationTitle = p.allocation?.request?.donation?.food_name || "Donation";
    if (p.volunteer?.user_id) {
      await addNotification(
        p.volunteer.user_id,
        saved.status === "Completed"
          ? `Delivery "${donationTitle}" is Completed! Both you and beneficiary confirmed.`
          : `Beneficiary confirmed receiving "${donationTitle}".`,
        "pickup"
      );
    }

    res.json({
      message: saved.status === "Completed" ? "Marked received — Delivery Completed!" : "Marked as received",
      data: saved
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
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
    const p = await pickupRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["allocation", "allocation.request", "allocation.request.donation", "allocation.request.ngo_org"]
    });
    if (!p) return res.status(404).json({ error: "Pickup not found" });

    const oldStatus = p.status;
    if (oldStatus === "Completed") {
      return res.status(400).json({ error: "Delivery is already Completed and its status cannot be changed" });
    }
    if ((status === "Collected" || status === "Delivered") && req.user.role !== "volunteer") {
      return res.status(403).json({ error: "Only the volunteer can mark a delivery as Picked Up or Delivered" });
    }
    p.status = status;
    if (status === "Collected") {
      p.collected_at = new Date();
      p.volunteer_status = "picked_up";
      const benOwnerId = p.allocation?.request?.ngo_org?.owner_user_id;
      if (benOwnerId && p.donor_status === "handed_over") {
        await addNotification(benOwnerId, `Your delivery "${p.allocation?.request?.donation?.food_name}" is on the way!`, "pickup");
      }
    }
    if (status === "Delivered") {
      p.delivered_at = new Date();
      p.volunteer_status = "delivered";
      // Auto-complete when BOTH volunteer is delivered and beneficiary is received
      if (p.beneficiary_status === "received") {
        p.status = "Completed";
        p.completed_at = new Date();
        p.acknowledgment_code = `FR-ACK-${p.id}-${Date.now().toString().slice(-4)}`;
      }
    }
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
      newValue: saved.status
    });

    res.json({
      message: saved.status === "Completed" ? "Delivery Completed!" : "Status updated",
      data: saved
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload pickup or delivery proof into delivery_proofs table (volunteer only)
router.post("/:id/proof", authMiddleware, requireRoles("volunteer"), upload.single("proof"), async (req, res) => {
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
