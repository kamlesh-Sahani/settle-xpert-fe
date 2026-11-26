"use client";

import React from "react";
import { useFormContext } from "react-hook-form";
import LabelField from "@/common/form/LabelField";
import InputField from "@/common/form/InputField";
import PhoneField from "@/common/form/PhoneField";
import NumberField from "@/common/form/NumberField";
import SelectField from "@/common/form/SelectField";
import SelectApiField from "@/common/form/SelectApiField";
import TextAreaField from "@/common/form/TextAreaField";
import {
  LeadSchema,
  serviceOptions,
  employmentStatusOptions,
  employmentTypeOptions,
  yesNoOptions,
  leadStatusOptions,
} from "../lead.utils";

interface LeadDetailsProps {
  canAssign?: boolean;
  assignedInitialValue?: { key: string; value: string } | null;
}

export default function LeadDetails({
  canAssign = false,
  assignedInitialValue = null,
}: LeadDetailsProps) {
  const { control } = useFormContext<LeadSchema>();

  return (
    <div className="w-full max-w-[536px] flex flex-col gap-8 pb-6">
      {/* Section 1: Personal & Employment Details */}
      <section>
        <h3 className="text-base font-bold text-text-primary mb-4">
          Personal & Employment Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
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
              Phone Number
            </LabelField>
            <PhoneField
              id="phone"
              control={control as any}
              placeholder="Enter 10-digit mobile number"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="email">
              Email
            </LabelField>
            <InputField
              id="email"
              type="email"
              control={control as any}
              placeholder="Enter email address"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="city">
              City
            </LabelField>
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
            <LabelField required htmlFor="employmentStatus">
              Employed / Unemployed
            </LabelField>
            <SelectField
              id="employmentStatus"
              control={control as any}
              placeholder="Select employment status"
              options={employmentStatusOptions}
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="employmentType">
              Employment Type
            </LabelField>
            <SelectField
              id="employmentType"
              control={control as any}
              placeholder="Select employment type"
              options={employmentTypeOptions}
            />
          </div>

          <div className="flex flex-col sm:col-span-2">
            <LabelField htmlFor="fullAddress">Full Address</LabelField>
            <TextAreaField
              id="fullAddress"
              control={control as any}
              rows={2}
              placeholder="Enter complete address"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Financial & Service Details */}
      <section className="border-t border-border pt-6">
        <h3 className="text-base font-bold text-text-primary mb-4">
          Financial & Service Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <LabelField required htmlFor="totalOutstandingAmount">
              Total Outstanding Amount
            </LabelField>
            <NumberField
              id="totalOutstandingAmount"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="monthlyIncome">
              Monthly Income
            </LabelField>
            <NumberField
              id="monthlyIncome"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="creditCardDue">
              Credit Card Dues
            </LabelField>
            <NumberField
              id="creditCardDue"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="personalDue">
              Personal Loan Dues
            </LabelField>
            <NumberField
              id="personalDue"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField required htmlFor="consultingFees">
              Service Fees
            </LabelField>
            <NumberField
              id="consultingFees"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="monthlyEmi">Monthly EMI</LabelField>
            <NumberField
              id="monthlyEmi"
              control={control as any}
              min={0}
              prefix="₹"
              placeholder="0"
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="serviceType">Type of Service Needed</LabelField>
            <SelectField
              id="serviceType"
              control={control as any}
              placeholder="Select service type"
              options={serviceOptions}
              allowClear
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="currentlyPayingEmis">
              Currently paying EMIs?
            </LabelField>
            <SelectField
              id="currentlyPayingEmis"
              control={control as any}
              placeholder="Select Yes or No"
              options={yesNoOptions}
              allowClear
            />
          </div>

          <div className="flex flex-col">
            <LabelField htmlFor="harassment">
              Are you facing any harassment?
            </LabelField>
            <SelectField
              id="harassment"
              control={control as any}
              placeholder="Select Yes or No"
              options={yesNoOptions}
              allowClear
            />
          </div>
        </div>
      </section>

      {/* Section 3: Status & Assignment */}
      <section className="border-t border-border pt-6">
        <h3 className="text-base font-bold text-text-primary mb-4">
          Status & Assignment
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          <div className="flex flex-col">
            <LabelField htmlFor="status">Status</LabelField>
            <SelectField
              id="status"
              control={control as any}
              placeholder="Select status"
              options={leadStatusOptions}
            />
          </div>

          {canAssign && (
            <div className="flex flex-col">
              <LabelField htmlFor="assignedTo">Assigned Counselor</LabelField>
              <SelectApiField
                id="assignedTo"
                apiUrl="/api/v1/emp/options"
                initialValue={assignedInitialValue}
                allowClear
                placeholder="Select counselor or leave unassigned"
                control={control as any}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
