"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Spin, Tooltip } from "antd";
import {
  ZoomInOutlined,
  ZoomOutOutlined,
  ExpandOutlined,
} from "@ant-design/icons";
import classNames from "classnames";

interface PdfPreviewViewerProps {
  url: string;
  className?: string;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.0;
const ZOOM_STEP = 0.15;

export default function PdfPreviewViewer({
  url,
  className,
}: PdfPreviewViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const pdfDocRef = useRef<any>(null);
  const renderTasksRef = useRef<Map<number, any>>(new Map());

  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState<number>(1);
  const [fitWidthScale, setFitWidthScale] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load PDF document
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setNumPages(0);
    setCurrentPage(1);

    const loadPdf = async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({ url });
        const doc = await loadingTask.promise;

        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        pdfDocRef.current = { doc, loadingTask };
        setNumPages(doc.numPages);

        // Compute fit-width scale from page 1
        const firstPage = await doc.getPage(1);
        const baseViewport = firstPage.getViewport({ scale: 1 });
        const availableWidth =
          (containerRef.current?.clientWidth || 900) - 64;
        const computedFit = Math.min(
          Math.max(availableWidth / baseViewport.width, MIN_ZOOM),
          1.35
        );
        const roundedFit = Math.round(computedFit * 100) / 100;
        setFitWidthScale(roundedFit);
        setZoom(roundedFit);
        setIsLoading(false);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load PDF:", err);
          setError("Unable to render PDF preview.");
          setIsLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      renderTasksRef.current.forEach((task) => {
        try {
          task.cancel();
        } catch {
          // ignore
        }
      });
      renderTasksRef.current.clear();
      if (pdfDocRef.current) {
        pdfDocRef.current.loadingTask?.destroy?.();
        pdfDocRef.current = null;
      }
    };
  }, [url]);

  // Render all pages whenever numPages or zoom changes
  useEffect(() => {
    const doc = pdfDocRef.current?.doc;
    if (!doc || numPages === 0) return;

    let cancelled = false;

    const renderAllPages = async () => {
      const dpr = window.devicePixelRatio || 1;

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (cancelled) break;
        const canvas = canvasRefs.current.get(pageNum);
        if (!canvas) continue;

        const existingTask = renderTasksRef.current.get(pageNum);
        if (existingTask) {
          try {
            existingTask.cancel();
          } catch {
            // ignore
          }
        }

        try {
          const page = await doc.getPage(pageNum);
          if (cancelled) break;

          const viewport = page.getViewport({ scale: zoom });
          const context = canvas.getContext("2d");
          if (!context) continue;

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          context.setTransform(dpr, 0, 0, dpr, 0, 0);

          const renderTask = page.render({
            canvasContext: context,
            viewport,
          });
          renderTasksRef.current.set(pageNum, renderTask);
          await renderTask.promise;
        } catch (err: any) {
          if (err?.name !== "RenderingCancelledException") {
            console.error(`Error rendering page ${pageNum}:`, err);
          }
        }
      }
    };

    renderAllPages();

    return () => {
      cancelled = true;
    };
  }, [numPages, zoom]);

  // Update active page indicator on scroll
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || numPages === 0) return;

    const containerMid = container.scrollTop + container.clientHeight / 3;
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const canvas = canvasRefs.current.get(pageNum);
      if (!canvas) continue;
      const top = canvas.offsetTop;
      const bottom = top + canvas.offsetHeight;
      if (containerMid >= top && containerMid <= bottom) {
        setCurrentPage(pageNum);
        break;
      }
    }
  }, [numPages]);

  return (
    <div
      className={classNames(
        "flex flex-col w-full h-full bg-secondary text-text-primary overflow-hidden",
        className
      )}
    >
      {/* Theme-aware Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-background border-b border-border shrink-0 select-none">
        <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
          <span>
            Page{" "}
            <strong className="text-text-primary font-semibold">
              {numPages > 0 ? currentPage : 0}
            </strong>{" "}
            / {numPages}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Tooltip title="Zoom Out">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2)))
              }
              disabled={zoom <= MIN_ZOOM || isLoading}
              className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-border bg-background text-text-primary hover:bg-secondary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ZoomOutOutlined className="text-xs" />
            </button>
          </Tooltip>

          <span className="min-w-[52px] text-center text-xs font-medium text-text-primary tabular-nums">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip title="Zoom In">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2)))
              }
              disabled={zoom >= MAX_ZOOM || isLoading}
              className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-border bg-background text-text-primary hover:bg-secondary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ZoomInOutlined className="text-xs" />
            </button>
          </Tooltip>

          <Tooltip title="Fit to Width">
            <button
              type="button"
              onClick={() => setZoom(fitWidthScale)}
              disabled={isLoading}
              className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-border bg-background text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-secondary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ExpandOutlined className="text-xs" />
              <span>Fit</span>
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Theme-aware Scrollable PDF Canvas Container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto p-5 bg-secondary flex flex-col items-center gap-5"
      >
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-text-secondary">
            <Spin size="large" />
            <span className="text-sm font-medium">Rendering PDF pages...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full text-sm text-red-500">
            {error}
          </div>
        ) : (
          Array.from({ length: numPages }, (_, idx) => {
            const pageNum = idx + 1;
            return (
              <div
                key={pageNum}
                className="bg-white shadow-md rounded-sm border border-border/60 shrink-0"
              >
                <canvas
                  ref={(el) => {
                    if (el) canvasRefs.current.set(pageNum, el);
                    else canvasRefs.current.delete(pageNum);
                  }}
                  className="block"
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
