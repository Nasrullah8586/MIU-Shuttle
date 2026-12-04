export {};

const token = localStorage.getItem("miu_token");
const email = localStorage.getItem("miu_email") ?? "";
const role = localStorage.getItem("miu_role") ?? "";

if (!token) {
  window.location.replace("login.html");
}

const whoEl = document.getElementById("who") as HTMLElement;
const logoutBtn = document.getElementById("logoutBtn") as HTMLButtonElement;
const messageEl = document.getElementById("message") as HTMLElement;
const adminCards = document.querySelectorAll<HTMLElement>(".admin-only");

whoEl.textContent = `${email} (${role})`;

if (role === "super") {
  adminCards.forEach((c) => (c.hidden = false));
}

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

// small helper other pages can reuse
(window as any).miuAuth = {
  token,
  role,
  email,
  headers(): Record<string, string> {
    return { Authorization: `Bearer ${localStorage.getItem("miu_token") ?? ""}` };
  },
};

if (!token) {
  messageEl.textContent = "Please log in first.";
}
