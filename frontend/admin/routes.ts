const token = localStorage.getItem("miu_token");
if (!token) {
  window.location.href = "login.html";
}

const msg = document.getElementById("message") as HTMLParagraphElement;
const listEl = document.getElementById("list") as HTMLUListElement;
const addForm = document.getElementById("addForm") as HTMLFormElement;
const nameInput = document.getElementById("name") as HTMLInputElement;
const capacityInput = document.getElementById("capacity") as HTMLInputElement;
const addBtn = document.getElementById("addBtn") as HTMLButtonElement;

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

interface RouteRow {
  _id: string;
  name: string;
  busCapacity: number;
}

async function loadRoutes() {
  try {
    const res = await fetch("/api/routes");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showMessage(data.message || "Could not load routes");
      return;
    }
    const routes: RouteRow[] = await res.json();
    renderRoutes(routes);
  } catch {
    showMessage("Network error while loading routes");
  }
}

function renderRoutes(routes: RouteRow[]) {
  listEl.innerHTML = "";
  if (routes.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No routes yet.";
    listEl.appendChild(li);
    return;
  }
  for (const r of routes) {
    const li = document.createElement("li");

    const left = document.createElement("span");
    left.className = "route-name";
    left.textContent = r.name;

    const cap = document.createElement("span");
    cap.className = "capacity";
    cap.textContent = `capacity ${r.busCapacity}`;
    left.appendChild(cap);

    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => deleteRoute(r));

    li.appendChild(left);
    li.appendChild(delBtn);
    listEl.appendChild(li);
  }
}

async function deleteRoute(r: RouteRow) {
  if (!confirm(`Delete route ${r.name}?`)) return;
  try {
    const res = await fetch("/api/routes/" + r._id, {
      method: "DELETE",
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.message || "Could not delete the route");
      return;
    }
    showMessage("Route deleted", true);
    loadRoutes();
  } catch {
    showMessage("Network error while deleting the route");
  }
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  const name = nameInput.value.trim();
  const busCapacity = Number(capacityInput.value);
  if (!name) {
    showMessage("Route name is required");
    return;
  }
  if (!Number.isFinite(busCapacity) || busCapacity < 1) {
    showMessage("Bus capacity must be a positive number");
    return;
  }
  addBtn.disabled = true;
  try {
    const res = await fetch("/api/routes", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name, busCapacity }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage(data.message || "Could not add the route");
      return;
    }
    showMessage("Route added", true);
    addForm.reset();
    capacityInput.value = "40";
    loadRoutes();
  } catch {
    showMessage("Network error while adding the route");
  } finally {
    addBtn.disabled = false;
  }
});

loadRoutes();

export {};
