"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Spin } from "antd";
import { EyeOutlined, FilePdfOutlined, FileTextOutlined, PlusOutlined } from "@ant-design/icons";
import DynamicModal from "@/common/dynamic/DynamicModal";
import DynamicConfirmationModal from "@/common/dynamic/DynamicConfirmationModal";
import ButtonField from "@/common/basic/ButtonField";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { api, responseError } from "@/common/utils";
import { AGREEMENT_PLACEHOLDERS } from "../agreement.utils";

interface AgreementBodyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTemplateSaved?: () => void;
}

export default function AgreementBodyModal({
  isOpen,
  onClose,
  onTemplateSaved,
}: AgreementBodyModalProps) {
  const [body, setBody] = useState("");
  const [initialBody, setInitialBody] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<SubmitStatusType | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cursorPosRef = useRef<{ start: number; end: number } | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokePreviewUrl = () => {
    if (previewUrlRef.current) {
      window.URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        window.URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const isDirty = body !== initialBody;

  const highlightedParts = useMemo(
    () => body.split(/(\{\{[^}]+\}\})/g),
    [body]
  );

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setStatus(null);
    setIsLoading(true);
    api
      .get("/api/v1/agreement/template")
      .then((res) => {
        if (!active) return;
        const fetched = res.data?.data?.body || "";
        setBody(fetched);
        setInitialBody(fetched);
      })
      .catch((err) => {
        if (!active) return;
        setStatus({ type: "error", text: responseError(err) });
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleClose = () => {
    if (isSaving) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    setStatus(null);
    onClose();
  };

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    setBody(initialBody);
    setStatus(null);
    onClose();
  };

  const syncCursorPos = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    cursorPosRef.current = {
      start: target.selectionStart ?? 0,
      end: target.selectionEnd ?? target.selectionStart ?? 0,
    };
  };

  const syncScroll = () => {
    if (textAreaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textAreaRef.current.scrollTop;
    }
  };

  const handleInsertPlaceholder = (token: string) => {
    const textarea = textAreaRef.current;
    if (textarea) {
      const prevScrollTop = textarea.scrollTop;
      const start =
        cursorPosRef.current?.start ?? textarea.selectionStart ?? body.length;
      const end = cursorPosRef.current?.end ?? textarea.selectionEnd ?? start;
      const next = body.slice(0, start) + token + body.slice(end);
      const nextPos = start + token.length;
      cursorPosRef.current = { start: nextPos, end: nextPos };
      setBody(next);
      requestAnimationFrame(() => {
        textarea.focus({ preventScroll: true });
        textarea.setSelectionRange(nextPos, nextPos);
        textarea.scrollTop = prevScrollTop;
        syncScroll();
      });
      return;
    }
    setBody((prev) => (prev ? `${prev}${token}` : token));
  };

  const handleClosePreview = () => {
    setIsPreviewOpen(false);
    setPreviewError(null);
    revokePreviewUrl();
  };

  const handleOpenPreview = async () => {
    if (!body.trim()) {
      setStatus({ type: "error", text: "Agreement template cannot be empty" });
      return;
    }

    setStatus(null);
    setPreviewError(null);
    revokePreviewUrl();
    setIsPreviewOpen(true);
    setIsLoadingPreview(true);

    try {
      const res = await api.post(
        "/api/v1/agreement/preview-pdf",
        { body },
        { responseType: "blob" }
      );
      const blob = new Blob([res.data], { type: "application/pdf" });
      const nextUrl = window.URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
    } catch (err: any) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          setPreviewError(parsed?.message || "Failed to generate PDF preview");
          return;
        } catch {
          // fallback below
        }
      }
      setPreviewError(responseError(err));
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleSave = async () => {
    if (!body.trim()) {
      setStatus({ type: "error", text: "Agreement template cannot be empty" });
      return;
    }

    setIsSaving(true);
    setStatus(null);
    try {
      const res = await api.post("/api/v1/agreement/template", { body });
      if (res.data?.success) {
        setInitialBody(body);
        onTemplateSaved?.();
        setStatus({
          type: "success",
          text: res.data?.message || "Agreement template updated successfully",
        });
        setTimeout(() => {
          setStatus(null);
          onClose();
        }, 700);
      } else {
        setStatus({
          type: "error",
          text: res.data?.message || "Failed to update agreement template",
        });
      }
    } catch (err) {
      setStatus({ type: "error", text: responseError(err) });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <DynamicModal
        isOpen={isOpen}
        onClose={handleClose}
        title={
          <div className="flex items-center gap-2.5">
            <FileTextOutlined className="text-primary text-base" />
            <span className="font-semibold text-base text-slate-900">
              Agreement Template
            </span>
          </div>
        }
        headerAction={
          <ButtonField
            type="default"
            icon={<EyeOutlined />}
            onClick={handleOpenPreview}
            disabled={isLoading || isSaving || !body.trim()}
            loading={isLoadingPreview}
            className="h-8 px-3.5 rounded-lg text-xs font-medium"
          >
            Preview
          </ButtonField>
        }
        close="icon"
        className="!w-[1040px] !max-w-[95vw]"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-400">
              {isDirty ? (
                <span className="text-amber-600 font-medium">Unsaved changes</span>
              ) : (
                "Saved template is used when generating agreement PDFs"
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              <ButtonField
                type="default"
                onClick={handleClose}
                disabled={isSaving}
                className="h-9 px-4 rounded-lg text-xs font-medium"
              >
                Cancel
              </ButtonField>
              <ButtonField
                type="primary"
                loading={isSaving}
                disabled={isLoading}
                onClick={handleSave}
                className="h-9 px-5 rounded-lg text-xs font-medium"
              >
                Update
              </ButtonField>
              <FormStatusMessage status={status} onDismiss={() => setStatus(null)} />
            </div>
          </div>
        }
      >
        <div className="flex flex-col lg:flex-row gap-4 py-1">
          {/* Left: Clean Template Editor */}
          <div className="flex-1 min-w-0">
            {isLoading ? (
              <div className="h-[460px] flex items-center justify-center border border-slate-200 rounded-lg bg-slate-50/40">
                <Spin />
              </div>
            ) : (
              <div className="relative h-[460px] border border-slate-200 rounded-lg bg-slate-50/40 focus-within:bg-white focus-within:border-primary transition-colors overflow-hidden">
                <div
                  ref={backdropRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-y-auto p-4 m-0 font-mono text-[13px] leading-[1.6] whitespace-pre-wrap break-words text-slate-800 select-none"
                >
                  {highlightedParts.map((part, idx) =>
                    /^\{\{[^}]+\}\}$/.test(part) ? (
                      <span
                        key={idx}
                        className="bg-blue-50 text-blue-700 font-semibold ring-1 ring-inset ring-blue-200 rounded-[3px]"
                      >
                        {part}
                      </span>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                  {body.endsWith("\n") ? "\n" : null}
                </div>

                <textarea
                  ref={textAreaRef}
                  value={body}
                  spellCheck={false}
                  onChange={(e) => {
                    setBody(e.target.value);
                    syncCursorPos(e);
                    syncScroll();
                  }}
                  onScroll={syncScroll}
                  onSelect={syncCursorPos}
                  onClick={syncCursorPos}
                  onKeyUp={syncCursorPos}
                  placeholder="Paste your Consultancy Agreement template here..."
                  className="relative z-10 w-full h-full resize-none bg-transparent p-4 m-0 border-0 outline-none font-mono text-[13px] leading-[1.6] text-transparent caret-slate-900 selection:bg-blue-200/40 overflow-y-auto"
                />
              </div>
            )}
          </div>

          {/* Right: Variables Insert Sidebar */}
          <aside className="w-full lg:w-[240px] shrink-0 border border-slate-200/90 rounded-lg bg-slate-50/60 p-3.5 flex flex-col gap-2.5 max-h-[460px] overflow-y-auto">
            <div>
              <h4 className="text-xs font-semibold text-slate-800 m-0">
                Insert Variables
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                Click to insert at cursor
              </p>
            </div>
            <div className="flex flex-wrap lg:flex-col gap-1.5">
              {AGREEMENT_PLACEHOLDERS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => handleInsertPlaceholder(item.token)}
                  title={item.token}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left bg-white hover:bg-slate-100/80 border border-slate-200/80 transition-colors cursor-pointer group"
                >
                  <span className="text-xs font-medium text-slate-700 truncate">
                    {item.label}
                  </span>
                  <PlusOutlined className="text-[10px] text-slate-400 group-hover:text-primary shrink-0" />
                </button>
              ))}
            </div>
          </aside>
        </div>
      </DynamicModal>

      <DynamicModal
        isOpen={isPreviewOpen}
        onClose={handleClosePreview}
        zIndex={60}
        close="icon"
        title={
          <div className="flex items-center gap-2.5">
            <FilePdfOutlined className="text-primary text-base" />
            <span className="font-semibold text-base text-slate-900">
              Agreement PDF Preview
            </span>
          </div>
        }
        className="!w-[1100px] !max-w-[96vw]"
        footer={
          <div className="w-full flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Rendered with sample client and fee schedule data using current template text
            </span>
            <div className="flex items-center gap-2">
              <ButtonField
                type="default"
                onClick={handleOpenPreview}
                loading={isLoadingPreview}
                className="h-9 px-4 rounded-lg text-xs font-medium"
              >
                Refresh
              </ButtonField>
              <ButtonField
                type="primary"
                onClick={handleClosePreview}
                className="h-9 px-5 rounded-lg text-xs font-medium"
              >
                Close
              </ButtonField>
            </div>
          </div>
        }
      >
        <div className="h-[74vh] w-full rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
          {isLoadingPreview ? (
            <div className="flex flex-col items-center gap-3 text-slate-500">
              <Spin size="large" />
              <span className="text-sm font-medium">Generating PDF preview...</span>
            </div>
          ) : previewError ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md">
              <p className="text-sm text-red-600 m-0">{previewError}</p>
              <ButtonField
                type="primary"
                onClick={handleOpenPreview}
                className="h-9 px-4 rounded-lg text-xs font-medium"
              >
                Retry
              </ButtonField>
            </div>
          ) : previewUrl ? (
            <iframe
              src={previewUrl}
              title="Agreement PDF Preview"
              className="w-full h-full border-0 bg-white"
            />
          ) : null}
        </div>
      </DynamicModal>

      <DynamicConfirmationModal
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={handleConfirmDiscard}
        title="Discard Unsaved Changes?"
        message="You have unsaved changes to the Agreement Template. Are you sure you want to close?"
        confirmText="Discard"
        cancelText="Keep Editing"
      />
    </>
  );
}
