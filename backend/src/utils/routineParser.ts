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

// Universal batch extractor
export function parseCell(cell: string) {
  if (!cell || cell.toUpperCase().includes("MEETING") || cell.toUpperCase().includes("BREAK")) {
    return null;
  }

  const batchRegex = /\b(\d{2}[MF]?[AB]?)\b/gi;
  const matches = cell.match(batchRegex) || [];
  
  const batches = [...new Set(
    matches
      .map(b => b.toUpperCase().replace(/[()]/g, ""))
      .filter(b => {
        const num = parseInt(b);
        return num >= 10 && num <= 99;
      })
  )];

  if (batches.length === 0) return null;

  let course = "UNKNOWN";
  let teacher = "UNKNOWN";
  
  const slashParts = cell.split("/").map(p => p.trim()).filter(Boolean);
  if (slashParts.length >= 2) {
    if (/^[()\d+MFAB\s]+$/i.test(slashParts[0])) {
      course = slashParts[1] || "UNKNOWN";
      teacher = slashParts[2] || slashParts[1] || "UNKNOWN";
    } else {
      course = slashParts[0].split(":")[0] || "UNKNOWN";
      teacher = slashParts[slashParts.length - 1] || "UNKNOWN";
    }
  } else {
    const colonParts = cell.split(":").map(p => p.trim());
    if (colonParts.length > 1) {
      course = colonParts[0].replace(batchRegex, "").trim() || "UNKNOWN";
      teacher = colonParts[1].split(" ").pop() || "UNKNOWN";
    } else {
      const words = cell.split(/[\s\-]+/);
      if (words.length > 1) {
        course = words[0] + (words[1] ? "-" + words[1] : "");
        teacher = words[words.length - 1] || "UNKNOWN";
      }
    }
  }

  course = course.replace(batchRegex, "").replace(/[()\s]/g, "").toUpperCase();
  teacher = teacher.replace(/[()\s]/g, "").toUpperCase();

  if (!course || course === "UNKNOWN") course = "CLASS";

  return { batches, course, teacher };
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

export function parseRoutine(rows: string[][]): ParsedClass[] {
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
    
    if (DAYS.includes(dayCell)) {
      currentDay = dayCell;
    }
    
    if (!currentDay) continue;

    for (let slot = 0; slot < SLOT_START_HOURS.length; slot++) {
      const cell = String(row[dayCol + 2 + slot] ?? "").trim();
      if (!cell) continue;

      const parsed = parseCell(cell);
      if (parsed) {
        result.push({ 
          day: currentDay, 
          slot, 
          room: room || "Unknown Room", 
          ...parsed 
        });
      }
    }
  }

  return result;
}
