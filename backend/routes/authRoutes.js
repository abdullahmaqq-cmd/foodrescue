import express from "express";
import bcrypt from "bcryptjs";
import { AppDataSource } from "../data-source.js";
import { createToken, authMiddleware, requireRoles } from "../middleware/auth.js";
import { addAuditLog } from "../utils/helpers.js";

const router = express.Router();

// Register a new user (donor, ngo, volunteer, beneficiary, admin)
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, organizationName, phone, city, address, latitude, longitude, capacityKg } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const allowedRoles = ["donor", "ngo", "volunteer", "beneficiary", "admin"];
    const finalRole = allowedRoles.includes(role) ? role : "donor";

    const userRepo = AppDataSource.getRepository("User");
    const existing = await userRepo.findOne({ where: { email: email.toLowerCase() } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = userRepo.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: finalRole,
      organizationName: organizationName || name,
      phone: phone || "",
      city: city || "Lahore",
      address: address || "",
      latitude: Number(latitude) || 31.5204,
      longitude: Number(longitude) || 74.3587,
      capacityKg: Number(capacityKg) || 100,
      isVerified: finalRole === "admin" || finalRole === "volunteer" ? true : false
    });

    const saved = await userRepo.save(user);
    await addAuditLog({
      entityType: "User",
      entityId: saved.id,
      action: "Register account",
      toStatus: saved.isVerified ? "Verified" : "Pending Verification",
      actor: saved,
      note: `Role: ${saved.role}`
    });

    const token = createToken(saved);
    const { passwordHash: _, ...safeUser } = saved;
    res.status(201).json({ message: "Registered successfully", token, user: safeUser });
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
    const user = await userRepo.findOne({ where: { email: email.toLowerCase() } });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = createToken(user);
    const { passwordHash: _, ...safeUser } = user;
    res.json({ message: "Login successful", token, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get current logged-in user
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const user = await userRepo.findOne({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: "User not found" });
    const { passwordHash: _, ...safeUser } = user;
    res.json(safeUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List users (filtered by role optional)
router.get("/users", authMiddleware, async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const users = await userRepo.find();
    const roleFilter = req.query.role;
    const filtered = roleFilter ? users.filter((u) => u.role === roleFilter) : users;
    const safeUsers = filtered.map(({ passwordHash, ...rest }) => rest);
    res.json(safeUsers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin verifies or unverifies an organization/user
router.patch("/users/:id/verify", authMiddleware, requireRoles("admin"), async (req, res) => {
  try {
    const userRepo = AppDataSource.getRepository("User");
    const user = await userRepo.findOne({ where: { id: Number(req.params.id) } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const oldState = user.isVerified ? "Verified" : "Pending";
    user.isVerified = req.body.isVerified !== undefined ? Boolean(req.body.isVerified) : true;
    const saved = await userRepo.save(user);

    await addAuditLog({
      entityType: "User",
      entityId: saved.id,
      action: "Organization verification updated",
      fromStatus: oldState,
      toStatus: saved.isVerified ? "Verified" : "Pending",
      actor: req.user,
      note: req.body.note || ""
    });

    const { passwordHash: _, ...safeUser } = saved;
    res.json({ message: "Verification updated", user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
