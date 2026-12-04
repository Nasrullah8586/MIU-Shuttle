export {};

interface Department {
  _id: string;
  name: string;
  code: string;
}

const token = localStorage.getItem("miu_token");
if (!token) window.location.replace("login.html");

const messageEl = document.getElementById("message") as HTMLElement;
const listEl = document.getElementById("list") as HTMLElement;
const formEl = document.getElementById("addForm") as HTMLFormElement;
const nameEl = document.getElementById("name") as HTMLInputElement;
const codeEl = document.getElementById("code") as HTMLInputElement;
const addBtn = document.getElementById("addBtn") as HTMLButtonElement;

const headers = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("miu_token") ?? ""}`,
});

function showMessage(text: string, ok = false): void {
  messageEl.textContent = text;
  messageEl.style.color = ok ? "#0f7a4a" : "#c0392b";
}

function escapeHtml(t: string): string {
  const div = document.createElement("div");
  div.textContent = t;
  return div.innerHTML;
}

async function loadList(): Promise<void> {
  listEl.textContent = "Loading...";
  try {
    const res = await fetch("/api/departments");
    const items = (await res.json()) as Department[];

    if (items.length === 0) {
      listEl.textContent = "No departments yet.";
      return;
    }

    listEl.innerHTML = items
      .map(
        (d) => `
      <div class="dept-row">
        <div class="dept-info">
          <div class="dept-code">${escapeHtml(d.code)}</div>
          <div class="dept-name">${escapeHtml(d.name)}</div>
        </div>
        <button class="delete-btn" data-id="${d._id}">Delete</button>
      </div>`
      )
      .join("");

    listEl.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => deleteDepartment(btn.dataset.id!));
    });
  } catch {
    listEl.textContent = "Could not load departments.";
  }
}

async function deleteDepartment(id: string): Promise<void> {
  if (!confirm("Delete this department?")) return;
  try {
    const res = await fetch(`/api/departments/${id}`, {
      method: "DELETE",
      headers: headers(),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Could not delete");
      return;
    }
    showMessage("Department deleted", true);
    await loadList();
  } catch {
    showMessage("Could not reach the server.");
  }
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  const name = nameEl.value.trim();
  const code = codeEl.value.trim().toUpperCase();
  if (!name || !code) {
    showMessage("Please fill both fields");
    return;
  }
  addBtn.disabled = true;
  addBtn.textContent = "Adding...";
  try {
    const res = await fetch("/api/departments", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ name, code }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Could not add");
      return;
    }
    nameEl.value = "";
    codeEl.value = "";
    showMessage("Department added", true);
    await loadList();
  } catch {
    showMessage("Could not reach the server.");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "Add department";
  }
});

document.getElementById("logoutBtn")!.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

loadList();
