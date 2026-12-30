"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  LUNAR_FESTIVAL_PRESETS,
  findLunarFestival,
  lunarDayLabel,
  lunarMonthLabel,
} from "@/lib/lunar-festivals";
import { beijingDateTimeInputFromISO, beijingDateTimeInputToISO } from "@/lib/beijing-time";
import { adminJsonFetch } from "./admin-json";
import type { ScheduledKind } from "@/lib/scheduled-notification-input";
import type { ScheduledNotificationRow } from "@/types/database";

export type ScheduleModalState =
  { mode: "create"; kind: ScheduledKind } | { mode: "edit"; row: ScheduledNotificationRow };

const KIND_TITLE: Record<ScheduledKind, string> = {
  date: "日期祝福",
  birthday: "生日祝福",
  lunar_yearly: "农历节日祝福",
};

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAY_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

type Props = {
  state: ScheduleModalState;
  onClose: () => void;
  onSaved: () => void;
};

export function ScheduledNotificationFormModal({ state, onClose, onSaved }: Props) {
  const editing = state.mode === "edit" ? state.row : null;
  const kind: ScheduledKind =
    state.mode === "create" ? state.kind : (state.row.kind as ScheduledKind);

  const [title, setTitle] = React.useState(editing?.title ?? "");
  const [content, setContent] = React.useState(editing?.content ?? "");
  const [enabled, setEnabled] = React.useState(editing?.enabled ?? true);
  const [sendAtLocal, setSendAtLocal] = React.useState(
    editing?.send_at ? beijingDateTimeInputFromISO(editing.send_at) : "",
  );
  const [repeatYearly, setRepeatYearly] = React.useState(editing?.repeat_yearly ?? false);

  const initialLunar =
    editing && editing.kind === "lunar_yearly"
      ? {
          m: editing.lunar_month ?? 1,
          d: editing.lunar_day ?? 1,
          last: editing.lunar_day_last,
        }
      : null;
  const initialPreset = initialLunar
    ? findLunarFestival(initialLunar.m, initialLunar.d, initialLunar.last)
    : undefined;
  const [presetCode, setPresetCode] = React.useState(
    initialLunar ? (initialPreset?.code ?? "custom") : LUNAR_FESTIVAL_PRESETS[0].code,
  );
  const [customMonth, setCustomMonth] = React.useState(initialLunar?.m ?? 1);
  const [customDay, setCustomDay] = React.useState(initialLunar?.d ?? 1);
  const [sendTime, setSendTime] = React.useState(editing ? editing.send_time.slice(0, 5) : "00:00");

  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const [error, setError] = React.useState<string | null>(null);

  const preset = LUNAR_FESTIVAL_PRESETS.find((p) => p.code === presetCode);
  const lunarMonth = preset ? preset.lunarMonth : customMonth;
  const lunarDay = preset ? preset.lunarDay : customDay;
  const lunarDayLast = preset ? preset.lunarDayLast : false;

  // 农历日期预览（服务端换算；快速切换时用递增序号丢弃过期响应）
  const [previewDates, setPreviewDates] = React.useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const previewSeqRef = React.useRef(0);

  React.useEffect(() => {
    if (kind !== "lunar_yearly") return;
    const seq = ++previewSeqRef.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreviewLoading(true);
    setPreviewError(null);
    void adminJsonFetch("/api/admin/scheduled-notifications/lunar-preview", "POST", {
      lunarMonth,
      lunarDay,
      lunarDayLast,
      count: 3,
    })
      .then((result) => {
        if (seq !== previewSeqRef.current) return;
        setPreviewLoading(false);
        if (result.ok && result.data?.dates) {
          setPreviewDates(result.data.dates);
        } else {
          setPreviewDates([]);
          setPreviewError(result.data?.error || "预览失败");
        }
      })
      .catch(() => {
        if (seq !== previewSeqRef.current) return;
        setPreviewLoading(false);
        setPreviewDates([]);
        setPreviewError("网络错误");
      });
  }, [kind, lunarMonth, lunarDay, lunarDayLast]);

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) return;
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle || !trimmedContent) {
      setError("标题与内容均不能为空");
      return;
    }
    const body: Record<string, unknown> = {
      kind,
      title: trimmedTitle,
      content: trimmedContent,
      enabled,
    };
    if (kind === "date") {
      const iso = beijingDateTimeInputToISO(sendAtLocal);
      if (!iso) {
        setError("请选择有效的发送时间");
        return;
      }
      body.sendAt = iso;
      body.repeatYearly = repeatYearly;
    } else if (kind === "birthday") {
      body.sendTime = sendTime;
    } else {
      const cleanTime = sendTime.trim().slice(0, 5);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cleanTime)) {
        setError("发送时刻格式应为 HH:MM");
        return;
      }
      body.lunarMonth = lunarMonth;
      body.lunarDay = lunarDay;
      body.lunarDayLast = lunarDayLast;
      body.sendTime = cleanTime;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result =
        state.mode === "create"
          ? await adminJsonFetch("/api/admin/scheduled-notifications", "POST", body)
          : await adminJsonFetch("/api/admin/scheduled-notifications", "PATCH", {
              id: state.row.id,
              ...body,
            });
      if (result.ok && result.data?.success) {
        onSaved();
      } else {
        setError(result.data?.error || "保存失败");
      }
    } catch {
      setError("网络错误");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const modalTitle =
    state.mode === "create" ? `新增${KIND_TITLE[kind]}` : `编辑${KIND_TITLE[kind]}`;

  return (
    <Modal open onClose={onClose} title={modalTitle} position="bottom">
      <div className="mt-4 max-h-[70vh] space-y-3 overflow-y-auto pr-1 pb-safe">
        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">标题</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
            placeholder="通知标题"
            maxLength={100}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">内容</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-border bg-muted px-3 py-2 text-sm leading-[1.5] text-text outline-none focus:border-text-muted"
            placeholder="通知内容…"
            maxLength={2000}
          />
        </div>

        {kind === "date" && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted">
                发送时间（北京时间）
              </label>
              <input
                type="datetime-local"
                value={sendAtLocal}
                onChange={(e) => setSendAtLocal(e.target.value)}
                className="input"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-text">
              <input
                type="checkbox"
                checked={repeatYearly}
                onChange={(e) => setRepeatYearly(e.target.checked)}
              />
              每年重复（按上面的月-日与时刻）
            </label>
            <p className="text-caption text-text-muted">
              {repeatYearly
                ? "每年到点自动发送；当天只发一次。"
                : "一次性发送，发送时间必须晚于当前时间。"}
            </p>
          </>
        )}

        {kind === "lunar_yearly" && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted">农历节日</label>
              <select
                value={presetCode}
                onChange={(e) => setPresetCode(e.target.value)}
                className="input"
              >
                {LUNAR_FESTIVAL_PRESETS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}（
                    {p.lunarDayLast
                      ? `农历${lunarMonthLabel(p.lunarMonth)}最后一天`
                      : `农历${lunarMonthLabel(p.lunarMonth)}${lunarDayLabel(p.lunarDay)}`}
                    ）
                  </option>
                ))}
                <option value="custom">自定义农历日期</option>
              </select>
            </div>
            {presetCode === "custom" && (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-text-muted">农历月</label>
                  <select
                    value={customMonth}
                    onChange={(e) => setCustomMonth(Number(e.target.value))}
                    className="input"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {lunarMonthLabel(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-text-muted">农历日</label>
                  <select
                    value={customDay}
                    onChange={(e) => setCustomDay(Number(e.target.value))}
                    className="input"
                  >
                    {DAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {lunarDayLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {presetCode === "custom" && customDay === 30 && (
              <p className="text-caption text-text-muted">
                选「三十」时遇 29 天的小月当年不发；除夕请直接选「除夕」。
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted">
                发送时刻（北京时间）
              </label>
              <input
                type="time"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
                className="input"
              />
            </div>
            <p className="text-caption text-text-muted">
              {previewLoading
                ? "正在计算接下来的日期…"
                : previewError
                  ? `预览失败：${previewError}`
                  : previewDates.length > 0
                    ? `接下来：${previewDates.join("、")}`
                    : "未来年份内没有对应日期"}
            </p>
            <p className="text-caption text-text-muted">
              按农历每年自动发送（配一次长期有效）；闰月不重复发送。
            </p>
          </>
        )}

        {kind === "birthday" && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted">
                发送时刻（北京时间）
              </label>
              <input
                type="time"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
                className="input"
              />
            </div>
            <p className="text-caption text-text-muted">
              每年成员生日当天自动发送；标题与内容里的 {"{name}"}{" "}
              会替换为成员姓名（姓名为空时为「同学」）。
            </p>
          </>
        )}

        <label className="flex items-center gap-2 text-xs text-text">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {state.mode === "create" ? "创建后立即启用" : "启用"}
        </label>

        {error && <p className="text-xs text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "保存中…" : "保存"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
