"use client";

import React, { useMemo, useState } from "react";
import { Input } from "antd";
import { SnippetsOutlined } from "@ant-design/icons";
import DynamicModal from "@/common/dynamic/DynamicModal";
import ButtonField from "@/common/basic/ButtonField";
import { AgreementLenderRow, parseBulkLendersInput } from "../agreement.utils";

interface BulkLenderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (lenders: AgreementLenderRow[]) => void;
}

const SAMPLE_PLACEHOLDER = `No.\tLender Name\tLoan Type\tStatus\tOutstanding
1\tFINC FRIENDS PRIVATE LIMITED\tPersonal Loan\tActive\t₹24,972
2\tChinmay Finlease Limited\tPersonal Loan\tActive\t₹9,340`;

export default function BulkLenderModal({
  isOpen,
  onClose,
  onImport,
}: BulkLenderModalProps) {
  const [rawInput, setRawInput] = useState("");

  const parsed = useMemo(() => parseBulkLendersInput(rawInput), [rawInput]);

  const handleClose = () => {
    setRawInput("");
    onClose();
  };

  const handleImport = () => {
    if (parsed.lenders.length === 0) return;
    onImport(parsed.lenders);
    handleClose();
  };

  return (
    <DynamicModal
      isOpen={isOpen}
      onClose={handleClose}
      close="icon"
      title={
        <div className="flex items-center gap-2.5">
          <SnippetsOutlined className="text-primary text-base" />
          <span className="font-semibold text-base text-slate-900">
            Bulk Add Lenders
          </span>
        </div>
      }
      className="!w-[820px] !max-w-[95vw]"
      footer={
        <div className="w-full flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-slate-500">
            {parsed.lenders.length > 0
              ? `${parsed.lenders.length} lender(s) extracted`
              : "Paste table rows above to extract Lender Name, Loan Type & Outstanding"}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <ButtonField
              type="default"
              onClick={handleClose}
              className="h-9 px-4 rounded-lg text-xs font-medium"
            >
              Cancel
            </ButtonField>
            <ButtonField
              type="primary"
              disabled={parsed.lenders.length === 0}
              onClick={handleImport}
              className="h-9 px-5 rounded-lg text-xs font-medium"
            >
              {parsed.lenders.length > 0
                ? `Import (${parsed.lenders.length})`
                : "Import"}
            </ButtonField>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4 py-1">
        {/* Top Section: Bulk Paste Input */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Paste Lenders Data
          </label>
          <Input.TextArea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder={SAMPLE_PLACEHOLDER}
            className="font-mono text-xs rounded-lg"
          />
          {parsed.error && (
            <p className="text-xs text-red-600 mt-1.5 mb-0">{parsed.error}</p>
          )}
        </div>

        {/* Bottom Section: Extracted Preview */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Preview ({parsed.lenders.length})
            </span>
            {parsed.lenders.length > 0 && (
              <span className="text-xs font-semibold text-slate-800">
                Total: ₹
                {parsed.lenders
                  .reduce((sum, l) => sum + l.outstandingAmount, 0)
                  .toLocaleString("en-IN")}
              </span>
            )}
          </div>

          {parsed.lenders.length > 0 ? (
            <div className="max-h-[240px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3 w-10">#</th>
                    <th className="py-2 px-3">Lender Name</th>
                    <th className="py-2 px-3">Loan Type</th>
                    <th className="py-2 px-3 text-right">Outstanding Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.lenders.map((item, idx) => (
                    <tr key={idx} className="bg-white">
                      <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">
                        {item.lenderName}
                      </td>
                      <td className="py-2 px-3 text-slate-600">{item.loanType}</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        ₹{item.outstandingAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Extracted lenders will appear here for review before importing.
            </div>
          )}
        </div>
      </div>
    </DynamicModal>
  );
}
