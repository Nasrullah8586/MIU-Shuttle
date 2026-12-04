export {};

interface Department { _id: string; name: string; code: string; }
interface EventItem {
  _id: string;
  department: { code: string; name: string } | string;
  date: string;
  shift: string;
  note?: string;
}

const token = localStorage.getItem("miu_token");
if (!token) window.location.replace("login.html");

const messageEl = document.getElementById("message") as HTMLElement;
const deptEl = document.getElementById("department") as HTMLSelectElement;
const dateEl = document.getElementById("date") as HTMLInputElement;
const shiftEl = document.getElementById("shift") as HTMLSelectElement;
const noteEl = document.getElementById("note") as HTMLInputElement;
const formEl = document.getElementById("eventForm") as HTMLFormElement;
const addBtn = document.getElementById("addBtn") as HTMLButtonElement;
const listEl = document.getElementById("list") as HTMLElement;

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("miu_token") ?? ""}`,
});

function escapeHtml(t: string): string {
  const div = document.createElement("div");
  div.textContent = t;
  return div.innerHTML;
}

function showMessage(text: string, ok = false): void {
  messageEl.textContent = text;
  messageEl.style.color = ok ? "#0f7a4a" : "#c0392b";
}

function shiftLabel(s: string): string {
  return s === "08:00" ? "8:00 AM bus" : "10:00 AM bus";
}

async function loadDepartments(): Promise<void> {
  const res = await fetch("/api/departments");
  const items = (await res.json()) as Department[];
  deptEl.innerHTML =
    '<option value="">-- select a department --</option>' +
    items.map((d) => `<option value="${d._id}">${escapeHtml(d.code)} - ${escapeHtml(d.name)}</option>`).join("");
}

async function loadList(): Promise<void> {
  listEl.textContent = "Loading...";
  const res = await fetch("/api/events");
  const items = (await res.json()) as EventItem[];
  if (items.length === 0) {
    listEl.textContent = "No events yet.";
    return;
  }
  listEl.innerHTML = items
    .map((e) => {
      const dept = typeof e.department === "string" ? "?" : e.department.code;
      return `
      <div class="dept-row">
        <div class="dept-info">
          <div class="dept-code">${escapeHtml(dept)} - ${escapeHtml(e.date)} - ${escapeHtml(shiftLabel(e.shift))}</div>
          <div class="dept-name">${escapeHtml(e.note ?? "")}</div>
        </div>
        <button class="delete-btn" data-id="${e._id}">Delete</button>
      </div>`;
    })
    .join("");
  listEl.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", () => deleteEvent(btn.dataset.id!));
  });
}

async function deleteEvent(id: string): Promise<void> {
  if (!confirm("Delete this event?")) return;
  const res = await fetch(`/api/events/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (res.ok) {
    showMessage("Event deleted", true);
    await loadList();
  } else {
    showMessage("Could not delete");
  }
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  if (!deptEl.value || !dateEl.value) {
    showMessage("Pick a department and a date");
    return;
  }
  addBtn.disabled = true;
  addBtn.textContent = "Adding...";
  try {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        departmentId: deptEl.value,
        date: dateEl.value,
        shift: shiftEl.value,
        note: noteEl.value.trim() || undefined,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Could not add");
      return;
    }
    showMessage("Event added", true);
    dateEl.value = "";
    noteEl.value = "";
    await loadList();
  } catch {
    showMessage("Could not reach the server.");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "Add event";
  }
});

document.getElementById("logoutBtn")!.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

(async () => {
  await loadDepartments();
  await loadList();
})();
