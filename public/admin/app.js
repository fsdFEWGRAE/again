const API_BASE = "/api";

const loginCard = document.getElementById("login-card");
const dashboard = document.getElementById("dashboard");

const adminPasswordInput = document.getElementById("adminPassword");
const loginBtn = document.getElementById("loginBtn");
const loginError = document.getElementById("loginError");

const logoutBtn = document.getElementById("logoutBtn");

const userIdInput = document.getElementById("userId");
const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const subPlanInput = document.getElementById("subscriptionPlan");
const subExpiresInput = document.getElementById("subscriptionExpiresAt");
const isActiveInput = document.getElementById("isActive");

const createUserBtn = document.getElementById("createUserBtn");
const updateUserBtn = document.getElementById("updateUserBtn");
const formMsg = document.getElementById("formMsg");

const usersList = document.getElementById("usersList");

let adminToken = localStorage.getItem("p9_admin_token") || null;

function showLogin() {
  loginCard.classList.remove("hidden");
  dashboard.classList.add("hidden");
}

function showDashboard() {
  loginCard.classList.add("hidden");
  dashboard.classList.remove("hidden");
  fetchUsers();
}

async function adminLogin(password) {
  try {
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.message || "Login failed");
    }
    adminToken = data.token;
    localStorage.setItem("p9_admin_token", adminToken);
    adminPasswordInput.value = "";
    loginError.textContent = "";
    showDashboard();
  } catch (err) {
    loginError.textContent = err.message;
  }
}

async function fetchUsers() {
  if (!adminToken) return;
  usersList.innerHTML = "<p>Loading...</p>";

  try {
    const res = await fetch(`${API_BASE}/admin/users`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Failed to load users");
    renderUsers(data.users);
  } catch (err) {
    usersList.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function renderUsers(users) {
  if (!users || users.length === 0) {
    usersList.innerHTML = "<p>لا يوجد مستخدمين بعد.</p>";
    return;
  }
  usersList.innerHTML = "";
  users.forEach((u) => {
    const row = document.createElement("div");
    row.className = "user-row";

    const statusClass = u.isActive ? "active" : "disabled";
    const statusLabel = u.isActive ? "نشط" : "موقوف";
    const expText = u.subscriptionExpiresAt
      ? new Date(u.subscriptionExpiresAt).toLocaleString()
      : "∞";

    row.innerHTML = `
      <span>${u.username}</span>
      <span>${u.email || "-"}</span>
      <span><span class="badge ${statusClass}">${statusLabel}</span></span>
      <span>${expText}</span>
      <span class="user-actions">
        <button data-action="fill" data-id="${u.id}">تعديل</button>
        <button data-action="reset-hwid" data-id="${u.id}">Reset HWID</button>
        <button data-action="delete" data-id="${u.id}">حذف</button>
      </span>
    `;

    row.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => handleUserAction(btn, u));
    });

    usersList.appendChild(row);
  });
}

function fillForm(user) {
  userIdInput.value = user.id;
  usernameInput.value = user.username;
  emailInput.value = user.email || "";
  subPlanInput.value = user.subscriptionPlan || "premium";
  isActiveInput.value = user.isActive ? "true" : "false";

  if (user.subscriptionExpiresAt) {
    const d = new Date(user.subscriptionExpiresAt);
    const iso = d.toISOString().slice(0, 16);
    subExpiresInput.value = iso;
  } else {
    subExpiresInput.value = "";
  }
}

async function handleUserAction(btn, user) {
  const action = btn.getAttribute("data-action");
  if (action === "fill") {
    fillForm(user);
  } else if (action === "delete") {
    if (!confirm(`حذف المستخدم ${user.username}؟`)) return;
    await deleteUser(user.id);
  } else if (action === "reset-hwid") {
    if (!confirm(`Reset HWID للمستخدم ${user.username}؟`)) return;
    await resetHwid(user.id);
  }
}

async function deleteUser(id) {
  try {
    const res = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Failed to delete user");
    formMsg.textContent = "تم حذف المستخدم.";
    fetchUsers();
  } catch (err) {
    formMsg.textContent = err.message;
  }
}

async function resetHwid(id) {
  try {
    const res = await fetch(`${API_BASE}/admin/users/${id}/reset-hwid`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Failed to reset HWID");
    formMsg.textContent = "تم ترسيت HWID.";
  } catch (err) {
    formMsg.textContent = err.message;
  }
}

async function createUser() {
  const payload = {
    username: usernameInput.value.trim(),
    password: passwordInput.value.trim(),
    email: emailInput.value.trim() || undefined,
    subscriptionPlan: subPlanInput.value,
    subscriptionExpiresAt: subExpiresInput.value
      ? new Date(subExpiresInput.value).toISOString()
      : undefined
  };

  if (!payload.username || !payload.password) {
    formMsg.textContent = "Username + Password مطلوبة للإضافة.";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/admin/users`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Failed to create user");
    formMsg.textContent = "تم إضافة المستخدم.";
    passwordInput.value = "";
    fetchUsers();
  } catch (err) {
    formMsg.textContent = err.message;
  }
}

async function updateUser() {
  const id = userIdInput.value.trim();
  if (!id) {
    formMsg.textContent = "حط ID المستخدم للتعديل.";
    return;
  }

  const payload = {
    username: usernameInput.value.trim() || undefined,
    email: emailInput.value.trim() || undefined,
    subscriptionPlan: subPlanInput.value || undefined,
    isActive: isActiveInput.value === "true",
    subscriptionExpiresAt: subExpiresInput.value
      ? new Date(subExpiresInput.value).toISOString()
      : null
  };

  if (passwordInput.value.trim()) {
    payload.password = passwordInput.value.trim();
  }

  try {
    const res = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Failed to update user");
    formMsg.textContent = "تم تعديل المستخدم.";
    passwordInput.value = "";
    fetchUsers();
  } catch (err) {
    formMsg.textContent = err.message;
  }
}

// Events
loginBtn.addEventListener("click", () => {
  loginError.textContent = "";
  const pwd = adminPasswordInput.value.trim();
  if (!pwd) {
    loginError.textContent = "حط الباسوورد.";
    return;
  }
  adminLogin(pwd);
});

logoutBtn.addEventListener("click", () => {
  adminToken = null;
  localStorage.removeItem("p9_admin_token");
  showLogin();
});

createUserBtn.addEventListener("click", createUser);
updateUserBtn.addEventListener("click", updateUser);

// Init
if (adminToken) {
  showDashboard();
} else {
  showLogin();
}
