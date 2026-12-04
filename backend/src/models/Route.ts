import { Schema, model } from "mongoose";

const routeSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    busCapacity: { type: Number, required: true, default: 40, min: 1 },
  },
  { timestamps: true }
);

export const Route = model("Route", routeSchema);
