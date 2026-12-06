"use client";

import React, { useState } from "react";
import { App, Checkbox, Input, InputNumber, Select, Spin } from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  SnippetsOutlined,
} from "@ant-design/icons";
import { useFormContext } from "react-hook-form";
import api from "@/common/utils/api";
import { formatIndianNumber, parseCommaNumber } from "@/common/utils";
import LabelField from "@/common/form/LabelField";
import InputField from "@/common/form/InputField";
import PhoneField from "@/common/form/PhoneField";
import DateField from "@/common/form/DateField";
import NumberField from "@/common/form/NumberField";
import TextAreaField from "@/common/form/TextAreaField";
import SelectApiField from "@/common/form/SelectApiField";
import ButtonField from "@/common/basic/ButtonField";
import {
  AgreementLenderRow,
  AgreementSchema,
  isPresetLoanType,
  loanTypeOptions,
  mapLeadInfoToAgreementForm,
  mergeLendersByName,
  parseBulkLendersInput,
} from "../agreement.utils";
import AgreementBodyEditor from "./AgreementBodyEditor";
import BulkLenderModal from "./BulkLenderModal";

interface AgreementFormProps {
  isFormDisabled: boolean;
  onLeadInfoStatusChange: (ready: boolean) => void;
  currentUserName: string;
  leadInitialValue?: { key: string; value: string } | null;
  lenders: AgreementLenderRow[];
  setLenders: React.Dispatch<React.SetStateAction<AgreementLenderRow[]>>;
  agreementHeader: string;
  setAgreementHeader: React.Dispatch<React.SetStateAction<string>>;
  defaultHeaderTemplate: string;
  agreementBody: string;
  setAgreementBody: React.Dispatch<React.SetStateAction<string>>;
  defaultBodyTemplate: string;
  agreementFooter: string;
  setAgreementFooter: React.Dispatch<React.SetStateAction<string>>;
  defaultFooterTemplate: string;
  onUpdateTemplate: (field: "header" | "body" | "footer") => void;
  updatingTemplateField: "header" | "body" | "footer" | null;
  isTemplateLoaded: boolean;
}

export default function AgreementForm({
  isFormDisabled,
  onLeadInfoStatusChange,
  currentUserName,
  leadInitialValue = null,
  lenders,
  setLenders,
  agreementHeader,
  setAgreementHeader,
  defaultHeaderTemplate,
  agreementBody,
  setAgreementBody,
  defaultBodyTemplate,
  agreementFooter,
  setAgreementFooter,
  defaultFooterTemplate,
  onUpdateTemplate,
  updatingTemplateField,
  isTemplateLoaded,
}: AgreementFormProps) {
  const { message } = App.useApp();
  const { control, reset } = useFormContext<AgreementSchema>();
  const [loadingLeadInfo, setLoadingLeadInfo] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  const handleApplyBulkLenders = (incoming: AgreementLenderRow[]) => {
    const merged = mergeLendersByName(lenders, incoming);
    setLenders(merged.lenders);

    const parts: string[] = [];
    if (merged.added > 0) {
      parts.push(`Added ${merged.added} new lender${merged.added > 1 ? "s" : ""}`);
    }
    if (merged.updatedNames.length > 0) {
      const shown = merged.updatedNames.slice(0, 3).join(", ");
      const extra =
        merged.updatedNames.length > 3 ? ` +${merged.updatedNames.length - 3} more` : "";
      parts.push(`updated ${merged.updatedNames.length} existing (${shown}${extra})`);
    }
    message.success(parts.join(", ") || "Lenders updated");
  };

  const handleLeadSelect = async ({ value }: { value: string }) => {
    onLeadInfoStatusChange(false);
    if (!value) {
      setLenders([]);
      return;
    }
    setLoadingLeadInfo(true);
    try {
      const res = await api.get(`/api/v1/lead/get-info?id=${value}`);
      if (res.data?.success && res.data?.data) {
        const mapped = mapLeadInfoToAgreementForm(res.data.data, currentUserName);
        setLenders(mapped.lenders);
        reset(mapped.values, { keepDirty: true });
        onLeadInfoStatusChange(true);
      }
    } catch {
      onLeadInfoStatusChange(false);
    } finally {
      setLoadingLeadInfo(false);
    }
  };

  const handleAddLender = () => {
    setLenders((prev) => [
      ...prev,
      {
        lenderName: "",
        loanType: "Personal Loan",
        outstandingAmount: 0,
        selected: true,
      },
    ]);
  };

  const handleUpdateLender = (
    index: number,
    field: keyof AgreementLenderRow,
    value: string | number | boolean
  ) => {
    setLenders((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveLender = (index: number) => {
    setLenders((prev) => prev.filter((_, idx) => idx !== index));
  };

  const allSelected = lenders.length > 0 && lenders.every((l) => l.selected);
  const someSelected = lenders.some((l) => l.selected) && !allSelected;
  const selectedTotal = lenders
    .filter((l) => l.selected)
    .reduce((sum, l) => sum + Number(l.outstandingAmount || 0), 0);

  return (
    <div className="w-full max-w-5xl flex flex-col gap-8 pb-6">
      {/* Section 1: Lead Selection */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <LabelField required htmlFor="leadId">
                Select Lead
              </LabelField>
              {loadingLeadInfo && <Spin size="small" />}
            </div>
            <SelectApiField
              id="leadId"
              apiUrl="/api/v1/lead/options"
              initialValue={leadInitialValue}
              showSearch
              placeholder="Search and select lead"
              control={control as any}
              onChange={handleLeadSelect}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Personal Details */}
      <section className="border-t border-border pt-6">
        <h3 className="text-base font-bold text-text-primary mb-4">
          Personal Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <LabelField required htmlFor="fullName">
              Full Name
            </LabelField>
            <InputField
              id="fullName"
              control={control as any}
              disabled={isFormDisabled}
              placeholder="Enter full name"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="panNumber">
              PAN Number
            </LabelField>
            <InputField
              id="panNumber"
              control={control as any}
              disabled={isFormDisabled}
              placeholder="ABCDE1234F"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="dob">Date of Birth</LabelField>
            <DateField
              id="dob"
              control={control as any}
              disabled={isFormDisabled}
              format="DD/MM/YYYY"
              placeholder="Select date of birth"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="phone">
              Phone
            </LabelField>
            <PhoneField
              id="phone"
              control={control as any}
              disabled={isFormDisabled}
              placeholder="Enter 10-digit mobile number"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="email">Email</LabelField>
            <InputField
              id="email"
              type="email"
              control={control as any}
              disabled={isFormDisabled}
              placeholder="Enter email address"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="startDate">Start Date</LabelField>
            <DateField
              id="startDate"
              control={control as any}
              disabled={isFormDisabled}
              format="DD/MM/YYYY"
              placeholder="Select start date"
            />
          </div>

          <div className="flex flex-col sm:col-span-2 lg:col-span-3">
            <LabelField htmlFor="fullAddress">Full Address</LabelField>
            <TextAreaField
              id="fullAddress"
              control={control as any}
              disabled={isFormDisabled}
              rows={2}
              placeholder="Enter complete address"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Lender Details */}
      <section className="border-t border-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-bold text-text-primary m-0">
            Lender Details ({lenders.filter((l) => l.selected).length} selected)
          </h3>
          <div className="flex items-center gap-2">
            <ButtonField
              type="default"
              size="small"
              icon={<SnippetsOutlined />}
              onClick={() => setIsBulkModalOpen(true)}
              disabled={isFormDisabled}
              className="h-8 px-3 rounded-lg text-xs font-medium"
            >
              Bulk Add
            </ButtonField>
            <ButtonField
              type="default"
              size="small"
              icon={<PlusOutlined />}
              onClick={handleAddLender}
              disabled={isFormDisabled}
              className="h-8 px-3 rounded-lg text-xs font-medium"
            >
              Add Lender
            </ButtonField>
          </div>
        </div>

        <div
          tabIndex={isFormDisabled ? -1 : 0}
          onPasteCapture={(e) => {
            if (isFormDisabled) return;
            const pastedText = e.clipboardData?.getData("text") || "";
            const trimmed = pastedText.trim();
            const looksBulk =
              trimmed.includes("\n") ||
              trimmed.includes("\t") ||
              trimmed.startsWith("[") ||
              trimmed.includes("```");
            if (!looksBulk) return;

            const res = parseBulkLendersInput(trimmed);
            if (res.lenders.length > 0) {
              e.preventDefault();
              handleApplyBulkLenders(res.lenders);
            }
          }}
          className="overflow-x-auto border border-border rounded-lg outline-none focus-within:ring-1 focus-within:ring-primary/30 focus:ring-1 focus:ring-primary/30"
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-border text-xs font-semibold text-text-secondary">
                <th className="py-2.5 px-3 w-10 text-center">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    disabled={isFormDisabled}
                    onChange={(e) =>
                      setLenders((prev) =>
                        prev.map((l) => ({ ...l, selected: e.target.checked }))
                      )
                    }
                  />
                </th>
                <th className="py-2.5 px-3.5">Lender Name</th>
                <th className="py-2.5 px-3.5">Loan Type</th>
                <th className="py-2.5 px-3.5">Outstanding Amount (₹)</th>
                <th className="py-2.5 px-3.5 text-center w-14">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lenders.map((item, index) => (
                <tr key={index} className={item.selected ? "bg-white" : "bg-slate-50/50 opacity-60"}>
                  <td className="py-2.5 px-3 text-center">
                    <Checkbox
                      checked={item.selected}
                      disabled={isFormDisabled}
                      onChange={(e) =>
                        handleUpdateLender(index, "selected", e.target.checked)
                      }
                    />
                  </td>
                  <td className="py-2.5 px-3.5 min-w-[170px]">
                    <Input
                      value={item.lenderName}
                      disabled={isFormDisabled}
                      onChange={(e) =>
                        handleUpdateLender(index, "lenderName", e.target.value)
                      }
                      placeholder="e.g. HDFC Bank"
                      className="h-9 rounded-md"
                    />
                  </td>
                  <td className="py-2.5 px-3.5 min-w-[170px] align-top">
                    {(() => {
                      const isCustom =
                        Boolean(item.isCustom) ||
                        (item.loanType !== "" && !isPresetLoanType(item.loanType));
                      return (
                        <div className="flex flex-col gap-2">
                          <Select
                            value={isCustom ? "Custom" : item.loanType}
                            disabled={isFormDisabled}
                            onChange={(val) => {
                              if (val === "Custom") {
                                setLenders((prev) =>
                                  prev.map((row, idx) =>
                                    idx === index
                                      ? {
                                          ...row,
                                          isCustom: true,
                                          loanType: isPresetLoanType(row.loanType)
                                            ? ""
                                            : row.loanType,
                                        }
                                      : row
                                  )
                                );
                              } else {
                                setLenders((prev) =>
                                  prev.map((row, idx) =>
                                    idx === index
                                      ? { ...row, isCustom: false, loanType: val }
                                      : row
                                  )
                                );
                              }
                            }}
                            options={loanTypeOptions}
                            className="w-full h-9"
                          />
                          {isCustom && (
                            <Input
                              value={item.loanType}
                              disabled={isFormDisabled}
                              onChange={(e) =>
                                handleUpdateLender(index, "loanType", e.target.value)
                              }
                              placeholder="Enter custom loan type"
                              className="h-9 rounded-md"
                            />
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-2.5 px-3.5 min-w-[150px]">
                    <InputNumber
                      min={0}
                      placeholder="0"
                      disabled={isFormDisabled}
                      value={item.outstandingAmount || 0}
                      onChange={(val) =>
                        handleUpdateLender(
                          index,
                          "outstandingAmount",
                          Number(val) || 0
                        )
                      }
                      className="w-full h-9 rounded-md"
                      formatter={(val) => formatIndianNumber(val)}
                      parser={(val) => parseCommaNumber(val) as any}
                    />
                  </td>
                  <td className="py-2.5 px-3.5 text-center w-14">
                    <button
                      type="button"
                      disabled={isFormDisabled}
                      onClick={() => handleRemoveLender(index)}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-500 hover:border-red-300 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Remove lender"
                    >
                      <DeleteOutlined className="text-base" />
                    </button>
                  </td>
                </tr>
              ))}
              {lenders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                    No lenders loaded. Select a lead above
                    {!isFormDisabled && (
                      <>
                        {" "}or click{" "}
                        <button
                          type="button"
                          onClick={handleAddLender}
                          className="text-primary font-semibold hover:underline cursor-pointer bg-transparent border-0 p-0"
                        >
                          + Add Lender
                        </button>
                      </>
                    )}
                    .
                  </td>
                </tr>
              )}
            </tbody>
            {lenders.length > 0 && (
              <tfoot>
                <tr className="border-t border-border bg-slate-50/50 text-xs">
                  <td colSpan={3} className="py-2.5 px-3.5 font-medium text-slate-500">
                    Selected Total ({lenders.filter((l) => l.selected).length} of{" "}
                    {lenders.length})
                  </td>
                  <td className="py-2.5 px-3.5 font-semibold text-slate-900 text-sm">
                    ₹{selectedTotal.toLocaleString("en-IN")}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Section 4: Agreement Details */}
      <section className="border-t border-border pt-6">
        <h3 className="text-base font-bold text-text-primary mb-4">
          Agreement Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <LabelField required htmlFor="duration">
              Agreement Duration
            </LabelField>
            <NumberField
              id="duration"
              control={control as any}
              disabled={isFormDisabled}
              min={1}
              addonAfter="Months"
              placeholder="e.g. 12"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="resolutionDuration">
              Resolution Duration
            </LabelField>
            <NumberField
              id="resolutionDuration"
              control={control as any}
              disabled={isFormDisabled}
              min={1}
              addonAfter="Months"
              placeholder="e.g. 12"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="consultingFees">
              Consultancy Fees (Monthly)
            </LabelField>
            <NumberField
              id="consultingFees"
              control={control as any}
              disabled={isFormDisabled}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="monthlyIncome">
              Monthly Income (₹)
            </LabelField>
            <NumberField
              id="monthlyIncome"
              control={control as any}
              disabled={isFormDisabled}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="executedDate">Executed Date</LabelField>
            <DateField
              id="executedDate"
              control={control as any}
              disabled={isFormDisabled}
              format="DD/MM/YYYY"
              placeholder="Select executed date"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="preparedByName">Prepared By</LabelField>
            <InputField
              id="preparedByName"
              control={control as any}
              disabled
              placeholder="Current user"
            />
          </div>
        </div>
      </section>

      {/* Section 5: Agreement Header */}
      <AgreementBodyEditor
        key={isTemplateLoaded ? "header-loaded" : "header-loading"}
        title="Agreement Header"
        description="Shown at the top of every page in the generated PDF"
        compact
        sectionType="header"
        value={agreementHeader}
        onChange={setAgreementHeader}
        onReset={() => setAgreementHeader(defaultHeaderTemplate)}
        isDefault={agreementHeader === defaultHeaderTemplate}
        onUpdateTemplate={() => onUpdateTemplate("header")}
        updatingTemplate={updatingTemplateField === "header"}
        disabled={isFormDisabled}
      />

      {/* Section 6: Agreement Body */}
      <AgreementBodyEditor
        key={isTemplateLoaded ? "body-loaded" : "body-loading"}
        sectionType="body"
        value={agreementBody}
        onChange={setAgreementBody}
        onReset={() => setAgreementBody(defaultBodyTemplate)}
        isDefault={agreementBody === defaultBodyTemplate}
        onUpdateTemplate={() => onUpdateTemplate("body")}
        updatingTemplate={updatingTemplateField === "body"}
        disabled={isFormDisabled}
      />

      {/* Section 7: Agreement Footer */}
      <AgreementBodyEditor
        key={isTemplateLoaded ? "footer-loaded" : "footer-loading"}
        title="Agreement Footer"
        description="Shown at the bottom of every page in the generated PDF"
        compact
        isFooter
        sectionType="footer"
        value={agreementFooter}
        onChange={setAgreementFooter}
        onReset={() => setAgreementFooter(defaultFooterTemplate)}
        isDefault={agreementFooter === defaultFooterTemplate}
        onUpdateTemplate={() => onUpdateTemplate("footer")}
        updatingTemplate={updatingTemplateField === "footer"}
        disabled={isFormDisabled}
      />
      <BulkLenderModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        onImport={handleApplyBulkLenders}
      />
    </div>
  );
}
