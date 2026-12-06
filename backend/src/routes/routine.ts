import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { Routine } from "../models/Routine";
import { Department } from "../models/Department";
import { parseRoutine, findDepartmentName } from "../utils/routineParser";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// list all departments that have a routine saved, with class counts
router.get("/", async (_req, res) => {
  const items = await Routine.aggregate([
    { $group: { _id: "$department", totalClasses: { $sum: 1 } } },
    {
      $lookup: {
        from: "departments",
        localField: "_id",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: "$department" },
    {
      $project: {
        _id: 0,
        departmentId: "$_id",
        code: "$department.code",
        name: "$department.name",
        totalClasses: 1,
      },
    },
    { $sort: { code: 1 } },
  ]);
  res.json(items);
});

// get batches of a department (from its class routine)
router.get("/batches", async (req, res) => {
  const departmentId = String(req.query.department ?? "").trim();
  if (!departmentId) {
    res.status(400).json({ message: "department query is required" });
    return;
  }
  const items = await Routine.find({ department: departmentId }).select("batches");
  const set = new Set<string>();
  for (const r of items) for (const b of r.batches) set.add(b);
  res.json([...set].sort());
});
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: "No file uploaded" });
      return;
    }

    const departmentId = String(req.body?.departmentId ?? "").trim();
    if (!departmentId) {
      res.status(400).json({ message: "Please select a department" });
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

    // check the department written inside the file
    const fileDeptName = findDepartmentName(rows);
    let mismatch = false;
    if (fileDeptName) {
      const a = fileDeptName.trim().toLowerCase();
      const b = department.name.trim().toLowerCase();
      mismatch = !(a === b || a.includes(b) || b.includes(a));
    }

    // STOP if department mismatch
    if (mismatch) {
      res.status(400).json({
        message: `Department mismatch: You selected ${department.code} but the file says "${fileDeptName}". Please select the correct department and try again.`,
        mismatch: true,
        fileDepartment: fileDeptName,
      });
      return;
    }

    const classes = parseRoutine(rows);
    if (classes.length === 0) {
      res.status(400).json({ message: "No classes found in the routine" });
      return;
    }

    // replace only this department's routine
    await Routine.deleteMany({ department: department._id });
    await Routine.insertMany(
      classes.map((c) => ({ ...c, department: department._id }))
    );

    const batches = [...new Set(classes.flatMap((c) => c.batches))].sort();
    res.json({
      message: "Routine saved",
      department: { code: department.code, name: department.name },
      fileDepartment: fileDeptName,
      mismatch,
      totalClasses: classes.length,
      batches,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not read the routine" });
  }
});

// delete all class routines for a department
router.delete("/:departmentId", async (req, res) => {
  try {
    const departmentId = String(req.params.departmentId).trim();
    const result = await Routine.deleteMany({ department: departmentId });
    res.json({ message: "Routine deleted", deleted: result.deletedCount ?? 0 });
  } catch {
    res.status(400).json({ message: "Could not delete the routine" });
  }
});

export default router;




