"use client";

import React, { useState } from "react";
import { Checkbox, Input, InputNumber, Select, Spin } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useFormContext } from "react-hook-form";
import api from "@/common/utils/api";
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
  loanTypeOptions,
  mapLeadInfoToAgreementForm,
} from "../agreement.utils";

interface AgreementFormProps {
  isFormDisabled: boolean;
  onLeadInfoStatusChange: (ready: boolean) => void;
  currentUserName: string;
  leadInitialValue?: { key: string; value: string } | null;
  lenders: AgreementLenderRow[];
  setLenders: React.Dispatch<React.SetStateAction<AgreementLenderRow[]>>;
}

export default function AgreementForm({
  isFormDisabled,
  onLeadInfoStatusChange,
  currentUserName,
  leadInitialValue = null,
  lenders,
  setLenders,
}: AgreementFormProps) {
  const { control, reset } = useFormContext<AgreementSchema>();
  const [loadingLeadInfo, setLoadingLeadInfo] = useState(false);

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
    <div className="w-full max-w-[536px] flex flex-col gap-8 pb-6">
      {/* Section 1: Lead Selection */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          <div className="flex flex-col sm:col-span-2">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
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
            <LabelField htmlFor="panNumber">PAN Number</LabelField>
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

          <div className="flex flex-col sm:col-span-2">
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
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-text-primary m-0">
            Lender Details ({lenders.filter((l) => l.selected).length} selected)
          </h3>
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

        <div className="overflow-x-auto border border-border rounded-lg">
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
                  <td className="py-2.5 px-3.5 min-w-[150px]">
                    <Select
                      value={item.loanType}
                      disabled={isFormDisabled}
                      onChange={(val) =>
                        handleUpdateLender(index, "loanType", val)
                      }
                      options={loanTypeOptions}
                      className="w-full h-9"
                    />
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
                      formatter={(val) =>
                        val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : ""
                      }
                      parser={(val) => val?.replace(/,/g, "") as any}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <LabelField required htmlFor="duration">
              Agreement Duration
            </LabelField>
            <InputField
              id="duration"
              control={control as any}
              disabled={isFormDisabled}
              placeholder="e.g. 12 Months"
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
    </div>
  );
}
