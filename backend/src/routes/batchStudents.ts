import { Router } from "express";
import { BatchStudent } from "../models/BatchStudent";
import { Department } from "../models/Department";
import { Route } from "../models/Route";
import { requireAuth } from "../middleware/auth";

const router = Router();

// list batch students (optionally filter by department and/or batch)
router.get("/", async (req, res) => {
  const filter: any = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.batch) filter.batch = String(req.query.batch).toUpperCase();

  const items = await BatchStudent.find(filter)
    .populate("route", "name busCapacity")
    .populate("department", "code name")
    .sort({ batch: 1 });
  res.json(items);
});

// save (upsert) how many students of a batch use a route in a department
router.post("/", requireAuth, async (req, res) => {
  try {
    const { departmentId, batch, routeId, students } = req.body ?? {};
    if (!departmentId || !batch || !routeId) {
      res.status(400).json({ message: "Department, batch and route are required" });
      return;
    }
    const count = Number(students);
    if (!Number.isFinite(count) || count < 0) {
      res.status(400).json({ message: "Invalid student number" });
      return;
    }

    const department = await Department.findById(departmentId);
    if (!department) {
      res.status(404).json({ message: "Department not found" });
      return;
    }
    const route = await Route.findById(routeId);
    if (!route) {
      res.status(404).json({ message: "Route not found" });
      return;
    }

    const item = await BatchStudent.findOneAndUpdate(
      {
        department: department._id,
        batch: String(batch).toUpperCase(),
        route: route._id,
      },
      { students: count },
      { upsert: true, returnDocument: "after", runValidators: true }
    );

    res.status(201).json(item);
  } catch {
    res.status(400).json({ message: "Could not save batch students" });
  }
});

// delete a single entry
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const deleted = await BatchStudent.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Entry not found" });
      return;
    }
    res.json({ message: "Entry deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete" });
  }
});

export default router;
