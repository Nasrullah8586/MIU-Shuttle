export const DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"];
export const SLOT_START_HOURS = [9, 10, 11, 12, 13, 14, 15, 16];

export interface ParsedClass {
  day: string;
  slot: number;
  room: string;
  batches: string[];
  course: string;
  teacher: string;
}

const BATCH_RE = /^\d{2}[MF]?$/;

// a cell like "(65+64)/CSE4133/JF" or "69/MTH/2105/MRI"
export function parseCell(cell: string) {
  const parts = cell.split("/").map((p) => p.trim());
  if (parts.length < 3) return null;

  const batchPart = parts[0].replace(/[()\s]/g, "").toUpperCase();
  const batches = batchPart.split("+");
  if (!batches.every((b) => BATCH_RE.test(b))) return null;

  const teacher = parts[parts.length - 1].replace(/\s/g, "").toUpperCase();
  const course = parts
    .slice(1, -1)
    .join("")
    .replace(/\s/g, "")
    .toUpperCase();

  return { batches, course, teacher };
}

// look for a line like "Department of Computer Science & Engineering"
export function findDepartmentName(rows: string[][]): string | null {
  for (const row of rows) {
    for (const cell of row) {
      const text = String(cell ?? "").trim();
      const match = text.match(/Department of\s+(.+)/i);
      if (match) return match[1].trim();
    }
  }
  return null;
}

export function parseRoutine(rows: string[][]): ParsedClass[] {
  const result: ParsedClass[] = [];
  let dayCol = -1;
  let currentDay = "";

  for (const row of rows) {
    // find the header row (Day | Room | 9:00-10:00 ...)
    if (dayCol === -1) {
      const idx = row.findIndex(
        (c) => String(c ?? "").trim().toUpperCase() === "DAY"
      );
      if (idx !== -1) dayCol = idx;
      continue;
    }

    const dayCell = String(row[dayCol] ?? "").trim().toUpperCase();
    const room = String(row[dayCol + 1] ?? "").trim();

    if (/^\.+$/.test(room)) break; // footer starts here, stop
    if (DAYS.includes(dayCell)) currentDay = dayCell;
    if (!currentDay || !room) continue;

    for (let slot = 0; slot < SLOT_START_HOURS.length; slot++) {
      const cell = String(row[dayCol + 2 + slot] ?? "").trim();
      if (!cell) continue;

      const parsed = parseCell(cell);
      if (parsed) result.push({ day: currentDay, slot, room, ...parsed });
    }
  }

  return result;
}

