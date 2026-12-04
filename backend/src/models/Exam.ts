import { Schema, model } from "mongoose";

const examClassSchema = new Schema(
  {
    date: { type: String, required: true },
    day: { type: String },
    shift: { type: Number, enum: [1, 2], required: true },
    course: { type: String },
    batches: [{ type: String }],
  },
  { _id: false }
);

const examSchema = new Schema(
  {
    department: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    classes: [examClassSchema],
  },
  { timestamps: true }
);

examSchema.index({ department: 1, startDate: 1, endDate: 1 });

export const Exam = model("Exam", examSchema);
