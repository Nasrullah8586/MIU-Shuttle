import { Router } from "express";
import { Routine } from "../models/Routine";
import { BatchStudent } from "../models/BatchStudent";
import { Exam } from "../models/Exam";
import { Event } from "../models/Event";

const router = Router();

const EARLY_BUS_LAST_SLOT = 2; // slot 2 = 11:00

const DAY_SHORT = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function todayIso(): string {
  const now = new Date();
  const dhaka = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  return `${dhaka.getFullYear()}-${String(dhaka.getMonth() + 1).padStart(2, "0")}-${String(
    dhaka.getDate()
  ).padStart(2, "0")}`;
}

function isoFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function dayShortFromIso(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d.getTime()) ? "" : DAY_SHORT[d.getDay()];
}

interface DeptContribution {
  department: string;
  students: number;
}
interface RoutePlan {
  route: string;
  students: number;
  busesNeeded: number;
  departments: DeptContribution[];
}

router.get("/:day", async (req, res) => {
  const day = String(req.params.day).toUpperCase();
  const dateParam = String(req.query.date ?? "").trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIso();

  // class routine for this weekday
  const classes = await Routine.find({ day }).populate("department", "code name");

  // first slot per (dept, batch)
  const firstSlot = new Map<string, { department: string; batch: string; slot: number }>();
  for (const c of classes) {
    const deptCode = (c.department as any)?.code ?? "?";
    for (const b of c.batches) {
      const key = deptCode + "|" + b;
      const prev = firstSlot.get(key);
      if (!prev || c.slot < prev.slot) {
        firstSlot.set(key, { department: deptCode, batch: b, slot: c.slot });
      }
    }
  }

  // batch student data
  const batchStudents = await BatchStudent.find()
    .populate("department", "code")
    .populate("route", "name busCapacity");

  const batchStudentMap = new Map<
    string,
    { department: string; route: string; capacity: number; students: number }[]
  >();
  for (const bs of batchStudents) {
    const deptCode = (bs.department as any)?.code ?? "?";
    const key = deptCode + "|" + bs.batch;
    const arr = batchStudentMap.get(key) ?? [];
    arr.push({
      department: deptCode,
      route: (bs.route as any)?.name ?? "?",
      capacity: (bs.route as any)?.busCapacity ?? 40,
      students: bs.students,
    });
    batchStudentMap.set(key, arr);
  }

  // dept totals per route (sum across all batches, whether or not they have class)
  const deptTotals = new Map<string, Map<string, { students: number; capacity: number }>>();
  for (const [, routes] of batchStudentMap) {
    for (const r of routes) {
      const m = deptTotals.get(r.department) ?? new Map();
      const prev = m.get(r.route) ?? { students: 0, capacity: r.capacity };
      m.set(r.route, {
        students: prev.students + r.students,
        capacity: r.capacity,
      });
      deptTotals.set(r.department, m);
    }
  }

  // EXAMS active on this date
  const allExams = await Exam.find({
    startDate: { $lte: date },
    endDate: { $gte: date },
  }).populate("department", "code");

  // per (dept, batch): earliest exam shift for this date
  const examShiftByBatch = new Map<string, { dept: string; batch: string; shift: number }>();
  for (const exam of allExams) {
    const deptCode = (exam.department as any)?.code ?? "?";
    const onThatDate = exam.classes.filter((c) => c.date === date);
    for (const c of onThatDate) {
      for (const b of c.batches) {
        const key = deptCode + "|" + b;
        const prev = examShiftByBatch.get(key);
        if (!prev || c.shift < prev.shift) {
          examShiftByBatch.set(key, { dept: deptCode, batch: b, shift: c.shift });
        }
      }
    }
  }

  // EVENTS active on this date
  const events = await Event.find({ date }).populate("department", "code");
  const deptEventShift = new Map<string, "08:00" | "10:00">();
  for (const e of events) {
    const deptCode = (e.department as any)?.code ?? "?";
    const prev = deptEventShift.get(deptCode);
    if (!prev || e.shift < prev) deptEventShift.set(deptCode, e.shift as "08:00" | "10:00");
  }

  // which batches of a dept go in 08:00 shift via class routine
  const earlyBatchesPerDept = new Map<string, Set<string>>();
  for (const b of firstSlot.values()) {
    if (b.slot <= EARLY_BUS_LAST_SLOT) {
      const s = earlyBatchesPerDept.get(b.department) ?? new Set();
      s.add(b.batch);
      earlyBatchesPerDept.set(b.department, s);
    }
  }

  const buildShift = (departure: "08:00" | "10:00") => {
    const early = departure === "08:00";
    const batches = [...firstSlot.values()]
      .filter((b) => (b.slot <= EARLY_BUS_LAST_SLOT) === early)
      .sort((a, b) => (a.department + a.batch).localeCompare(b.department + b.batch));

    const totals = new Map<
      string,
      { route: string; capacity: number; departments: Map<string, number> }
    >();
    const addToRoute = (route: string, capacity: number, dept: string, students: number) => {
      const t = totals.get(route) ?? { route, capacity, departments: new Map() };
      t.departments.set(dept, (t.departments.get(dept) ?? 0) + students);
      totals.set(route, t);
    };

    // 1) class routine contributions for this shift
    for (const b of batches) {
      const key = b.department + "|" + b.batch;
      const routes = batchStudentMap.get(key) ?? [];
      for (const r of routes) addToRoute(r.route, r.capacity, r.department, r.students);
    }

    // 2) exam contributions (per batch, per shift)
    for (const [key, info] of examShiftByBatch) {
      const examDeparture = info.shift === 1 ? "08:00" : "10:00";
      if (examDeparture !== departure) continue;
      const routes = batchStudentMap.get(key) ?? [];
      // skip if this batch is already counted in the same shift via class routine
      const alreadyHere = batches.some(
        (x) => x.department === info.dept && x.batch === info.batch
      );
      if (alreadyHere) continue;
      for (const r of routes) addToRoute(r.route, r.capacity, info.dept, r.students);
    }

    // 3) event contributions
    for (const [deptCode, evShift] of deptEventShift) {
      if (evShift !== departure) continue;
      const deptRoutes = deptTotals.get(deptCode) ?? new Map();
      const alreadyEarly = earlyBatchesPerDept.get(deptCode) ?? new Set<string>();
      const subtracted = new Map<string, number>();
      for (const b of alreadyEarly) {
        const key = deptCode + "|" + b;
        const routes = batchStudentMap.get(key) ?? [];
        for (const r of routes) {
          subtracted.set(r.route, (subtracted.get(r.route) ?? 0) + r.students);
        }
      }
      for (const [route, info] of deptRoutes) {
        const take = Math.max(0, info.students - (subtracted.get(route) ?? 0));
        if (take <= 0) continue;
        addToRoute(route, info.capacity, deptCode, take);
      }
    }

    const routes: RoutePlan[] = [...totals.values()].map((t) => {
      const total = [...t.departments.values()].reduce((a, b) => a + b, 0);
      return {
        route: t.route,
        students: total,
        busesNeeded: Math.ceil(total / t.capacity),
        departments: [...t.departments.entries()].map(([d, s]) => ({
          department: d,
          students: s,
        })),
      };
    });

    return {
      departure,
      batches: batches.map((b) => `${b.department}/${b.batch}`),
      routes,
    };
  };

  const batchesWithoutRouteData: string[] = [];
  for (const [key] of firstSlot) {
    if (!batchStudentMap.has(key)) batchesWithoutRouteData.push(key);
  }

  // exam batches (on this date) that have no batch student data
  const examBatchesWithoutRouteData: { department: string; batch: string; shift: number }[] = [];
  for (const [key, info] of examShiftByBatch) {
    if (!batchStudentMap.has(key)) {
      examBatchesWithoutRouteData.push({
        department: info.dept,
        batch: info.batch,
        shift: info.shift,
      });
    }
  }
  examBatchesWithoutRouteData.sort((a, b) =>
    (a.department + a.batch).localeCompare(b.department + b.batch)
  );

  if (classes.length === 0 && events.length === 0 && allExams.length === 0) {
    res.status(404).json({ message: "No classes, exams or events for this date" });
    return;
  }

  res.json({
    day,
    date,
    shifts: [buildShift("08:00"), buildShift("10:00")],
    batchesWithoutRouteData: batchesWithoutRouteData.sort(),
    examBatchesWithoutRouteData,
    activeEvents: [...deptEventShift.entries()].map(([d, s]) => ({ department: d, shift: s })),
    activeExams: [...examShiftByBatch.entries()].map(([key, info]) => {
      const [dept, batch] = key.split("|");
      return {
        department: dept,
        batch,
        shift: info.shift,
        busShift: info.shift === 1 ? "08:00" : "10:00",
      };
    }),
  });
});

export default router;
