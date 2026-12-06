"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FormProvider } from "react-hook-form";
import { App, Spin } from "antd";
import { DownloadOutlined, FilePdfOutlined } from "@ant-design/icons";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import DynamicModal from "@/common/dynamic/DynamicModal";
import LoadingSpinner from "@/common/basic/LoadingSpinner";
import ButtonField from "@/common/basic/ButtonField";
import PdfPreviewViewer from "@/common/basic/PdfPreviewViewer";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { ErrorApi } from "@/common/ui/ErrorApi";
import { useFetch } from "@/hooks/useFetch";
import api from "@/common/utils/api";
import { responseError } from "@/common/utils/main.utils";
import { useEmployeeStore } from "@/store/employee.store";
import {
  agreementDefaultValues,
  AgreementLenderRow,
  AgreementSchema,
  buildAgreementPayload,
  mapLeadInfoToAgreementForm,
  useAgreementForm,
} from "./agreement.utils";
import AgreementForm from "./components/AgreementForm";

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
  const { message } = App.useApp();
  const searchParams = useSearchParams();
  const queryLeadId = searchParams?.get("leadId")?.trim() || "";

  const employee = useEmployeeStore((state) => state.employee);
  const currentUserName = employee?.name || "";

  const [isSaving, setIsSaving] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<SubmitStatusType | null>(null);
  const [lenders, setLenders] = useState<AgreementLenderRow[]>([]);
  const [defaultHeaderTemplate, setDefaultHeaderTemplate] = useState<string>("");
  const [defaultBodyTemplate, setDefaultBodyTemplate] = useState<string>("");
  const [defaultFooterTemplate, setDefaultFooterTemplate] = useState<string>("");
  const [agreementHeader, setAgreementHeader] = useState<string>("");
  const [agreementBody, setAgreementBody] = useState<string>("");
  const [agreementFooter, setAgreementFooter] = useState<string>("");
  const [isTemplateLoaded, setIsTemplateLoaded] = useState(false);
  const [updatingTemplateField, setUpdatingTemplateField] = useState<
    "header" | "body" | "footer" | null
  >(null);
  const [isLeadInfoReady, setIsLeadInfoReady] = useState(false);
  const [leadInitialValue, setLeadInitialValue] = useState<{
    key: string;
    value: string;
  } | null>(null);

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const methods = useAgreementForm({
    ...agreementDefaultValues,
    preparedByName: currentUserName,
  });

  const { handleSubmit, reset, setValue, getValues } = methods;

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      window.URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        window.URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  // Load agreement header, body & footer templates from DB
  const { data: templateResponse } = useFetch<{
    data: { header?: string; body: string; footer: string };
  }>({
    client: api.get,
    url: "/api/v1/agreement/template",
  });

  useEffect(() => {
    const raw = templateResponse as any;
    const tpl = raw?.data ?? raw;
    if (
      !tpl ||
      (typeof tpl.header !== "string" &&
        typeof tpl.body !== "string" &&
        typeof tpl.footer !== "string")
    ) {
      return;
    }
    const headerHtml = tpl.header || "";
    const bodyHtml = tpl.body || "";
    const footerHtml = tpl.footer || "";
    setDefaultHeaderTemplate(headerHtml);
    setDefaultBodyTemplate(bodyHtml);
    setDefaultFooterTemplate(footerHtml);
    setAgreementHeader(headerHtml);
    setAgreementBody(bodyHtml);
    setAgreementFooter(footerHtml);
    setIsTemplateLoaded(true);
  }, [templateResponse]);

  const handleUpdateTemplate = async (field: "header" | "body" | "footer") => {
    setUpdatingTemplateField(field);
    try {
      const bodyPayload =
        field === "header"
          ? { header: agreementHeader }
          : field === "body"
            ? { body: agreementBody }
            : { footer: agreementFooter };
      await api.post("/api/v1/agreement/template/update", bodyPayload);
      if (field === "header") {
        setDefaultHeaderTemplate(agreementHeader);
      } else if (field === "body") {
        setDefaultBodyTemplate(agreementBody);
      } else {
        setDefaultFooterTemplate(agreementFooter);
      }
      message.success(
        field === "header"
          ? "Agreement header template updated"
          : field === "body"
            ? "Agreement body template updated"
            : "Agreement footer template updated"
      );
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setUpdatingTemplateField(null);
    }
  };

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

  useEffect(() => {
    if (currentUserName) {
      setValue("preparedByName", currentUserName);
    }
  }, [currentUserName, setValue]);

  const handleClosePreview = () => {
    setIsPreviewOpen(false);
    setPreviewError(null);
    revokePreviewUrl();
  };

  const handleDownloadPdf = () => {
    if (!previewUrl) return;
    const values = getValues();
    const safeName = (values.fullName || "Client").trim().replace(/\s+/g, "_");
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `Agreement_${safeName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const onSubmit = async (values: AgreementSchema) => {
    const plainBody = agreementBody.replace(/<[^>]*>/g, "").trim();
    if (!plainBody) {
      setSubmitStatus({ type: "error", text: "Agreement body cannot be empty" });
      return;
    }

    setIsSaving(true);
    setSubmitStatus(null);

    const payload = buildAgreementPayload(values, lenders);

    try {
      const saveRes = await api.post("/api/v1/agreement/create", payload);
      setSubmitStatus({
        type: "success",
        text: saveRes.data?.message || "Agreement saved successfully",
      });

      setPreviewError(null);
      revokePreviewUrl();
      setIsPreviewOpen(true);
      setIsGeneratingPdf(true);

      try {
        const pdfRes = await api.post(
          "/api/v1/agreement/generate-pdf",
          { leadId: values.leadId },
          { responseType: "blob" }
        );
        const blob = new Blob([pdfRes.data], { type: "application/pdf" });
        const nextUrl = window.URL.createObjectURL(blob);
        previewUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
      } catch (pdfErr: any) {
        if (pdfErr?.response?.data instanceof Blob) {
          try {
            const text = await pdfErr.response.data.text();
            const parsed = JSON.parse(text);
            setPreviewError(parsed?.message || "Failed to generate PDF");
            return;
          } catch {
            // fallback below
          }
        }
        setPreviewError(responseError(pdfErr));
      } finally {
        setIsGeneratingPdf(false);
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
      <DynamicHeader title="Agreement" filterKey={filterKey} />

      <FormProvider {...methods}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          autoComplete="off"
          className="flex flex-col flex-1 min-h-0 overflow-hidden relative w-full"
        >
          <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-background">
            {isFetchingInitialLead ? (
              <div className="h-full w-full flex items-center justify-center">
                <LoadingSpinner />
              </div>
            ) : initialLeadError ? (
              <div className="h-full w-full flex items-center justify-center">
                <ErrorApi
                  title="Failed to load lead"
                  message={initialLeadError || "Could not fetch lead details."}
                  onRetry={refetchInitialLead}
                />
              </div>
            ) : (
              <AgreementForm
                isFormDisabled={!isLeadInfoReady}
                onLeadInfoStatusChange={setIsLeadInfoReady}
                currentUserName={currentUserName}
                leadInitialValue={leadInitialValue}
                lenders={lenders}
                setLenders={setLenders}
                agreementHeader={agreementHeader}
                setAgreementHeader={setAgreementHeader}
                defaultHeaderTemplate={defaultHeaderTemplate}
                agreementBody={agreementBody}
                setAgreementBody={setAgreementBody}
                defaultBodyTemplate={defaultBodyTemplate}
                agreementFooter={agreementFooter}
                setAgreementFooter={setAgreementFooter}
                defaultFooterTemplate={defaultFooterTemplate}
                onUpdateTemplate={handleUpdateTemplate}
                updatingTemplateField={updatingTemplateField}
                isTemplateLoaded={isTemplateLoaded}
              />
            )}
          </div>

          <div className="sticky bottom-0 z-10 flex items-center justify-end gap-4 px-8 py-4 border-t border-border bg-background shrink-0">
            <FormStatusMessage
              status={submitStatus}
              onDismiss={() => setSubmitStatus(null)}
            />
            <ButtonField
              type="primary"
              htmlType="submit"
              icon={<FilePdfOutlined />}
              loading={isSaving}
              disabled={!isLeadInfoReady}
              className="min-w-[210px] rounded-lg shadow-sm"
            >
              Preview Agreement (PDF / Save)
            </ButtonField>
          </div>
        </form>
      </FormProvider>

      <DynamicModal
        isOpen={isPreviewOpen}
        onClose={handleClosePreview}
        close="icon"
        title={
          <div className="flex items-center gap-2.5">
            <FilePdfOutlined className="text-primary text-base" />
            <span className="font-semibold text-base text-text-primary">
              Agreement PDF Preview
            </span>
          </div>
        }
        headerAction={
          <ButtonField
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleDownloadPdf}
            disabled={!previewUrl || isGeneratingPdf}
            className="h-8 px-4 rounded-lg text-xs font-medium"
          >
            Download
          </ButtonField>
        }
        className="!w-[1140px] !max-w-[96vw]"
      >
        <div className="h-[78vh] w-full rounded-lg border border-border bg-secondary overflow-hidden flex items-center justify-center">
          {isGeneratingPdf ? (
            <div className="flex flex-col items-center gap-3 text-text-secondary">
              <Spin size="large" />
              <span className="text-sm font-medium">Generating Agreement PDF...</span>
            </div>
          ) : previewError ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md">
              <p className="text-sm text-red-600 m-0">{previewError}</p>
            </div>
          ) : previewUrl ? (
            <PdfPreviewViewer url={previewUrl} />
          ) : null}
        </div>
      </DynamicModal>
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
