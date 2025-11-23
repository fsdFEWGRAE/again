import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  findUserById
} from "../models/userStore.js";

const router = express.Router();

function adminAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ success: false, message: "No admin token" });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "P9_DEFAULT_SECRET"
    );
    if (decoded.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not admin" });
    }
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
}

// Admin login (by password only)
router.post("/login", (req, res) => {
  const { password } = req.body || {};
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!password) {
    return res
      .status(400)
      .json({ success: false, message: "Password required" });
  }
  if (!adminPassword) {
    return res.status(500).json({
      success: false,
      message: "ADMIN_PASSWORD is not set on the server"
    });
  }
  if (password !== adminPassword) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid admin password" });
  }

  const token = jwt.sign(
    { role: "admin", ts: Date.now() },
    process.env.JWT_SECRET || "P9_DEFAULT_SECRET",
    { expiresIn: "12h" }
  );

  res.json({ success: true, token });
});

// Get all users
router.get("/users", adminAuth, (req, res) => {
  const users = getAllUsers();
  res.json({
    success: true,
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      isActive: u.isActive,
      subscriptionPlan: u.subscriptionPlan,
      subscriptionExpiresAt: u.subscriptionExpiresAt,
      createdAt: u.createdAt
    }))
  });
});

// Create user
router.post("/users", adminAuth, async (req, res) => {
  const { username, password, email, subscriptionPlan, subscriptionExpiresAt } =
    req.body || {};

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: "username & password required"
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = createUser({
      username,
      passwordHash,
      email: email || "",
      subscriptionPlan: subscriptionPlan || "premium",
      subscriptionExpiresAt: subscriptionExpiresAt || null
    });

    res.status(201).json({
      success: true,
      message: "User created",
      userId: user.id
    });
  } catch (err) {
    console.error("Create user error:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Internal server error"
    });
  }
});

// Update user
router.put("/users/:id", adminAuth, async (req, res) => {
  const { id } = req.params;
  const {
    username,
    password,
    email,
    isActive,
    subscriptionPlan,
    subscriptionExpiresAt
  } = req.body || {};

  try {
    const patch = {};
    if (username !== undefined) patch.username = username;
    if (email !== undefined) patch.email = email;
    if (isActive !== undefined) patch.isActive = isActive;
    if (subscriptionPlan !== undefined) patch.subscriptionPlan = subscriptionPlan;
    if (subscriptionExpiresAt !== undefined)
      patch.subscriptionExpiresAt = subscriptionExpiresAt;

    if (password) {
      patch.passwordHash = await bcrypt.hash(password, 10);
    }

    const updated = updateUser(id, patch);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.json({ success: true, message: "User updated" });
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
});

// Delete user
router.delete("/users/:id", adminAuth, (req, res) => {
  const { id } = req.params;
  try {
    const ok = deleteUser(id);
    if (!ok) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    res.json({ success: true, message: "User deleted" });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
});

// Reset HWID
router.post("/users/:id/reset-hwid", adminAuth, (req, res) => {
  const { id } = req.params;
  try {
    const user = findUserById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    const updated = updateUser(id, { hwidHash: null });
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    res.json({ success: true, message: "HWID reset" });
  } catch (err) {
    console.error("Reset HWID error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
});

export default router;
