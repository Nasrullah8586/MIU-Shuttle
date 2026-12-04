const token = localStorage.getItem("miu_token");
if (!token) {
  window.location.href = "login.html";
}

const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const datePicker = document.getElementById("datePicker") as HTMLInputElement;
const meta = document.getElementById("meta") as HTMLParagraphElement;
const msg = document.getElementById("message") as HTMLParagraphElement;
const shiftsEl = document.getElementById("shifts") as HTMLElement;
const infoEl = document.getElementById("info") as HTMLElement;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function dayShortFromIso(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d.getTime()) ? "" : DAY_NAMES[d.getDay()];
}

function showMessage(text: string) {
  msg.textContent = text;
  msg.className = "message " + (text ? "error" : "");
}

interface DeptContribution { department: string; students: number; }
interface RoutePlan {
  route: string;
  students: number;
  busesNeeded: number;
  departments: DeptContribution[];
}
interface Shift {
  departure: "08:00" | "10:00";
  batches: string[];
  routes: RoutePlan[];
}
interface ExamNoRoute {
  department: string;
  batch: string;
  shift: number;
}
interface PlanResponse {
  day: string;
  date: string;
  shifts: Shift[];
  batchesWithoutRouteData: string[];
  examBatchesWithoutRouteData: ExamNoRoute[];
  activeEvents: { department: string; shift: string }[];
  activeExams: { department: string; batch: string; shift: number; busShift: string }[];
}

async function loadPlan(date: string) {
  showMessage("");
  shiftsEl.innerHTML = "";
  infoEl.innerHTML = "";
  meta.textContent = "";

  const day = dayShortFromIso(date);
  if (!day) {
    showMessage("Please pick a valid date");
    return;
  }
  meta.textContent = `${day} - ${date}`;

  try {
    const res = await fetch(`/api/plan/${day}?date=${encodeURIComponent(date)}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage(data.message || "Could not load the plan for this date");
      return;
    }
    const plan: PlanResponse = await res.json();
    renderPlan(plan);
  } catch {
    showMessage("Network error while loading the plan");
  }
}

function renderShift(shift: Shift): HTMLElement {
  const card = document.createElement("div");
  card.className = "shift-card";

  const h2 = document.createElement("h2");
  h2.textContent = `${shift.departure} departure`;
  card.appendChild(h2);

  const dep = document.createElement("p");
  dep.className = "departure";
  dep.textContent = shift.routes.length
    ? `${shift.routes.length} route(s) in service`
    : "No buses needed for this shift";
  card.appendChild(dep);

  if (shift.routes.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Nothing scheduled.";
    card.appendChild(empty);
  } else {
    for (const r of shift.routes) {
      const row = document.createElement("div");
      row.className = "route-row";

      const top = document.createElement("div");
      top.className = "top";

      const name = document.createElement("span");
      name.className = "name";
      name.textContent = r.route;

      const buses = document.createElement("span");
      buses.className = "buses";
      buses.textContent = `${r.busesNeeded} bus${r.busesNeeded === 1 ? "" : "es"}`;

      top.appendChild(name);
      top.appendChild(buses);

      const students = document.createElement("div");
      students.className = "students";
      students.textContent = `${r.students} student${r.students === 1 ? "" : "s"}`;

      const depts = document.createElement("div");
      depts.className = "depts";
      for (const d of r.departments) {
        const tag = document.createElement("span");
        tag.className = "dept-tag";
        tag.textContent = `${d.department}: ${d.students}`;
        depts.appendChild(tag);
      }

      row.appendChild(top);
      row.appendChild(students);
      row.appendChild(depts);
      card.appendChild(row);
    }
  }

  if (shift.batches.length > 0) {
    const bl = document.createElement("p");
    bl.className = "batches-line";
    bl.innerHTML = `<strong>Batches:</strong> ${shift.batches.join(", ")}`;
    card.appendChild(bl);
  }

  return card;
}

function renderInfoBox(title: string, items: string[]): HTMLElement {
  const box = document.createElement("div");
  box.className = "info-box";
  const h = document.createElement("h3");
  h.textContent = title;
  box.appendChild(h);
  if (items.length === 0) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "None";
    box.appendChild(p);
  } else {
    const ul = document.createElement("ul");
    for (const it of items) {
      const li = document.createElement("li");
      li.textContent = it;
      ul.appendChild(li);
    }
    box.appendChild(ul);
  }
  return box;
}

function renderPlan(plan: PlanResponse) {
  for (const shift of plan.shifts) {
    shiftsEl.appendChild(renderShift(shift));
  }

  const examItems = plan.activeExams.map(
    (e) => `${e.department}/${e.batch} - Slot ${e.shift} (${e.busShift} bus)`
  );
  const eventItems = plan.activeEvents.map((e) => `${e.department} - all students at ${e.shift}`);
  const classMissing = plan.batchesWithoutRouteData.map((b) => b.replace("|", "/"));
  const examMissing = (plan.examBatchesWithoutRouteData ?? []).map(
    (e) => `${e.department}/${e.batch} - Slot ${e.shift}`
  );

  const totalBuses = plan.shifts.reduce(
    (sum, s) => sum + s.routes.reduce((a, r) => a + r.busesNeeded, 0),
    0
  );
  const summaryBox = document.createElement("div");
  summaryBox.className = "info-box";
  const summaryH = document.createElement("h3");
  summaryH.textContent = "Total buses needed";
  summaryBox.appendChild(summaryH);
  const summaryP = document.createElement("p");
  summaryP.textContent = `${totalBuses} bus${totalBuses === 1 ? "" : "es"} across both shifts`;
  summaryBox.appendChild(summaryP);

  infoEl.appendChild(renderInfoBox("Active exams", examItems));
  infoEl.appendChild(renderInfoBox("Active events", eventItems));
  infoEl.appendChild(renderInfoBox("Class batches without route data", classMissing));
  infoEl.appendChild(renderInfoBox("Exam batches without route data", examMissing));
  infoEl.appendChild(summaryBox);
}

datePicker.value = todayIso();
datePicker.addEventListener("change", () => loadPlan(datePicker.value));
loadPlan(datePicker.value);

export {};
