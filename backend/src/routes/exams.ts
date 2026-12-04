import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { Exam } from "../models/Exam";
import { Department } from "../models/Department";
import { parseExam } from "../utils/examParser";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// list all exams (newest first)
router.get("/", async (req, res) => {
  const filter: any = {};
  if (req.query.department) filter.department = req.query.department;
  const exams = await Exam.find(filter)
    .populate("department", "code name")
    .sort({ createdAt: -1 });
  res.json(exams);
});

// upload a new exam routine
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: "No file uploaded" });
      return;
    }

    const departmentId = String(req.body?.departmentId ?? "").trim();
    const startDate = String(req.body?.startDate ?? "").trim();
    const endDate = String(req.body?.endDate ?? "").trim();

    if (!departmentId) {
      res.status(400).json({ message: "Please select a department" });
      return;
    }
    if (!startDate || !endDate) {
      res.status(400).json({ message: "Start date and end date are required" });
      return;
    }

    const department = await Department.findById(departmentId);
    if (!department) {
      res.status(404).json({ message: "Department not found" });
      return;
    }

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows: string[][] = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    const classes = parseExam(rows);
    if (classes.length === 0) {
      res.status(400).json({ message: "No exam classes found in the file" });
      return;
    }

    // keep only classes within the given date range
    const inRange = classes.filter((c) => c.date >= startDate && c.date <= endDate);
    if (inRange.length === 0) {
      res.status(400).json({
        message: "No exam classes found within the selected date range",
      });
      return;
    }

    const exam = await Exam.create({
      department: department._id,
      startDate,
      endDate,
      classes: inRange,
    });

    const batches = [...new Set(inRange.flatMap((c) => c.batches))].sort();
    res.status(201).json({
      message: "Exam routine saved",
      exam: {
        _id: exam._id,
        department: { code: department.code, name: department.name },
        startDate: exam.startDate,
        endDate: exam.endDate,
        totalExams: inRange.length,
      },
      batches,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not read the exam file" });
  }
});

// delete an exam
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Exam.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    res.json({ message: "Exam deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete the exam" });
  }
});

export default router;
