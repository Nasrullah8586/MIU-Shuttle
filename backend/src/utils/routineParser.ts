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

export function parseCell(
  cell: string,
  minB: number,
  maxB: number
): { batches: string[]; course: string; teacher: string } | null {
  const text = (cell ?? "").trim();
  if (!text) return null;

  const upper = text.toUpperCase();
  if (upper.includes("MEETING") || upper.includes("BREAK")) return null;

  const batches: string[] = [];

  // 1. Check for combined batches with '+' (e.g., "43+44" or "43+44BPM")
  const plusMatch = text.match(/(\d{2})\s*\+\s*(\d{2})/);
  if (plusMatch) {
    const b1 = parseInt(plusMatch[1], 10);
    const b2 = parseInt(plusMatch[2], 10);
    if (b1 >= minB && b1 <= maxB) batches.push(plusMatch[1]);
    if (b2 >= minB && b2 <= maxB) batches.push(plusMatch[2]);
  } 
  
  // 2. If no '+', find single 2-digit numbers
  if (batches.length === 0) {
    const digitRuns = /\d+/g;
    let m: RegExpExecArray | null;

    while ((m = digitRuns.exec(text)) !== null) {
      const digits = m[0];
      const start = m.index;
      const end = start + digits.length;

      // Only exactly 2 digits
      if (digits.length !== 2) continue;

      const after = text[end] ?? "";
      const before = text[start - 1] ?? "";

      // Ignore times and dates
      if (after === ":" || after === "-" || before === ":" || before === "-") continue;

      // Check for M/F
      let suffix = "";
      if (/[MFmf]/.test(after) && !/[A-Za-z]/.test(text[end + 1] ?? "")) {
        suffix = after.toUpperCase();
      }

      const num = parseInt(digits, 10);
      if (num >= minB && num <= maxB) {
        batches.push(digits + suffix);
      }
    }
  }

  const uniqueBatches = [...new Set(batches)];
  if (uniqueBatches.length === 0) return null;

  // 3. Extract course
  let course = "UNKNOWN";
  let courseLetters = "";
  const courseMatch = text.match(/(?<![A-Za-z])([A-Za-z]{2,5})[\s/-]?(\d{3,4})(?!\d)/);
  if (courseMatch) {
    courseLetters = courseMatch[1].toUpperCase();
    course = courseMatch[0].replace(/[\s/]/g, "").toUpperCase();
  }

  // 4. Extract teacher
  let teacher = "UNKNOWN";
  const words = text.split(/[\s/:()+,]+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i].toUpperCase();
    if (/^[A-Z]{2,4}$/.test(w) && w !== courseLetters && w !== "M" && w !== "F") {
      teacher = w;
      break;
    }
  }

  return { batches: uniqueBatches, course, teacher };
}

export function findDepartmentName(rows: string[][]): string | null {
  for (const row of rows) {
    for (const cell of row) {
      const text = String(cell ?? "").trim();
      const match = text.match(/Department of\s+([A-Za-z\s&]+)/i);
      if (match) return match[1].trim();
    }
  }
  return null;
}

export function parseRoutine(
  rows: string[][],
  minB: number = 10,
  maxB: number = 99
): ParsedClass[] {
  const result: ParsedClass[] = [];
  let dayCol = -1;
  let currentDay = "";

  for (const row of rows) {
    if (dayCol === -1) {
      const idx = row.findIndex(
        (c) => String(c ?? "").trim().toUpperCase() === "DAY"
      );
      if (idx !== -1) dayCol = idx;
      continue;
    }
    const dayCell = String(row[dayCol] ?? "").trim().toUpperCase();
    const room = String(row[dayCol + 1] ?? "").trim();
    if (/^\.+$/.test(room)) break;
    if (DAYS.includes(dayCell)) currentDay = dayCell;
    if (!currentDay) continue;

    for (let slot = 0; slot < SLOT_START_HOURS.length; slot++) {
      const cell = String(row[dayCol + 2 + slot] ?? "").trim();
      if (!cell) continue;
      const parsed = parseCell(cell, minB, maxB);
      if (parsed) {
        result.push({ day: currentDay, slot, room: room || "Unknown Room", ...parsed });
      }
    }
  }
  return result;
}
