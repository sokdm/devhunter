import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IExamSection { title: string; instructions?: string; timeLimitSeconds: number; questionIds: Types.ObjectId[] }
export interface IExam {
  _id: Types.ObjectId; title: string; category: string; description?: string; subject: string; instructions?: string;
  opensAt: Date; closesAt: Date; durationSeconds: number; passMark: number; requiresRegistration: boolean;
  status: "draft" | "published" | "closed"; sections: IExamSection[]; createdBy?: Types.ObjectId;
  createdAt?: Date; updatedAt?: Date;
}
const sectionSchema = new Schema<IExamSection>(
  { title: { type: String, required: true }, instructions: { type: String, maxlength: 1000 }, timeLimitSeconds: { type: Number, default: 0 }, questionIds: { type: [Schema.Types.ObjectId], ref: "Question", default: [] } },
  { _id: false },
);
const schema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 }, category: { type: String, enum: ["WAEC", "NECO", "JAMB", "SAT", "general_school", "international"], required: true, index: true },
    description: { type: String, maxlength: 1000 }, subject: { type: String, required: true, index: true }, instructions: { type: String, maxlength: 2000 },
    opensAt: { type: Date, required: true, index: true }, closesAt: { type: Date, required: true },
    durationSeconds: { type: Number, default: 3600 }, passMark: { type: Number, default: 50 },
    requiresRegistration: { type: Boolean, default: true }, status: { type: String, enum: ["draft", "published", "closed"], default: "draft", index: true },
    sections: { type: [sectionSchema], default: [] }, createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
export const Exam = (mongoose.models.Exam as Model<IExam>) ?? mongoose.model<IExam>("Exam", schema);

export interface IExamRegistration { _id: Types.ObjectId; user: Types.ObjectId; exam: Types.ObjectId; registeredAt: Date; createdAt?: Date; updatedAt?: Date }
const regSchema = new Schema<IExamRegistration>(
  { user: { type: Schema.Types.ObjectId, ref: "User", required: true }, exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true }, registeredAt: { type: Date, default: Date.now } },
  { timestamps: true, versionKey: false },
);
regSchema.index({ user: 1, exam: 1 }, { unique: true });
export const ExamRegistration = (mongoose.models.ExamRegistration as Model<IExamRegistration>) ?? mongoose.model<IExamRegistration>("ExamRegistration", regSchema);

export interface IExamAttempt {
  _id: Types.ObjectId; user: Types.ObjectId; exam: Types.ObjectId; answers: Record<string, unknown>;
  currentSection: number; status: "in_progress" | "submitted" | "expired"; startedAt: Date; deadline?: Date;
  submittedAt?: Date; timeSpentSeconds: number; results: { questionIndex: number; correct: boolean | null; marksAwarded: number; maxMarks: number }[];
  score: number; maxScore: number; percentage: number; passed: boolean; manuallyMarked: boolean;
  awardedXp: number; createdAt?: Date; updatedAt?: Date;
}
const attemptSchema = new Schema<IExamAttempt>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true, index: true },
    answers: { type: Schema.Types.Mixed, default: {} }, currentSection: { type: Number, default: 0 },
    status: { type: String, enum: ["in_progress", "submitted", "expired"], default: "in_progress" },
    startedAt: { type: Date, default: Date.now }, deadline: { type: Date }, submittedAt: { type: Date },
    timeSpentSeconds: { type: Number, default: 0 },
    // @ts-expect-error Mongoose Mixed arrays need a runtime-only definition
    results: { type: [Schema.Types.Mixed], default: [] },
    score: { type: Number, default: 0 }, maxScore: { type: Number, default: 0 }, percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false }, manuallyMarked: { type: Boolean, default: false }, awardedXp: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const ExamAttempt = (mongoose.models.ExamAttempt as Model<IExamAttempt>) ?? mongoose.model<IExamAttempt>("ExamAttempt", attemptSchema);
