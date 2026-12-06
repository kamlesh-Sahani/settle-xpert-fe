"use client";

import React, { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { Popover, Tooltip } from "antd";
import {
  CloseOutlined,
  PlusOutlined,
  SaveOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import {
  MdCode,
  MdFormatAlignCenter,
  MdFormatAlignJustify,
  MdFormatAlignLeft,
  MdFormatAlignRight,
  MdFormatBold,
  MdFormatClear,
  MdFormatItalic,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdFormatQuote,
  MdFormatStrikethrough,
  MdFormatUnderlined,
  MdFullscreen,
  MdFullscreenExit,
  MdHorizontalRule,
  MdRedo,
  MdUndo,
} from "react-icons/md";
import classNames from "classnames";
import ButtonField from "@/common/basic/ButtonField";
import DynamicConfirmationModal from "@/common/dynamic/DynamicConfirmationModal";
import { usePermission } from "@/components/auth/PermissionGuard";
import {
  AGREEMENT_FOOTER_PLACEHOLDERS,
  AGREEMENT_HEADER_PLACEHOLDERS,
  AGREEMENT_PLACEHOLDERS,
} from "../agreement.utils";

const EDITOR_EXTENSIONS = [
  StarterKit,
  TextAlign.configure({
    types: ["heading", "paragraph"],
  }),
];

interface AgreementBodyEditorProps {
  value: string;
  onChange: (html: string) => void;
  onReset: () => void;
  isDefault: boolean;
  onUpdateTemplate?: () => void;
  updatingTemplate?: boolean;
  disabled?: boolean;
  title?: string;
  description?: string;
  compact?: boolean;
  isFooter?: boolean;
  sectionType?: "header" | "body" | "footer";
}

export default function AgreementBodyEditor({
  value,
  onChange,
  onReset,
  isDefault,
  onUpdateTemplate,
  updatingTemplate = false,
  disabled: disabledProp = false,
  title = "Agreement Body",
  description,
  compact = false,
  isFooter = false,
  sectionType,
}: AgreementBodyEditorProps) {
  const resolvedSectionType = sectionType ?? (isFooter ? "footer" : "body");
  const placeholders =
    resolvedSectionType === "header"
      ? AGREEMENT_HEADER_PLACEHOLDERS
      : resolvedSectionType === "footer"
        ? AGREEMENT_FOOTER_PLACEHOLDERS
        : AGREEMENT_PLACEHOLDERS;
  const canUpdateTemplate = usePermission("agreement:template_update");
  const disabled = disabledProp || !canUpdateTemplate;
  const [isVariablesOpen, setIsVariablesOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const hasCustomHtml = /<(table|img)\b|style\s*=/i.test(value);
  const [isHtmlMode, setIsHtmlMode] = useState(() =>
    /<(table|img)\b|style\s*=/i.test(value)
  );
  const [showUpdateConfirm, setShowUpdateConfirm] = useState(false);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapperRef = useRef<HTMLSpanElement | null>(null);
  const popoverContentRef = useRef<HTMLDivElement | null>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: EDITOR_EXTENSIONS,
    content: value,
    onCreate: ({ editor: ed }) => {
      if (latestValueRef.current && latestValueRef.current !== ed.getHTML()) {
        ed.commands.setContent(latestValueRef.current, { emitUpdate: false });
      }
    },
    onMount: ({ editor: ed }) => {
      if (latestValueRef.current && latestValueRef.current !== ed.getHTML()) {
        ed.commands.setContent(latestValueRef.current, { emitUpdate: false });
      }
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor || editor.isDestroyed || isHtmlMode) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value, isHtmlMode]);

  const handleToggleHtmlMode = () => {
    if (isHtmlMode) {
      if (editor && value !== editor.getHTML()) {
        editor.commands.setContent(value, { emitUpdate: false });
      }
      setIsHtmlMode(false);
    } else {
      setIsHtmlMode(true);
    }
  };

  useEffect(() => {
    if (!isVariablesOpen) return;
    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        editorContainerRef.current?.contains(target) ||
        triggerWrapperRef.current?.contains(target) ||
        popoverContentRef.current?.contains(target)
      ) {
        return;
      }
      setIsVariablesOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideMouseDown, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideMouseDown, true);
    };
  }, [isVariablesOpen]);

  const handleInsertVariable = (token: string) => {
    if (disabled) return;
    if (isHtmlMode) {
      const el = htmlTextareaRef.current;
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? value.length;
      const next = value.slice(0, start) + token + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        if (htmlTextareaRef.current) {
          htmlTextareaRef.current.focus();
          const pos = start + token.length;
          htmlTextareaRef.current.setSelectionRange(pos, pos);
        }
      });
      return;
    }
    if (!editor) return;
    editor.chain().focus().insertContent(token).run();
  };

  const ToolbarButton = ({
    onClick,
    active = false,
    btnDisabled = false,
    title,
    children,
  }: {
    onClick: () => void;
    active?: boolean;
    btnDisabled?: boolean;
    title: string;
    children: React.ReactNode;
  }) => (
    <Tooltip title={title} placement="top">
      <button
        type="button"
        disabled={disabled || btnDisabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        className={classNames(
          "w-8 h-8 inline-flex items-center justify-center rounded-md text-base transition-colors border-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
          active
            ? "bg-primary/15 text-primary font-semibold"
            : "bg-transparent text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
        )}
      >
        {children}
      </button>
    </Tooltip>
  );

  return (
    <section className="border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-bold text-text-primary m-0">
            {title}
          </h3>
          {description && (
            <p className="text-xs text-slate-500 mt-0.5 mb-0">{description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canUpdateTemplate && onUpdateTemplate && (
            <ButtonField
              type="default"
              size="small"
              icon={<SaveOutlined />}
              loading={updatingTemplate}
              disabled={disabled}
              onClick={() => setShowUpdateConfirm(true)}
              className="h-8 px-3 rounded-lg text-xs font-medium"
            >
              Update Template
            </ButtonField>
          )}
          <Popover
            open={isVariablesOpen && !disabled}
            trigger="click"
            placement="bottomRight"
            content={
              <div ref={popoverContentRef} className="w-[340px]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] font-medium text-slate-500 m-0">
                    Click a variable to insert at cursor
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsVariablesOpen(false)}
                    aria-label="Close variables"
                    className="text-slate-400 hover:text-slate-700 bg-transparent border-0 p-0.5 cursor-pointer leading-none"
                  >
                    <CloseOutlined className="text-[11px]" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto">
                  {placeholders.map((item) => (
                    <button
                      key={item.token}
                      type="button"
                      onClick={() => handleInsertVariable(item.token)}
                      title={item.token}
                      className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer group"
                    >
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {item.label}
                      </span>
                      <PlusOutlined className="text-[10px] text-slate-400 group-hover:text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            <span ref={triggerWrapperRef}>
              <ButtonField
                type="default"
                size="small"
                icon={<PlusOutlined />}
                disabled={disabled}
                onClick={() => setIsVariablesOpen((prev) => !prev)}
                className="h-8 px-3 rounded-lg text-xs font-medium"
              >
                Insert Variable
              </ButtonField>
            </span>
          </Popover>
          <ButtonField
            type="default"
            size="small"
            icon={<UndoOutlined />}
            onClick={onReset}
            disabled={disabled || isDefault}
            className="h-8 px-3 rounded-lg text-xs font-medium"
          >
            Reset Default
          </ButtonField>
        </div>
      </div>

      <div
        ref={editorContainerRef}
        className={classNames(
          "border border-border rounded-lg overflow-hidden bg-white transition-colors focus-within:border-primary",
          disabled && "opacity-75 bg-slate-50/70"
        )}
      >
        {/* Formatting Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-border bg-slate-50/90">
          <div
            className={classNames(
              "flex flex-wrap items-center gap-1 transition-opacity",
              isHtmlMode && "pointer-events-none opacity-45"
            )}
          >
            <ToolbarButton
              title="Normal Paragraph"
              active={editor?.isActive("paragraph")}
              onClick={() => editor?.chain().focus().setParagraph().run()}
            >
              <span className="text-xs font-semibold">P</span>
            </ToolbarButton>
            <ToolbarButton
              title="Heading 1"
              active={editor?.isActive("heading", { level: 1 })}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              <span className="text-xs font-bold">H1</span>
            </ToolbarButton>
            <ToolbarButton
              title="Heading 2"
              active={editor?.isActive("heading", { level: 2 })}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              <span className="text-xs font-bold">H2</span>
            </ToolbarButton>
            <ToolbarButton
              title="Heading 3"
              active={editor?.isActive("heading", { level: 3 })}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 3 }).run()
              }
            >
              <span className="text-xs font-bold">H3</span>
            </ToolbarButton>

            <div className="w-px h-5 bg-slate-200 mx-1" />

            <ToolbarButton
              title="Bold (Ctrl+B)"
              active={editor?.isActive("bold")}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <MdFormatBold />
            </ToolbarButton>
            <ToolbarButton
              title="Italic (Ctrl+I)"
              active={editor?.isActive("italic")}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <MdFormatItalic />
            </ToolbarButton>
            <ToolbarButton
              title="Underline (Ctrl+U)"
              active={editor?.isActive("underline")}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
            >
              <MdFormatUnderlined />
            </ToolbarButton>
            <ToolbarButton
              title="Strikethrough"
              active={editor?.isActive("strike")}
              onClick={() => editor?.chain().focus().toggleStrike().run()}
            >
              <MdFormatStrikethrough />
            </ToolbarButton>

            <div className="w-px h-5 bg-slate-200 mx-1" />

            <ToolbarButton
              title="Align Left"
              active={editor?.isActive({ textAlign: "left" })}
              onClick={() => editor?.chain().focus().setTextAlign("left").run()}
            >
              <MdFormatAlignLeft />
            </ToolbarButton>
            <ToolbarButton
              title="Align Center"
              active={editor?.isActive({ textAlign: "center" })}
              onClick={() =>
                editor?.chain().focus().setTextAlign("center").run()
              }
            >
              <MdFormatAlignCenter />
            </ToolbarButton>
            <ToolbarButton
              title="Align Right"
              active={editor?.isActive({ textAlign: "right" })}
              onClick={() =>
                editor?.chain().focus().setTextAlign("right").run()
              }
            >
              <MdFormatAlignRight />
            </ToolbarButton>
            <ToolbarButton
              title="Justify"
              active={editor?.isActive({ textAlign: "justify" })}
              onClick={() =>
                editor?.chain().focus().setTextAlign("justify").run()
              }
            >
              <MdFormatAlignJustify />
            </ToolbarButton>

            <div className="w-px h-5 bg-slate-200 mx-1" />

            <ToolbarButton
              title="Bullet List"
              active={editor?.isActive("bulletList")}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <MdFormatListBulleted />
            </ToolbarButton>
            <ToolbarButton
              title="Numbered List"
              active={editor?.isActive("orderedList")}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            >
              <MdFormatListNumbered />
            </ToolbarButton>
            <ToolbarButton
              title="Quote"
              active={editor?.isActive("blockquote")}
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            >
              <MdFormatQuote />
            </ToolbarButton>
            <ToolbarButton
              title="Divider Line"
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            >
              <MdHorizontalRule />
            </ToolbarButton>

            <div className="w-px h-5 bg-slate-200 mx-1" />

            <ToolbarButton
              title="Clear Formatting"
              onClick={() =>
                editor?.chain().focus().unsetAllMarks().clearNodes().run()
              }
            >
              <MdFormatClear />
            </ToolbarButton>
            <ToolbarButton
              title="Undo"
              btnDisabled={!editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <MdUndo />
            </ToolbarButton>
            <ToolbarButton
              title="Redo"
              btnDisabled={!editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <MdRedo />
            </ToolbarButton>
          </div>

          <div className="flex items-center gap-1">
            <Tooltip
              title={
                isHtmlMode ? "Switch to Visual Editor" : "Edit / Paste HTML"
              }
              placement="top"
            >
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToggleHtmlMode}
                className={classNames(
                  "h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-xs font-medium transition-colors border-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                  isHtmlMode
                    ? "bg-primary/15 text-primary font-semibold"
                    : "bg-transparent text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                )}
              >
                <MdCode className="text-base" />
                <span>HTML</span>
              </button>
            </Tooltip>
            <ToolbarButton
              title={isExpanded ? "Collapse Editor" : "Expand Editor"}
              active={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
            >
              {isExpanded ? <MdFullscreenExit /> : <MdFullscreen />}
            </ToolbarButton>
          </div>
        </div>

        {/* Rich Text / Raw HTML Canvas */}
        {hasCustomHtml && !isHtmlMode && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800">
            This template uses custom HTML tables, images, or inline styles. Editing in Visual mode will strip unsupported markup—use <strong>HTML</strong> mode to edit safely.
          </div>
        )}
        <div
          className={classNames(
            "overflow-y-auto bg-white transition-all duration-200",
            compact
              ? isExpanded
                ? "h-[320px]"
                : "h-[150px]"
              : isExpanded
                ? "h-[720px]"
                : "h-[440px]"
          )}
        >
          {isHtmlMode ? (
            <textarea
              ref={htmlTextareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              placeholder="Paste or edit HTML here..."
              spellCheck={false}
              className="w-full h-full min-h-full px-5 py-4 font-mono text-xs leading-relaxed text-slate-800 bg-slate-50/40 border-0 outline-none resize-none"
            />
          ) : (
            <EditorContent
              editor={editor}
              className={classNames(
                "agreement-tiptap-editor px-5 py-4 min-h-full text-[13.5px] leading-[1.65] text-slate-800 [&_.ProseMirror]:outline-none [&_.ProseMirror_h1]:text-lg [&_.ProseMirror_h1]:font-bold [&_.ProseMirror_h1]:text-slate-900 [&_.ProseMirror_h1]:mt-2 [&_.ProseMirror_h1]:mb-3 [&_.ProseMirror_h2]:text-base [&_.ProseMirror_h2]:font-bold [&_.ProseMirror_h2]:text-slate-900 [&_.ProseMirror_h2]:mt-2 [&_.ProseMirror_h2]:mb-3 [&_.ProseMirror_h3]:text-sm [&_.ProseMirror_h3]:font-bold [&_.ProseMirror_h3]:text-slate-900 [&_.ProseMirror_h3]:mt-4 [&_.ProseMirror_h3]:mb-1.5 [&_.ProseMirror_p]:my-2 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-6 [&_.ProseMirror_ul]:my-2 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-6 [&_.ProseMirror_ol]:my-2 [&_.ProseMirror_blockquote]:border-l-4 [&_.ProseMirror_blockquote]:border-slate-300 [&_.ProseMirror_blockquote]:pl-3.5 [&_.ProseMirror_blockquote]:italic [&_.ProseMirror_blockquote]:text-slate-600 [&_.ProseMirror_blockquote]:my-3 [&_.ProseMirror_hr]:border-slate-200 [&_.ProseMirror_hr]:my-4",
                compact
                  ? "[&_.ProseMirror]:min-h-[110px]"
                  : "[&_.ProseMirror]:min-h-[400px]"
              )}
            />
          )}
        </div>
      </div>

      {canUpdateTemplate && onUpdateTemplate && (
        <DynamicConfirmationModal
          isOpen={showUpdateConfirm}
          onClose={() => setShowUpdateConfirm(false)}
          onConfirm={() => {
            setShowUpdateConfirm(false);
            onUpdateTemplate();
          }}
          title={`Update ${title}?`}
          message={`This will overwrite the saved ${resolvedSectionType} template used for all future agreements. Are you sure you want to continue?`}
          confirmText="Update Template"
          cancelText="Cancel"
        />
      )}
    </section>
  );
}
