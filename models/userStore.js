import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "..", "data");
const DATA_FILE = path.join(DATA_DIR, "users.json");

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf8");
  }
}

function loadUsers() {
  try {
    ensureDataFile();
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const data = JSON.parse(raw || "[]");
    if (!Array.isArray(data)) return [];
    return data;
  } catch (err) {
    console.error("Failed to load users.json:", err);
    return [];
  }
}

function saveUsers(users) {
  try {
    ensureDataFile();
    fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to save users.json:", err);
  }
}

function generateId() {
  return (
    Date.now().toString(36) +
    Math.random().toString(36).substring(2, 8)
  ).toUpperCase();
}

export function getAllUsers() {
  return loadUsers();
}

export function findUserById(id) {
  const users = loadUsers();
  return users.find((u) => u.id === id) || null;
}

export function findUserByUsername(username) {
  const users = loadUsers();
  return users.find(
    (u) => u.username.toLowerCase() === String(username).toLowerCase()
  ) || null;
}

export function createUser(data) {
  const users = loadUsers();
  if (users.some((u) => u.username.toLowerCase() === data.username.toLowerCase())) {
    throw new Error("Username already exists");
  }
  const now = new Date().toISOString();
  const user = {
    id: generateId(),
    username: data.username,
    passwordHash: data.passwordHash,
    email: data.email || "",
    hwidHash: data.hwidHash || null,
    isActive: data.isActive !== undefined ? data.isActive : true,
    subscriptionPlan: data.subscriptionPlan || "premium",
    subscriptionExpiresAt: data.subscriptionExpiresAt || null,
    createdAt: now,
    updatedAt: now
  };
  users.push(user);
  saveUsers(users);
  return user;
}

export function updateUser(id, patch) {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  const user = users[idx];
  const updated = {
    ...user,
    ...patch,
    updatedAt: new Date().toISOString()
  };
  users[idx] = updated;
  saveUsers(users);
  return updated;
}

export function deleteUser(id) {
  const users = loadUsers();
  const newUsers = users.filter((u) => u.id !== id);
  const deleted = newUsers.length !== users.length;
  if (deleted) {
    saveUsers(newUsers);
  }
  return deleted;
}
