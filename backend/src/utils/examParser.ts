export interface ParsedExamClass {
  date: string;
  day: string;
  shift: number;
  course: string;
  batches: string[];
}

const BATCH_RE = /^\d{2}[MF]?$/;
const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
const DAY_MAP: Record<string, string> = {
  saturday: "SAT", sunday: "SUN", monday: "MON",
  tuesday: "TUE", wednesday: "WED", thursday: "THU", friday: "FRI",
};

export function parseDateCell(cell: string): { date: string; day: string } | null {
  const text = String(cell ?? "").trim();
  if (!text) return null;
  const m = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s*([A-Za-z]*)/);
  if (!m) return null;
  const dayNum = Number(m[1]);
  const monthNum = MONTHS[m[2].toLowerCase()];
  const yearNum = Number(m[3]);
  if (!monthNum) return null;
  const dayName = DAY_MAP[(m[4] || "").toLowerCase()] ?? "";
  const iso = `${yearNum}-${String(monthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
  return { date: iso, day: dayName };
}

// parse ONE course line: "CSE2229: Digital Logic Design (68) (24+1)"
export function parseOneCourse(line: string): { course: string; batches: string[] } | null {
  const text = String(line ?? "").trim();
  if (!text) return null;
  const colonIdx = text.indexOf(":");
  if (colonIdx === -1) return null;
  const course = text.slice(0, colonIdx).replace(/\s/g, "").toUpperCase();
  if (!course) return null;

  // first "(...)" containing digits + M/F and at least one '+'
  const batchMatch = text.match(/\(([\dMF+]+)\)/);
  if (!batchMatch) return null;
  const batches = batchMatch[1]
    .replace(/[()\s]/g, "")
    .toUpperCase()
    .split("+")
    .filter((b) => BATCH_RE.test(b));

  if (batches.length === 0) return null;
  return { course, batches };
}

// parse a whole cell that may contain MULTIPLE course lines
export function parseCourseCell(cell: string): { course: string; batches: string[] }[] {
  const text = String(cell ?? "").trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: { course: string; batches: string[] }[] = [];
  for (const line of lines) {
    const parsed = parseOneCourse(line);
    if (parsed) out.push(parsed);
  }
  return out;
}

export function parseExam(rows: string[][]): ParsedExamClass[] {
  const result: ParsedExamClass[] = [];
  let headerRowIdx = -1;
  let dateCol = 0;
  let slot1Col = 1;
  let slot2Col = 2;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const joined = row.map((c) => String(c ?? "").toLowerCase()).join(" ");
    if (joined.includes("date") && joined.includes("slot 1")) {
      headerRowIdx = i;
      row.forEach((c, idx) => {
        const t = String(c ?? "").toLowerCase();
        if (t.trim().startsWith("date")) dateCol = idx;
        if (t.includes("slot 1")) slot1Col = idx;
        if (t.includes("slot 2")) slot2Col = idx;
      });
      break;
    }
  }

  if (headerRowIdx === -1) return result;

  let currentDate = "";
  let currentDay = "";

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const firstCell = String(row[dateCol] ?? "").trim();
    if (/^\.+$/.test(firstCell)) break;

    const parsedDate = parseDateCell(firstCell);
    if (parsedDate) {
      currentDate = parsedDate.date;
      currentDay = parsedDate.day;
    } else if (!currentDate) {
      const altDate = parseDateCell(row.map((c) => String(c ?? "")).join(" "));
      if (altDate) {
        currentDate = altDate.date;
        currentDay = altDate.day;
      }
    }

    if (!currentDate) continue;

    for (const [shift, col] of [[1, slot1Col], [2, slot2Col]] as const) {
      const cell = String(row[col] ?? "").trim();
      if (!cell) continue;
      const courses = parseCourseCell(cell);
      for (const c of courses) {
        result.push({
          date: currentDate,
          day: currentDay,
          shift,
          course: c.course,
          batches: c.batches,
        });
      }
    }
  }

  return result;
}
