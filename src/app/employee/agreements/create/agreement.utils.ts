import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

export const agreementSchema = z.object({
  leadId: z.string().trim().min(1, "Please select a lead"),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name must be at most 120 characters"),
  panNumber: z
    .string()
    .trim()
    .max(10, "PAN number must be at most 10 characters")
    .nullable()
    .optional()
    .or(z.literal("")),
  dob: z.string().nullable().optional().or(z.literal("")),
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
    .email("Invalid email address")
    .max(160)
    .nullable()
    .optional()
    .or(z.literal("")),
  startDate: z.string().nullable().optional().or(z.literal("")),
  fullAddress: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  duration: z
    .string()
    .trim()
    .min(1, "Agreement duration is required")
    .max(80, "Duration must be at most 80 characters"),
  consultingFees: z.coerce
    .number({ message: "Consultancy fees is required" })
    .min(0, "Consultancy fees cannot be negative"),
  monthlyIncome: z.coerce
    .number({ message: "Monthly income is required" })
    .min(0, "Monthly income cannot be negative"),
  executedDate: z.string().nullable().optional().or(z.literal("")),
  preparedByName: z.string().optional().or(z.literal("")),
});

export type AgreementSchema = z.infer<typeof agreementSchema>;

export interface AgreementLenderRow {
  lenderName: string;
  loanType: string;
  outstandingAmount: number;
  selected: boolean;
}

export const agreementDefaultValues: AgreementSchema = {
  leadId: "",
  fullName: "",
  panNumber: "",
  dob: "",
  phone: "",
  email: "",
  startDate: "",
  fullAddress: "",
  duration: "",
  consultingFees: 0,
  monthlyIncome: 0,
  executedDate: "",
  preparedByName: "",
};

export function useAgreementForm(defaultValues = agreementDefaultValues) {
  return useForm<AgreementSchema>({
    resolver: zodResolver(agreementSchema) as any,
    defaultValues,
  });
}

export const loanTypeOptions = [
  { value: "Credit Card", label: "Credit Card" },
  { value: "Personal Loan", label: "Personal Loan" },
  { value: "Business Loan", label: "Business Loan" },
  { value: "Consumer Durable", label: "Consumer Durable" },
  { value: "Auto Loan", label: "Auto Loan" },
  { value: "Other", label: "Other" },
];

export function buildAgreementPayload(
  values: AgreementSchema,
  lenders: AgreementLenderRow[]
) {
  const selectedLenders = lenders
    .filter(
      (l) =>
        l.selected && l.lenderName.trim() !== "" && l.loanType.trim() !== ""
    )
    .map((l) => ({
      lenderName: l.lenderName.trim(),
      loanType: l.loanType.trim(),
      outstandingAmount: Number(l.outstandingAmount) || 0,
    }));

  return {
    leadId: values.leadId,
    personal: {
      fullName: values.fullName.trim(),
      panNumber: values.panNumber?.trim().toUpperCase() || "",
      dob: values.dob || "",
      phone: values.phone.trim(),
      email: values.email?.trim() || "",
      fullAddress: values.fullAddress?.trim() || "",
    },
    lenders: selectedLenders,
    agreement: {
      duration: values.duration.trim(),
      consultingFees: Number(values.consultingFees) || 0,
      monthlyIncome: Number(values.monthlyIncome) || 0,
      startDate: values.startDate || null,
      executedDate: values.executedDate || null,
    },
  };
}

export function mapLeadInfoToAgreementForm(
  info: any,
  currentUserName: string
): {
  values: AgreementSchema;
  lenders: AgreementLenderRow[];
} {
  const personal = info?.personal || {};
  const financial = info?.financial || {};
  const agreement = info?.agreement || {};

  const lenders: AgreementLenderRow[] = (financial.lenders || []).map((l: any) => ({
    lenderName: l.lenderName || "",
    loanType: l.loanType || "Personal Loan",
    outstandingAmount: Number(l.outstandingAmount) || 0,
    selected: true,
  }));

  return {
    lenders,
    values: {
      leadId: info?.id || "",
      fullName: personal.fullName || "",
      panNumber: personal.panNumber || "",
      dob: personal.dob || "",
      phone: personal.phone || "",
      email: personal.email || "",
      startDate: agreement.startDate || "",
      fullAddress: personal.fullAddress || "",
      duration: agreement.duration || "",
      consultingFees: Number(agreement.consultingFees) || 0,
      monthlyIncome: Number(financial.monthlyIncome) || 0,
      executedDate: agreement.executedDate || "",
      preparedByName: agreement.preparedByName || currentUserName || "",
    },
  };
}

export const AGREEMENT_PLACEHOLDERS = [
  { token: "{{fullName}}", label: "Client Full Name" },
  { token: "{{panNumber}}", label: "PAN Number" },
  { token: "{{dob}}", label: "Date of Birth" },
  { token: "{{phone}}", label: "Phone" },
  { token: "{{email}}", label: "Email" },
  { token: "{{fullAddress}}", label: "Full Address" },
  { token: "{{startDate}}", label: "Start Date" },
  { token: "{{lendersList}}", label: "Lenders List (Annexure A)" },
  { token: "{{totalOutstanding}}", label: "Total Outstanding" },
  { token: "{{duration}}", label: "Agreement Duration" },
  { token: "{{consultingFees}}", label: "Monthly Fee" },
  { token: "{{totalConsultingFee}}", label: "Total Fee" },
  { token: "{{monthlyIncome}}", label: "Monthly Income" },
  { token: "{{executedDate}}", label: "Executed Date" },
  { token: "{{preparedBy}}", label: "Prepared By" },
] as const;
