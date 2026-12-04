const token = localStorage.getItem("miu_token");
const role = localStorage.getItem("miu_role");
if (!token) {
  window.location.href = "login.html";
} else if (role !== "super") {
  window.location.href = "dashboard.html";
}

const msg = document.getElementById("message") as HTMLParagraphElement;
const listEl = document.getElementById("list") as HTMLUListElement;
const addForm = document.getElementById("addForm") as HTMLFormElement;
const emailInput = document.getElementById("email") as HTMLInputElement;
const passwordInput = document.getElementById("password") as HTMLInputElement;
const addBtn = document.getElementById("addBtn") as HTMLButtonElement;
const togglePassBtn = document.getElementById("togglePass") as HTMLButtonElement;
const eyeOpen = document.getElementById("eyeOpen") as unknown as SVGElement;
const eyeClosed = document.getElementById("eyeClosed") as unknown as SVGElement;

togglePassBtn.addEventListener("click", () => {
  const showing = passwordInput.type === "text";
  passwordInput.type = showing ? "password" : "text";
  eyeOpen.toggleAttribute("hidden", !showing);
  eyeClosed.toggleAttribute("hidden", showing);
  togglePassBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
  togglePassBtn.setAttribute("title", showing ? "Show password" : "Hide password");
});

function showMessage(text: string, ok = false) {
  msg.textContent = text;
  msg.className = "message " + (ok ? "ok" : "error");
  if (!text) msg.className = "message";
}

function authHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: "Bearer " + token,
  };
}

interface AdminRow {
  _id: string;
  email: string;
  role: "super" | "admin";
}

async function loadAdmins() {
  try {
    const res = await fetch("/api/admins", { headers: authHeaders() });
    if (res.status === 401) {
      localStorage.removeItem("miu_token");
      window.location.href = "login.html";
      return;
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage(data.message || "Could not load admins");
      return;
    }
    const admins: AdminRow[] = await res.json();
    renderAdmins(admins);
  } catch {
    showMessage("Network error while loading admins");
  }
}

function renderAdmins(admins: AdminRow[]) {
  listEl.innerHTML = "";
  if (admins.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No admins yet.";
    listEl.appendChild(li);
    return;
  }
  for (const a of admins) {
    const li = document.createElement("li");

    const left = document.createElement("span");
    left.className = "email";
    left.textContent = a.email;

    const roleTag = document.createElement("span");
    roleTag.className = "role" + (a.role === "super" ? " super" : "");
    roleTag.textContent = a.role;
    left.appendChild(roleTag);

    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.textContent = "Delete";
    delBtn.disabled = a.role === "super";
    if (a.role === "super") delBtn.title = "Super admin cannot be deleted";
    delBtn.addEventListener("click", () => deleteAdmin(a));

    li.appendChild(left);
    li.appendChild(delBtn);
    listEl.appendChild(li);
  }
}

async function deleteAdmin(a: AdminRow) {
  if (!confirm(`Delete admin ${a.email}?`)) return;
  try {
    const res = await fetch("/api/admins/" + a._id, {
      method: "DELETE",
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.message || "Could not delete the admin");
      return;
    }
    showMessage("Admin deleted", true);
    loadAdmins();
  } catch {
    showMessage("Network error while deleting the admin");
  }
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || password.length < 8) {
    showMessage("Email required and password must be at least 8 characters");
    return;
  }
  addBtn.disabled = true;
  try {
    const res = await fetch("/api/admins", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.message || "Could not add the admin");
      return;
    }
    showMessage("Admin added", true);
    addForm.reset();
    passwordInput.type = "password";
    eyeOpen.removeAttribute("hidden");
    eyeClosed.setAttribute("hidden", "");
    loadAdmins();
  } catch {
    showMessage("Network error while adding the admin");
  } finally {
    addBtn.disabled = false;
  }
});

loadAdmins();

export {};
