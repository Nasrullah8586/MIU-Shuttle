import path from "path";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/auth";
import routineRoutes from "./routes/routine";
import busRoutes from "./routes/busRoutes";
import planRoutes from "./routes/plan";
import adminsRoutes from "./routes/admins";
import departmentsRoutes from "./routes/departments";
import examsRoutes from "./routes/exams";
import batchStudentsRoutes from "./routes/batchStudents";
import eventsRoutes from "./routes/events";
import { requireAuth } from "./middleware/auth";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// API
app.use("/api/auth", authRoutes);
app.use("/api/routine", requireAuth, routineRoutes);
app.use("/api/routes", busRoutes);
app.use("/api/plan", planRoutes);
app.use("/api/admins", adminsRoutes);
app.use("/api/departments", departmentsRoutes);
app.use("/api/exams", requireAuth, examsRoutes);
app.use("/api/batch-students", batchStudentsRoutes);
app.use("/api/events", eventsRoutes);

// website: open the home page by default
app.get("/", (_req, res) => {
  res.redirect("/home/home.html");
});
app.use(express.static(path.join(__dirname, "..", "..", "frontend")));

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI as string)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(Number(PORT), "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.error("MongoDB connection failed:", err));

