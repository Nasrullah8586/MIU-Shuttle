export {};

interface Department { _id: string; name: string; code: string; }
interface RouteItem { _id: string; name: string; busCapacity: number; }
interface SavedItem {
  _id: string;
  department: { code: string; name: string } | string;
  batch: string;
  route: { name: string } | string;
  students: number;
}

const token = localStorage.getItem("miu_token");
if (!token) window.location.replace("login.html");

const messageEl = document.getElementById("message") as HTMLElement;
const deptEl = document.getElementById("department") as HTMLSelectElement;
const batchEl = document.getElementById("batch") as HTMLSelectElement;
const pickForm = document.getElementById("pickForm") as HTMLFormElement;
const routesPanel = document.getElementById("routesPanel") as HTMLElement;
const routesList = document.getElementById("routesList") as HTMLElement;
const saveBtn = document.getElementById("saveBtn") as HTMLButtonElement;
const savedList = document.getElementById("savedList") as HTMLElement;

let allRoutes: RouteItem[] = [];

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

async function loadDepartments(): Promise<void> {
  const res = await fetch("/api/departments");
  const items = (await res.json()) as Department[];
  deptEl.innerHTML =
    '<option value="">-- select a department --</option>' +
    items.map((d) => `<option value="${d._id}">${escapeHtml(d.code)} - ${escapeHtml(d.name)}</option>`).join("");
}

async function loadRoutes(): Promise<void> {
  const res = await fetch("/api/routes");
  allRoutes = (await res.json()) as RouteItem[];
}

async function loadBatches(departmentId: string): Promise<void> {
  batchEl.innerHTML = '<option value="">-- select a batch --</option>';
  if (!departmentId) return;
  const res = await fetch(`/api/routine/batches?department=${departmentId}`, { headers: authHeaders() });
  if (!res.ok) {
    showMessage("Could not load batches for this department. Upload its routine first.");
    return;
  }
  const batches = (await res.json()) as string[];
  batchEl.innerHTML += batches.map((b) => `<option value="${b}">${escapeHtml(b)}</option>`).join("");
}

function renderRoutes(existing: Map<string, number>): void {
  routesList.innerHTML = allRoutes
    .map((r) => {
      const value = existing.get(r._id) ?? "";
      return `
      <div class="dept-row">
        <div class="dept-info">
          <div class="dept-code">${escapeHtml(r.name)}</div>
          <div class="dept-name">Bus capacity: ${r.busCapacity}</div>
        </div>
        <input type="number" min="0" data-route="${r._id}" value="${value}" placeholder="0"
          style="max-width:110px;padding:8px 10px;border:1px solid #cfe0d7;border-radius:8px;background:#f8fbf9;font-size:0.95rem;" />
      </div>`;
    })
    .join("");
}

async function loadExisting(departmentId: string, batch: string): Promise<Map<string, number>> {
  const res = await fetch(`/api/batch-students?department=${departmentId}&batch=${batch}`, { headers: authHeaders() });
  const items = (await res.json()) as any[];
  const map = new Map<string, number>();
  for (const i of items) {
    const rid = typeof i.route === "string" ? i.route : i.route?._id;
    if (rid) map.set(rid, i.students);
  }
  return map;
}

pickForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  if (!deptEl.value || !batchEl.value) {
    showMessage("Pick both a department and a batch");
    return;
  }
  const existing = await loadExisting(deptEl.value, batchEl.value);
  renderRoutes(existing);
  routesPanel.hidden = false;
});

deptEl.addEventListener("change", () => {
  routesPanel.hidden = true;
  loadBatches(deptEl.value);
});

saveBtn.addEventListener("click", async () => {
  if (!deptEl.value || !batchEl.value) {
    showMessage("Pick both a department and a batch");
    return;
  }
  showMessage("");
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";
  let saved = 0;
  try {
    const inputs = Array.from(routesList.querySelectorAll<HTMLInputElement>("input[data-route]"));
    for (const inp of inputs) {
      const raw = inp.value.trim();
      if (raw === "") continue;
      const students = Number(raw);
      if (!Number.isFinite(students) || students < 0) continue;
      const res = await fetch("/api/batch-students", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          departmentId: deptEl.value,
          batch: batchEl.value,
          routeId: inp.dataset.route,
          students,
        }),
      });
      if (res.ok) saved++;
    }
    showMessage(`Saved ${saved} route entries for ${batchEl.value}`, true);
    await loadSaved();
  } catch {
    showMessage("Could not save");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save batch data";
  }
});

async function loadSaved(): Promise<void> {
  savedList.textContent = "Loading...";
  const res = await fetch("/api/batch-students", { headers: authHeaders() });
  const items = (await res.json()) as SavedItem[];
  if (items.length === 0) {
    savedList.textContent = "No entries yet.";
    return;
  }
  savedList.innerHTML = items
    .map((s) => {
      const dept = typeof s.department === "string" ? "?" : s.department.code;
      const route = typeof s.route === "string" ? "?" : s.route.name;
      return `
      <div class="dept-row">
        <div class="dept-info">
          <div class="dept-code">${escapeHtml(dept)} / ${escapeHtml(s.batch)} / ${escapeHtml(route)}</div>
          <div class="dept-name">${s.students} students</div>
        </div>
        <button class="delete-btn" data-id="${s._id}">Delete</button>
      </div>`;
    })
    .join("");
  savedList.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this entry?")) return;
      const r = await fetch(`/api/batch-students/${btn.dataset.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (r.ok) {
        showMessage("Entry deleted", true);
        await loadSaved();
      } else {
        showMessage("Could not delete");
      }
    });
  });
}

document.getElementById("logoutBtn")!.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

(async () => {
  await loadDepartments();
  await loadRoutes();
  await loadSaved();
})();

