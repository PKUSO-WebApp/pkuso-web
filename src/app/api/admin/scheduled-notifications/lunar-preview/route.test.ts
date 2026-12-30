import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("@/lib/verify-admin", () => ({ verifyAdmin: vi.fn() }));

import { verifyAdmin } from "@/lib/verify-admin";
import { POST } from "./route";

const invoke = (body: unknown) =>
  POST(
    new Request("http://localhost/api/admin/scheduled-notifications/lunar-preview", {
      method: "POST",
      headers: { authorization: "Bearer token", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

describe("/api/admin/scheduled-notifications/lunar-preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // 北京时间 2026-12-30 16:00
    vi.setSystemTime(new Date("2026-12-30T08:00:00Z"));
    (verifyAdmin as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      supabaseServer: {},
      userId: "admin-uuid",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("春节：从北京时间今天起接下来的 3 次", async () => {
    const res = await invoke({ lunarMonth: 1, lunarDay: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      dates: ["2027-02-06", "2028-01-26", "2029-02-13"],
    });
  });

  it("除夕（最后一天）与 count 裁剪", async () => {
    const res = await invoke({ lunarMonth: 12, lunarDay: 30, lunarDayLast: true, count: 2 });
    expect(await res.json()).toEqual({ dates: ["2027-02-05", "2028-01-25"] });
  });

  it("参数非法 → 400", async () => {
    expect((await invoke({ lunarMonth: 13, lunarDay: 1 })).status).toBe(400);
    expect((await invoke({ lunarMonth: 1, lunarDay: 31 })).status).toBe(400);
    expect((await invoke({ lunarMonth: 1, lunarDay: 1, lunarDayLast: "x" })).status).toBe(400);
    expect((await invoke("not-object")).status).toBe(400);
  });

  it("未授权：返回 verifyAdmin 的 401", async () => {
    (verifyAdmin as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "未授权" }, { status: 401 }),
    });
    const res = await invoke({ lunarMonth: 1, lunarDay: 1 });
    expect(res.status).toBe(401);
  });
});
