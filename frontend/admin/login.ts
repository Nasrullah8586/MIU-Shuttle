export {};

interface LoginResponse {
  token: string;
  email: string;
  role: "super" | "admin";
}

const formEl = document.getElementById("loginForm") as HTMLFormElement;
const emailEl = document.getElementById("email") as HTMLInputElement;
const passwordEl = document.getElementById("password") as HTMLInputElement;
const submitBtn = document.getElementById("submitBtn") as HTMLButtonElement;
const messageEl = document.getElementById("message") as HTMLElement;
const togglePassBtn = document.getElementById("togglePass") as HTMLButtonElement;
const eyeOpen = document.getElementById("eyeOpen") as unknown as SVGElement;
const eyeClosed = document.getElementById("eyeClosed") as unknown as SVGElement;

togglePassBtn.addEventListener("click", () => {
  const showing = passwordEl.type === "text";
  passwordEl.type = showing ? "password" : "text";
  eyeOpen.toggleAttribute("hidden", !showing);
  eyeClosed.toggleAttribute("hidden", showing);
  togglePassBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
  togglePassBtn.setAttribute("title", showing ? "Show password" : "Hide password");
});

function showMessage(text: string, success = false): void {
  messageEl.textContent = text;
  messageEl.classList.toggle("success", success);
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");

  const email = emailEl.value.trim();
  const password = passwordEl.value;

  if (!email || !password) {
    showMessage("Please enter both email and password");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Logging in...";

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Wrong email or password");
      return;
    }

    const data = (await res.json()) as LoginResponse;
    localStorage.setItem("miu_token", data.token);
    localStorage.setItem("miu_email", data.email);
    localStorage.setItem("miu_role", data.role);

    showMessage("Login successful, redirecting...", true);
    window.location.href = "dashboard.html";
  } catch {
    showMessage("Could not reach the server. Please try again.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Log in";
  }
});
