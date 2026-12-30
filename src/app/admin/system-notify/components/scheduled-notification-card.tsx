"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import { describeLunarRule } from "@/lib/lunar-festivals";
import { formatBeijingDateTime } from "@/lib/beijing-time";
import type { ScheduledNotificationRow } from "@/types/database";

/** 规则的时间描述（北京时间展示） */
export function describeSchedule(row: ScheduledNotificationRow): string {
  if (row.kind === "date" && row.send_at) {
    const when = `${formatBeijingDateTime(row.send_at)}（北京时间）`;
    if (row.sent_at) return `已于 ${formatBeijingDateTime(row.sent_at)} 发送 · ${when}`;
    return row.repeat_yearly ? `${when} · 每年重复` : `${when} · 一次性`;
  }
  if (row.kind === "lunar_yearly" && row.lunar_month !== null && row.lunar_day !== null) {
    const name = describeLunarRule(row.lunar_month, row.lunar_day, row.lunar_day_last);
    return `${name} · 每年 ${row.send_time.slice(0, 5)}（北京时间）`;
  }
  if (row.kind === "birthday") {
    return `每年生日当天 ${row.send_time.slice(0, 5)}（北京时间）`;
  }
  return "";
}

type ScheduledNotificationCardProps = {
  row: ScheduledNotificationRow;
  busy: boolean;
  confirmingDelete: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

export function ScheduledNotificationCard({
  row,
  busy,
  confirmingDelete,
  onEdit,
  onToggle,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: ScheduledNotificationCardProps) {
  // 已发送的一次性条目：后端拒绝再修改（只能删除）
  const locked = row.kind === "date" && row.sent_at !== null;

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">{row.title}</p>
          <p className="mt-1 text-xs text-text-muted">{describeSchedule(row)}</p>
        </div>
        {!locked && (
          <button
            type="button"
            onClick={onToggle}
            disabled={busy}
            className={`shrink-0 rounded-full border border-border px-2 py-0.5 text-caption disabled:opacity-60 ${
              row.enabled ? "bg-muted text-success" : "bg-surface text-text-muted"
            }`}
          >
            {row.enabled ? "已启用" : "已停用"}
          </button>
        )}
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-xs text-text-muted">{row.content}</p>
      {confirmingDelete ? (
        <div className="mt-3 flex w-full gap-2">
          <Button variant="danger" className="flex-1" onClick={onConfirmDelete} disabled={busy}>
            确认删除
          </Button>
          <Button variant="secondary" className="flex-1" onClick={onCancelDelete} disabled={busy}>
            取消
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex justify-end gap-2">
          {!locked && (
            <Button variant="secondary" onClick={onEdit} disabled={busy}>
              编辑
            </Button>
          )}
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={busy}
            className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium text-danger hover:bg-muted disabled:opacity-60"
          >
            删除
          </button>
        </div>
      )}
    </div>
  );
}
