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
    .min(1, "PAN number is required")
    .max(10, "PAN number must be at most 10 characters"),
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
  duration: z.coerce
    .number({ message: "Agreement duration is required" })
    .int("Agreement duration must be a whole number")
    .min(1, "Agreement duration must be at least 1 month"),
  resolutionDuration: z.coerce
    .number({ message: "Resolution duration is required" })
    .int("Resolution duration must be a whole number")
    .min(1, "Resolution duration must be at least 1 month"),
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
  isCustom?: boolean;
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
  duration: 0,
  resolutionDuration: 0,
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
  { value: "Payday Loan", label: "Payday Loan" },
  { value: "App Loan", label: "App Loan" },
  { value: "Business Loan", label: "Business Loan" },
  { value: "Consumer Durable", label: "Consumer Durable" },
  { value: "Auto Loan", label: "Auto Loan" },
  { value: "Other", label: "Other" },
  { value: "Custom", label: "Custom" },
];

const PRESET_LOAN_TYPES = new Set(
  loanTypeOptions.filter((o) => o.value !== "Custom").map((o) => o.value)
);

export function isPresetLoanType(val: string): boolean {
  return PRESET_LOAN_TYPES.has(val.trim());
}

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
      duration: Number(values.duration) || 0,
      resolutionDuration: Number(values.resolutionDuration) || 0,
      consultingFees: Number(values.consultingFees) || 0,
      monthlyIncome: Number(values.monthlyIncome) || 0,
      startDate: values.startDate || null,
      executedDate: values.executedDate || null,
    },
  };
}

function parseDurationNumber(val: unknown): number {
  if (typeof val === "number" && !Number.isNaN(val)) {
    return Math.max(0, Math.trunc(val));
  }
  if (typeof val === "string") {
    const match = val.match(/\d+/);
    if (match) return Number(match[0]) || 0;
  }
  return 0;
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

  const lenders: AgreementLenderRow[] = (financial.lenders || []).map((l: any) => {
    const lt = l.loanType || "Personal Loan";
    return {
      lenderName: l.lenderName || "",
      loanType: lt,
      outstandingAmount: Number(l.outstandingAmount) || 0,
      selected: true,
      isCustom: Boolean(lt && !isPresetLoanType(lt)),
    };
  });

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
      duration: parseDurationNumber(agreement.duration),
      resolutionDuration: parseDurationNumber(agreement.resolutionDuration),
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
  { token: "{{resolutionDuration}}", label: "Resolution Duration" },
  { token: "{{consultingFees}}", label: "Monthly Fee" },
  { token: "{{totalConsultingFee}}", label: "Total Fee" },
  { token: "{{monthlyIncome}}", label: "Monthly Income" },
  { token: "{{executedDate}}", label: "Executed Date" },
  { token: "{{preparedBy}}", label: "Prepared By" },
  { token: "{{signatureBlock}}", label: "Signature Block (2-Col)" },
  { token: "{{clientInfoTable}}", label: "Client Info Table" },
  { token: "{{lendersTable}}", label: "Lenders Table (Annexure A)" },
  { token: "{{feeScheduleTable}}", label: "Fee Schedule Table (Annexure B)" },
  { token: "{{pageBreak}}", label: "Page Break" },
] as const;

export const AGREEMENT_FOOTER_PLACEHOLDERS = [
  { token: "{{page}}", label: "Page Number" },
  { token: "{{totalPages}}", label: "Total Pages" },
  ...AGREEMENT_PLACEHOLDERS,
] as const;

export const AGREEMENT_HEADER_PLACEHOLDERS = AGREEMENT_FOOTER_PLACEHOLDERS;

const LOAN_TYPE_ALIASES: Record<string, string> = {
  cc: "Credit Card",
  "credit card": "Credit Card",
  creditcard: "Credit Card",
  pl: "Personal Loan",
  personal: "Personal Loan",
  "personal loan": "Personal Loan",
  payday: "Payday Loan",
  "payday loan": "Payday Loan",
  app: "App Loan",
  "app loan": "App Loan",
  bl: "Business Loan",
  business: "Business Loan",
  "business loan": "Business Loan",
  cd: "Consumer Durable",
  consumer: "Consumer Durable",
  "consumer durable": "Consumer Durable",
  auto: "Auto Loan",
  car: "Auto Loan",
  "car loan": "Auto Loan",
  "auto loan": "Auto Loan",
  other: "Other",
};

export function normalizeLoanType(raw: unknown): string {
  const val = String(raw ?? "").trim();
  if (!val) return "Personal Loan";
  const exact = loanTypeOptions.find(
    (opt) => opt.value.toLowerCase() === val.toLowerCase()
  );
  if (exact) return exact.value;

  const lower = val.toLowerCase();
  if (LOAN_TYPE_ALIASES[lower]) return LOAN_TYPE_ALIASES[lower];
  if (lower.includes("credit card") || /\bcc\b/.test(lower)) return "Credit Card";
  if (lower.includes("payday")) return "Payday Loan";
  if (lower.includes("app loan") || /\bapp\b/.test(lower)) return "App Loan";
  if (lower.includes("personal")) return "Personal Loan";
  if (lower.includes("business")) return "Business Loan";
  if (lower.includes("consumer")) return "Consumer Durable";
  if (lower.includes("auto") || lower.includes("car") || lower.includes("vehicle")) {
    return "Auto Loan";
  }
  return "Other";
}

function parseAmountValue(raw: unknown): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }
  const cleaned = String(raw ?? "")
    .replace(/rs\.?|inr|₹|,|\s+/gi, "")
    .trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function isAmountCell(cell: string): boolean {
  const cleaned = cell.replace(/rs\.?|inr|₹|,|\s+/gi, "").trim();
  return /^\d+(\.\d+)?$/.test(cleaned);
}

function splitTabularRow(line: string): string[] {
  if (line.includes("\t")) {
    return line.split("\t").map((c) => c.trim());
  }
  if (line.includes("|")) {
    return line
      .replace(/^\|+|\|+$/g, "")
      .split("|")
      .map((c) => c.trim());
  }
  if (/\s{2,}/.test(line)) {
    return line.split(/\s{2,}/).map((c) => c.trim());
  }
  return [line.trim()];
}

/**
 * Parses bulk lender data from either tabular text (TSV/Excel/Markdown tables like
 * `No.\tLender Name\tLoan Type\tStatus\tOutstanding`) or a JSON array.
 */
export function parseBulkLendersInput(raw: string): {
  lenders: AgreementLenderRow[];
  error: string | null;
} {
  let text = raw.trim();
  if (!text) {
    return { lenders: [], error: null };
  }

  // Handle JSON array (including ```json fenced blocks)
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    text = fenceMatch[1].trim();
  }
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        return { lenders: [], error: "Expected a JSON array of lender objects." };
      }
      const jsonLenders: AgreementLenderRow[] = [];
      for (const item of parsed) {
        if (!item || typeof item !== "object") continue;
        const obj = item as Record<string, unknown>;
        const lenderName = String(
          obj.lenderName ?? obj.lender_name ?? obj.lender ?? obj.bank ?? obj.name ?? ""
        ).trim();
        if (!lenderName) continue;
        jsonLenders.push({
          lenderName,
          loanType: normalizeLoanType(
            obj.loanType ?? obj.loan_type ?? obj.type ?? obj.category
          ),
          outstandingAmount: parseAmountValue(
            obj.outstandingAmount ?? obj.outstanding_amount ?? obj.amount ?? obj.balance
          ),
          selected: true,
        });
      }
      if (jsonLenders.length === 0) {
        return { lenders: [], error: "No valid lender entries found." };
      }
      return { lenders: jsonLenders, error: null };
    } catch {
      return { lenders: [], error: "Invalid JSON format." };
    }
  }

  // Handle tabular rows (TSV / Pipe / multi-space)
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !/^[\s|:-]+$/.test(l));

  if (lines.length === 0) {
    return { lenders: [], error: null };
  }

  let startIndex = 0;
  let lenderCol = -1;
  let typeCol = -1;
  let amountCol = -1;

  const firstCells = splitTabularRow(lines[0]);
  const lowerCells = firstCells.map((c) => c.toLowerCase());
  const looksLikeHeader =
    lowerCells.some((c) => c.includes("lender") || c.includes("bank")) ||
    (lowerCells.some((c) => c.includes("loan")) &&
      lowerCells.some(
        (c) => c.includes("outstanding") || c.includes("amount") || c.includes("balance")
      ));

  if (looksLikeHeader) {
    startIndex = 1;
    lowerCells.forEach((c, idx) => {
      if (lenderCol === -1 && (c.includes("lender") || c.includes("bank") || c === "name")) {
        lenderCol = idx;
      } else if (typeCol === -1 && (c.includes("type") || c.includes("category"))) {
        typeCol = idx;
      } else if (
        amountCol === -1 &&
        (c.includes("outstanding") || c.includes("amount") || c.includes("balance") || c.includes("due"))
      ) {
        amountCol = idx;
      }
    });
  }

  const lenders: AgreementLenderRow[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const cells = splitTabularRow(lines[i]);
    if (cells.length === 0) continue;

    let lenderName = "";
    let loanTypeRaw = "";
    let amountRaw = "";

    if (looksLikeHeader && lenderCol !== -1) {
      lenderName = (cells[lenderCol] || "").trim();
      if (typeCol !== -1) loanTypeRaw = (cells[typeCol] || "").trim();
      if (amountCol !== -1) amountRaw = (cells[amountCol] || "").trim();
    } else {
      const remaining = [...cells];
      if (remaining.length > 1 && /^\d+[.)]?$/.test(remaining[0])) {
        remaining.shift();
      }
      if (remaining.length > 0 && isAmountCell(remaining[remaining.length - 1])) {
        amountRaw = remaining.pop() || "";
      } else {
        const amtIdx = remaining.findLastIndex((c) => isAmountCell(c));
        if (amtIdx !== -1) {
          amountRaw = remaining.splice(amtIdx, 1)[0];
        }
      }
      lenderName = (remaining[0] || "").trim();
      loanTypeRaw = (remaining[1] || "").trim();
      if (/^(active|closed|inactive|settled|written off)$/i.test(loanTypeRaw)) {
        loanTypeRaw = "";
      }
    }

    if (!lenderName) continue;

    lenders.push({
      lenderName,
      loanType: normalizeLoanType(loanTypeRaw),
      outstandingAmount: parseAmountValue(amountRaw),
      selected: true,
    });
  }

  if (lenders.length === 0) {
    return {
      lenders: [],
      error: "Could not extract lenders. Paste rows with Lender Name, Loan Type, and Outstanding Amount.",
    };
  }

  return { lenders, error: null };
}

/**
 * Merges incoming lenders into existing rows by case-insensitive lenderName:
 * matching names override the existing row in place instead of creating duplicates.
 */
export function mergeLendersByName(
  existing: AgreementLenderRow[],
  incoming: AgreementLenderRow[]
): {
  lenders: AgreementLenderRow[];
  added: number;
  updatedNames: string[];
} {
  const result = existing.map((row) => ({ ...row }));
  const indexByName = new Map<string, number>();

  result.forEach((row, idx) => {
    const key = row.lenderName.trim().toLowerCase();
    if (key && !indexByName.has(key)) {
      indexByName.set(key, idx);
    }
  });

  let added = 0;
  const updatedKeySet = new Set<string>();
  const updatedNames: string[] = [];

  for (const item of incoming) {
    const cleanName = item.lenderName.trim();
    const key = cleanName.toLowerCase();
    if (!key) continue;

    const existingIdx = indexByName.get(key);
    if (existingIdx !== undefined) {
      const wasExistingBeforeBatch = existingIdx < existing.length;
      result[existingIdx] = {
        ...result[existingIdx],
        lenderName: cleanName,
        loanType: item.loanType,
        outstandingAmount: item.outstandingAmount,
        selected: true,
      };
      if (wasExistingBeforeBatch && !updatedKeySet.has(key)) {
        updatedKeySet.add(key);
        updatedNames.push(cleanName);
      }
    } else {
      indexByName.set(key, result.length);
      result.push({ ...item, lenderName: cleanName });
      added += 1;
    }
  }

  return { lenders: result, added, updatedNames };
}
