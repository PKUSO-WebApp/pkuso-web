import { describe, expect, it } from "vitest";
import {
  isUuidLike,
  parseScheduledCreate,
  parseScheduledUpdate,
  uniqueViolationMessage,
  type ExistingSchedule,
} from "./scheduled-notification-input";

const NOW = new Date("2026-12-30T00:00:00Z");

const existing = (over: Partial<ExistingSchedule> = {}): ExistingSchedule => ({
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
  ...over,
});

describe("parseScheduledCreate", () => {
  it("date 一次性：合法输入归一化（title/content trim、send_at 转 UTC ISO）", () => {
    const r = parseScheduledCreate(
      {
        kind: "date",
        title: " 元旦快乐 ",
        content: " 新年好 ",
        sendAt: "2027-01-01T00:00:00+08:00",
        repeatYearly: false,
      },
      NOW,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        kind: "date",
        title: "元旦快乐",
        content: "新年好",
        enabled: true,
        send_at: "2026-12-31T16:00:00.000Z",
        repeat_yearly: false,
        send_time: "00:00",
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    });
  });

  it("date 一次性：过去时间被拒；每年重复允许过去日期", () => {
    const past = parseScheduledCreate(
      { kind: "date", title: "t", content: "c", sendAt: "2026-01-01T00:00:00+08:00" },
      NOW,
    );
    expect(past).toEqual({ ok: false, error: "一次性发送时间必须晚于当前时间" });

    const yearly = parseScheduledCreate(
      {
        kind: "date",
        title: "t",
        content: "c",
        sendAt: "2026-01-01T00:00:00+08:00",
        repeatYearly: true,
      },
      NOW,
    );
    expect(yearly.ok).toBe(true);
  });

  it("date：非法 sendAt / 非布尔 repeatYearly 被拒", () => {
    expect(
      parseScheduledCreate({ kind: "date", title: "t", content: "c", sendAt: "bad" }, NOW),
    ).toEqual({ ok: false, error: "发送时间格式错误" });
    expect(
      parseScheduledCreate(
        {
          kind: "date",
          title: "t",
          content: "c",
          sendAt: "2027-01-01T00:00:00Z",
          repeatYearly: "yes",
        },
        NOW,
      ),
    ).toEqual({ ok: false, error: "repeatYearly 应为布尔值" });
  });

  it("标题/内容：空白、超长、缺字段被拒", () => {
    const base = { kind: "date", sendAt: "2027-01-01T00:00:00Z" };
    expect(parseScheduledCreate({ ...base, title: "   ", content: "x" }, NOW)).toEqual({
      ok: false,
      error: "标题与内容均不能为空",
    });
    expect(parseScheduledCreate({ ...base, title: "x", content: "" }, NOW)).toEqual({
      ok: false,
      error: "标题与内容均不能为空",
    });
    expect(parseScheduledCreate({ ...base, title: "字".repeat(101), content: "x" }, NOW)).toEqual({
      ok: false,
      error: "标题不超过 100 字、内容不超过 2000 字",
    });
    expect(parseScheduledCreate({ ...base, title: "x", content: "字".repeat(2001) }, NOW)).toEqual({
      ok: false,
      error: "标题不超过 100 字、内容不超过 2000 字",
    });
  });

  it("未知 kind / 非对象 / enabled 非布尔被拒", () => {
    expect(parseScheduledCreate(null, NOW)).toEqual({ ok: false, error: "请求体格式错误" });
    expect(parseScheduledCreate([], NOW)).toEqual({ ok: false, error: "请求体格式错误" });
    expect(parseScheduledCreate({ kind: "weekly", title: "t", content: "c" }, NOW)).toEqual({
      ok: false,
      error: "未知的规则类型",
    });
    expect(
      parseScheduledCreate({ kind: "birthday", title: "t", content: "c", enabled: "yes" }, NOW),
    ).toEqual({ ok: false, error: "enabled 应为布尔值" });
  });

  it("birthday：sendTime 默认 00:00，非法时刻被拒", () => {
    const ok = parseScheduledCreate(
      { kind: "birthday", title: "{name}生日快乐", content: "祝 {name} 生日快乐" },
      NOW,
    );
    expect(ok).toMatchObject({
      ok: true,
      value: {
        kind: "birthday",
        send_time: "00:00",
        send_at: null,
        repeat_yearly: false,
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    });
    expect(
      parseScheduledCreate({ kind: "birthday", title: "t", content: "c", sendTime: "08:05" }, NOW),
    ).toMatchObject({ ok: true, value: { send_time: "08:05" } });
    expect(
      parseScheduledCreate({ kind: "birthday", title: "t", content: "c", sendTime: "24:00" }, NOW),
    ).toEqual({ ok: false, error: "发送时刻格式应为 HH:MM" });
  });

  it("lunar_yearly：字段范围与类型校验", () => {
    const ok = parseScheduledCreate(
      {
        kind: "lunar_yearly",
        title: "春节快乐",
        content: "新年快乐",
        lunarMonth: 1,
        lunarDay: 1,
        lunarDayLast: false,
        sendTime: "09:30",
      },
      NOW,
    );
    expect(ok).toMatchObject({
      ok: true,
      value: {
        kind: "lunar_yearly",
        lunar_month: 1,
        lunar_day: 1,
        lunar_day_last: false,
        send_time: "09:30",
        send_at: null,
        repeat_yearly: false,
      },
    });
    const base = { kind: "lunar_yearly", title: "t", content: "c" };
    expect(parseScheduledCreate({ ...base, lunarMonth: 13, lunarDay: 1 }, NOW)).toEqual({
      ok: false,
      error: "农历月份应为 1–12 的整数",
    });
    expect(parseScheduledCreate({ ...base, lunarMonth: "1", lunarDay: 1 }, NOW)).toEqual({
      ok: false,
      error: "农历月份应为 1–12 的整数",
    });
    expect(parseScheduledCreate({ ...base, lunarMonth: 1, lunarDay: 31 }, NOW)).toEqual({
      ok: false,
      error: "农历日期应为 1–30 的整数",
    });
    expect(
      parseScheduledCreate({ ...base, lunarMonth: 1, lunarDay: 1, lunarDayLast: "no" }, NOW),
    ).toEqual({ ok: false, error: "lunarDayLast 应为布尔值" });
    expect(
      parseScheduledCreate({ ...base, lunarMonth: 1, lunarDay: 1, sendTime: "9:00" }, NOW),
    ).toEqual({ ok: false, error: "发送时刻格式应为 HH:MM" });
  });
});

describe("parseScheduledUpdate", () => {
  it("已发送的一次性规则一律不能修改", () => {
    const r = parseScheduledUpdate(
      { enabled: false },
      existing({ sent_at: "2026-12-29T00:00:00.000Z" }),
      NOW,
    );
    expect(r).toEqual({ ok: false, error: "已发送的规则不能再修改" });
  });

  it("仅切换 enabled 时保留原 send_at（不做「必须晚于当前」检查）", () => {
    const r = parseScheduledUpdate({ enabled: false }, existing(), NOW);
    expect(r).toMatchObject({
      ok: true,
      value: { kind: "date", enabled: false, send_at: "2030-01-01T00:00:00.000Z" },
    });
  });

  it("把每年重复改成一次性且日期已过 → 拒绝；仅切换 enabled 不触发该检查", () => {
    const pastYearly = existing({
      repeat_yearly: true,
      send_at: "2020-01-01T00:00:00.000Z",
    });
    expect(parseScheduledUpdate({ repeatYearly: false }, pastYearly, NOW)).toEqual({
      ok: false,
      error: "一次性发送时间必须晚于当前时间",
    });
    expect(parseScheduledUpdate({ enabled: false }, pastYearly, NOW).ok).toBe(true);
  });

  it("修改 sendAt 到过去时间 → 拒绝", () => {
    const r = parseScheduledUpdate(
      { sendAt: "2020-01-01T00:00:00Z" },
      existing({ repeat_yearly: false }),
      NOW,
    );
    expect(r).toEqual({ ok: false, error: "一次性发送时间必须晚于当前时间" });
  });

  it("birthday：库里的 HH:MM:SS 归一化为 HH:MM", () => {
    const r = parseScheduledUpdate(
      { enabled: false },
      existing({ kind: "birthday", send_at: null, send_time: "08:30:00" }),
      NOW,
    );
    expect(r).toMatchObject({
      ok: true,
      value: { kind: "birthday", enabled: false, send_time: "08:30", send_at: null },
    });
  });

  it("lunar_yearly：只传变更字段时合并现有值", () => {
    const r = parseScheduledUpdate(
      { lunarMonth: 2, lunarDay: 15, sendTime: "09:30" },
      existing({
        kind: "lunar_yearly",
        send_at: null,
        send_time: "00:00:00",
        lunar_month: 1,
        lunar_day: 1,
        lunar_day_last: false,
      }),
      NOW,
    );
    expect(r).toMatchObject({
      ok: true,
      value: {
        kind: "lunar_yearly",
        lunar_month: 2,
        lunar_day: 15,
        lunar_day_last: false,
        send_time: "09:30",
      },
    });
  });

  it("未知的现有 kind / 非对象请求体被拒", () => {
    expect(parseScheduledUpdate("x", existing(), NOW)).toEqual({
      ok: false,
      error: "请求体格式错误",
    });
    expect(parseScheduledUpdate({}, existing({ kind: "weekly" }), NOW)).toEqual({
      ok: false,
      error: "未知的规则类型",
    });
  });
});

describe("helpers", () => {
  it("isUuidLike", () => {
    expect(isUuidLike("11111111-1111-4111-8111-111111111111")).toBe(true);
    expect(isUuidLike("not-a-uuid")).toBe(false);
    expect(isUuidLike(123)).toBe(false);
  });

  it("uniqueViolationMessage", () => {
    expect(uniqueViolationMessage("birthday")).toContain("生日祝福");
    expect(uniqueViolationMessage("lunar_yearly")).toContain("农历");
    expect(uniqueViolationMessage("date")).toContain("冲突");
  });
});
