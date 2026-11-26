import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

/* ── 1. Schema & Types ─────────────────────────────────────────── */
export const leadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name must be at most 120 characters"),
  phone: z
    .string()
    .trim()
    .refine((val) => {
      let digits = val.replace(/\D/g, "");
      if (digits.length === 11 && digits.startsWith("0")) {
        digits = digits.slice(1);
      } else if (digits.length === 12 && digits.startsWith("91")) {
        digits = digits.slice(2);
      }
      return digits.length === 10;
    }, "Enter a valid 10-digit mobile number"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Invalid email address")
    .max(160, "Email must be at most 160 characters"),
  city: z
    .string()
    .trim()
    .min(1, "City is required")
    .max(100, "City must be at most 100 characters"),
  state: z.string().trim().max(100).nullable().optional().or(z.literal("")),
  fullAddress: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  employmentStatus: z.enum(["EMPLOYED", "UNEMPLOYED"], {
    message: "Employment status is required",
  }),
  employmentType: z
    .string()
    .trim()
    .min(1, "Employment type is required")
    .max(100, "Employment type must be at most 100 characters"),
  totalOutstandingAmount: z.coerce
    .number({ message: "Total outstanding amount is required" })
    .gt(0, "Total outstanding amount must be greater than 0"),
  monthlyIncome: z.coerce
    .number({ message: "Monthly income is required" })
    .gt(0, "Monthly income must be greater than 0"),
  creditCardDue: z.coerce
    .number({ message: "Credit card dues is required" })
    .min(0, "Credit card dues cannot be negative"),
  personalDue: z.coerce
    .number({ message: "Personal loan dues is required" })
    .min(0, "Personal loan dues cannot be negative"),
  monthlyEmi: z.coerce.number().min(0, "Monthly EMI cannot be negative").optional().default(0),
  currentlyPayingEmis: z.enum(["YES", "NO"]).nullable().optional().or(z.literal("")),
  harassment: z.enum(["YES", "NO"]).nullable().optional().or(z.literal("")),
  serviceType: z.string().trim().max(120).nullable().optional().or(z.literal("")),
  consultingFees: z.coerce
    .number({ message: "Service fees is required" })
    .min(0, "Service fees cannot be negative"),
  status: z
    .enum(["NEW", "CALL_SCHEDULED", "INTERESTED", "NOT_INTERESTED", "CONVERTED"])
    .default("NEW"),
  assignedTo: z.string().nullable().optional().or(z.literal("")),
});

export type LeadSchema = z.infer<typeof leadSchema>;

/* ── 2. Default Values & Form Hook ─────────────────────────────── */
export const leadDefaultValues: LeadSchema = {
  fullName: "",
  phone: "",
  email: "",
  city: "",
  state: "",
  fullAddress: "",
  employmentStatus: "EMPLOYED",
  employmentType: "",
  totalOutstandingAmount: 0,
  monthlyIncome: 0,
  creditCardDue: 0,
  personalDue: 0,
  monthlyEmi: 0,
  currentlyPayingEmis: "",
  harassment: "",
  serviceType: "",
  consultingFees: 0,
  status: "NEW",
  assignedTo: "",
};

export function useLeadForm(defaultValues = leadDefaultValues) {
  return useForm<LeadSchema>({
    resolver: zodResolver(leadSchema) as any,
    defaultValues,
  });
}

/* ── 3. Options Constants ───────────────────────────────────────── */
export const serviceOptions = [
  { key: "Credit Card Debt Assistance", value: "Credit Card Debt Assistance" },
  { key: "Personal Loan Assistance", value: "Personal Loan Assistance" },
  { key: "Business Loan Restructuring", value: "Business Loan Restructuring" },
  { key: "Multiple Loans Consolidation", value: "Multiple Loans Consolidation" },
  { key: "Recovery Harassment Protection", value: "Recovery Harassment Protection" },
  { key: "General Debt Counseling", value: "General Debt Counseling" },
];

export const employmentStatusOptions = [
  { key: "EMPLOYED", value: "Employed" },
  { key: "UNEMPLOYED", value: "Unemployed" },
];

export const employmentTypeOptions = [
  { key: "Salaried", value: "Salaried" },
  { key: "Self-Employed", value: "Self-Employed" },
  { key: "Business Owner", value: "Business Owner" },
  { key: "Freelancer", value: "Freelancer" },
  { key: "Other", value: "Other" },
];

export const yesNoOptions = [
  { key: "YES", value: "Yes" },
  { key: "NO", value: "No" },
];

export const leadStatusOptions = [
  { key: "NEW", value: "New" },
  { key: "CALL_SCHEDULED", value: "Call Scheduled" },
  { key: "INTERESTED", value: "Interested" },
  { key: "NOT_INTERESTED", value: "Not Interested" },
  { key: "CONVERTED", value: "Converted" },
];

/* ── 4. Payload & Hydration Helpers ─────────────────────────────── */
export function buildLeadPayload(values: LeadSchema, canAssign: boolean) {
  return {
    personal: {
      fullName: values.fullName.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      city: values.city.trim(),
      state: values.state?.trim() || "",
      fullAddress: values.fullAddress?.trim() || "",
      employmentStatus: values.employmentStatus,
      employmentType: values.employmentType.trim(),
    },
    financial: {
      totalOutstandingAmount: Number(values.totalOutstandingAmount) || 0,
      monthlyIncome: Number(values.monthlyIncome) || 0,
      creditCardDue: Number(values.creditCardDue) || 0,
      personalDue: Number(values.personalDue) || 0,
      monthlyEmi: Number(values.monthlyEmi) || 0,
      currentlyPayingEmis: values.currentlyPayingEmis || "",
      harassment: values.harassment || "",
    },
    agreement: {
      consultingFees: Number(values.consultingFees) || 0,
    },
    serviceType: values.serviceType?.trim() || "",
    status: values.status,
    ...(canAssign ? { assignedTo: values.assignedTo || "" } : {}),
  };
}

export function mapLeadDataToForm(leadData: any): LeadSchema {
  const personal = leadData?.personal || {};
  const financial = leadData?.financial || {};
  const agreement = leadData?.agreement || {};

  return {
    fullName: personal.fullName || "",
    phone: personal.phone || "",
    email: personal.email || "",
    city: personal.city || "",
    state: personal.state || "",
    fullAddress: personal.fullAddress || "",
    employmentStatus:
      personal.employmentStatus === "UNEMPLOYED" ? "UNEMPLOYED" : "EMPLOYED",
    employmentType: personal.employmentType || "",
    totalOutstandingAmount: Number(financial.totalOutstandingAmount) || 0,
    monthlyIncome: Number(financial.monthlyIncome) || 0,
    creditCardDue: Number(financial.creditCardDue) || 0,
    personalDue: Number(financial.personalDue) || 0,
    monthlyEmi: Number(financial.monthlyEmi) || 0,
    currentlyPayingEmis:
      financial.currentlyPayingEmis === "YES" || financial.currentlyPayingEmis === "NO"
        ? financial.currentlyPayingEmis
        : "",
    harassment:
      financial.harassment === "YES" || financial.harassment === "NO"
        ? financial.harassment
        : "",
    serviceType: leadData?.serviceType || "",
    consultingFees: Number(agreement.consultingFees) || 0,
    status: leadData?.status || "NEW",
    assignedTo: leadData?.assignedTo || "",
  };
}
