import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/verify-admin";
import {
  isUuidLike,
  parseScheduledCreate,
  parseScheduledUpdate,
  uniqueViolationMessage,
  type ExistingSchedule,
} from "@/lib/scheduled-notification-input";

export const runtime = "nodejs";

/**
 * 定时祝福规则管理 API（管理员）。
 * - 鉴权：verifyAdmin（Bearer token + admin 角色）。
 * - 写操作走 service role（表上只有 admin SELECT 策略，直接写一律被 RLS 拒绝）。
 * - POST 创建 / PATCH 修改（含启停）/ DELETE 删除；列表由 admin 客户端直接 SELECT。
 */
const EXISTING_COLUMNS =
  "id, kind, sent_at, send_at, repeat_yearly, send_time, lunar_month, lunar_day, lunar_day_last, title, content, enabled";

async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

export async function POST(request: Request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.ok) return auth.response;

    const read = await readJson(request);
    if (!read.ok) return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });

    const parsed = parseScheduledCreate(read.body, new Date());
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { data, error } = await auth.supabaseServer
      .from("scheduled_notifications")
      .insert({ ...parsed.value, created_by: auth.userId })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: uniqueViolationMessage(parsed.value.kind) },
          { status: 409 },
        );
      }
      console.error("[Scheduled Notifications] 创建失败:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, id: data.id });
  } catch (error: unknown) {
    console.error("[Scheduled Notifications] 服务器错误:", error);
    return NextResponse.json({ error: "服务器内部错误" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.ok) return auth.response;

    const read = await readJson(request);
    if (!read.ok) return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
    const body = read.body as { id?: unknown } | null;
    if (!body || !isUuidLike(body.id)) {
      return NextResponse.json({ error: "缺少有效的规则 id" }, { status: 400 });
    }
    const id = body.id;

    const { data: existing, error: fetchError } = await auth.supabaseServer
      .from("scheduled_notifications")
      .select(EXISTING_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (fetchError) {
      console.error("[Scheduled Notifications] 查询规则失败:", fetchError.message);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    if (!existing) return NextResponse.json({ error: "规则不存在" }, { status: 404 });

    const parsed = parseScheduledUpdate(body, existing as ExistingSchedule, new Date());
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { data: updated, error: updateError } = await auth.supabaseServer
      .from("scheduled_notifications")
      .update({ ...parsed.value, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id");
    if (updateError) {
      if (updateError.code === "23505") {
        return NextResponse.json(
          { error: uniqueViolationMessage(parsed.value.kind) },
          { status: 409 },
        );
      }
      console.error("[Scheduled Notifications] 更新失败:", updateError.message);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }
    // 0 行更新必须检测（并发删除 / RLS 静默失败）
    if (!updated || updated.length === 0) {
      return NextResponse.json({ error: "规则不存在" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("[Scheduled Notifications] 服务器错误:", error);
    return NextResponse.json({ error: "服务器内部错误" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.ok) return auth.response;

    const read = await readJson(request);
    if (!read.ok) return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
    const body = read.body as { id?: unknown } | null;
    if (!body || !isUuidLike(body.id)) {
      return NextResponse.json({ error: "缺少有效的规则 id" }, { status: 400 });
    }

    const { data: deleted, error } = await auth.supabaseServer
      .from("scheduled_notifications")
      .delete()
      .eq("id", body.id)
      .select("id");
    if (error) {
      console.error("[Scheduled Notifications] 删除失败:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!deleted || deleted.length === 0) {
      return NextResponse.json({ error: "规则不存在" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("[Scheduled Notifications] 服务器错误:", error);
    return NextResponse.json({ error: "服务器内部错误" }, { status: 500 });
  }
}
