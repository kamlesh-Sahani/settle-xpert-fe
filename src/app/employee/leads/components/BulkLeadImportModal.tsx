"use client";

import React, { useMemo, useRef, useState } from "react";
import { App, InputNumber } from "antd";
import { useForm } from "react-hook-form";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { usePermission } from "@/components/auth/PermissionGuard";
import ExcelIcon from "@/common/icons/ExcelIcon";
import DynamicModal from "@/common/dynamic/DynamicModal";
import ButtonField from "@/common/basic/ButtonField";
import SelectApiField from "@/common/form/SelectApiField";
import StaticTable from "@/common/dynamic/DynamicTable/StaticTable";
import type {
  TableColumnType,
  TableDataType,
  TableRowType,
} from "@/common/dynamic/DynamicTable/types";
import { api, responseError } from "@/common/utils";

interface FieldDefinition {
  key: string;
  label: string;
  required: boolean;
}

const DEFAULT_CRM_FIELDS: FieldDefinition[] = [
  { key: "fullName", label: "Full Name", required: true },
  { key: "phone", label: "Phone Number", required: true },
  { key: "email", label: "Email Address", required: false },
  { key: "dob", label: "Date of Birth", required: false },
  { key: "panNumber", label: "PAN Number", required: false },
  { key: "maritalStatus", label: "Marital Status", required: false },
  { key: "fullAddress", label: "Full Address", required: false },
  { key: "city", label: "City", required: false },
  { key: "state", label: "State", required: false },
  { key: "employmentStatus", label: "Employment Status", required: false },
  { key: "employmentType", label: "Employment Type", required: false },
  { key: "totalOutstandingAmount", label: "Total Outstanding Amount", required: false },
  { key: "creditCardDue", label: "Credit Card Due", required: false },
  { key: "personalDue", label: "Personal Due", required: false },
  { key: "monthlyIncome", label: "Monthly Income", required: false },
  { key: "monthlyEmi", label: "Monthly EMI", required: false },
  { key: "harassment", label: "Harassment", required: false },
  { key: "serviceType", label: "Service Type", required: false },
];

const NUMERIC_FIELD_KEYS = new Set([
  "totalOutstandingAmount",
  "creditCardDue",
  "personalDue",
  "monthlyIncome",
  "monthlyEmi",
]);

const MAX_IMPORT_ROWS = 2000;

interface SkippedLead {
  row: number;
  phone: string;
  name: string;
  reason: string;
}

interface ValidatedLead {
  row: number;
  fullName: string;
  phone: string;
  email: string;
  dob: string;
  panNumber: string;
  maritalStatus: string;
  fullAddress: string;
  city: string;
  state: string;
  employmentStatus?: string;
  employmentType: string;
  serviceType: string;
  totalOutstandingAmount: number;
  creditCardDue: number;
  personalDue: number;
  monthlyIncome: number;
  monthlyEmi: number;
  harassment?: string;
  isValid: boolean;
  status: "VALID" | "INVALID" | "DUPLICATE_FILE" | "DUPLICATE_CRM";
  errorReason: string;
}

interface ValidationResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  validatedLeads: ValidatedLead[];
}

interface ImportSummary {
  totalSubmitted: number;
  createdCount: number;
  skippedCount: number;
  skippedLeads: SkippedLead[];
}

interface BulkLeadImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EmployeeOption {
  key: string;
  value: string;
  email?: string;
}

type StepType = "upload" | "map" | "preview" | "assign" | "summary";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatINR(amount?: number): string {
  return amount ? `₹${amount.toLocaleString("en-IN")}` : "—";
}

export default function BulkLeadImportModal({
  isOpen,
  onClose,
  onSuccess,
}: BulkLeadImportModalProps) {
  const { message } = App.useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canAssign = usePermission("lead:assign");

  const { control, setValue, reset } = useForm<Record<string, any>>({});

  const [currentStep, setCurrentStep] = useState<StepType>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [columns, setColumns] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<any[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, number>>({});
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [summaryTab, setSummaryTab] = useState<"created" | "skipped">("created");

  const duplicateLeads = useMemo(
    () =>
      (validationResult?.validatedLeads || []).filter(
        (l) => l.status === "DUPLICATE_CRM" || l.status === "DUPLICATE_FILE"
      ),
    [validationResult]
  );

  const initHeaderMappings = (detectedCols: string[]) => {
    const mapping: Record<string, string> = {};

    detectedCols.forEach((col, idx) => {
      const normalized = col.toLowerCase().replace(/[^a-z0-9]/g, "");
      const matchedField = DEFAULT_CRM_FIELDS.find(
        (f) =>
          f.key.toLowerCase().replace(/[^a-z0-9]/g, "") === normalized ||
          f.label.toLowerCase().replace(/[^a-z0-9]/g, "") === normalized
      );

      if (matchedField) {
        mapping[col] = matchedField.key;
        setValue(`col_map_${idx}`, matchedField.key);
      } else {
        mapping[col] = "";
        setValue(`col_map_${idx}`, undefined);
      }
    });

    setColumnMapping(mapping);
  };

  const processUploadedFile = async (uploadedFile: File) => {
    try {
      const XLSX = await import("xlsx-js-style");
      const buffer = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });

      if (!jsonData || jsonData.length < 2) {
        message.error("The spreadsheet is empty or has no data rows.");
        return;
      }

      const detectedCols = (jsonData[0] as string[]).map(
        (c, i) => String(c || "").trim() || `Column_${i + 1}`
      );
      const dataRows = jsonData
        .slice(1)
        .filter(
          (row) =>
            row &&
            row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "")
        );

      if (dataRows.length === 0) {
        message.error("The spreadsheet has no valid data rows.");
        return;
      }
      if (dataRows.length > MAX_IMPORT_ROWS) {
        message.error(`Maximum ${MAX_IMPORT_ROWS} leads allowed per import (found ${dataRows.length}).`);
        return;
      }

      setFile(uploadedFile);
      setColumns(detectedCols);
      setRawRows(dataRows);
      initHeaderMappings(detectedCols);
      setCurrentStep("map");
    } catch {
      message.error("Failed to parse file. Please upload a valid .xlsx or .csv spreadsheet.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processUploadedFile(selectedFile);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processUploadedFile(droppedFile);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const XLSX = await import("xlsx-js-style");
      const templateData = [
        [
          "Full Name",
          "Phone Number",
          "Email Address",
          "Total Outstanding Amount",
          "Monthly Income",
          "Monthly EMI",
          "City",
          "State",
          "Service Type",
        ],
        [
          "Rahul Sharma",
          "9876543210",
          "rahul.sharma@example.com",
          450000,
          45000,
          12500,
          "Pune",
          "Maharashtra",
          "Debt Settlement",
        ],
        [
          "Pooja Verma",
          "9988776655",
          "pooja.verma@example.com",
          650000,
          60000,
          18000,
          "Delhi",
          "Delhi",
          "Loan Restructuring",
        ],
      ];

      const ws = XLSX.utils.aoa_to_sheet(templateData);
      ws["!cols"] = [
        { wch: 20 },
        { wch: 15 },
        { wch: 26 },
        { wch: 24 },
        { wch: 16 },
        { wch: 14 },
        { wch: 14 },
        { wch: 16 },
        { wch: 22 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Leads_Template");
      XLSX.writeFile(wb, "SettleXpert_Lead_Import_Template.xlsx");
      message.success("Sample template downloaded!");
    } catch {
      message.error("Failed to generate sample template");
    }
  };

  const handleDownloadExistingLeads = async () => {
    if (duplicateLeads.length === 0) return;

    try {
      const XLSX = await import("xlsx-js-style");
      const rows = [
        [
          "Row",
          "Full Name",
          "Phone Number",
          "Email Address",
          "City",
          "State",
          "Service Type",
          "Total Outstanding Amount",
          "Monthly Income",
          "Monthly EMI",
          "Reason",
        ],
        ...duplicateLeads.map((l) => [
          l.row,
          l.fullName || "",
          l.phone || "",
          l.email || "",
          l.city || "",
          l.state || "",
          l.serviceType || "",
          l.totalOutstandingAmount || 0,
          l.monthlyIncome || 0,
          l.monthlyEmi || 0,
          l.errorReason || (l.status === "DUPLICATE_CRM" ? "Lead already exists in CRM" : "Duplicate in file"),
        ]),
      ];

      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [
        { wch: 8 },
        { wch: 22 },
        { wch: 15 },
        { wch: 26 },
        { wch: 14 },
        { wch: 16 },
        { wch: 20 },
        { wch: 22 },
        { wch: 16 },
        { wch: 14 },
        { wch: 34 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Existing_Leads");
      const dateStr = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `Existing_Duplicate_Leads_${dateStr}.xlsx`);
      message.success(`Downloaded ${duplicateLeads.length} existing/duplicate leads!`);
    } catch {
      message.error("Failed to generate existing leads Excel file");
    }
  };

  const getMappedLeads = () => {
    return rawRows.map((row) => {
      const lead: Record<string, any> = {};

      columns.forEach((col, idx) => {
        const mappedKey = columnMapping[col];
        if (!mappedKey) return;
        const rawVal = row[idx];
        if (rawVal === undefined || rawVal === null) return;

        const trimmed = String(rawVal).trim();
        if (NUMERIC_FIELD_KEYS.has(mappedKey)) {
          const cleanedNum = parseFloat(trimmed.replace(/[^0-9.]/g, ""));
          lead[mappedKey] = Number.isNaN(cleanedNum) ? 0 : cleanedNum;
        } else {
          lead[mappedKey] = trimmed;
        }
      });

      return lead;
    });
  };

  const isNameMapped = Object.values(columnMapping).includes("fullName");
  const isPhoneMapped = Object.values(columnMapping).includes("phone");
  const unmappedCount = columns.filter((col) => !columnMapping[col]).length;

  const handleValidateAndPreview = async () => {
    const rawLeads = getMappedLeads();
    setIsValidating(true);
    try {
      const res = await api.post("/api/v1/lead/validate-import", {
        leads: rawLeads,
      });

      if (res?.data?.success && res.data.data) {
        setValidationResult(res.data.data);
        setCurrentStep("preview");
      }
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setIsValidating(false);
    }
  };

  const totalValidLeads = validationResult?.validCount || 0;

  const totalAssignedLeads = useMemo(
    () => Object.values(assignments).reduce((sum, count) => sum + (Number(count) || 0), 0),
    [assignments]
  );

  const remainingUnassignedLeads = Math.max(0, totalValidLeads - totalAssignedLeads);
  const isOverAllocated = totalAssignedLeads > totalValidLeads;

  const fetchEmployeesForAssignment = async () => {
    if (employees.length > 0) return;
    setIsLoadingEmployees(true);
    setEmployeesError(null);
    try {
      const res = await api.get("/api/v1/emp/options", { params: { limit: 200 } });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setEmployees(list);
    } catch (err) {
      setEmployeesError(responseError(err));
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  const handleGoToAssignStep = () => {
    if (!validationResult || validationResult.validCount === 0) {
      message.warning("No valid leads available to import.");
      return;
    }
    setCurrentStep("assign");
    fetchEmployeesForAssignment();
  };

  const handleAutoDistribute = () => {
    if (employees.length === 0 || totalValidLeads === 0) return;
    const base = Math.floor(totalValidLeads / employees.length);
    const remainder = totalValidLeads % employees.length;
    const next: Record<string, number> = {};
    employees.forEach((emp, idx) => {
      next[emp.key] = base + (idx < remainder ? 1 : 0);
    });
    setAssignments(next);
  };

  const handleConfirmImport = async () => {
    if (!validationResult || validationResult.validCount === 0) {
      message.warning("No valid leads available to import.");
      return;
    }
    if (canAssign && isOverAllocated) {
      message.error("Assigned leads cannot exceed total valid leads.");
      return;
    }

    const assignedQueue: string[] = [];
    if (canAssign) {
      employees.forEach((emp) => {
        const count = Number(assignments[emp.key]) || 0;
        for (let i = 0; i < count; i++) {
          assignedQueue.push(emp.key);
        }
      });
    }

    const validLeads = validationResult.validatedLeads
      .filter((l) => l.isValid)
      .map((l, idx) => ({
        fullName: l.fullName,
        phone: l.phone,
        email: l.email,
        dob: l.dob,
        panNumber: l.panNumber,
        maritalStatus: l.maritalStatus,
        fullAddress: l.fullAddress,
        city: l.city,
        state: l.state,
        employmentStatus: l.employmentStatus,
        employmentType: l.employmentType,
        serviceType: l.serviceType,
        totalOutstandingAmount: l.totalOutstandingAmount,
        creditCardDue: l.creditCardDue,
        personalDue: l.personalDue,
        monthlyIncome: l.monthlyIncome,
        monthlyEmi: l.monthlyEmi,
        harassment: l.harassment,
        ...(canAssign && assignedQueue[idx] ? { assignedTo: assignedQueue[idx] } : {}),
      }));

    setIsSubmitting(true);
    try {
      const res = await api.post("/api/v1/lead/bulk-create", {
        leads: validLeads,
      });

      if (res?.data?.success) {
        setImportSummary(res.data.data);
        setCurrentStep("summary");
        message.success(res.data.message || "Leads imported successfully!");
      }
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetImportState = () => {
    setCurrentStep("upload");
    setFile(null);
    setColumns([]);
    setRawRows([]);
    setColumnMapping({});
    setValidationResult(null);
    setAssignments({});
    setEmployeesError(null);
    setImportSummary(null);
    setSummaryTab("created");
    reset();
  };

  const handleResetAndClose = () => {
    const hasImported = Boolean(importSummary && importSummary.createdCount > 0);
    resetImportState();
    onClose();
    if (hasImported) {
      onSuccess?.();
    }
  };

  // ─── Step 2: Column Mapping Table ────────────────────────────────────
  const mappingColumns: TableColumnType[] = [
    { id: "excelCol", title: "Excel Column", width: 220 },
    { id: "crmField", title: "CRM Lead Field", width: 340 },
    { id: "samplePreview", title: "Sample Preview", width: 280 },
  ];

  const mappingTableData: TableDataType = useMemo(() => {
    const rows: TableRowType[] = columns.map((col, idx) => {
      const previewSample = rawRows
        .slice(0, 3)
        .map((r) => r[idx])
        .filter(Boolean)
        .join(", ");

      return {
        excelCol: [{ type: "TEXT", title: col, isBold: true }],
        crmField: [
          {
            type: "CUSTOM",
            render: () => {
              const selectedField = DEFAULT_CRM_FIELDS.find((f) => f.key === columnMapping[col]);
              const initialOpt = selectedField
                ? {
                    key: selectedField.key,
                    value: `${selectedField.label}${selectedField.required ? " (Required)" : ""}`,
                  }
                : null;
              const otherMappedKeys = Object.entries(columnMapping)
                .filter(([c, v]) => c !== col && Boolean(v))
                .map(([, v]) => v);

              return (
                <SelectApiField
                  id={`col_map_${idx}`}
                  name={`col_map_${idx}`}
                  control={control}
                  className="w-full text-xs"
                  placeholder="Select CRM Field..."
                  allowClear
                  hideKeys={otherMappedKeys}
                  apiUrl="/api/v1/lead/import-fields"
                  onFormatData={(data) =>
                    data.map((f: any) => ({
                      key: f.key,
                      value: `${f.label}${f.required ? " (Required)" : ""}`,
                    }))
                  }
                  initialValue={initialOpt}
                  onChange={({ value }) => {
                    setColumnMapping((prev) => ({ ...prev, [col]: value || "" }));
                  }}
                />
              );
            },
          },
        ],
        samplePreview: [
          {
            type: "TEXT",
            title: previewSample || "Empty",
            color: previewSample ? "#6b7280" : "#d1d5db",
          },
        ],
      };
    });

    return {
      columns: mappingColumns,
      rows,
      features: { search: false, sort: false },
      isPaginated: false,
      pageNumber: 1,
      totalPages: 1,
      pageSize: 50,
      totalRows: rows.length,
      count: rows.length,
    };
  }, [columns, columnMapping, rawRows, control]);

  // ─── Step 3: Validation Preview Table ────────────────────────────────
  const previewColumns: TableColumnType[] = [
    { id: "rowNumber", title: "#", width: 60 },
    { id: "fullName", title: "Full Name", width: 170 },
    { id: "phone", title: "Phone", width: 130 },
    { id: "totalOutstanding", title: "Total Outstanding", width: 140 },
    { id: "monthlyIncome", title: "Monthly Income", width: 130 },
    { id: "city", title: "City", width: 110 },
    { id: "status", title: "Validation Status", width: 140 },
    { id: "remarks", title: "Remarks / Reason", width: 220 },
  ];

  const previewTableData: TableDataType = useMemo(() => {
    const list = validationResult?.validatedLeads || [];
    const rows: TableRowType[] = list.map((lead) => {
      let statusTitle = "Valid";
      let bgColor = "#ecfdf5";
      let textColor = "#047857";

      if (lead.status === "DUPLICATE_CRM") {
        statusTitle = "Existing (CRM)";
        bgColor = "#fffbeb";
        textColor = "#b45309";
      } else if (lead.status === "DUPLICATE_FILE") {
        statusTitle = "Duplicate (File)";
        bgColor = "#fef3c7";
        textColor = "#92400e";
      } else if (!lead.isValid) {
        statusTitle = "Invalid";
        bgColor = "#fef2f2";
        textColor = "#b91c1c";
      }

      return {
        rowNumber: [{ type: "TEXT", title: String(lead.row) }],
        fullName: [
          {
            type: "TEXT",
            title: lead.fullName || "Missing Name",
            isBold: true,
            color: lead.fullName ? undefined : "#ef4444",
          },
        ],
        phone: [
          {
            type: "TEXT",
            title: lead.phone || "Missing Phone",
            color: lead.isValid ? undefined : "#ef4444",
          },
        ],
        totalOutstanding: [{ type: "TEXT", title: formatINR(lead.totalOutstandingAmount) }],
        monthlyIncome: [{ type: "TEXT", title: formatINR(lead.monthlyIncome) }],
        city: [{ type: "TEXT", title: lead.city || "—" }],
        status: [{ type: "STATUS", title: statusTitle, bgColor, textColor }],
        remarks: [
          {
            type: "TEXT",
            title: lead.errorReason || "Ready for import",
            color: lead.errorReason ? "#b91c1c" : "#047857",
          },
        ],
      };
    });

    return {
      columns: previewColumns,
      rows,
      features: { search: true, sort: true },
      isPaginated: false,
      pageNumber: 1,
      totalPages: 1,
      pageSize: 20,
      totalRows: rows.length,
      count: rows.length,
    };
  }, [validationResult]);

  // ─── Step 4: Assign Leads Table ──────────────────────────────────────
  const assignColumns: TableColumnType[] = [
    { id: "employee", title: "Employee Name", width: 420 },
    { id: "leadCount", title: "Number of Leads", width: 220 },
  ];

  const assignTableData: TableDataType = useMemo(() => {
    const rows: TableRowType[] = employees.map((emp) => {
      const currentCount = Number(assignments[emp.key]) || 0;
      const maxAllowed = currentCount + remainingUnassignedLeads;

      return {
        employee: [
          {
            type: "CUSTOM",
            render: () => (
              <div className="flex items-center gap-2.5 py-0.5">
                <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {getInitials(emp.value)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">{emp.value}</div>
                  {emp.email && (
                    <div className="text-[11px] text-slate-400 truncate">{emp.email}</div>
                  )}
                </div>
              </div>
            ),
          },
        ],
        leadCount: [
          {
            type: "CUSTOM",
            render: () => (
              <div className="flex items-center gap-2">
                <InputNumber
                  min={0}
                  max={maxAllowed}
                  precision={0}
                  value={currentCount}
                  onChange={(val) => {
                    const parsed = Math.max(0, Math.min(maxAllowed, Number(val) || 0));
                    setAssignments((prev) => ({ ...prev, [emp.key]: parsed }));
                  }}
                  className="w-28 text-xs"
                  size="small"
                />
                <span className="text-[11px] text-slate-400">leads</span>
              </div>
            ),
          },
        ],
      };
    });

    return {
      columns: assignColumns,
      rows,
      features: { search: false, sort: false },
      isPaginated: false,
      pageNumber: 1,
      totalPages: 1,
      pageSize: 200,
      totalRows: rows.length,
      count: rows.length,
    };
  }, [employees, assignments, remainingUnassignedLeads]);

  // ─── Step 5: Summary Tables ──────────────────────────────────────────
  const createdColumns: TableColumnType[] = [
    { id: "row", title: "#", width: 60 },
    { id: "name", title: "Borrower Name", width: 180 },
    { id: "phone", title: "Phone", width: 140 },
    { id: "totalOutstanding", title: "Total Outstanding", width: 140 },
    { id: "city", title: "City", width: 120 },
    { id: "status", title: "Status", width: 150 },
  ];

  const createdTableData: TableDataType = useMemo(() => {
    const list = validationResult?.validatedLeads.filter((l) => l.isValid) || [];
    const rows: TableRowType[] = list.map((lead, idx) => ({
      row: [{ type: "TEXT", title: String(idx + 1) }],
      name: [{ type: "TEXT", title: lead.fullName || "—", isBold: true }],
      phone: [{ type: "TEXT", title: lead.phone || "—" }],
      totalOutstanding: [{ type: "TEXT", title: formatINR(lead.totalOutstandingAmount) }],
      city: [{ type: "TEXT", title: lead.city || "—" }],
      status: [
        {
          type: "STATUS",
          title: "Created in CRM",
          bgColor: "#ecfdf5",
          textColor: "#047857",
        },
      ],
    }));

    return {
      columns: createdColumns,
      rows,
      features: { search: true, sort: true },
      isPaginated: false,
      pageNumber: 1,
      totalPages: 1,
      pageSize: 20,
      totalRows: rows.length,
      count: rows.length,
    };
  }, [validationResult]);

  const skippedColumns: TableColumnType[] = [
    { id: "row", title: "Row", width: 70 },
    { id: "name", title: "Borrower Name", width: 180 },
    { id: "phone", title: "Phone", width: 140 },
    { id: "reason", title: "Reason", width: 320 },
  ];

  const skippedTableData: TableDataType = useMemo(() => {
    const list = importSummary?.skippedLeads || [];
    const rows: TableRowType[] = list.map((item) => ({
      row: [{ type: "TEXT", title: String(item.row) }],
      name: [{ type: "TEXT", title: item.name || "—", isBold: true }],
      phone: [{ type: "TEXT", title: item.phone || "—" }],
      reason: [
        {
          type: "STATUS",
          title: item.reason,
          bgColor: "#fef2f2",
          textColor: "#b91c1c",
        },
      ],
    }));

    return {
      columns: skippedColumns,
      rows,
      features: { search: true },
      isPaginated: false,
      pageNumber: 1,
      totalPages: 1,
      pageSize: 20,
      totalRows: rows.length,
      count: rows.length,
    };
  }, [importSummary]);

  return (
    <DynamicModal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      title={
        <div className="flex items-center gap-2.5">
          <span>Import Leads via Excel / CSV</span>
          {file && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-100 rounded-md text-xs text-slate-700 font-medium border border-slate-200/80">
              <ExcelIcon width={16} height={16} className="text-emerald-600 shrink-0" />
              <span className="truncate max-w-[280px]">{file.name}</span>
              <span className="text-slate-400 font-normal">•</span>
              <span className="text-[11px] text-slate-500 font-normal">
                {rawRows.length} rows
              </span>
            </div>
          )}
        </div>
      }
      className="w-[80%] max-w-[1100px] h-[90vh] max-h-[90vh] flex flex-col"
      bodyClassName="flex-1 overflow-hidden flex flex-col p-4"
      style={{ overlay: { alignItems: "center", paddingTop: 0 } }}
      close="icon"
    >
      <div className="flex flex-col h-full gap-4 min-h-0">
        {/* Stepper */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 px-2 shrink-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                currentStep !== "upload"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-primary text-white"
              }`}
            >
              {currentStep !== "upload" ? <CheckCircleOutlined /> : "1"}
            </span>
            <span
              className={`text-xs font-medium ${
                currentStep === "upload" ? "text-slate-900 font-semibold" : "text-slate-500"
              }`}
            >
              Upload File
            </span>
          </div>

          <div className="h-[1px] flex-1 bg-slate-200 mx-3" />

          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                currentStep === "preview" || currentStep === "assign" || currentStep === "summary"
                  ? "bg-emerald-100 text-emerald-700"
                  : currentStep === "map"
                  ? "bg-primary text-white"
                  : "bg-slate-100 text-slate-400"
              }`}
            >
              {currentStep === "preview" || currentStep === "assign" || currentStep === "summary" ? (
                <CheckCircleOutlined />
              ) : (
                "2"
              )}
            </span>
            <span
              className={`text-xs font-medium ${
                currentStep === "map" ? "text-slate-900 font-semibold" : "text-slate-500"
              }`}
            >
              Map Columns
            </span>
          </div>

          <div className="h-[1px] flex-1 bg-slate-200 mx-3" />

          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                currentStep === "assign" || currentStep === "summary"
                  ? "bg-emerald-100 text-emerald-700"
                  : currentStep === "preview"
                  ? "bg-primary text-white"
                  : "bg-slate-100 text-slate-400"
              }`}
            >
              {currentStep === "assign" || currentStep === "summary" ? (
                <CheckCircleOutlined />
              ) : (
                "3"
              )}
            </span>
            <span
              className={`text-xs font-medium ${
                currentStep === "preview" ? "text-slate-900 font-semibold" : "text-slate-500"
              }`}
            >
              Preview & Validate
            </span>
          </div>

          {canAssign && (
            <>
              <div className="h-[1px] flex-1 bg-slate-200 mx-3" />

              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                    currentStep === "summary"
                      ? "bg-emerald-100 text-emerald-700"
                      : currentStep === "assign"
                      ? "bg-primary text-white"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {currentStep === "summary" ? <CheckCircleOutlined /> : "4"}
                </span>
                <span
                  className={`text-xs font-medium ${
                    currentStep === "assign" ? "text-slate-900 font-semibold" : "text-slate-500"
                  }`}
                >
                  Assign Leads
                </span>
              </div>
            </>
          )}
        </div>

        {/* Step 1: File Upload */}
        {currentStep === "upload" && (
          <div className="flex flex-col flex-1 min-h-0 justify-between gap-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-primary/60 hover:bg-primary/5 transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/50 flex-1 min-h-[280px]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-3xl mb-3">
                <InboxOutlined />
              </div>
              <p className="text-base font-semibold text-slate-800 m-0">
                Click or drag & drop Excel / CSV file here
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Supports .xlsx, .xls, and .csv files (up to {MAX_IMPORT_ROWS.toLocaleString()} leads per import)
              </p>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-lg border border-slate-200/80 shrink-0">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <ExcelIcon width={18} height={18} className="text-emerald-600 shrink-0" />
                <span>Need help with column format? Use our pre-formatted template.</span>
              </div>
              <ButtonField
                type="default"
                size="small"
                onClick={handleDownloadTemplate}
                icon={<DownloadOutlined />}
                className="text-xs text-slate-700 font-medium"
              >
                Download Template
              </ButtonField>
            </div>
          </div>
        )}

        {/* Step 2: Column Mapping */}
        {currentStep === "map" && file && (
          <div className="flex flex-col flex-1 min-h-0 gap-3">
            <div className="flex-1 min-h-0 w-full border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <StaticTable filterKey="bulk-leads-mapping" staticData={mappingTableData} />
            </div>

            {(!isNameMapped || !isPhoneMapped) && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2 text-xs text-rose-800 shrink-0">
                <ExclamationCircleOutlined className="text-rose-500 text-sm mt-0.5 shrink-0" />
                <div>
                  <span className="font-semibold">Mandatory Fields Missing: </span>
                  Please map both <strong className="underline">Full Name</strong> and{" "}
                  <strong className="underline">Phone Number</strong> to continue.
                </div>
              </div>
            )}

            {isNameMapped && isPhoneMapped && (
              <div className="p-2.5 bg-amber-50/80 border border-amber-200/80 rounded-lg flex flex-col gap-1 text-xs text-amber-800 shrink-0">
                {unmappedCount > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <span>
                      <strong>{unmappedCount} Unmapped Column(s):</strong> Any unmapped column
                      will be safely ignored.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <CheckCircleOutlined className="text-emerald-600" />
                    <span>All columns mapped properly. Ready for validation!</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 shrink-0">
              <ButtonField
                type="default"
                onClick={() => setCurrentStep("upload")}
                icon={<ArrowLeftOutlined />}
              >
                Back to Upload
              </ButtonField>
              <ButtonField
                type="primary"
                disabled={!isNameMapped || !isPhoneMapped}
                onClick={handleValidateAndPreview}
                loading={isValidating}
                icon={<ArrowRightOutlined />}
                className="bg-primary text-white"
              >
                Validate & Preview ({rawRows.length} Leads)
              </ButtonField>
            </div>
          </div>
        )}

        {/* Step 3: Preview & Confirm */}
        {currentStep === "preview" && (
          <div className="flex flex-col flex-1 min-h-0 gap-3">
            <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex-wrap gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-800">Validation Results:</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  {validationResult?.validCount || 0} Valid Leads
                </span>
                {(validationResult?.duplicateCount || 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                    {validationResult?.duplicateCount} Existing / Duplicates (skipped)
                  </span>
                )}
                {(validationResult?.invalidCount || 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                    {validationResult?.invalidCount} Invalid Rows (skipped)
                  </span>
                )}
              </div>

              {duplicateLeads.length > 0 && (
                <ButtonField
                  type="default"
                  size="small"
                  onClick={handleDownloadExistingLeads}
                  icon={<DownloadOutlined />}
                  className="text-xs font-medium text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100"
                >
                  Download Existing Leads ({duplicateLeads.length})
                </ButtonField>
              )}
            </div>

            <div className="flex-1 min-h-0 w-full border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <StaticTable filterKey="bulk-leads-preview" staticData={previewTableData} />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 shrink-0">
              <ButtonField
                type="default"
                onClick={() => setCurrentStep("map")}
                disabled={isSubmitting}
                icon={<ArrowLeftOutlined />}
              >
                Back to Mapping
              </ButtonField>
              {canAssign ? (
                <ButtonField
                  type="primary"
                  onClick={handleGoToAssignStep}
                  disabled={!validationResult || validationResult.validCount === 0}
                  icon={<ArrowRightOutlined />}
                  className="bg-primary text-white"
                >
                  Next: Assign Leads ({validationResult?.validCount || 0})
                </ButtonField>
              ) : (
                <ButtonField
                  type="primary"
                  onClick={handleConfirmImport}
                  loading={isSubmitting}
                  disabled={!validationResult || validationResult.validCount === 0}
                  className="bg-primary text-white"
                >
                  Import {validationResult?.validCount || 0} Leads
                </ButtonField>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Assign Leads */}
        {currentStep === "assign" && canAssign && (
          <div className="flex flex-col flex-1 min-h-0 gap-3">
            <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex-wrap gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <TeamOutlined className="text-primary" />
                  Total Valid Leads: {totalValidLeads}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  Assigned: {totalAssignedLeads}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-semibold">
                  Unassigned: {remainingUnassignedLeads}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {totalAssignedLeads > 0 && (
                  <ButtonField
                    type="default"
                    size="small"
                    onClick={() => setAssignments({})}
                    disabled={isSubmitting}
                    className="text-xs text-slate-600"
                  >
                    Clear
                  </ButtonField>
                )}
                <ButtonField
                  type="default"
                  size="small"
                  onClick={handleAutoDistribute}
                  disabled={isSubmitting || employees.length === 0 || totalValidLeads === 0}
                  className="text-xs font-medium text-primary border-primary/40 bg-primary/5 hover:bg-primary/10"
                >
                  Auto-Distribute Evenly
                </ButtonField>
              </div>
            </div>

            {employeesError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-xs text-rose-800">
                <span>{employeesError}</span>
                <ButtonField size="small" onClick={fetchEmployeesForAssignment}>
                  Retry
                </ButtonField>
              </div>
            ) : (
              <div className="flex-1 min-h-0 w-full border border-slate-200 rounded-lg overflow-hidden flex flex-col">
                <StaticTable
                  filterKey="bulk-leads-assign"
                  staticData={assignTableData}
                  loading={isLoadingEmployees}
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 shrink-0">
              <ButtonField
                type="default"
                onClick={() => setCurrentStep("preview")}
                disabled={isSubmitting}
                icon={<ArrowLeftOutlined />}
              >
                Back to Preview
              </ButtonField>
              <ButtonField
                type="primary"
                onClick={handleConfirmImport}
                loading={isSubmitting}
                disabled={!validationResult || validationResult.validCount === 0 || isOverAllocated}
                className="bg-primary text-white"
              >
                {totalAssignedLeads > 0
                  ? `Import & Assign ${totalValidLeads} Leads`
                  : `Import ${totalValidLeads} Unassigned Leads`}
              </ButtonField>
            </div>
          </div>
        )}

        {/* Step 4: Summary */}
        {currentStep === "summary" && importSummary && (
          <div className="flex flex-col flex-1 min-h-0 gap-3">
            <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                  <CheckCircleOutlined className="text-emerald-600 text-2xl" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-950 m-0">
                    Bulk Import Processed Successfully!
                  </h4>
                  <p className="text-xs text-emerald-700 mt-0.5 mb-0">
                    Successfully ingested <strong>{importSummary.createdCount}</strong> leads into
                    your CRM database.
                  </p>
                </div>
              </div>

              {duplicateLeads.length > 0 && (
                <ButtonField
                  type="default"
                  size="small"
                  onClick={handleDownloadExistingLeads}
                  icon={<DownloadOutlined />}
                  className="text-xs font-medium text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100 shrink-0"
                >
                  Download Existing Leads ({duplicateLeads.length})
                </ButtonField>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-[11px] text-slate-500 font-medium block">
                  Total In Spreadsheet
                </span>
                <span className="text-lg font-bold text-slate-800">{rawRows.length} rows</span>
              </div>
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg">
                <span className="text-[11px] text-emerald-700 font-medium block">
                  Created in CRM
                </span>
                <span className="text-lg font-bold text-emerald-800">
                  {importSummary.createdCount} leads
                </span>
              </div>
              <div
                className={`p-3 rounded-lg border ${
                  importSummary.skippedCount > 0 || duplicateLeads.length > 0
                    ? "bg-amber-50/70 border-amber-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <span
                  className={`text-[11px] font-medium block ${
                    importSummary.skippedCount > 0 || duplicateLeads.length > 0
                      ? "text-amber-700"
                      : "text-slate-500"
                  }`}
                >
                  Skipped (Existing / Errors)
                </span>
                <span
                  className={`text-lg font-bold ${
                    importSummary.skippedCount > 0 || duplicateLeads.length > 0
                      ? "text-amber-800"
                      : "text-slate-700"
                  }`}
                >
                  {importSummary.skippedCount + duplicateLeads.length} leads
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-slate-200 shrink-0 pb-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSummaryTab("created")}
                  className={`text-xs font-semibold pb-1.5 px-2 border-b-2 transition-colors cursor-pointer ${
                    summaryTab === "created"
                      ? "border-primary text-primary"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Created Leads ({importSummary.createdCount})
                </button>
                {importSummary.skippedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSummaryTab("skipped")}
                    className={`text-xs font-semibold pb-1.5 px-2 border-b-2 transition-colors cursor-pointer ${
                      summaryTab === "skipped"
                        ? "border-amber-600 text-amber-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Skipped Leads ({importSummary.skippedCount})
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 w-full border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              {summaryTab === "created" ? (
                <StaticTable filterKey="bulk-leads-created-summary" staticData={createdTableData} />
              ) : (
                <StaticTable filterKey="bulk-leads-skipped-summary" staticData={skippedTableData} />
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 shrink-0">
              <ButtonField type="default" onClick={resetImportState} icon={<InboxOutlined />}>
                Import Another File
              </ButtonField>
              <ButtonField
                type="primary"
                onClick={handleResetAndClose}
                className="bg-primary text-white px-6"
              >
                Done
              </ButtonField>
            </div>
          </div>
        )}
      </div>
    </DynamicModal>
  );
}
