import { Schema, model } from "mongoose";

const batchStudentSchema = new Schema(
  {
    department: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    batch: { type: String, required: true, uppercase: true, trim: true },
    route: { type: Schema.Types.ObjectId, ref: "Route", required: true },
    students: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

batchStudentSchema.index(
  { department: 1, batch: 1, route: 1 },
  { unique: true }
);

export const BatchStudent = model("BatchStudent", batchStudentSchema);
