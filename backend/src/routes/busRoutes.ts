import { Router } from "express";
import { Route } from "../models/Route";
import { BatchStudent } from "../models/BatchStudent";
import { requireAuth } from "../middleware/auth";

const router = Router();

// list all routes (public)
router.get("/", async (_req, res) => {
  const routes = await Route.find().sort({ name: 1 });
  res.json(routes);
});

// add a new route (logged-in admins only)
router.post("/", requireAuth, async (req, res) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const busCapacity = Number(req.body?.busCapacity ?? 40);
    if (!name) {
      res.status(400).json({ message: "Route name is required" });
      return;
    }
    if (!Number.isFinite(busCapacity) || busCapacity < 1) {
      res.status(400).json({ message: "Bus capacity must be a positive number" });
      return;
    }
    const route = await Route.create({ name, busCapacity });
    res.status(201).json(route);
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(400).json({ message: "This route already exists" });
      return;
    }
    res.status(400).json({ message: "Could not add the route" });
  }
});

// delete a route (logged-in admins only)
// blocked if any batch student data references it
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      res.status(404).json({ message: "Route not found" });
      return;
    }

    const usedCount = await BatchStudent.countDocuments({ route: route._id });
    if (usedCount > 0) {
      res.status(400).json({
        message: `Cannot delete: this route is used in ${usedCount} batch student record(s). Remove those first.`,
      });
      return;
    }

    await route.deleteOne();
    res.json({ message: "Route deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete the route" });
  }
});

export default router;
