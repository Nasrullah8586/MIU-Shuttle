import { Router } from "express";
import { Department } from "../models/Department";
import { Routine } from "../models/Routine";
import { Exam } from "../models/Exam";
import { Event } from "../models/Event";
import { BatchStudent } from "../models/BatchStudent";
import { requireAuth } from "../middleware/auth";

const router = Router();

// list all departments (public)
router.get("/", async (_req, res) => {
  const departments = await Department.find().sort({ code: 1 });
  res.json(departments);
});

// add a department (logged-in admins only)
router.post("/", requireAuth, async (req, res) => {
  try {
    const { name, code } = req.body ?? {};
    if (!name || !code) {
      res.status(400).json({ message: "Full name and short code are required" });
      return;
    }
    const department = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
    });
    res.status(201).json(department);
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(400).json({ message: "This name or code already exists" });
      return;
    }
    res.status(400).json({ message: "Could not add the department" });
  }
});

// delete a department (logged-in admins only)
// blocked if any routine / exam / event / batch student data references it
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      res.status(404).json({ message: "Department not found" });
      return;
    }

    const [routineCount, examCount, eventCount, batchStudentCount] = await Promise.all([
      Routine.countDocuments({ department: department._id }),
      Exam.countDocuments({ department: department._id }),
      Event.countDocuments({ department: department._id }),
      BatchStudent.countDocuments({ department: department._id }),
    ]);

    const usedIn: string[] = [];
    if (routineCount > 0) usedIn.push(`class routine (${routineCount})`);
    if (examCount > 0) usedIn.push(`exam routine (${examCount})`);
    if (eventCount > 0) usedIn.push(`events (${eventCount})`);
    if (batchStudentCount > 0) usedIn.push(`batch student data (${batchStudentCount})`);

    if (usedIn.length > 0) {
      res.status(400).json({
        message: `Cannot delete: this department is used in ${usedIn.join(", ")}. Remove those records first.`,
        usedIn,
      });
      return;
    }

    await department.deleteOne();
    res.json({ message: "Department deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete the department" });
  }
});

export default router;
