/**
 * 北京时间（Asia/Shanghai，固定 UTC+8、无夏令时）格式化/解析辅助。
 *
 * 定时祝福的挂钟时刻一律按北京时间解释：后端 dispatch 用 `AT TIME ZONE 'Asia/Shanghai'`，
 * 管理端表单里的 `datetime-local` 值也按北京时间换算成 ISO——不依赖浏览器/服务器本地时区。
 */
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

/** ISO 时间 → 北京时间的 `YYYY-MM-DDTHH:MM`（datetime-local 输入值）；非法返回空串 */
export function beijingDateTimeInputFromISO(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  return new Date(t + BEIJING_OFFSET_MS).toISOString().slice(0, 16);
}

/** 北京时间的 `YYYY-MM-DDTHH:MM` → ISO；格式/日期非法返回 null */
export function beijingDateTimeInputToISO(input: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null;
  const t = Date.parse(`${input}:00+08:00`);
  if (Number.isNaN(t)) return null;
  // 回读一致才算合法（排除 2026-02-31 这类会被自动进位的输入）
  if (beijingDateTimeInputFromISO(new Date(t).toISOString()) !== input) return null;
  return new Date(t).toISOString();
}

/** ISO 时间 → 北京时间的 `YYYY-MM-DD HH:MM`（展示用）；非法返回空串 */
export function formatBeijingDateTime(iso: string): string {
  return beijingDateTimeInputFromISO(iso).replace("T", " ");
}
