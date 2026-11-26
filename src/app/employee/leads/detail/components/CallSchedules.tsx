"use client";

import React, { useMemo, useState } from "react";
import dayjs from "dayjs";
import { App, DatePicker, Input, Select } from "antd";
import { CalendarOutlined, PlusOutlined } from "@ant-design/icons";
import LabelField from "@/common/form/LabelField";
import ButtonField from "@/common/basic/ButtonField";
import DynamicModal from "@/common/dynamic/DynamicModal";
import { api, responseError } from "@/common/utils";

const { TextArea } = Input;

export interface CallScheduleItem {
  id?: string;
  date: string;
  status: string; // PENDING | COMPLETED
  priority?: string; // LOW | MEDIUM | HIGH
  callStatus?: string; // CONNECTED | BUSY | RINGING | SWITCHED_OFF | DISCONNECTED_BY_CLIENT
  remark?: string;
  createdAt?: string;
  completedAt?: string;
}

interface CallSchedulesProps {
  leadId?: string;
  leadStatus?: string;
  callSchedules?: CallScheduleItem[];
  canUpdate?: boolean;
  onRefresh?: () => void;
}

const LEAD_STATUS_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "CALL_SCHEDULED", label: "Call Scheduled" },
  { value: "INTERESTED", label: "Interested" },
  { value: "NOT_INTERESTED", label: "Not Interested" },
  { value: "CONVERTED", label: "Converted" },
];

const PRIORITY_OPTIONS = [
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

const PRIORITY_BADGE_MAP: Record<string, string> = {
  HIGH: "bg-rose-50 text-rose-700",
  MEDIUM: "bg-sky-50 text-sky-700",
  LOW: "bg-slate-100 text-slate-600",
};

const CALL_STATUS_OPTIONS = [
  { value: "CONNECTED", label: "Connected" },
  { value: "BUSY", label: "Busy" },
  { value: "RINGING", label: "Ringing" },
  { value: "SWITCHED_OFF", label: "Switched Off" },
  { value: "DISCONNECTED_BY_CLIENT", label: "Disconnected by Client" },
];

const CALL_STATUS_BADGE_MAP: Record<string, string> = {
  CONNECTED: "bg-slate-200/70 text-slate-700",
  BUSY: "bg-amber-100/80 text-amber-700",
  RINGING: "bg-indigo-100/80 text-indigo-700",
  SWITCHED_OFF: "bg-slate-100 text-slate-600",
  DISCONNECTED_BY_CLIENT: "bg-rose-100/80 text-rose-700",
};

function formatCallStatusLabel(callStatus?: string): string {
  if (!callStatus) return "";
  return callStatus.replace(/_/g, " ");
}

function ScheduleMetaRow({
  priority,
  callStatus,
}: {
  priority?: string;
  callStatus?: string;
}) {
  if (!priority && !callStatus) return null;

  const callStatusKey = (callStatus || "").toUpperCase();
  const callBadgeClass =
    CALL_STATUS_BADGE_MAP[callStatusKey] || "bg-slate-100 text-slate-600";

  return (
    <div className="pt-2 mt-2 border-t border-slate-100 flex items-center flex-wrap gap-x-4 gap-y-1.5">
      {priority && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">Priority:</span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
              PRIORITY_BADGE_MAP[priority.toUpperCase()] || "bg-slate-100 text-slate-600"
            }`}
          >
            {priority}
          </span>
        </div>
      )}
      {callStatus && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">Call Outcome:</span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${callBadgeClass}`}
          >
            {formatCallStatusLabel(callStatus)}
          </span>
        </div>
      )}
    </div>
  );
}

export default function CallSchedules({
  leadId,
  leadStatus,
  callSchedules = [],
  canUpdate = false,
  onRefresh,
}: CallSchedulesProps) {
  const { message } = App.useApp();

  // Schedule new call modal state
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [schedulePriority, setSchedulePriority] = useState<string>("MEDIUM");
  const [scheduleRemark, setScheduleRemark] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Complete call modal state
  const [completeTarget, setCompleteTarget] = useState<CallScheduleItem | null>(null);
  const [completeCallStatus, setCompleteCallStatus] = useState<string | undefined>("CONNECTED");
  const [completeLeadStatus, setCompleteLeadStatus] = useState<string | undefined>(undefined);
  const [completeRemark, setCompleteRemark] = useState("");
  const [isCompleting, setIsCompleting] = useState(false);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<CallScheduleItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [reschedulePriority, setReschedulePriority] = useState<string>("MEDIUM");
  const [rescheduleRemark, setRescheduleRemark] = useState("");
  const [isRescheduling, setIsRescheduling] = useState(false);

  const { pendingCalls, historyCalls } = useMemo(() => {
    const pending: CallScheduleItem[] = [];
    const history: CallScheduleItem[] = [];

    for (const item of callSchedules) {
      if ((item.status || "").toUpperCase() === "PENDING") {
        pending.push(item);
      } else {
        history.push(item);
      }
    }

    pending.sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf());
    history.sort(
      (a, b) =>
        dayjs(b.completedAt || b.date).valueOf() - dayjs(a.completedAt || a.date).valueOf()
    );

    return { pendingCalls: pending, historyCalls: history };
  }, [callSchedules]);

  const resetScheduleModal = () => {
    if (isCreating) return;
    setIsScheduleOpen(false);
    setScheduleDate("");
    setSchedulePriority("MEDIUM");
    setScheduleRemark("");
  };

  const handleCreateSchedule = async () => {
    if (!leadId) {
      message.error("Lead ID is missing");
      return;
    }
    if (!scheduleDate) {
      message.warning("Please select a call date and time");
      return;
    }

    setIsCreating(true);
    try {
      await api.post("/api/v1/lead/follow-up/create", {
        leadId,
        date: scheduleDate,
        priority: schedulePriority,
        remark: scheduleRemark.trim(),
      });
      message.success("Call scheduled successfully");
      setIsScheduleOpen(false);
      setScheduleDate("");
      setSchedulePriority("MEDIUM");
      setScheduleRemark("");
      onRefresh?.();
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setIsCreating(false);
    }
  };

  const openCompleteModal = (item: CallScheduleItem) => {
    setCompleteTarget(item);
    setCompleteCallStatus(item.callStatus || "CONNECTED");
    const normalizedLeadStatus = (leadStatus || "").toUpperCase();
    const isValidStatus = LEAD_STATUS_OPTIONS.some((opt) => opt.value === normalizedLeadStatus);
    setCompleteLeadStatus(isValidStatus ? normalizedLeadStatus : undefined);
    setCompleteRemark(item.remark || "");
  };

  const handleConfirmComplete = async () => {
    if (!leadId || !completeTarget?.id) return;

    setIsCompleting(true);
    try {
      await api.post("/api/v1/lead/follow-up/status", {
        leadId,
        scheduleId: completeTarget.id,
        status: "COMPLETED",
        ...(completeCallStatus ? { callStatus: completeCallStatus } : {}),
        ...(completeLeadStatus ? { leadStatus: completeLeadStatus } : {}),
        remark: completeRemark.trim(),
      });

      message.success("Call marked as completed");
      setCompleteTarget(null);
      setCompleteRemark("");
      onRefresh?.();
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setIsCompleting(false);
    }
  };

  const openRescheduleModal = (item: CallScheduleItem) => {
    setRescheduleTarget(item);
    setRescheduleDate(item.date || "");
    setReschedulePriority((item.priority || "MEDIUM").toUpperCase());
    setRescheduleRemark(item.remark || "");
  };

  const handleConfirmReschedule = async () => {
    if (!leadId || !rescheduleTarget?.id) return;
    if (!rescheduleDate) {
      message.warning("Please select a new call date and time");
      return;
    }

    setIsRescheduling(true);
    try {
      await api.post("/api/v1/lead/follow-up/status", {
        leadId,
        scheduleId: rescheduleTarget.id,
        status: "PENDING",
        date: rescheduleDate,
        priority: reschedulePriority,
        remark: rescheduleRemark.trim(),
      });
      message.success("Call rescheduled successfully");
      setRescheduleTarget(null);
      setRescheduleDate("");
      setRescheduleRemark("");
      onRefresh?.();
    } catch (err) {
      message.error(responseError(err));
    } finally {
      setIsRescheduling(false);
    }
  };

  return (
    <aside className="w-full h-full bg-white border border-slate-200/90 rounded-lg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-5 py-3.5 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-slate-900 m-0">
          Call Schedules ({callSchedules.length})
        </h3>
        {canUpdate && (
          <ButtonField
            type="primary"
            size="small"
            icon={<PlusOutlined className="text-[11px]" />}
            onClick={() => setIsScheduleOpen(true)}
            className="h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1"
          >
            Schedule Call
          </ButtonField>
        )}
      </div>

      {/* Grouped Call Lists (Variation 2 style) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {callSchedules.length === 0 ? (
          <div className="py-6 flex flex-col items-start gap-1">
            <p className="text-sm font-medium text-slate-800 m-0">No calls scheduled yet</p>
            <p className="text-xs text-slate-500 m-0">
              Schedule a follow-up call to track conversations with this lead.
            </p>
          </div>
        ) : (
          <>
            {/* Pending Section */}
            <section>
              <h4 className="text-[13px] font-semibold text-slate-800 mt-0 mb-2.5">Pending</h4>

              {pendingCalls.length > 0 ? (
                <div className="space-y-2.5">
                  {pendingCalls.map((item, idx) => (
                    <div
                      key={item.id || `pending-${idx}`}
                      className="border border-slate-200/90 rounded-lg p-3.5 bg-white space-y-2 hover:border-slate-300/90 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[13px] font-medium text-slate-900">
                          {dayjs(item.date).isValid()
                            ? dayjs(item.date).format("DD MMM YYYY, hh:mm A")
                            : item.date}
                        </span>
                        <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-amber-100/80 text-amber-700">
                          PENDING
                        </span>
                      </div>

                      {item.remark && (
                        <p className="text-[13px] text-slate-700 leading-relaxed m-0 whitespace-pre-wrap break-words">
                          {item.remark}
                        </p>
                      )}

                      <ScheduleMetaRow priority={item.priority} callStatus={item.callStatus} />

                      {canUpdate && item.id && (
                        <div className="flex items-center gap-4 pt-0.5">
                          <button
                            type="button"
                            onClick={() => openCompleteModal(item)}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 bg-transparent border-0 p-0 cursor-pointer"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => openRescheduleModal(item)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-800 bg-transparent border-0 p-0 cursor-pointer"
                          >
                            Reschedule
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 m-0 py-1">No pending calls scheduled.</p>
              )}
            </section>

            {/* History Section */}
            <section>
              <h4 className="text-[13px] font-semibold text-slate-800 mt-0 mb-2.5">History</h4>

              {historyCalls.length > 0 ? (
                <div className="space-y-2.5">
                  {historyCalls.map((item, idx) => (
                    <div
                      key={item.id || `history-${idx}`}
                      className="border border-slate-200/90 rounded-lg p-3.5 bg-white space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[13px] font-medium text-slate-900">
                          {dayjs(item.date).isValid()
                            ? dayjs(item.date).format("DD MMM YYYY, hh:mm A")
                            : item.date}
                        </span>
                        <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-emerald-100/80 text-emerald-700">
                          COMPLETED
                        </span>
                      </div>

                      {item.remark && (
                        <p className="text-[13px] text-slate-700 leading-relaxed m-0 whitespace-pre-wrap break-words">
                          {item.remark}
                        </p>
                      )}

                      <ScheduleMetaRow priority={item.priority} callStatus={item.callStatus} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 m-0 py-1">No completed calls yet.</p>
              )}
            </section>
          </>
        )}
      </div>

      {/* Schedule Call Modal */}
      <DynamicModal
        isOpen={isScheduleOpen}
        onClose={resetScheduleModal}
        title={
          <div className="flex items-center gap-2">
            <CalendarOutlined className="text-primary" />
            <span className="font-semibold text-base">Schedule Call</span>
          </div>
        }
        className="!w-[500px] !max-w-[95vw]"
      >
        <div className="flex flex-col gap-4 p-2">
          <div className="flex flex-col gap-1.5">
            <LabelField required>Call Date & Time</LabelField>
            <DatePicker
              showTime={{ format: "hh:mm A", use12Hours: true }}
              format="DD/MM/YYYY hh:mm A"
              placeholder="Select call date & time"
              value={scheduleDate ? dayjs(scheduleDate) : null}
              onChange={(d) => setScheduleDate(d ? d.toISOString() : "")}
              className="w-full h-10 rounded-lg text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>Priority</LabelField>
            <Select
              options={PRIORITY_OPTIONS}
              value={schedulePriority}
              onChange={(val) => setSchedulePriority(val)}
              className="w-full h-10"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>
              Remark <span className="text-slate-400 font-normal">(Optional)</span>
            </LabelField>
            <TextArea
              rows={3}
              maxLength={1000}
              value={scheduleRemark}
              onChange={(e) => setScheduleRemark(e.target.value)}
              placeholder="e.g. Follow up on salary slip & bank statement..."
              className="rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <ButtonField type="default" onClick={resetScheduleModal} disabled={isCreating}>
              Cancel
            </ButtonField>
            <ButtonField type="primary" loading={isCreating} onClick={handleCreateSchedule}>
              Schedule Call
            </ButtonField>
          </div>
        </div>
      </DynamicModal>

      {/* Complete Call Modal */}
      <DynamicModal
        isOpen={Boolean(completeTarget)}
        onClose={() => {
          if (!isCompleting) setCompleteTarget(null);
        }}
        title={<span className="font-semibold text-base">Complete Call</span>}
        className="!w-[500px] !max-w-[95vw]"
      >
        <div className="flex flex-col gap-4 p-2">
          {completeTarget && (
            <div className="text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200/70">
              Scheduled for{" "}
              <span className="font-semibold text-slate-900">
                {dayjs(completeTarget.date).isValid()
                  ? dayjs(completeTarget.date).format("DD MMM YYYY, hh:mm A")
                  : completeTarget.date}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <LabelField>Call Outcome</LabelField>
            <Select
              allowClear
              placeholder="Select call outcome"
              options={CALL_STATUS_OPTIONS}
              value={completeCallStatus}
              onChange={(val) => setCompleteCallStatus(val)}
              className="w-full h-10"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>
              Final Status <span className="text-slate-400 font-normal">(Lead Status)</span>
            </LabelField>
            <Select
              allowClear
              placeholder="Keep current lead status"
              options={LEAD_STATUS_OPTIONS}
              value={completeLeadStatus}
              onChange={(val) => setCompleteLeadStatus(val)}
              className="w-full h-10"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>
              Remark <span className="text-slate-400 font-normal">(Optional)</span>
            </LabelField>
            <TextArea
              rows={3}
              maxLength={1000}
              value={completeRemark}
              onChange={(e) => setCompleteRemark(e.target.value)}
              placeholder="Add summary of the call..."
              className="rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <ButtonField
              type="default"
              onClick={() => setCompleteTarget(null)}
              disabled={isCompleting}
            >
              Cancel
            </ButtonField>
            <ButtonField type="primary" loading={isCompleting} onClick={handleConfirmComplete}>
              Mark Complete
            </ButtonField>
          </div>
        </div>
      </DynamicModal>

      {/* Reschedule Call Modal */}
      <DynamicModal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => {
          if (!isRescheduling) setRescheduleTarget(null);
        }}
        title={
          <div className="flex items-center gap-2">
            <CalendarOutlined className="text-primary" />
            <span className="font-semibold text-base">Reschedule Call</span>
          </div>
        }
        className="!w-[500px] !max-w-[95vw]"
      >
        <div className="flex flex-col gap-4 p-2">
          <div className="flex flex-col gap-1.5">
            <LabelField required>New Call Date & Time</LabelField>
            <DatePicker
              showTime={{ format: "hh:mm A", use12Hours: true }}
              format="DD/MM/YYYY hh:mm A"
              placeholder="Select new call date & time"
              value={rescheduleDate ? dayjs(rescheduleDate) : null}
              onChange={(d) => setRescheduleDate(d ? d.toISOString() : "")}
              className="w-full h-10 rounded-lg"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>Priority</LabelField>
            <Select
              options={PRIORITY_OPTIONS}
              value={reschedulePriority}
              onChange={(val) => setReschedulePriority(val)}
              className="w-full h-10"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <LabelField>
              Remark <span className="text-slate-400 font-normal">(Optional)</span>
            </LabelField>
            <TextArea
              rows={3}
              maxLength={1000}
              value={rescheduleRemark}
              onChange={(e) => setRescheduleRemark(e.target.value)}
              placeholder="Reason or note for rescheduling..."
              className="rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <ButtonField
              type="default"
              onClick={() => setRescheduleTarget(null)}
              disabled={isRescheduling}
            >
              Cancel
            </ButtonField>
            <ButtonField type="primary" loading={isRescheduling} onClick={handleConfirmReschedule}>
              Confirm Reschedule
            </ButtonField>
          </div>
        </div>
      </DynamicModal>
    </aside>
  );
}
