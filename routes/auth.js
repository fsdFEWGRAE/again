import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { findUserByUsername, updateUser } from "../models/userStore.js";

const router = express.Router();

function isSubscriptionActive(user) {
  if (!user.subscriptionExpiresAt) return true;
  return new Date() <= new Date(user.subscriptionExpiresAt);
}

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { username, password, hwid } = req.body || {};

  if (!username || !password || !hwid) {
    return res.status(400).json({
      success: false,
      message: "Missing username, password or hwid"
    });
  }

  try {
    const user = findUserByUsername(username);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is disabled"
      });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    let updatedUser = user;
    if (!user.hwidHash) {
      const hwidHash = await bcrypt.hash(hwid, 10);
      updatedUser = updateUser(user.id, { hwidHash });
    } else {
      const validHwid = await bcrypt.compare(hwid, user.hwidHash);
      if (!validHwid) {
        return res.status(403).json({
          success: false,
          message: "HWID mismatch - Device not authorized"
        });
      }
    }

    if (!isSubscriptionActive(updatedUser)) {
      return res.status(403).json({
        success: false,
        message: "Subscription expired or inactive"
      });
    }

    const token = jwt.sign(
      { userId: updatedUser.id, username: updatedUser.username },
      process.env.JWT_SECRET || "P9_DEFAULT_SECRET",
      { expiresIn: "24h" }
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        hwid: "hidden",
        subscription: {
          active: isSubscriptionActive(updatedUser),
          plan: updatedUser.subscriptionPlan,
          expires_at: updatedUser.subscriptionExpiresAt
        }
      }
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
});

// GET /api/auth/subscription/:username
router.get("/subscription/:username", (req, res) => {
  const { username } = req.params;
  try {
    const user = findUserByUsername(username);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const active = isSubscriptionActive(user);
    let daysRemaining = null;
    if (user.subscriptionExpiresAt) {
      const diffMs = new Date(user.subscriptionExpiresAt) - new Date();
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    res.json({
      success: true,
      subscription: {
        active,
        plan: user.subscriptionPlan,
        started_at: user.createdAt,
        expires_at: user.subscriptionExpiresAt,
        days_remaining: daysRemaining
      }
    });
  } catch (err) {
    console.error("Subscription error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
});

export default router;
