import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Admin } from "./models/Admin";

dotenv.config();

async function main() {
  const [emailArg, password] = process.argv.slice(2);

  if (!emailArg || !password) {
    console.log("Usage: npm run create-super-admin -- <email> <password>");
    process.exit(1);
  }

  const email = emailArg.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    console.log("Please enter a valid email address");
    process.exit(1);
  }
  if (password.length < 8) {
    console.log("The password must be at least 8 characters long");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI as string);

  const existing = await Admin.findOne({ role: "super" });
  if (existing && existing.email !== email) {
    console.log("A super admin already exists with a different email");
    await mongoose.disconnect();
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await Admin.findOneAndUpdate(
    { email },
    { passwordHash, role: "super" },
    { upsert: true, returnDocument: "after" }
  );

  console.log(`Super admin "${email}" saved`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
