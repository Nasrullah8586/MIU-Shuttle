import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Admin } from "../models/Admin";

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    res.status(400).json({ message: "Email and password are required" });
    return;
  }

  const admin = await Admin.findOne({
    email: String(email).trim().toLowerCase(),
  });
  const passwordOk = admin
    ? await bcrypt.compare(String(password), admin.passwordHash)
    : false;

  if (!admin || !passwordOk) {
    res.status(401).json({ message: "Wrong email or password" });
    return;
  }

  const token = jwt.sign(
    { id: admin._id.toString(), email: admin.email, role: admin.role },
    process.env.JWT_SECRET as string,
    { expiresIn: "12h" }
  );

  res.json({ token, email: admin.email, role: admin.role });
});

export default router;
