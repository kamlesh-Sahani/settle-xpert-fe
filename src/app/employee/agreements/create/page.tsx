"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FormProvider, useWatch } from "react-hook-form";
import { Spin } from "antd";
import {
  DownloadOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import LoadingSpinner from "@/common/basic/LoadingSpinner";
import ButtonField from "@/common/basic/ButtonField";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { ErrorApi } from "@/common/ui/ErrorApi";
import { useFetch } from "@/hooks/useFetch";
import api from "@/common/utils/api";
import { responseError } from "@/common/utils/main.utils";
import { useEmployeeStore } from "@/store/employee.store";
import { usePermission } from "@/components/auth/PermissionGuard";
import {
  agreementDefaultValues,
  AgreementLenderRow,
  AgreementSchema,
  buildAgreementPayload,
  mapLeadInfoToAgreementForm,
  useAgreementForm,
} from "./agreement.utils";
import AgreementForm from "./components/AgreementForm";
import AgreementBodyModal from "./components/AgreementBodyModal";

const filterKey = "agreement-create";

function formatLeadOptionLabel(info: any): string {
  const name = info?.personal?.fullName || "";
  const num = info?.leadNumber || "";
  const phone = info?.personal?.phone || "";
  if (num && phone) return `${name} (${num} · ${phone})`;
  if (num) return `${name} (${num})`;
  return name;
}

function CreateAgreementContent() {
  const searchParams = useSearchParams();
  const queryLeadId = searchParams?.get("leadId")?.trim() || "";

  const canManageTemplate = usePermission("agreement:template");
  const employee = useEmployeeStore((state) => state.employee);
  const currentUserName = employee?.name || "";

  const [isSaving, setIsSaving] = useState(false);
  const [isBodyModalOpen, setIsBodyModalOpen] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<SubmitStatusType | null>(null);
  const [lenders, setLenders] = useState<AgreementLenderRow[]>([]);
  const [isLeadInfoReady, setIsLeadInfoReady] = useState(false);
  const [leadInitialValue, setLeadInitialValue] = useState<{
    key: string;
    value: string;
  } | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [templateVersion, setTemplateVersion] = useState(0);

  const pdfUrlRef = useRef<string | null>(null);
  const pdfAbortRef = useRef<AbortController | null>(null);

  const methods = useAgreementForm({
    ...agreementDefaultValues,
    preparedByName: currentUserName,
  });

  const { handleSubmit, reset, setValue, getValues, control } = methods;
  const watchedValues = useWatch({ control });

  const revokePdfUrl = useCallback(() => {
    if (pdfUrlRef.current) {
      window.URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
    setPdfUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      pdfAbortRef.current?.abort();
      if (pdfUrlRef.current) {
        window.URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }
    };
  }, []);

  // Pre-load lead details via useFetch when navigated from Lead Detail with ?leadId=...
  const {
    data: initialLeadResponse,
    loading: isFetchingInitialLead,
    error: initialLeadError,
    refetch: refetchInitialLead,
  } = useFetch<{ data: any }>({
    client: api.get,
    url: `/api/v1/lead/get-info?id=${encodeURIComponent(queryLeadId)}`,
    dontCall: !queryLeadId,
  });

  useEffect(() => {
    const info = initialLeadResponse?.data;
    if (!queryLeadId || !info) return;
    const mapped = mapLeadInfoToAgreementForm(info, currentUserName);
    setLeadInitialValue({
      key: info.id || queryLeadId,
      value: formatLeadOptionLabel(info),
    });
    setLenders(mapped.lenders);
    reset(mapped.values);
    setIsLeadInfoReady(true);
  }, [initialLeadResponse, queryLeadId, currentUserName, reset]);

  const fetchPdfPreview = useCallback(async () => {
    const values = getValues();
    if (!isLeadInfoReady || !values.leadId) {
      pdfAbortRef.current?.abort();
      setPdfError(null);
      revokePdfUrl();
      return;
    }

    pdfAbortRef.current?.abort();
    const controller = new AbortController();
    pdfAbortRef.current = controller;

    setIsLoadingPdf(true);
    setPdfError(null);

    try {
      const payload = buildAgreementPayload(values, lenders);
      const res = await api.post("/api/v1/agreement/generate-pdf", payload, {
        responseType: "blob",
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      const blob = new Blob([res.data], { type: "application/pdf" });
      const nextUrl = window.URL.createObjectURL(blob);
      if (pdfUrlRef.current) {
        window.URL.revokeObjectURL(pdfUrlRef.current);
      }
      pdfUrlRef.current = nextUrl;
      setPdfUrl(nextUrl);
    } catch (err: any) {
      if (controller.signal.aborted || err?.code === "ERR_CANCELED") {
        return;
      }
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          setPdfError(parsed?.message || "Failed to generate PDF preview");
          return;
        } catch {
          // fallback below
        }
      }
      setPdfError(responseError(err));
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingPdf(false);
      }
    }
  }, [getValues, isLeadInfoReady, lenders, revokePdfUrl]);

  // Trigger live PDF preview whenever form values, lenders, lead readiness, or saved template changes.
  useEffect(() => {
    if (!isLeadInfoReady || !watchedValues?.leadId) {
      pdfAbortRef.current?.abort();
      setPdfError(null);
      revokePdfUrl();
      return;
    }

    const delay = pdfUrlRef.current ? 450 : 80;
    const timer = setTimeout(() => {
      void fetchPdfPreview();
    }, delay);

    return () => clearTimeout(timer);
  }, [watchedValues, lenders, isLeadInfoReady, templateVersion, fetchPdfPreview, revokePdfUrl]);

  const handleDownloadPdf = () => {
    if (!pdfUrl) return;
    const values = getValues();
    const safeName = (values.fullName || "Client").trim().replace(/\s+/g, "_");
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = `Agreement_${safeName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  useEffect(() => {
    if (currentUserName) {
      setValue("preparedByName", currentUserName);
    }
  }, [currentUserName, setValue]);

  const handleReset = () => {
    pdfAbortRef.current?.abort();
    setSubmitStatus(null);
    setPdfError(null);
    setIsLeadInfoReady(false);
    setLeadInitialValue(null);
    setLenders([]);
    revokePdfUrl();
    reset({
      ...agreementDefaultValues,
      preparedByName: currentUserName,
    });
  };

  const onSubmit = async (values: AgreementSchema) => {
    setIsSaving(true);
    setSubmitStatus(null);

    const payload = buildAgreementPayload(values, lenders);

    try {
      const res = await api.post("/api/v1/agreement/create", payload);
      setSubmitStatus({
        type: "success",
        text: res.data?.message || "Agreement saved successfully",
      });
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
        title="Agreement"
        filterKey={filterKey}
        rightSection={
          canManageTemplate ? (
            <ButtonField
              type="primary"
              icon={<FileTextOutlined />}
              onClick={() => setIsBodyModalOpen(true)}
              className="bg-primary text-white hover:bg-primary-hover font-medium px-4 text-xs h-9 rounded-lg flex items-center gap-1.5"
            >
              Agreement Template
            </ButtonField>
          ) : undefined
        }
      />

      <FormProvider {...methods}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          autoComplete="off"
          className="flex flex-col flex-1 min-h-0 overflow-hidden relative w-full"
        >
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-background">
            {isFetchingInitialLead ? (
              <div className="h-full w-full flex items-center justify-center p-8">
                <LoadingSpinner />
              </div>
            ) : initialLeadError ? (
              <div className="h-full w-full flex items-center justify-center p-8">
                <ErrorApi
                  title="Failed to load lead"
                  message={initialLeadError || "Could not fetch lead details."}
                  onRetry={refetchInitialLead}
                />
              </div>
            ) : (
              <>
                {/* Left Pane: Agreement Form */}
                <div className="w-full lg:w-[580px] xl:w-[600px] shrink-0 lg:h-full lg:overflow-y-auto p-6 md:p-8 bg-background">
                  <AgreementForm
                    isFormDisabled={!isLeadInfoReady}
                    onLeadInfoStatusChange={setIsLeadInfoReady}
                    currentUserName={currentUserName}
                    leadInitialValue={leadInitialValue}
                    lenders={lenders}
                    setLenders={setLenders}
                  />
                </div>

                {/* Right Pane: Live Agreement PDF Preview */}
                <aside className="flex-1 min-w-0 min-h-[540px] lg:min-h-0 lg:h-full border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-100/80 flex flex-col">
                  <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <FilePdfOutlined className="text-primary text-base shrink-0" />
                      <span className="text-sm font-semibold text-slate-800 truncate">
                        Agreement PDF Preview
                      </span>
                      {isLoadingPdf && pdfUrl && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 ml-1">
                          <Spin size="small" />
                          Updating...
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <ButtonField
                        type="default"
                        icon={<ReloadOutlined />}
                        onClick={() => void fetchPdfPreview()}
                        disabled={!isLeadInfoReady || isLoadingPdf}
                        className="h-8 px-3 rounded-lg text-xs font-medium"
                      >
                        Refresh
                      </ButtonField>
                      <ButtonField
                        type="default"
                        icon={<DownloadOutlined />}
                        onClick={handleDownloadPdf}
                        disabled={!pdfUrl || isLoadingPdf}
                        className="h-8 px-3 rounded-lg text-xs font-medium"
                      >
                        Download
                      </ButtonField>
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 flex items-center justify-center relative">
                    {!isLeadInfoReady ? (
                      <div className="flex flex-col items-center gap-2.5 text-center px-6 max-w-sm">
                        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                          <FilePdfOutlined className="text-xl" />
                        </div>
                        <p className="text-sm font-medium text-slate-700 m-0">
                          No PDF Preview Yet
                        </p>
                        <p className="text-xs text-slate-500 m-0">
                          Select a lead on the left to automatically preview and update the Agreement PDF here.
                        </p>
                      </div>
                    ) : pdfError ? (
                      <div className="flex flex-col items-center gap-3 text-center px-6 max-w-md">
                        <p className="text-sm text-red-600 m-0">{pdfError}</p>
                        <div className="flex items-center gap-2">
                          <ButtonField
                            type="primary"
                            onClick={() => void fetchPdfPreview()}
                            className="h-8 px-4 rounded-lg text-xs font-medium"
                          >
                            Retry
                          </ButtonField>
                          {canManageTemplate && (
                            <ButtonField
                              type="default"
                              onClick={() => setIsBodyModalOpen(true)}
                              className="h-8 px-4 rounded-lg text-xs font-medium"
                            >
                              Configure Template
                            </ButtonField>
                          )}
                        </div>
                      </div>
                    ) : pdfUrl ? (
                      <iframe
                        src={`${pdfUrl}#toolbar=1&navpanes=0`}
                        title="Live Agreement PDF Preview"
                        className="w-full h-full border-0 bg-white"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 text-slate-500">
                        <Spin size="large" />
                        <span className="text-xs font-medium">
                          Generating Agreement PDF...
                        </span>
                      </div>
                    )}
                  </div>
                </aside>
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
              onClick={handleReset}
              disabled={isSaving || !isLeadInfoReady}
              className="min-w-[100px] rounded-lg"
            >
              Reset
            </ButtonField>
            <ButtonField
              type="primary"
              htmlType="submit"
              loading={isSaving}
              disabled={!isLeadInfoReady}
              className="min-w-[160px] rounded-lg shadow-sm"
            >
              Create Agreement
            </ButtonField>
          </div>
        </form>
      </FormProvider>

      <AgreementBodyModal
        isOpen={isBodyModalOpen}
        onClose={() => setIsBodyModalOpen(false)}
        onTemplateSaved={() => setTemplateVersion((v) => v + 1)}
      />
    </div>
  );
}

export default function CreateAgreementPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full w-full items-center justify-center bg-background">
          <LoadingSpinner />
        </div>
      }
    >
      <CreateAgreementContent />
    </Suspense>
  );
}
