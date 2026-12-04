export {};

interface Department {
  _id: string;
  name: string;
  code: string;
}

interface UploadResponse {
  message: string;
  department: { code: string; name: string };
  fileDepartment: string | null;
  mismatch: boolean;
  totalClasses: number;
  batches: string[];
}

const token = localStorage.getItem("miu_token");
if (!token) window.location.replace("login.html");

const messageEl = document.getElementById("message") as HTMLElement;
const deptEl = document.getElementById("department") as HTMLSelectElement;
const fileEl = document.getElementById("file") as HTMLInputElement;
const formEl = document.getElementById("uploadForm") as HTMLFormElement;
const uploadBtn = document.getElementById("uploadBtn") as HTMLButtonElement;
const resultEl = document.getElementById("result") as HTMLElement;

const headers = () => ({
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

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  resultEl.innerHTML = "";

  if (!deptEl.value) {
    showMessage("Please select a department");
    return;
  }
  if (!fileEl.files || fileEl.files.length === 0) {
    showMessage("Please choose a routine file");
    return;
  }

  const formData = new FormData();
  formData.append("departmentId", deptEl.value);
  formData.append("file", fileEl.files[0]);

  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading...";

  try {
    const res = await fetch("/api/routine/upload", {
      method: "POST",
      headers: headers(),
      body: formData,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage((data as any).message || "Could not upload the routine");
      return;
    }

    const data = (await res.json()) as UploadResponse;

    const mismatchBox = data.mismatch
      ? `<div style="background:#fdecea;border:1px solid #f5c6c2;color:#c0392b;padding:12px;border-radius:10px;margin-bottom:10px;">
           <strong>Warning:</strong> You selected <em>${escapeHtml(data.department.code)}</em> but the file says
           <em>${escapeHtml(data.fileDepartment ?? "unknown")}</em>. Please double-check.
         </div>`
      : "";

    resultEl.innerHTML = `
      ${mismatchBox}
      <div style="background:#e6f4ec;border:1px solid #c8e6d5;padding:12px;border-radius:10px;">
        <p><strong>Routine saved</strong> for ${escapeHtml(data.department.code)} - ${escapeHtml(data.department.name)}</p>
        <p style="margin-top:6px;font-size:0.9rem;">Total classes: <strong>${data.totalClasses}</strong></p>
        <p style="margin-top:4px;font-size:0.9rem;">Batches found: ${data.batches.map(escapeHtml).join(", ")}</p>
      </div>
    `;

    showMessage(data.mismatch ? "Saved, but department mismatch" : "Routine uploaded", !data.mismatch);
    fileEl.value = "";
    deptEl.value = "";
  } catch {
    showMessage("Could not reach the server.");
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.textContent = "Upload routine";
  }
});

document.getElementById("logoutBtn")!.addEventListener("click", () => {
  localStorage.removeItem("miu_token");
  localStorage.removeItem("miu_email");
  localStorage.removeItem("miu_role");
  window.location.replace("login.html");
});

loadDepartments();


