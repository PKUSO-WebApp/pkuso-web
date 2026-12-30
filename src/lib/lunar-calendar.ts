/**
 * 农历→公历换算（服务端专用：只在 API route / 单测里 import，别进客户端组件）。
 *
 * 用 lunar-typescript（MIT，1900–2100）做离线历法计算——不调外部 API、无 key。
 * 日期口径与后端 `lunar_month_starts`（同一库离线生成）一致：
 *   - 闰月不参与（农历节日按常规月算）；
 *   - lunarDayLast=true 取该农历月最后一天（除夕；腊月可能只有 29 天）；
 *   - lunarDay 超过该月天数（如 30 号遇到 29 天的小月）→ 该农历年无 occurrence。
 */
import { LunarYear, Solar } from "lunar-typescript";

export type LunarSpec = {
  lunarMonth: number;
  lunarDay: number;
  lunarDayLast: boolean;
};

/** 北京时间（Asia/Shanghai）的今天，YYYY-MM-DD */
export function beijingToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
}

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 某个农历年里，该农历规则对应的公历日期；该年不存在则为 null */
export function lunarOccurrence(lunarYear: number, spec: LunarSpec): string | null {
  if (lunarYear < 1900 || lunarYear > 2100) return null;
  const months = LunarYear.fromYear(lunarYear)
    .getMonths()
    .filter((m) => m.getYear() === lunarYear);
  // 闰月 getMonth() 为负，这里只匹配常规月
  const month = months.find((m) => m.getMonth() === spec.lunarMonth);
  if (!month) return null;
  const start = Solar.fromJulianDay(month.getFirstJulianDay()).toYmd();
  const dayCount = month.getDayCount();
  if (spec.lunarDayLast) return addDays(start, dayCount - 1);
  if (spec.lunarDay < 1 || spec.lunarDay > dayCount) return null;
  return addDays(start, spec.lunarDay - 1);
}

/**
 * 从 fromYmd（含之后）开始的下 count 次 occurrence，按时间升序。
 * 从前一农历年开始找：腊八/除夕落在公历次年 1–2 月，属于上一农历年。
 */
export function nextLunarOccurrences(spec: LunarSpec, fromYmd: string, count: number): string[] {
  const out: string[] = [];
  const fromYear = Number(fromYmd.slice(0, 4));
  if (!Number.isFinite(fromYear) || count <= 0) return out;
  for (let y = Math.max(1900, fromYear - 1); y <= 2100 && out.length < count; y++) {
    const ymd = lunarOccurrence(y, spec);
    if (ymd && ymd > fromYmd) out.push(ymd);
  }
  return out;
}
