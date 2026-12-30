/**
 * 农历节日的展示元数据（**不引入 lunar-typescript**，可安全用于客户端组件）。
 *
 * 真正的农历→公历换算在 `lunar-calendar.ts`（只在服务端 API route / 单测里用）。
 * 这里只放：常用农历节日预设（对应后端 `kind='lunar_yearly'` 的 lunar_month/day/day_last）、
 * 以及把规则描述成中文标签的纯函数。
 */

export type LunarFestivalPreset = {
  code: string;
  name: string;
  lunarMonth: number;
  /** lunarDayLast=true 时该值无意义（占位为 30） */
  lunarDay: number;
  lunarDayLast: boolean;
};

/** 常用农历节日（均为农历月日；清明是节气，不在此列） */
export const LUNAR_FESTIVAL_PRESETS: readonly LunarFestivalPreset[] = [
  { code: "spring_festival", name: "春节", lunarMonth: 1, lunarDay: 1, lunarDayLast: false },
  { code: "lantern_festival", name: "元宵节", lunarMonth: 1, lunarDay: 15, lunarDayLast: false },
  { code: "dragon_boat", name: "端午节", lunarMonth: 5, lunarDay: 5, lunarDayLast: false },
  { code: "qixi", name: "七夕", lunarMonth: 7, lunarDay: 7, lunarDayLast: false },
  { code: "mid_autumn", name: "中秋节", lunarMonth: 8, lunarDay: 15, lunarDayLast: false },
  { code: "double_ninth", name: "重阳节", lunarMonth: 9, lunarDay: 9, lunarDayLast: false },
  { code: "laba", name: "腊八节", lunarMonth: 12, lunarDay: 8, lunarDayLast: false },
  { code: "new_year_eve", name: "除夕", lunarMonth: 12, lunarDay: 30, lunarDayLast: true },
];

const LUNAR_MONTH_NAMES = [
  "正月",
  "二月",
  "三月",
  "四月",
  "五月",
  "六月",
  "七月",
  "八月",
  "九月",
  "十月",
  "冬月",
  "腊月",
];

const LUNAR_DAY_NAMES = [
  "初一",
  "初二",
  "初三",
  "初四",
  "初五",
  "初六",
  "初七",
  "初八",
  "初九",
  "初十",
  "十一",
  "十二",
  "十三",
  "十四",
  "十五",
  "十六",
  "十七",
  "十八",
  "十九",
  "二十",
  "廿一",
  "廿二",
  "廿三",
  "廿四",
  "廿五",
  "廿六",
  "廿七",
  "廿八",
  "廿九",
  "三十",
];

export function lunarMonthLabel(month: number): string {
  return LUNAR_MONTH_NAMES[month - 1] ?? `${month}月`;
}

export function lunarDayLabel(day: number): string {
  return LUNAR_DAY_NAMES[day - 1] ?? `${day}日`;
}

export function findLunarFestival(
  lunarMonth: number,
  lunarDay: number,
  lunarDayLast: boolean,
): LunarFestivalPreset | undefined {
  return LUNAR_FESTIVAL_PRESETS.find(
    (p) =>
      p.lunarMonth === lunarMonth &&
      p.lunarDayLast === lunarDayLast &&
      (lunarDayLast || p.lunarDay === lunarDay),
  );
}

/** 例：春节（农历正月初一）｜除夕（农历腊月最后一天）｜农历三月十五 */
export function describeLunarRule(
  lunarMonth: number,
  lunarDay: number,
  lunarDayLast: boolean,
): string {
  const preset = findLunarFestival(lunarMonth, lunarDay, lunarDayLast);
  if (lunarDayLast) {
    const base = `农历${lunarMonthLabel(lunarMonth)}最后一天`;
    return preset ? `${preset.name}（${base}）` : base;
  }
  const base = `农历${lunarMonthLabel(lunarMonth)}${lunarDayLabel(lunarDay)}`;
  return preset ? `${preset.name}（${base}）` : base;
}
