import { Router } from "express";
import bcrypt from "bcryptjs";
import { Admin } from "../models/Admin";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";

const router = Router();

// all admin routes need a logged-in super admin
router.use(requireAuth, requireSuperAdmin);

// list all admins (no password hashes)
router.get("/", async (_req, res) => {
  const admins = await Admin.find().select("-passwordHash").sort({ email: 1 });
  res.json(admins);
});

// add a new normal admin
router.post("/", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required" });
      return;
    }
    if (String(password).length < 8) {
      res.status(400).json({ message: "Password must be at least 8 characters" });
      return;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const admin = await Admin.create({
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role: "admin",
    });

    res.status(201).json({
      _id: admin._id,
      email: admin.email,
      role: admin.role,
    });
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(400).json({ message: "This email already exists" });
      return;
    }
    res.status(400).json({ message: "Could not add the admin" });
  }
});

// delete a normal admin (the super admin cannot be deleted)
router.delete("/:id", async (req, res) => {
  try {
    const target = await Admin.findById(req.params.id);
    if (!target) {
      res.status(404).json({ message: "Admin not found" });
      return;
    }
    if (target.role === "super") {
      res.status(400).json({ message: "The super admin cannot be deleted" });
      return;
    }
    await target.deleteOne();
    res.json({ message: "Admin deleted", id: req.params.id });
  } catch {
    res.status(400).json({ message: "Could not delete the admin" });
  }
});

export default router;
