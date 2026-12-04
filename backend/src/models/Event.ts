import { Schema, model } from "mongoose";

const eventSchema = new Schema(
  {
    department: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    date: { type: String, required: true }, // ISO "2026-12-05"
    shift: { type: String, enum: ["08:00", "10:00"], required: true },
    note: { type: String },
  },
  { timestamps: true }
);

eventSchema.index({ department: 1, date: 1 });

export const Event = model("Event", eventSchema);
