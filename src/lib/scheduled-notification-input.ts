/**
 * 定时祝福规则的输入校验与归一化（纯函数，API route 与单测共用）。
 *
 * 校验规则与后端 `scheduled_notifications` 的 CHECK 约束对齐：
 *   - 标题 1–100 字、内容 1–2000 字（trim 后）
 *   - kind='date'：send_at 必填；一次性时要求晚于当前时间
 *   - kind='birthday' / 'lunar_yearly'：send_time 为 HH:MM（北京时间的挂钟时刻）
 *   - kind='lunar_yearly'：lunar_month 1–12、lunar_day 1–30、lunar_day_last 布尔
 */

export type ScheduledKind = "date" | "birthday" | "lunar_yearly";

export const TITLE_MAX = 100;
export const CONTENT_MAX = 2000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ScheduleWriteRow = {
  kind: ScheduledKind;
  title: string;
  content: string;
  enabled: boolean;
  send_at: string | null;
  repeat_yearly: boolean;
  send_time: string;
  lunar_month: number | null;
  lunar_day: number | null;
  lunar_day_last: boolean;
};

/** PATCH 时从库里读到的现有规则（只要求用到的字段） */
export type ExistingSchedule = {
  kind: string;
  sent_at: string | null;
  send_at: string | null;
  repeat_yearly: boolean;
  send_time: string;
  lunar_month: number | null;
  lunar_day: number | null;
  lunar_day_last: boolean;
  title: string;
  content: string;
  enabled: boolean;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  if (!m) return null;
  return `${m[1]}:${m[2]}`;
}

function parseDateValue(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function checkText(
  titleRaw: unknown,
  contentRaw: unknown,
): ParseResult<{ title: string; content: string }> {
  if (typeof titleRaw !== "string" || typeof contentRaw !== "string") {
    return { ok: false, error: "标题与内容均不能为空" };
  }
  const title = titleRaw.trim();
  const content = contentRaw.trim();
  if (!title || !content) return { ok: false, error: "标题与内容均不能为空" };
  if (title.length > TITLE_MAX || content.length > CONTENT_MAX) {
    return { ok: false, error: "标题不超过 100 字、内容不超过 2000 字" };
  }
  return { ok: true, value: { title, content } };
}

function checkLunarFields(
  lunarMonth: unknown,
  lunarDay: unknown,
  lunarDayLast: unknown,
): ParseResult<{ lunarMonth: number; lunarDay: number; lunarDayLast: boolean }> {
  if (
    typeof lunarMonth !== "number" ||
    !Number.isInteger(lunarMonth) ||
    lunarMonth < 1 ||
    lunarMonth > 12
  ) {
    return { ok: false, error: "农历月份应为 1–12 的整数" };
  }
  if (
    typeof lunarDay !== "number" ||
    !Number.isInteger(lunarDay) ||
    lunarDay < 1 ||
    lunarDay > 30
  ) {
    return { ok: false, error: "农历日期应为 1–30 的整数" };
  }
  if (typeof lunarDayLast !== "boolean") {
    return { ok: false, error: "lunarDayLast 应为布尔值" };
  }
  return { ok: true, value: { lunarMonth, lunarDay, lunarDayLast } };
}

export function parseScheduledCreate(raw: unknown, now: Date): ParseResult<ScheduleWriteRow> {
  if (!isRecord(raw)) return { ok: false, error: "请求体格式错误" };
  const kind = raw.kind;
  if (kind !== "date" && kind !== "birthday" && kind !== "lunar_yearly") {
    return { ok: false, error: "未知的规则类型" };
  }
  const text = checkText(raw.title, raw.content);
  if (!text.ok) return text;
  const enabled = raw.enabled === undefined ? true : raw.enabled;
  if (typeof enabled !== "boolean") return { ok: false, error: "enabled 应为布尔值" };

  if (kind === "date") {
    const sendAt = parseDateValue(raw.sendAt);
    if (!sendAt) return { ok: false, error: "发送时间格式错误" };
    const repeatYearly = raw.repeatYearly === undefined ? false : raw.repeatYearly;
    if (typeof repeatYearly !== "boolean") {
      return { ok: false, error: "repeatYearly 应为布尔值" };
    }
    if (!repeatYearly && new Date(sendAt).getTime() <= now.getTime()) {
      return { ok: false, error: "一次性发送时间必须晚于当前时间" };
    }
    return {
      ok: true,
      value: {
        kind,
        title: text.value.title,
        content: text.value.content,
        enabled,
        send_at: sendAt,
        repeat_yearly: repeatYearly,
        send_time: "00:00",
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    };
  }

  const sendTime = normalizeTime(raw.sendTime === undefined ? "00:00" : raw.sendTime);
  if (!sendTime) return { ok: false, error: "发送时刻格式应为 HH:MM" };

  if (kind === "birthday") {
    return {
      ok: true,
      value: {
        kind,
        title: text.value.title,
        content: text.value.content,
        enabled,
        send_at: null,
        repeat_yearly: false,
        send_time: sendTime,
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    };
  }

  const lunar = checkLunarFields(
    raw.lunarMonth,
    raw.lunarDay,
    raw.lunarDayLast === undefined ? false : raw.lunarDayLast,
  );
  if (!lunar.ok) return lunar;
  return {
    ok: true,
    value: {
      kind,
      title: text.value.title,
      content: text.value.content,
      enabled,
      send_at: null,
      repeat_yearly: false,
      send_time: sendTime,
      lunar_month: lunar.value.lunarMonth,
      lunar_day: lunar.value.lunarDay,
      lunar_day_last: lunar.value.lunarDayLast,
    },
  };
}

export function parseScheduledUpdate(
  raw: unknown,
  existing: ExistingSchedule,
  now: Date,
): ParseResult<ScheduleWriteRow> {
  if (!isRecord(raw)) return { ok: false, error: "请求体格式错误" };
  if (existing.kind === "date" && existing.sent_at) {
    return { ok: false, error: "已发送的规则不能再修改" };
  }

  const text = checkText(
    raw.title === undefined ? existing.title : raw.title,
    raw.content === undefined ? existing.content : raw.content,
  );
  if (!text.ok) return text;
  const enabled = raw.enabled === undefined ? existing.enabled : raw.enabled;
  if (typeof enabled !== "boolean") return { ok: false, error: "enabled 应为布尔值" };

  const base = { title: text.value.title, content: text.value.content, enabled };

  if (existing.kind === "date") {
    const timingChanged = raw.sendAt !== undefined || raw.repeatYearly !== undefined;
    const sendAt = raw.sendAt === undefined ? existing.send_at : parseDateValue(raw.sendAt);
    if (!sendAt) return { ok: false, error: "发送时间格式错误" };
    const repeatYearly = raw.repeatYearly === undefined ? existing.repeat_yearly : raw.repeatYearly;
    if (typeof repeatYearly !== "boolean") {
      return { ok: false, error: "repeatYearly 应为布尔值" };
    }
    if (timingChanged && !repeatYearly && new Date(sendAt).getTime() <= now.getTime()) {
      return { ok: false, error: "一次性发送时间必须晚于当前时间" };
    }
    return {
      ok: true,
      value: {
        kind: "date",
        ...base,
        send_at: sendAt,
        repeat_yearly: repeatYearly,
        send_time: "00:00",
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    };
  }

  if (existing.kind === "birthday") {
    const sendTime = normalizeTime(raw.sendTime === undefined ? existing.send_time : raw.sendTime);
    if (!sendTime) return { ok: false, error: "发送时刻格式应为 HH:MM" };
    return {
      ok: true,
      value: {
        kind: "birthday",
        ...base,
        send_at: null,
        repeat_yearly: false,
        send_time: sendTime,
        lunar_month: null,
        lunar_day: null,
        lunar_day_last: false,
      },
    };
  }

  if (existing.kind === "lunar_yearly") {
    const lunar = checkLunarFields(
      raw.lunarMonth === undefined ? existing.lunar_month : raw.lunarMonth,
      raw.lunarDay === undefined ? existing.lunar_day : raw.lunarDay,
      raw.lunarDayLast === undefined ? existing.lunar_day_last : raw.lunarDayLast,
    );
    if (!lunar.ok) return lunar;
    const sendTime = normalizeTime(raw.sendTime === undefined ? existing.send_time : raw.sendTime);
    if (!sendTime) return { ok: false, error: "发送时刻格式应为 HH:MM" };
    return {
      ok: true,
      value: {
        kind: "lunar_yearly",
        ...base,
        send_at: null,
        repeat_yearly: false,
        send_time: sendTime,
        lunar_month: lunar.value.lunarMonth,
        lunar_day: lunar.value.lunarDay,
        lunar_day_last: lunar.value.lunarDayLast,
      },
    };
  }

  return { ok: false, error: "未知的规则类型" };
}

export function isUuidLike(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** 把唯一约束冲突（Postgres 23505）翻译成用户能看懂的话 */
export function uniqueViolationMessage(kind: ScheduledKind): string {
  if (kind === "birthday") return "已存在生日祝福规则，请直接编辑现有规则";
  if (kind === "lunar_yearly") return "该农历日期已有规则";
  return "规则与现有条目冲突";
}
