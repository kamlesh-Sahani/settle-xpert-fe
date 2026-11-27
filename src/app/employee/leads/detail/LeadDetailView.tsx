"use client";

import React from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { ConfigProvider } from "antd";
import { FiEdit2, FiFileText } from "react-icons/fi";
import { useFetch } from "@/hooks/useFetch";
import api from "@/common/utils/api";
import LoadingSpinner from "@/common/basic/LoadingSpinner";
import ButtonField from "@/common/basic/ButtonField";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import { ErrorApi } from "@/common/ui/ErrorApi";
import { usePermission } from "@/components/auth/PermissionGuard";
import CallSchedules, { CallScheduleItem } from "./components/CallSchedules";

interface PersonalInfo {
  fullName: string;
  phone: string;
  email?: string;
  dob?: string;
  panNumber?: string;
  maritalStatus?: string;
  fullAddress?: string;
  city?: string;
  state?: string;
  employmentStatus?: string;
  employmentType?: string;
}

interface LenderItem {
  lenderName: string;
  loanType: string;
  outstandingAmount: number;
}

interface FinancialInfo {
  totalOutstandingAmount?: number;
  creditCardDue?: number;
  personalDue?: number;
  monthlyIncome?: number;
  monthlyEmi?: number;
  currentlyPayingEmis?: string;
  harassment?: string;
  lenders?: LenderItem[];
}

interface AgreementInfo {
  duration?: number | string;
  resolutionDuration?: number | string;
  consultingFees?: number;
  executedDate?: string;
}

interface LeadData {
  id: string;
  leadNumber: string;
  status: string;
  personal?: PersonalInfo;
  financial?: FinancialInfo;
  agreement?: AgreementInfo;
  serviceType?: string;
  assignedTo?: string;
  assignedToName?: string;
  convertedAt?: string;
  callSchedules?: CallScheduleItem[];
  createdAt: string;
  updatedAt: string;
}

const STATUS_OPTIONS = [
  {
    key: "NEW",
    label: "New",
    dotColor: "bg-blue-500",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200/80",
  },
  {
    key: "CALL_SCHEDULED",
    label: "Call Scheduled",
    dotColor: "bg-amber-500",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  {
    key: "INTERESTED",
    label: "Interested",
    dotColor: "bg-indigo-500",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  },
  {
    key: "NOT_INTERESTED",
    label: "Not Interested",
    dotColor: "bg-rose-500",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
] as const;

const CONVERTED_STATUS_META = {
  key: "CONVERTED",
  label: "Converted",
  dotColor: "bg-emerald-500",
  badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
};

function hasText(value?: string): value is string {
  return Boolean(value && value.trim() !== "");
}

function hasNumber(value?: number): value is number {
  return value !== undefined && value !== null && !Number.isNaN(value);
}

function hasDuration(value?: number | string): boolean {
  if (typeof value === "number") return !Number.isNaN(value) && value > 0;
  return hasText(value);
}

function formatDuration(value?: number | string): string {
  if (typeof value === "number") {
    return value === 1 ? "1 Month" : `${value} Months`;
  }
  if (!hasText(value)) return "";
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return trimmed === "1" ? "1 Month" : `${trimmed} Months`;
  }
  return trimmed;
}

function formatCurrency(amount?: number): string {
  if (!hasNumber(amount)) return "";
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

function formatDateValue(value?: string): string {
  if (!hasText(value)) return "";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD MMM YYYY") : value;
}

function formatEmployment(status?: string, type?: string): string {
  const statusMap: Record<string, string> = {
    EMPLOYED: "Employed",
    UNEMPLOYED: "Unemployed",
  };
  const readableStatus = status ? statusMap[status.toUpperCase()] || status : "";
  const cleanType = type?.trim() || "";
  if (readableStatus && cleanType) return `${readableStatus} (${cleanType})`;
  return readableStatus || cleanType;
}

function DetailField({
  label,
  value,
  mono = false,
  title,
  className = "",
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0 flex flex-col gap-1 ${className}`}>
      <span className="font-semibold text-text-primary text-sm leading-snug">
        {label}
      </span>
      <div
        title={title}
        className={`text-sm font-normal text-text-secondary leading-snug ${
          title ? "truncate" : ""
        } ${mono ? "font-mono" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <h3 className="text-lg font-bold text-text-primary mb-4 m-0">
      {title}
    </h3>
  );
}

export default function LeadDetailView({ leadId }: { leadId?: string }) {
  const router = useRouter();
  const canUpdateLead = usePermission("lead:update");
  const canCreateAgreement = usePermission("agreement:create");

  const { data: fetchResponse, loading, error, refetch } = useFetch<{ data: LeadData }>({
    client: api.get,
    url: `/api/v1/lead/get?id=${leadId}`,
    dontCall: !leadId,
  });

  const lead = fetchResponse?.data;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <LoadingSpinner />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="flex h-screen items-center justify-center bg-white p-8">
        <ErrorApi
          title="Lead Not Found"
          message={error || "We could not find the requested lead record."}
          onRetry={refetch}
          action={
            <ButtonField onClick={() => router.push("/employee/leads")}>
              Back to Leads
            </ButtonField>
          }
        />
      </div>
    );
  }

  const isConverted = lead.status === "CONVERTED";

  const currentStatusObj = isConverted
    ? CONVERTED_STATUS_META
    : STATUS_OPTIONS.find((s) => s.key === lead.status) || {
        key: lead.status,
        label: lead.status || "New",
        dotColor: "bg-slate-400",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      };

  const fullName = lead.personal?.fullName || "Borrower";

  const rightSection =
    !isConverted && (canCreateAgreement || canUpdateLead) ? (
      <div className="flex items-center gap-2.5">
        {canCreateAgreement && (
          <ButtonField
            type="default"
            icon={<FiFileText className="w-3.5 h-3.5" />}
            onClick={() => router.push(`/employee/agreements/create?leadId=${lead.id}`)}
            className="h-9 px-4 rounded-lg text-xs font-medium flex items-center gap-1.5"
          >
            Create Agreement
          </ButtonField>
        )}
        {canUpdateLead && (
          <ButtonField
            type="primary"
            icon={<FiEdit2 className="w-3.5 h-3.5" />}
            onClick={() => router.push(`/employee/leads/${lead.id}`)}
            className="h-9 px-4 rounded-lg text-xs font-medium flex items-center gap-1.5"
          >
            Edit
          </ButtonField>
        )}
      </div>
    ) : undefined;

  const personal = lead.personal;
  const financial = lead.financial;
  const agreement = lead.agreement;
  const lenders = financial?.lenders || [];
  const cityState = [personal?.city, personal?.state].filter(Boolean).join(", ");

  const harassmentBadge =
    financial?.harassment === "YES" ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80">
        Yes
      </span>
    ) : financial?.harassment === "NO" ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
        No
      </span>
    ) : (
      "—"
    );

  return (
    <ConfigProvider
      theme={{
        token: {
          fontFamily:
            '"Segoe Pro Semibold", "Segoe UI Semibold", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
        },
      }}
    >
      <div
        className="flex flex-col h-full bg-white w-full overflow-hidden"
        style={{
          fontFamily:
            '"Segoe Pro Semibold", "Segoe UI Semibold", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        <DynamicHeader
          title="Leads"
          subTitles={[lead.leadNumber, fullName]}
          filterKey="lead-detail"
          rightSection={rightSection}
          onRefresh={refetch}
        />

        <div className="flex-1 min-h-0 w-full overflow-y-auto lg:overflow-hidden p-4 bg-secondary">
          <div className="w-full mx-auto flex flex-col lg:flex-row lg:h-full gap-4 items-stretch">
            {/* Left Column: Top Summary + Structured Sections */}
            <div className="flex-1 min-w-0 w-full lg:h-full lg:overflow-y-auto bg-white border border-slate-200/90 rounded-lg p-6 flex flex-col gap-6">
              {/* Top Lead Summary Header */}
              <div className="w-full pb-5 border-b border-border flex flex-col gap-1.5">
                <div className="flex items-center flex-wrap gap-2.5">
                  <h2 className="text-2xl font-bold text-text-primary tracking-tight m-0">
                    {fullName}
                  </h2>
                  {hasText(lead.status) && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${currentStatusObj.badgeClass}`}
                    >
                      {currentStatusObj.label}
                    </span>
                  )}
                </div>
                <p className="text-sm text-text-secondary m-0">
                  {[
                    personal?.phone,
                    cityState,
                    `Assigned: ${hasText(lead.assignedToName) ? lead.assignedToName : "NA"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {/* Section 1: Personal Details */}
              <section>
                <SectionHeading title="Personal Details" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                  {hasText(personal?.fullName) && (
                    <DetailField label="Full Name" value={personal.fullName} />
                  )}
                  {hasText(personal?.phone) && (
                    <DetailField label="Phone" value={personal.phone} />
                  )}
                  {hasText(personal?.email) && (
                    <DetailField
                      label="Email Address"
                      value={personal.email}
                      title={personal.email}
                    />
                  )}
                  {hasText(personal?.dob) && (
                    <DetailField label="Date of Birth" value={formatDateValue(personal.dob)} />
                  )}
                  {hasText(personal?.panNumber) && (
                    <DetailField label="PAN Number" value={personal.panNumber} mono />
                  )}
                  {hasText(personal?.maritalStatus) && (
                    <DetailField label="Marital Status" value={personal.maritalStatus} />
                  )}
                  {hasText(cityState) && (
                    <DetailField label="City / State" value={cityState} />
                  )}
                  {(hasText(personal?.employmentStatus) || hasText(personal?.employmentType)) && (
                    <DetailField
                      label="Employment Status"
                      value={formatEmployment(
                        personal?.employmentStatus,
                        personal?.employmentType
                      )}
                    />
                  )}
                  {hasText(lead.serviceType) && (
                    <DetailField label="Type of Service Needed" value={lead.serviceType} />
                  )}
                  {hasText(personal?.fullAddress) && (
                    <DetailField
                      label="Full Address"
                      value={personal.fullAddress}
                    />
                  )}
                </div>
              </section>

              {/* Section 2: Financial Details & Lenders */}
              <section className="border-t border-border pt-6">
                <SectionHeading title="Financial Details & Lenders" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                  {hasNumber(financial?.totalOutstandingAmount) && (
                    <DetailField
                      label="Total Outstanding"
                      value={formatCurrency(financial.totalOutstandingAmount)}
                    />
                  )}
                  {hasNumber(financial?.monthlyIncome) && (
                    <DetailField
                      label="Monthly Income"
                      value={formatCurrency(financial.monthlyIncome)}
                    />
                  )}
                  {hasNumber(financial?.monthlyEmi) && (
                    <DetailField
                      label="Monthly EMI"
                      value={formatCurrency(financial.monthlyEmi)}
                    />
                  )}
                  {(financial?.currentlyPayingEmis === "YES" ||
                    financial?.currentlyPayingEmis === "NO") && (
                    <DetailField
                      label="Currently Paying EMIs?"
                      value={financial.currentlyPayingEmis === "YES" ? "Yes" : "No"}
                    />
                  )}
                  {(financial?.harassment === "YES" || financial?.harassment === "NO") && (
                    <DetailField label="Harassment Calls" value={harassmentBadge} />
                  )}
                  {hasNumber(financial?.creditCardDue) && (
                    <DetailField
                      label="Credit Card Due"
                      value={formatCurrency(financial.creditCardDue)}
                    />
                  )}
                  {hasNumber(financial?.personalDue) && (
                    <DetailField
                      label="Personal Loan Due"
                      value={formatCurrency(financial.personalDue)}
                    />
                  )}
                  {hasText(lead.status) && (
                    <DetailField
                      label="Lead Status"
                      value={
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${currentStatusObj.badgeClass}`}
                        >
                          {currentStatusObj.label}
                        </span>
                      }
                    />
                  )}
                  {hasText(lead.createdAt) && (
                    <DetailField label="Created On" value={formatDateValue(lead.createdAt)} />
                  )}
                </div>

                {/* Lenders Table (only when backend returns lenders) */}
                {lenders.length > 0 && (
                  <div className="mt-6 flex flex-col gap-2">
                    <span className="font-semibold text-text-primary text-sm leading-snug">
                      Lenders ({lenders.length})
                    </span>
                    <div className="overflow-x-auto rounded-lg">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50/90 border-b border-border text-xs font-semibold text-text-secondary">
                            <th className="py-2.5 px-4">Lender Name</th>
                            <th className="py-2.5 px-4">Loan Type</th>
                            <th className="py-2.5 px-4 text-right">Outstanding Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm text-text-primary">
                          {lenders.map((lender, idx) => (
                            <tr
                              key={`${lender.lenderName}-${idx}`}
                              className="hover:bg-slate-50/50 transition-colors"
                            >
                              <td className="py-2.5 px-4 font-medium">
                                {lender.lenderName}
                              </td>
                              <td className="py-2.5 px-4 text-text-secondary">
                                {lender.loanType}
                              </td>
                              <td className="py-2.5 px-4 text-right font-medium">
                                {formatCurrency(lender.outstandingAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>

              {/* Section 3: Agreement Details (only when backend sends agreement data) */}
              {agreement &&
                (hasDuration(agreement.duration) ||
                  hasDuration(agreement.resolutionDuration) ||
                  hasNumber(agreement.consultingFees) ||
                  hasText(agreement.executedDate)) && (
                  <section className="border-t border-border pt-6">
                    <SectionHeading title="Agreement Details" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                      {hasDuration(agreement.duration) && (
                        <DetailField
                          label="Agreement Duration"
                          value={formatDuration(agreement.duration)}
                        />
                      )}
                      {hasDuration(agreement.resolutionDuration) && (
                        <DetailField
                          label="Resolution Duration"
                          value={formatDuration(agreement.resolutionDuration)}
                        />
                      )}
                      {hasNumber(agreement.consultingFees) && (
                        <DetailField
                          label="Consulting Fees"
                          value={formatCurrency(agreement.consultingFees)}
                        />
                      )}
                      {hasText(agreement.executedDate) && (
                        <DetailField
                          label="Executed Date"
                          value={formatDateValue(agreement.executedDate)}
                        />
                      )}
                    </div>
                  </section>
                )}
            </div>

            {/* Right Column: Call Schedules Card */}
            <div className="w-full lg:w-[340px] xl:w-[360px] shrink-0 lg:h-full flex">
              <CallSchedules
                leadId={lead.id}
                leadStatus={lead.status}
                callSchedules={lead.callSchedules || []}
                canUpdate={canUpdateLead && !isConverted}
                onRefresh={refetch}
              />
            </div>
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
}
