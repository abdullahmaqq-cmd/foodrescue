import express from "express";
import bcrypt from "bcryptjs";
import { AppDataSource } from "../data-source.js";
import { createToken, authMiddleware, requireRoles } from "../middleware/auth.js";
import { addAuditLog, formatUser } from "../utils/helpers.js";

const router = express.Router();

// Register a new user and linked organization
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, organizationName, phone, city, address, latitude, longitude, capacityKg } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const allowedRoles = ["donor", "ngo", "volunteer", "beneficiary", "admin"];
    const finalRole = allowedRoles.includes(role) ? role : "donor";

    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");

    const existing = await userRepo.findOne({ where: { email: email.toLowerCase() } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const isVerified = finalRole === "admin" || finalRole === "volunteer";

    // Create normalized Organization record
    const org = orgRepo.create({
      name: organizationName || name,
      type: finalRole,
      city: city || "Lahore",
      address: address || "",
      latitude: Number(latitude) || 31.5204,
      longitude: Number(longitude) || 74.3587,
      capacityKg: Number(capacityKg) || 100,
      isVerified
    });
    const savedOrg = await orgRepo.save(org);

    const passwordHash = await bcrypt.hash(password, 10);
    const user = userRepo.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: finalRole,
      phone: phone || "",
      organizationId: savedOrg.id,
      isVerified
    });

    const saved = await userRepo.save(user);
    saved.organization = savedOrg;

    await addAuditLog({
      entityType: "User",
      entityId: saved.id,
      action: "Register account",
      toStatus: saved.isVerified ? "Verified" : "Pending Verification",
      actor: saved,
      note: `Role: ${saved.role}`
    });

    const token = createToken(saved);
    res.status(201).json({ message: "Registered successfully", token, user: formatUser(saved) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const userRepo = AppDataSource.getRepository("User");
    const user = await userRepo.findOne({
      where: { email: email.toLowerCase() },
      relations: ["organization"]
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = createToken(user);
    res.json({ message: "Login successful", token, user: formatUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get current logged-in user
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const user = await userRepo.findOne({
      where: { id: req.user.id },
      relations: ["organization"]
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(formatUser(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List users with organization join
router.get("/users", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const users = await userRepo.find({ relations: ["organization"] });
    const roleFilter = req.query.role;
    const filtered = roleFilter ? users.filter((u) => u.role === roleFilter) : users;
    res.json(filtered.map(formatUser));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin verifies or unverifies an organization/user
router.patch("/users/:id/verify", authMiddleware, requireRoles("admin"), async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const orgRepo = AppDataSource.getRepository("Organization");
    const user = await userRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ["organization"]
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    const oldState = user.isVerified ? "Verified" : "Pending";
    const nextVerified = req.body.isVerified !== undefined ? Boolean(req.body.isVerified) : true;
    user.isVerified = nextVerified;
    await userRepo.save(user);

    if (user.organization) {
      user.organization.isVerified = nextVerified;
      await orgRepo.save(user.organization);
    }

    await addAuditLog({
      entityType: "User",
      entityId: user.id,
      action: "Organization verification updated",
      fromStatus: oldState,
      toStatus: user.isVerified ? "Verified" : "Pending",
      actor: req.user,
      note: req.body.note || ""
    });

    res.json({ message: "Verification updated", user: formatUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
