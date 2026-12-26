import mongoose, { Schema, type Model, type Types } from "mongoose";
import { PLANS, type PlanId } from "@nexora/shared";

/**
 * A plan as the product team wants it advertised.
 *
 * `tier` is the entitlement template (free/go/pro/plus) that the API actually
 * enforces; the remaining fields are presentation and billing metadata that an
 * administrator can change at any time. Prices are typed in by an administrator
 * — the application never invents one — and `checkoutUrl` stays empty until a
 * payment gateway and webhook are connected, so the button can degrade to
 * "Payments coming soon" without a code change.
 */
export interface IPlan {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  tagline: string;
  description?: string;
  tier: PlanId;
  priceLabel?: string;
  amountMinor?: number;
  currency?: string;
  interval: "month" | "year" | "one_time" | "none";
  features: string[];
  badge?: string;
  highlight: boolean;
  active: boolean;
  position: number;
  ctaLabel?: string;
  checkoutUrl?: string;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const schema = new Schema<IPlan>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    tagline: { type: String, default: "", trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 600 },
    tier: { type: String, enum: PLANS, required: true, index: true },
    priceLabel: { type: String, trim: true, maxlength: 40 },
    amountMinor: { type: Number, min: 0 },
    currency: { type: String, trim: true, uppercase: true, maxlength: 3 },
    interval: { type: String, enum: ["month", "year", "one_time", "none"], default: "month" },
    features: { type: [String], default: [] },
    badge: { type: String, trim: true, maxlength: 40 },
    highlight: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },
    position: { type: Number, default: 0, index: true },
    ctaLabel: { type: String, trim: true, maxlength: 40 },
    checkoutUrl: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);

export const Plan = (mongoose.models.Plan as Model<IPlan>) ?? mongoose.model<IPlan>("Plan", schema);
