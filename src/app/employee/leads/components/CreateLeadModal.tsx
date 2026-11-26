"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import DynamicModal from "@/common/dynamic/DynamicModal";
import DynamicConfirmationModal from "@/common/dynamic/DynamicConfirmationModal";
import ButtonField from "@/common/basic/ButtonField";
import LabelField from "@/common/form/LabelField";
import InputField from "@/common/form/InputField";
import PhoneField from "@/common/form/PhoneField";
import TextAreaField from "@/common/form/TextAreaField";
import NumberField from "@/common/form/NumberField";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { api, responseError } from "@/common/utils";

const createLeadSchema = z.object({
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
    .max(160, "Email must be at most 160 characters")
    .email("Invalid email address")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().max(100, "City must be at most 100 characters").optional().or(z.literal("")),
  state: z.string().trim().max(100, "State must be at most 100 characters").optional().or(z.literal("")),
  fullAddress: z
    .string()
    .trim()
    .max(500, "Full address must be at most 500 characters")
    .optional()
    .or(z.literal("")),
  totalOutstandingAmount: z.coerce
    .number({ message: "Total outstanding is required" })
    .gt(0, "Total outstanding is required and must be greater than 0"),
  monthlyIncome: z.coerce
    .number({ message: "Monthly income is required" })
    .gt(0, "Monthly income is required and must be greater than 0"),
});

type CreateLeadFormData = z.infer<typeof createLeadSchema>;

const defaultValues: CreateLeadFormData = {
  fullName: "",
  phone: "",
  email: "",
  city: "",
  state: "",
  fullAddress: "",
  totalOutstandingAmount: 0,
  monthlyIncome: 0,
};

interface CreateLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function CreateLeadModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateLeadModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<SubmitStatusType | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<CreateLeadFormData>({
    resolver: zodResolver(createLeadSchema) as any,
    defaultValues,
  });

  const forceClose = () => {
    setShowDiscardConfirm(false);
    reset(defaultValues);
    setFormStatus(null);
    onClose();
  };

  const handleClose = () => {
    if (isSubmitting) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    forceClose();
  };

  const onSubmit = async (values: CreateLeadFormData) => {
    setIsSubmitting(true);
    setFormStatus(null);

    try {
      const totalOutstanding = Number(values.totalOutstandingAmount) || 0;
      const monthlyIncome = Number(values.monthlyIncome) || 0;

      const payload = {
        personal: {
          fullName: values.fullName.trim(),
          phone: values.phone.trim(),
          email: values.email?.trim() || "",
          city: values.city?.trim() || "",
          state: values.state?.trim() || "",
          fullAddress: values.fullAddress?.trim() || "",
        },
        financial: {
          totalOutstandingAmount: totalOutstanding,
          monthlyIncome,
        },
      };

      const res = await api.post("/api/v1/lead/create", payload);
      if (res.data?.success) {
        reset(defaultValues);
        setFormStatus(null);
        onClose();
        onSuccess?.();
      } else {
        setFormStatus({
          type: "error",
          text: res.data?.message || "Failed to create lead",
        });
      }
    } catch (err: any) {
      setFormStatus({
        type: "error",
        text: responseError(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <DynamicModal
        isOpen={isOpen}
        onClose={handleClose}
        title="Add Lead"
        close="icon"
        className="!w-[640px] !max-w-[95vw]"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <ButtonField onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </ButtonField>
            <ButtonField
              type="primary"
              loading={isSubmitting}
              onClick={handleSubmit(onSubmit)}
            >
              Create Lead
            </ButtonField>
            {formStatus && (
              <FormStatusMessage
                status={formStatus}
                onDismiss={() => setFormStatus(null)}
              />
            )}
          </div>
        }
      >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-1">

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
          <div className="flex flex-col">
            <LabelField required htmlFor="fullName">
              Full Name
            </LabelField>
            <InputField
              id="fullName"
              control={control as any}
              placeholder="Enter full name"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="phone">
              Mobile Number
            </LabelField>
            <PhoneField
              id="phone"
              control={control as any}
              placeholder="Enter mobile number"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="email">Email</LabelField>
            <InputField
              id="email"
              type="email"
              control={control as any}
              placeholder="Enter email address"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="city">City</LabelField>
            <InputField
              id="city"
              control={control as any}
              placeholder="Enter city"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="state">State</LabelField>
            <InputField
              id="state"
              control={control as any}
              placeholder="Enter state"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="totalOutstandingAmount">
              Total Outstanding (₹)
            </LabelField>
            <NumberField
              id="totalOutstandingAmount"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col sm:col-span-2">
            <LabelField required htmlFor="monthlyIncome">
              Monthly Income (₹)
            </LabelField>
            <NumberField
              id="monthlyIncome"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>
        </div>

        <div className="flex flex-col">
          <LabelField htmlFor="fullAddress">Full Address</LabelField>
          <TextAreaField
            id="fullAddress"
            control={control as any}
            placeholder="Enter complete address"
            rows={3}
          />
        </div>
      </form>
    </DynamicModal>

      <DynamicConfirmationModal
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={forceClose}
        title="Discard Unsaved Changes?"
        message="You have unsaved lead details in the form. Are you sure you want to close and discard them?"
        confirmText="Discard"
        cancelText="Keep Editing"
        confirmButtonClassName="!bg-red-600 hover:!bg-red-700"
      />
    </>
  );
}
