import { Schema, model } from "mongoose";

const routineSchema = new Schema({
  department: {
    type: Schema.Types.ObjectId,
    ref: "Department",
    required: true,
  },
  day: { type: String, required: true },
  slot: { type: Number, required: true },
  room: { type: String },
  batches: [{ type: String }],
  course: { type: String },
  teacher: { type: String },
});

routineSchema.index({ department: 1, day: 1 });

export const Routine = model("Routine", routineSchema);
