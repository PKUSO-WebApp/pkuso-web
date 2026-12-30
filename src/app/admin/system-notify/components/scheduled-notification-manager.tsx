"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabase";
import type { ScheduledKind } from "@/lib/scheduled-notification-input";
import type { ScheduledNotificationRow } from "@/types/database";
import { adminJsonFetch } from "./admin-json";
import { ScheduledNotificationCard } from "./scheduled-notification-card";
import {
  ScheduledNotificationFormModal,
  type ScheduleModalState,
} from "./scheduled-notification-form-modal";

type CardListProps = {
  rows: ScheduledNotificationRow[];
  deletingId: string | null;
  togglingId: string | null;
  confirmDeleteId: string | null;
  onEdit: (row: ScheduledNotificationRow) => void;
  onToggle: (row: ScheduledNotificationRow) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (row: ScheduledNotificationRow) => void;
};

function ScheduledCardList({
  rows,
  deletingId,
  togglingId,
  confirmDeleteId,
  onEdit,
  onToggle,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: CardListProps) {
  return (
    <>
      {rows.map((row) => (
        <ScheduledNotificationCard
          key={row.id}
          row={row}
          busy={deletingId === row.id || togglingId === row.id}
          confirmingDelete={confirmDeleteId === row.id}
          onEdit={() => onEdit(row)}
          onToggle={() => onToggle(row)}
          onRequestDelete={() => onRequestDelete(row.id)}
          onCancelDelete={onCancelDelete}
          onConfirmDelete={() => onConfirmDelete(row)}
        />
      ))}
    </>
  );
}

/** 定时祝福规则管理（生日祝福 / 农历节日祝福 / 日期祝福） */
export function ScheduledNotificationManager() {
  const [rows, setRows] = React.useState<ScheduledNotificationRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);
  const seqRef = React.useRef(0);
  const [modal, setModal] = React.useState<ScheduleModalState | null>(null);
  const [modalKey, setModalKey] = React.useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const deletingRef = React.useRef<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const togglingRef = React.useRef<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    const seq = ++seqRef.current;
    setLoading(true);
    setLoadError(false);
    void supabase
      .from("scheduled_notifications")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (seq !== seqRef.current) return;
        setLoading(false);
        if (error) {
          console.error("[Scheduled Notifications] 查询失败", error.message);
          setLoadError(true);
          setRows([]);
          return;
        }
        setRows((data as ScheduledNotificationRow[] | null) ?? []);
      });
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const openCreate = (kind: ScheduledKind) => {
    setActionError(null);
    setModal({ mode: "create", kind });
    setModalKey((k) => k + 1);
  };

  const openEdit = (row: ScheduledNotificationRow) => {
    setActionError(null);
    setModal({ mode: "edit", row });
    setModalKey((k) => k + 1);
  };

  const handleToggle = async (row: ScheduledNotificationRow) => {
    if (togglingRef.current) return;
    togglingRef.current = row.id;
    setTogglingId(row.id);
    setActionError(null);
    try {
      const result = await adminJsonFetch("/api/admin/scheduled-notifications", "PATCH", {
        id: row.id,
        enabled: !row.enabled,
      });
      if (result.ok && result.data?.success) {
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, enabled: !row.enabled } : r)));
      } else {
        setActionError(result.data?.error || "操作失败");
      }
    } catch {
      setActionError("网络错误");
    } finally {
      togglingRef.current = null;
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async (row: ScheduledNotificationRow) => {
    if (deletingRef.current) return;
    deletingRef.current = row.id;
    setDeletingId(row.id);
    setActionError(null);
    try {
      const result = await adminJsonFetch("/api/admin/scheduled-notifications", "DELETE", {
        id: row.id,
      });
      if (result.ok && result.data?.success) {
        setRows((prev) => prev.filter((r) => r.id !== row.id));
        setConfirmDeleteId(null);
      } else {
        setActionError(result.data?.error || "删除失败");
      }
    } catch {
      setActionError("网络错误");
    } finally {
      deletingRef.current = null;
      setDeletingId(null);
    }
  };

  const birthdayRow = rows.find((r) => r.kind === "birthday") ?? null;
  const lunarRows = rows
    .filter((r) => r.kind === "lunar_yearly")
    .slice()
    .sort(
      (a, b) =>
        (a.lunar_month ?? 0) - (b.lunar_month ?? 0) ||
        (a.lunar_day ?? 0) - (b.lunar_day ?? 0) ||
        Number(b.lunar_day_last) - Number(a.lunar_day_last),
    );
  const dateRows = rows
    .filter((r) => r.kind === "date")
    .slice()
    .sort((a, b) => {
      const aSent = a.sent_at ? 1 : 0;
      const bSent = b.sent_at ? 1 : 0;
      if (aSent !== bSent) return aSent - bSent;
      return (a.send_at ?? "").localeCompare(b.send_at ?? "");
    });

  const cardListProps = {
    deletingId,
    togglingId,
    confirmDeleteId,
    onEdit: openEdit,
    onToggle: (row: ScheduledNotificationRow) => void handleToggle(row),
    onRequestDelete: (id: string) => setConfirmDeleteId(id),
    onCancelDelete: () => setConfirmDeleteId(null),
    onConfirmDelete: (row: ScheduledNotificationRow) => void handleConfirmDelete(row),
  };

  return (
    <div className="space-y-4">
      <p className="text-caption text-text-muted">
        定时祝福由后端每 5 分钟检查到期并发送：投递到小程序「我的 →
        通知」（系统通知），同时写入系统通知历史。
      </p>
      {actionError && <p className="text-xs text-danger">{actionError}</p>}

      {loading ? (
        <p className="py-8 text-center text-xs text-text-muted">加载中…</p>
      ) : loadError ? (
        <div className="py-8 text-center">
          <p className="text-xs text-danger">加载失败，请稍后重试</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium text-text-muted hover:bg-muted"
          >
            重试
          </button>
        </div>
      ) : (
        <>
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-text">生日祝福</h3>
              {!birthdayRow && (
                <Button variant="secondary" onClick={() => openCreate("birthday")}>
                  设置生日祝福
                </Button>
              )}
            </div>
            {birthdayRow ? (
              <ScheduledCardList rows={[birthdayRow]} {...cardListProps} />
            ) : (
              <p className="text-xs text-text-muted">尚未设置生日祝福</p>
            )}
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-text">农历节日祝福</h3>
              <Button variant="secondary" onClick={() => openCreate("lunar_yearly")}>
                新增
              </Button>
            </div>
            {lunarRows.length === 0 ? (
              <p className="text-xs text-text-muted">
                尚未设置农历节日祝福（配一次后每年按农历自动发送）
              </p>
            ) : (
              <ScheduledCardList rows={lunarRows} {...cardListProps} />
            )}
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-text">日期祝福</h3>
              <Button variant="secondary" onClick={() => openCreate("date")}>
                新增
              </Button>
            </div>
            {dateRows.length === 0 ? (
              <p className="text-xs text-text-muted">尚未设置日期祝福（一次性或每年公历重复）</p>
            ) : (
              <ScheduledCardList rows={dateRows} {...cardListProps} />
            )}
          </section>
        </>
      )}

      {modal && (
        <ScheduledNotificationFormModal
          key={modalKey}
          state={modal}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
    </div>
  );
}
