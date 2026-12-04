export {};

interface Department {
  _id: string;
  name: string;
  code: string;
}

interface ExamItem {
  _id: string;
  department: { _id: string; code: string; name: string } | string;
  startDate: string;
  endDate: string;
  classes: { date: string; shift: number; course: string; batches: string[] }[];
}

const token = localStorage.getItem("miu_token");
if (!token) window.location.replace("login.html");

const messageEl = document.getElementById("message") as HTMLElement;
const deptEl = document.getElementById("department") as HTMLSelectElement;
const startEl = document.getElementById("startDate") as HTMLInputElement;
const endEl = document.getElementById("endDate") as HTMLInputElement;
const fileEl = document.getElementById("file") as HTMLInputElement;
const formEl = document.getElementById("uploadForm") as HTMLFormElement;
const uploadBtn = document.getElementById("uploadBtn") as HTMLButtonElement;
const resultEl = document.getElementById("result") as HTMLElement;
const listEl = document.getElementById("list") as HTMLElement;

const authHeaders = () => ({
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
  try {
    const res = await fetch("/api/departments");
    const items = (await res.json()) as Department[];
    deptEl.innerHTML =
      '<option value="">-- select a department --</option>' +
      items
        .map((d) => `<option value="${d._id}">${escapeHtml(d.code)} - ${escapeHtml(d.name)}</option>`)
        .join("");
  } catch {
    showMessage("Could not load departments.");
  }
}

async function loadList(): Promise<void> {
  listEl.textContent = "Loading...";
  try {
    const res = await fetch("/api/exams", { headers: authHeaders() });
    if (!res.ok) {
      listEl.textContent = "Could not load exams.";
      return;
    }
    const items = (await res.json()) as ExamItem[];
    if (items.length === 0) {
      listEl.textContent = "No exam routines uploaded yet.";
      return;
    }

    listEl.innerHTML = items
      .map((e) => {
        const dept = typeof e.department === "string" ? "?" : e.department.code;
        return `
        <div class="dept-row">
          <div class="dept-info">
            <div class="dept-code">${escapeHtml(dept)} (${escapeHtml(e.startDate)} → ${escapeHtml(e.endDate)})</div>
            <div class="dept-name">${e.classes.length} exam sessions</div>
          </div>
          <button class="delete-btn" data-id="${e._id}">Delete</button>
        </div>`;
      })
      .join("");

    listEl.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => deleteExam(btn.dataset.id!));
    });
  } catch {
    listEl.textContent = "Could not load exams.";
  }
}

async function deleteExam(id: string): Promise<void> {
  if (!confirm("Delete this exam routine?")) return;
  try {
    const res = await fetch(`/api/exams/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) {
      showMessage("Could not delete");
      return;
    }
    showMessage("Exam deleted", true);
    await loadList();
  } catch {
    showMessage("Could not reach the server.");
  }
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  resultEl.innerHTML = "";

  if (!deptEl.value) {
    showMessage("Please select a department");
    return;
  }
  if (!startEl.value || !endEl.value) {
    showMessage("Please select start and end dates");
    return;
  }
  if (!fileEl.files || fileEl.files.length === 0) {
    showMessage("Please choose an exam file");
    return;
  }

  const formData = new FormData();
  formData.append("departmentId", deptEl.value);
  formData.append("startDate", startEl.value);
  formData.append("endDate", endEl.value);
  formData.append("file", fileEl.files[0]);

  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading...";

  try {
    const res = await fetch("/api/exams/upload", {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Could not upload");
      return;
    }

    const data = await res.json();
    resultEl.innerHTML = `
      <div style="background:#e6f4ec;border:1px solid #c8e6d5;padding:12px;border-radius:10px;">
        <p><strong>Exam saved</strong> for ${escapeHtml(data.exam.department.code)}</p>
        <p style="margin-top:6px;font-size:0.9rem;">Sessions: ${data.exam.totalExams}</p>
        <p style="margin-top:4px;font-size:0.9rem;">Batches: ${data.batches.map(escapeHtml).join(", ")}</p>
      </div>`;

    showMessage("Exam uploaded", true);
    deptEl.value = "";
    startEl.value = "";
    endEl.value = "";
    fileEl.value = "";
    await loadList();
  } catch {
    showMessage("Could not reach the server.");
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.textContent = "Upload exam";
  }
});

document.getElementById("logoutBtn")!.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

loadDepartments();
loadList();
