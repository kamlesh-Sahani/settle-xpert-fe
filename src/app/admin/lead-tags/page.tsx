"use client";

import { useState } from "react";
import { PlusOutlined } from "@ant-design/icons";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import DynamicTable from "@/common/dynamic/DynamicTable/DynamicTable";
import DynamicModal from "@/common/dynamic/DynamicModal";
import ButtonField from "@/common/basic/ButtonField";
import InputField from "@/common/form/InputField";
import SelectField from "@/common/form/SelectField";
import SwitchField from "@/common/form/SwitchField";
import LabelField from "@/common/form/LabelField";
import FormStatusMessage, { SubmitStatusType } from "@/common/form/FormStatusMessage";
import { usePermission } from "@/components/auth/PermissionGuard";
import api from "@/common/utils/api";
import { responseError } from "@/common/utils";

const filterKey = "admin-lead-tags";

export const tagFieldTypeOptions = [
  { key: "text", value: "Text Input" },
  { key: "number", value: "Number Input" },
  { key: "email", value: "Email Address" },
  { key: "phone", value: "Phone Number" },
  { key: "url", value: "URL Link" },
  { key: "textarea", value: "Text Area (Multi-line)" },
  { key: "select", value: "Select Dropdown" },
  { key: "radio", value: "Radio Buttons" },
  { key: "checkbox", value: "Checkbox Group" },
  { key: "toggle", value: "Toggle Switch" },
  { key: "date", value: "Date Picker" },
  { key: "time", value: "Time Picker" },
  { key: "datetime", value: "Date & Time Picker" },
  { key: "daterange", value: "Date Range" },
  { key: "timerange", value: "Time Range" },
  { key: "rating", value: "Star Rating" },
  { key: "slider", value: "Slider Control" },
  { key: "color", value: "Color Picker" },
  { key: "country", value: "Country Selector" },
];

const spanOptions = [
  { key: "12", value: "Half Width (2 Columns per Row)" },
  { key: "24", value: "Full Width (1 Column per Row)" },
];

const optionTypes = new Set(["select", "radio", "checkbox", "rating"]);

const tagFormSchema = z.object({
  name: z.string().min(2, "Tag name must be at least 2 characters"),
  type: z.string().min(1, "Field type is required"),
  placeholder: z.string().optional(),
  span: z.any().default(12),
  required: z.boolean().default(false),
  status: z.enum(["ACTIVE", "IN_ACTIVE"]).default("ACTIVE"),
  defaultValue: z.any().optional(),
});

type TagFormData = z.infer<typeof tagFormSchema>;

interface TagOptionItem {
  key: string;
  value: string;
}

export default function LeadTagsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<any | null>(null);
  const [optionsList, setOptionsList] = useState<TagOptionItem[]>([]);
  const [newOptionKey, setNewOptionKey] = useState("");
  const [newOptionValue, setNewOptionValue] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<SubmitStatusType | null>(null);

  const canManage = usePermission("lead_tag:manage");

  const methods = useForm<TagFormData>({
    resolver: zodResolver(tagFormSchema) as any,
    defaultValues: {
      name: "",
      type: "text",
      placeholder: "",
      span: 12,
      required: false,
      status: "ACTIVE",
      defaultValue: "",
    },
  });

  const { control, handleSubmit, reset, watch } = methods;
  const selectedType = watch("type");
  const showOptions = optionTypes.has(selectedType);

  const handleOpenCreate = () => {
    setEditingTag(null);
    setOptionsList([]);
    setNewOptionKey("");
    setNewOptionValue("");
    setFormStatus(null);
    reset({
      name: "",
      type: "text",
      placeholder: "",
      span: 12,
      required: false,
      status: "ACTIVE",
      defaultValue: "",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tag: any) => {
    setEditingTag(tag);
    setOptionsList(tag.options || []);
    setNewOptionKey("");
    setNewOptionValue("");
    setFormStatus(null);
    reset({
      name: tag.label || tag.name,
      type: tag.type,
      placeholder: tag.placeholder ?? "",
      span: tag.span || 12,
      required: Boolean(tag.required),
      status: tag.status === "IN_ACTIVE" ? "IN_ACTIVE" : "ACTIVE",
      defaultValue: tag.defaultValue ?? "",
    });
    setIsModalOpen(true);
  };

  const handleAddOption = () => {
    if (!newOptionValue.trim()) return;
    const val = newOptionValue.trim();
    const key = newOptionKey.trim() || val;
    setOptionsList([...optionsList, { key, value: val }]);
    setNewOptionKey("");
    setNewOptionValue("");
  };

  const handleRemoveOption = (index: number) => {
    setOptionsList(optionsList.filter((_, i) => i !== index));
  };

  const onSubmit = async (values: TagFormData) => {
    setIsSubmitting(true);
    setFormStatus(null);

    const payload = {
      label: values.name,
      name: values.name,
      type: values.type,
      placeholder: values.placeholder || `Enter ${values.name}`,
      span: Number(values.span) || 12,
      required: Boolean(values.required),
      defaultValue: values.defaultValue ?? "",
      status: values.status,
      options: showOptions ? optionsList : [],
    };

    try {
      if (editingTag) {
        await api.post("/api/v1/lead-tags/update", {
          id: editingTag.id || editingTag.mongoId || editingTag._id,
          ...payload,
        });
      } else {
        await api.post("/api/v1/lead-tags/create", payload);
      }
      setIsModalOpen(false);
      setRefreshTrigger((prev) => prev + 1);
    } catch (err) {
      setFormStatus({
        type: "error",
        text: responseError(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onActionClick = (data: any) => {
    const record = data?.actionData || data?.record;
    if (data?.actionType === "EDIT" || data?.actionKey === "edit") {
      handleOpenEdit(record);
    }
  };

  const rightSection = canManage ? (
    <ButtonField
      type="primary"
      icon={<PlusOutlined />}
      className="bg-primary text-white hover:bg-primary-hover font-medium px-4 rounded-[8px]"
      onClick={handleOpenCreate}
    >
      Add Lead Tag
    </ButtonField>
  ) : null;

  return (
    <div className="flex flex-col h-full bg-background w-full">
      <DynamicHeader
        title="Lead Tags"
        filterKey={filterKey}
        searchPlaceholder="Search lead tags by name or type..."
        rightSection={rightSection}
        onRefresh={() => setRefreshTrigger((prev) => prev + 1)}
      />

      <div className="flex-1 min-h-0 overflow-hidden">
        <DynamicTable
          filterKey={filterKey}
          refreshTrigger={refreshTrigger}
          onActionClick={onActionClick}
          apiData={{
            apiUrl: "/api/v1/lead-tags/list",
            apiType: "post",
          }}
        />
      </div>

      {/* Create / Edit Tag Modal */}
      <DynamicModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTag ? "Edit Lead Tag" : "Create Lead Tag"}
        className="max-w-[640px]"
        footer={
          <div className="flex items-center justify-end gap-3 pt-3">
            <ButtonField onClick={() => setIsModalOpen(false)}>
              Cancel
            </ButtonField>
            <ButtonField
              type="primary"
              loading={isSubmitting}
              onClick={handleSubmit(onSubmit as any)}
            >
              {editingTag ? "Save Changes" : "Create Tag"}
            </ButtonField>
          </div>
        }
      >
        <form onSubmit={handleSubmit(onSubmit as any)} className="flex flex-col gap-4 py-2">
          {formStatus && (
            <FormStatusMessage
              status={formStatus}
              onDismiss={() => setFormStatus(null)}
            />
          )}

          {/* 2 Fields Per Row Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
            <div>
              <LabelField required>Tag Name</LabelField>
              <InputField
                id="name"
                control={control as any}
                placeholder="e.g. Property Value, Loan Urgency"
              />
            </div>

            <div>
              <LabelField required>Field Type</LabelField>
              <SelectField
                id="type"
                control={control as any}
                options={tagFieldTypeOptions}
                placeholder="Select field input type"
              />
            </div>

            <div>
              <LabelField>Placeholder</LabelField>
              <InputField
                id="placeholder"
                control={control as any}
                placeholder="e.g. Enter property valuation"
              />
            </div>

            <div>
              <LabelField>Default Value</LabelField>
              <InputField
                id="defaultValue"
                control={control as any}
                placeholder="Optional default value"
              />
            </div>

            <div>
              <LabelField required>Status</LabelField>
              <SelectField
                id="status"
                control={control as any}
                options={[
                  { key: "ACTIVE", value: "Active" },
                  { key: "IN_ACTIVE", value: "Inactive" },
                ]}
                placeholder="Select status"
              />
            </div>

            <div>
              <LabelField required>Layout Width</LabelField>
              <SelectField
                id="span"
                control={control as any}
                options={spanOptions}
                placeholder="Select layout width"
              />
            </div>
          </div>

          {/* Required Field Switch Card */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-lg">
            <div>
              <div className="text-sm font-semibold text-text-primary">Required Field</div>
              <div className="text-xs text-text-secondary">Enforce value before form submission</div>
            </div>
            <SwitchField
              id="required"
              control={control as any}
            />
          </div>

          {showOptions && (
            <div className="flex flex-col gap-2 p-3.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-lg">
              <div className="flex items-center justify-between">
                <LabelField>Dropdown Options</LabelField>
                <span className="text-xs text-text-secondary font-medium">
                  {optionsList.length} {optionsList.length === 1 ? "option" : "options"} added
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newOptionValue}
                  onChange={(e) => setNewOptionValue(e.target.value)}
                  placeholder="Option label (e.g. High Priority)"
                  className="flex-1 px-3 py-1.5 text-sm border border-border rounded-md focus:outline-none focus:border-primary bg-white dark:bg-zinc-800"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddOption();
                    }
                  }}
                />
                <ButtonField
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAddOption}
                >
                  Add
                </ButtonField>
              </div>

              {optionsList.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2 p-2 bg-white dark:bg-zinc-800 rounded-lg border border-border max-h-36 overflow-y-auto">
                  {optionsList.map((opt, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-slate-100 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 text-text-primary shadow-sm"
                    >
                      <span>{opt.value}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        className="text-text-secondary hover:text-red-500 font-bold ml-1"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </DynamicModal>
    </div>
  );
}
