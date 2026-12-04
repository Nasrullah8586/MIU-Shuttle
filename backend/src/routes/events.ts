import { Router } from "express";
import { Event } from "../models/Event";
import { Department } from "../models/Department";
import { requireAuth } from "../middleware/auth";

const router = Router();

// list events (optionally filter by department / date)
router.get("/", async (req, res) => {
  const filter: any = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.date) filter.date = String(req.query.date);

  const events = await Event.find(filter)
    .populate("department", "code name")
    .sort({ date: 1 });
  res.json(events);
});

// create an event
router.post("/", requireAuth, async (req, res) => {
  try {
    const { departmentId, date, shift, note } = req.body ?? {};
    if (!departmentId || !date || !shift) {
      res.status(400).json({ message: "Department, date and shift are required" });
      return;
    }
    if (!["08:00", "10:00"].includes(String(shift))) {
      res.status(400).json({ message: "Shift must be 08:00 or 10:00" });
      return;
    }
    const department = await Department.findById(departmentId);
    if (!department) {
      res.status(404).json({ message: "Department not found" });
      return;
    }
    const event = await Event.create({
      department: department._id,
      date: String(date),
      shift: String(shift) as "08:00" | "10:00",
      note: note ? String(note) : undefined,
    });
    res.status(201).json(event);
  } catch {
    res.status(400).json({ message: "Could not create the event" });
  }
});

// delete an event
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const deleted = await Event.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Event not found" });
      return;
    }
    res.json({ message: "Event deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete the event" });
  }
});

export default router;

