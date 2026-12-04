import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthPayload {
  id: string;
  email: string;
  role: "super" | "admin";
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthPayload;
    }
  }
}

// only logged-in admins can pass
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    res.status(401).json({ message: "Please log in first" });
    return;
  }

  try {
    req.admin = jwt.verify(
      token,
      process.env.JWT_SECRET as string
    ) as unknown as AuthPayload;
    next();
  } catch {
    res.status(401).json({ message: "Login expired, please log in again" });
  }
}

// only the super admin can pass (use after requireAuth)
export function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.admin?.role !== "super") {
    res.status(403).json({ message: "Only the super admin can do this" });
    return;
  }
  next();
}
