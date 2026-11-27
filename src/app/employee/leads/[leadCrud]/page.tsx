"use client";

import { useEffect, useMemo, useState } from "react";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import { useParams, useRouter } from "next/navigation";
import { FormProvider } from "react-hook-form";
import LoadingSpinner from "@/common/basic/LoadingSpinner";
import { useFetch } from "@/hooks/useFetch";
import api from "@/common/utils/api";
import { responseError } from "@/common/utils/main.utils";
import ButtonField from "@/common/basic/ButtonField";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { ErrorApi } from "@/common/ui/ErrorApi";
import {
  LeadSchema,
  useLeadForm,
  buildLeadPayload,
  mapLeadDataToForm,
} from "./lead.utils";
import { useEmployeeStore } from "@/store/employee.store";
import LeadDetails from "./components/LeadDetails";

const filterKey = "lead-crud";

export default function LeadCrudPage() {
  const params = useParams();
  const router = useRouter();

  const leadId = params?.leadCrud as string;
  const isEditing = Boolean(leadId && leadId !== "create");
  const subTitles = isEditing ? ["Update Lead"] : ["Create New Lead"];

  const [isSaving, setIsSaving] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<SubmitStatusType | null>(null);

  const permissions = useEmployeeStore((state) => state.permissions);
  const canAssign = permissions.has("lead:assign") || permissions.has("admin");

  const { data: fetchResponse, loading: isFetching, error, refetch } = useFetch({
    client: api.get,
    url: `/api/v1/lead/get?id=${leadId}`,
    dontCall: !isEditing,
  });

  const leadData = (fetchResponse as any)?.data;
  const isConverted = isEditing && leadData?.status === "CONVERTED";

  const assignedInitialValue = useMemo(
    () =>
      leadData?.assignedTo && leadData?.assignedToName
        ? { key: leadData.assignedTo, value: leadData.assignedToName }
        : null,
    [leadData?.assignedTo, leadData?.assignedToName]
  );

  const methods = useLeadForm();
  const {
    handleSubmit,
    reset,
    formState: { isDirty },
  } = methods;

  useEffect(() => {
    if (leadData && isEditing) {
      reset(mapLeadDataToForm(leadData));
    }
  }, [leadData, isEditing, reset]);

  const onSubmit = async (values: LeadSchema) => {
    if (isConverted) return;
    setIsSaving(true);
    setSubmitStatus(null);

    const payload = buildLeadPayload(values, canAssign);

    try {
      const res = isEditing
        ? await api.post("/api/v1/lead/update", { id: leadId, ...payload })
        : await api.post("/api/v1/lead/create", payload);

      setSubmitStatus({
        type: "success",
        text: res.data?.message || (isEditing ? "Lead updated successfully" : "Lead created successfully"),
      });

      if (!isEditing) {
        setTimeout(() => {
          router.push("/employee/leads");
        }, 700);
      } else {
        refetch();
      }
    } catch (err) {
      setSubmitStatus({
        type: "error",
        text: responseError(err),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background w-full">
      <DynamicHeader
        title="Leads"
        subTitles={subTitles}
        filterKey={filterKey}
        onRefresh={isEditing ? refetch : undefined}
      />

      <FormProvider {...methods}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          autoComplete="off"
          className="flex flex-col flex-1 overflow-hidden relative w-full"
        >
          <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-background">
            {isFetching ? (
              <div className="h-full w-full flex items-center justify-center">
                <LoadingSpinner />
              </div>
            ) : error ? (
              <div className="h-full w-full flex items-center justify-center">
                <ErrorApi
                  title="Failed to load lead"
                  message={responseError(error) || "Could not fetch lead details."}
                  onRetry={refetch}
                />
              </div>
            ) : (
              <>
                {isConverted && (
                  <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-800">
                    This lead is converted. Details are read-only and cannot be updated.
                  </div>
                )}
                <LeadDetails
                  canAssign={canAssign}
                  assignedInitialValue={assignedInitialValue}
                />
              </>
            )}
          </div>

          <div className="sticky bottom-0 z-10 flex items-center justify-end gap-4 px-8 py-4 border-t border-border bg-background shrink-0">
            <FormStatusMessage
              status={submitStatus}
              onDismiss={() => setSubmitStatus(null)}
            />
            <ButtonField
              type="default"
              onClick={() => router.back()}
              disabled={isSaving}
              className="min-w-[100px] rounded-lg"
            >
              Cancel
            </ButtonField>
            {!isConverted && (
              <ButtonField
                type="primary"
                htmlType="submit"
                loading={isSaving}
                disabled={!isDirty && isEditing}
                className="min-w-[150px] rounded-lg shadow-sm"
              >
                {isEditing ? "Update Details" : "Create Lead"}
              </ButtonField>
            )}
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
