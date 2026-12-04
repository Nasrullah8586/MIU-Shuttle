const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const datePicker = document.getElementById("datePicker") as HTMLInputElement;
const todayBtn = document.getElementById("todayBtn") as HTMLButtonElement;
const backToToday = document.getElementById("backToToday") as HTMLButtonElement;
const dayName = document.getElementById("dayName") as HTMLSpanElement;
const todayTag = document.getElementById("todayTag") as HTMLSpanElement;
const messageEl = document.getElementById("message") as HTMLParagraphElement;
const emptyState = document.getElementById("emptyState") as HTMLElement;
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

function formatTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

function busWord(n: number): string {
  return n === 1 ? "bus" : "buses";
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
interface PlanResponse {
  day: string;
  date: string;
  shifts: Shift[];
  batchesWithoutRouteData: string[];
  examBatchesWithoutRouteData: { department: string; batch: string; shift: number }[];
  activeEvents: { department: string; shift: string }[];
  activeExams: { department: string; batch: string; shift: number; busShift: string }[];
}

function showMessage(text: string, error = false) {
  messageEl.textContent = text;
  messageEl.className = "message" + (error ? " error" : "");
  if (!text) messageEl.className = "message";
}

function showEmpty(show: boolean) {
  emptyState.hidden = !show;
}

function renderShift(shift: Shift): HTMLElement {
  const card = document.createElement("div");
  card.className = "shift";

  const totalBuses = shift.routes.reduce((s, r) => s + r.busesNeeded, 0);

  const head = document.createElement("div");
  head.className = "shift-head";
  const h2 = document.createElement("h2");
  h2.textContent = `${formatTime(shift.departure)} bus`;
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = `${totalBuses} ${busWord(totalBuses)}`;
  head.appendChild(h2);
  head.appendChild(badge);
  card.appendChild(head);

  if (shift.routes.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No buses planned for this shift.";
    card.appendChild(empty);
  } else {
    for (const r of shift.routes) {
      const row = document.createElement("div");
      row.className = "route-row";

      const left = document.createElement("div");
      const name = document.createElement("div");
      name.className = "route-name";
      name.textContent = r.route;
      left.appendChild(name);

      const students = document.createElement("div");
      students.className = "route-students";
      students.textContent = `${r.students} student${r.students === 1 ? "" : "s"}`;
      left.appendChild(students);

      if (r.departments.length > 0) {
        const depts = document.createElement("div");
        depts.className = "route-depts";
        for (const d of r.departments) {
          const tag = document.createElement("span");
          tag.className = "route-dept-tag";
          tag.textContent = `${d.department}: ${d.students}`;
          depts.appendChild(tag);
        }
        left.appendChild(depts);
      }

      const right = document.createElement("div");
      right.className = "bus-count";
      right.innerHTML = `${r.busesNeeded}<small>${busWord(r.busesNeeded)}</small>`;

      row.appendChild(left);
      row.appendChild(right);
      card.appendChild(row);
    }
  }

  if (shift.batches.length > 0 && shift.routes.length > 0) {
    const b = document.createElement("div");
    b.className = "batches";
    b.textContent = "Batches: " + shift.batches.join(", ");
    card.appendChild(b);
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
  const examItems = plan.activeExams.map(
    (e) => `${e.department}/${e.batch} - Slot ${e.shift} (${formatTime(e.busShift)} bus)`
  );
  const eventItems = plan.activeEvents.map(
    (e) => `${e.department} - all students at ${formatTime(e.shift)}`
  );

  infoEl.appendChild(renderInfoBox("Active exams", examItems));
  infoEl.appendChild(renderInfoBox("Active events", eventItems));
}

async function loadPlan(date: string) {
  shiftsEl.innerHTML = "";
  infoEl.innerHTML = "";
  showEmpty(false);

  const day = dayShortFromIso(date);
  if (!day) {
    showMessage("Please pick a valid date", true);
    dayName.textContent = "";
    todayTag.hidden = true;
    return;
  }

  dayName.textContent = day;
  todayTag.hidden = date !== todayIso();
  showMessage("Loading...");

  try {
    const res = await fetch(`/api/plan/${day}?date=${encodeURIComponent(date)}`);
    if (res.status === 404) {
      showMessage("");
      showEmpty(true);
      return;
    }
    if (!res.ok) {
      showMessage("Could not load the bus plan. Please try again.", true);
      return;
    }
    const plan: PlanResponse = await res.json();
    showMessage(date === todayIso() ? "Today's bus plan" : "Bus plan for this date");
    for (const shift of plan.shifts) {
      shiftsEl.appendChild(renderShift(shift));
    }
    renderPlan(plan);
  } catch {
    showMessage("Network error while loading the bus plan.", true);
  }
}

function goToToday() {
  const today = todayIso();
  datePicker.value = today;
  loadPlan(today);
}

datePicker.value = todayIso();
datePicker.addEventListener("change", () => loadPlan(datePicker.value));
todayBtn.addEventListener("click", goToToday);
backToToday.addEventListener("click", goToToday);
loadPlan(datePicker.value);

export {};
