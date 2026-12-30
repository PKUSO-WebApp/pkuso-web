import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const ID_1 = "11111111-1111-4111-8111-111111111111";

const h = vi.hoisted(() => {
  const state: {
    insertSingle: { data: unknown; error: unknown };
    maybeSingle: { data: unknown; error: unknown };
    awaitResult: { data: unknown; error: unknown };
    calls: Array<{ op: string; args: unknown[] }>;
  } = {
    insertSingle: { data: null, error: null },
    maybeSingle: { data: null, error: null },
    awaitResult: { data: null, error: null },
    calls: [],
  };
  const chain: Record<string, unknown> = {};
  const record = (op: string, args: unknown[]) => {
    state.calls.push({ op, args });
    return chain;
  };
  Object.assign(chain, {
    insert: vi.fn((row: unknown) => record("insert", [row])),
    update: vi.fn((row: unknown) => record("update", [row])),
    delete: vi.fn(() => record("delete", [])),
    select: vi.fn((cols: unknown) => record("select", [cols])),
    eq: vi.fn((...args: unknown[]) => record("eq", args)),
    single: vi.fn(() => Promise.resolve(state.insertSingle)),
    maybeSingle: vi.fn(() => Promise.resolve(state.maybeSingle)),
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(state.awaitResult).then(resolve, reject),
  });
  const from = vi.fn(() => chain);
  return { state, chain, from };
});

vi.mock("@/lib/verify-admin", () => ({ verifyAdmin: vi.fn() }));
vi.mock("@/lib/supabase-server", () => ({ createServerSupabase: vi.fn() }));

import { verifyAdmin } from "@/lib/verify-admin";
import { DELETE, PATCH, POST } from "./route";

const invoke = (method: "POST" | "PATCH" | "DELETE", body?: unknown) =>
  ({ POST, PATCH, DELETE })[method](
    new Request("http://localhost/api/admin/scheduled-notifications", {
      method,
      headers: { authorization: "Bearer token", "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );

const existingDate = {
  id: ID_1,
  kind: "date",
  sent_at: null,
  send_at: "2030-01-01T00:00:00.000Z",
  repeat_yearly: false,
  send_time: "00:00:00",
  lunar_month: null,
  lunar_day: null,
  lunar_day_last: false,
  title: "原标题",
  content: "原内容",
  enabled: true,
};

describe("/api/admin/scheduled-notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.state.calls.length = 0;
    h.state.insertSingle = { data: { id: ID_1 }, error: null };
    h.state.maybeSingle = { data: null, error: null };
    h.state.awaitResult = { data: [{ id: ID_1 }], error: null };
    (verifyAdmin as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      supabaseServer: { from: h.from },
      userId: "admin-uuid",
    });
  });

  it("未授权：返回 verifyAdmin 的 401，不碰数据库", async () => {
    (verifyAdmin as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "未授权" }, { status: 401 }),
    });
    const res = await invoke("POST", { kind: "date", title: "t", content: "c" });
    expect(res.status).toBe(401);
    expect(h.from).not.toHaveBeenCalled();
  });

  it("POST 校验失败 → 400 且不写库", async () => {
    const res = await invoke("POST", {
      kind: "date",
      title: "   ",
      content: "c",
      sendAt: "2027-01-01T00:00:00+08:00",
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "标题与内容均不能为空" });
    expect(h.from).not.toHaveBeenCalled();
  });

  it("POST 成功：写入归一化字段 + created_by", async () => {
    const res = await invoke("POST", {
      kind: "date",
      title: " 元旦快乐 ",
      content: " 新年好 ",
      sendAt: "2027-01-01T00:00:00+08:00",
      repeatYearly: false,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, id: ID_1 });
    const insertCall = h.state.calls.find((c) => c.op === "insert");
    expect(insertCall?.args[0]).toMatchObject({
      kind: "date",
      title: "元旦快乐",
      content: "新年好",
      send_at: "2026-12-31T16:00:00.000Z",
      repeat_yearly: false,
      created_by: "admin-uuid",
    });
  });

  it("POST 唯一冲突（23505）→ 409 友好提示", async () => {
    h.state.insertSingle = {
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    };
    const res = await invoke("POST", {
      kind: "birthday",
      title: "{name}生日快乐",
      content: "祝你生日快乐",
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "已存在生日祝福规则，请直接编辑现有规则" });
  });

  it("PATCH 缺少/非法 id → 400，不查库", async () => {
    const res = await invoke("PATCH", { id: "not-a-uuid", enabled: false });
    expect(res.status).toBe(400);
    expect(h.from).not.toHaveBeenCalled();
  });

  it("PATCH 规则不存在 → 404", async () => {
    h.state.maybeSingle = { data: null, error: null };
    const res = await invoke("PATCH", { id: ID_1, enabled: false });
    expect(res.status).toBe(404);
  });

  it("PATCH 已发送的一次性规则 → 400 且不 update", async () => {
    h.state.maybeSingle = {
      data: { ...existingDate, sent_at: "2026-12-29T00:00:00.000Z" },
      error: null,
    };
    const res = await invoke("PATCH", { id: ID_1, enabled: false });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "已发送的规则不能再修改" });
    expect(h.state.calls.some((c) => c.op === "update")).toBe(false);
  });

  it("PATCH 成功：更新 enabled + updated_at，eq id", async () => {
    h.state.maybeSingle = { data: existingDate, error: null };
    const res = await invoke("PATCH", { id: ID_1, enabled: false });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    const updateCall = h.state.calls.find((c) => c.op === "update");
    expect(updateCall?.args[0]).toMatchObject({
      enabled: false,
      send_at: existingDate.send_at,
      repeat_yearly: false,
    });
    expect((updateCall?.args[0] as { updated_at: string }).updated_at).toEqual(expect.any(String));
    expect(
      h.state.calls.some((c) => c.op === "eq" && c.args[0] === "id" && c.args[1] === ID_1),
    ).toBe(true);
  });

  it("PATCH 影响 0 行 → 404", async () => {
    h.state.maybeSingle = { data: existingDate, error: null };
    h.state.awaitResult = { data: [], error: null };
    const res = await invoke("PATCH", { id: ID_1, enabled: false });
    expect(res.status).toBe(404);
  });

  it("DELETE：成功 / 0 行 404 / 非法 id 400", async () => {
    h.state.awaitResult = { data: [{ id: ID_1 }], error: null };
    const ok = await invoke("DELETE", { id: ID_1 });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ success: true });

    h.state.awaitResult = { data: [], error: null };
    const missing = await invoke("DELETE", { id: ID_1 });
    expect(missing.status).toBe(404);

    const bad = await invoke("DELETE", { id: "x" });
    expect(bad.status).toBe(400);
  });
});
