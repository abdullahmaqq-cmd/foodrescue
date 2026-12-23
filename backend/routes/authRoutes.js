import express from "express";
import bcrypt from "bcryptjs";
import { AppDataSource } from "../data-source.js";
import { createToken, authMiddleware, requireRoles } from "../middleware/auth.js";
import { addAuditLog } from "../utils/helpers.js";

const router = express.Router();

// Register a new user (+ organization / volunteer / beneficiary record as needed)
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, organizationName, phone, city, address, latitude, longitude, capacityKg, vehicleType } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const allowedRoles = ["donor", "ngo", "volunteer", "beneficiary", "admin"];
    const finalRole = allowedRoles.includes(role) ? role : "donor";

    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");
    const volRepo = AppDataSource.getRepository("Volunteer");
    const benRepo = AppDataSource.getRepository("Beneficiary");

    const existing = await userRepo.findOne({ where: { email: email.toLowerCase() } });
    if (existing) return res.status(409).json({ error: "Email already registered" });

    const password_hash = await bcrypt.hash(password, 10);
    const saved = await userRepo.save(userRepo.create({
      name,
      email: email.toLowerCase(),
      password_hash,
      role: finalRole,
      phone: phone || "",
      is_active: true
    }));

    let org = null;
    if (finalRole === "donor" || finalRole === "ngo") {
      org = await orgRepo.save(orgRepo.create({
        owner_user_id: saved.id,
        name: organizationName || name,
        org_type: finalRole,
        verification_status: "pending",
        address: address || "",
        city: city || "Lahore",
        latitude: Number(latitude) || 31.5204,
        longitude: Number(longitude) || 74.3587,
        capacity_kg: Number(capacityKg) || 100
      }));
    } else if (finalRole === "volunteer") {
      await volRepo.save(volRepo.create({
        user_id: saved.id,
        vehicle_type: vehicleType || "Bike",
        is_available: true,
        base_latitude: Number(latitude) || 31.5204,
        base_longitude: Number(longitude) || 74.3587
      }));
    } else if (finalRole === "beneficiary") {
      await benRepo.save(benRepo.create({
        user_id: saved.id,
        name: organizationName || name,
        contact_person: name,
        address: address || "",
        city: city || "Lahore",
        latitude: Number(latitude) || 31.5204,
        longitude: Number(longitude) || 74.3587
      }));
    }

    await addAuditLog({
      actorId: saved.id,
      entityType: "user",
      entityId: saved.id,
      oldValue: null,
      newValue: `registered:${saved.role}`
    });

    const isVerified = org ? org.verification_status === "approved" : true;
    const token = createToken({ id: saved.id, name: saved.name, email: saved.email, role: saved.role, isVerified });
    res.status(201).json({
      message: "Registered successfully",
      token,
      user: {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        phone: saved.phone,
        isVerified,
        organizationId: org?.id || null,
        organizationName: org?.name || saved.name,
        city: org?.city || city || "Lahore"
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");
    const user = await userRepo.findOne({ where: { email: email.toLowerCase() } });
    if (!user) return res.status(401).json({ error: "Invalid email or password" });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: "Invalid email or password" });

    const org = await orgRepo.findOne({ where: { owner_user_id: user.id } });
    const isVerified = org ? org.verification_status === "approved" : true;
    const token = createToken({ id: user.id, name: user.name, email: user.email, role: user.role, isVerified });

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isVerified,
        organizationId: org?.id || null,
        organizationName: org?.name || user.name,
        city: org?.city || "Lahore"
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List users with organization verification info (for Admin page)
router.get("/users", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");
    const users = await userRepo.find();
    const orgs = await orgRepo.find();

    const list = users.map((u) => {
      const org = orgs.find((o) => o.owner_user_id === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        phone: u.phone,
        isActive: u.is_active,
        organizationId: org?.id || null,
        organizationName: org?.name || u.name,
        city: org?.city || "-",
        verificationStatus: org?.verification_status || "approved",
        isVerified: org ? org.verification_status === "approved" : true,
        completedCount: 0,
        cancelledCount: 0
      };
    });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin approves/rejects/requests corrections for an organization
router.patch("/users/:id/verify", authMiddleware, requireRoles("admin"), async (req, res) => {
  try {
    const orgRepo = AppDataSource.getRepository("Organization");
    const org = await orgRepo.findOne({ where: { owner_user_id: Number(req.params.id) } });
    if (!org) return res.status(404).json({ error: "Organization not found for this user" });

    const oldStatus = org.verification_status;
    org.verification_status = req.body.isVerified ? "approved" : (req.body.status || "rejected");
    org.reviewed_by = req.user.id;
    await orgRepo.save(org);

    await addAuditLog({
      actorId: req.user.id,
      entityType: "organization",
      entityId: org.id,
      oldValue: oldStatus,
      newValue: org.verification_status
    });

    res.json({ message: "Organization verification updated", organization: org });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get & update logged-in user profile (Module 1 - Hamdan)
router.get("/profile", authMiddleware, async (req, res) => {
  try {
    const user = await AppDataSource.getRepository("User").findOne({ where: { id: req.user.id } });
    const org = await AppDataSource.getRepository("Organization").findOne({ where: { owner_user_id: req.user.id } });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || "",
      organization: org || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");
    const user = await userRepo.findOne({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    if (req.body.name) user.name = req.body.name;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    await userRepo.save(user);

    const org = await orgRepo.findOne({ where: { owner_user_id: req.user.id } });
    if (org) {
      if (req.body.organizationName) org.name = req.body.organizationName;
      if (req.body.city) org.city = req.body.city;
      if (req.body.address !== undefined) org.address = req.body.address;
      await orgRepo.save(org);
    }

    res.json({ message: "Profile updated", user: { id: user.id, name: user.name, phone: user.phone, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
