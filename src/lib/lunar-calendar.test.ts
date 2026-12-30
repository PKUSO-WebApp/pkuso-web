import { describe, expect, it } from "vitest";
import { beijingToday, lunarOccurrence, nextLunarOccurrences } from "./lunar-calendar";

const spec = (lunarMonth: number, lunarDay: number, lunarDayLast = false) => ({
  lunarMonth,
  lunarDay,
  lunarDayLast,
});

describe("lunar-calendar", () => {
  it("beijingToday 按 Asia/Shanghai 取日期（跨 UTC 日界）", () => {
    expect(beijingToday(new Date("2026-12-31T15:59:00Z"))).toBe("2026-12-31");
    expect(beijingToday(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
  });

  it("春节 2026–2028", () => {
    expect(nextLunarOccurrences(spec(1, 1), "2026-01-01", 3)).toEqual([
      "2026-02-17",
      "2027-02-06",
      "2028-01-26",
    ]);
  });

  it("中秋 2026–2028", () => {
    expect(nextLunarOccurrences(spec(8, 15), "2026-01-01", 3)).toEqual([
      "2026-09-25",
      "2027-09-15",
      "2028-10-03",
    ]);
  });

  it("除夕按腊月最后一天（腊月只有 29 天）", () => {
    expect(nextLunarOccurrences(spec(12, 30, true), "2026-12-30", 2)).toEqual([
      "2027-02-05",
      "2028-01-25",
    ]);
  });

  it("固定的「腊月三十」在 29 天的小月跳过", () => {
    // 2026/2027/2028 的腊月都是 29 天；2029 腊月才是 30 天
    expect(nextLunarOccurrences(spec(12, 30), "2026-01-01", 2)).toEqual([
      "2030-02-02",
      "2033-01-30",
    ]);
  });

  it("2033 闰十一月不影响春节与十一月的常规月", () => {
    expect(lunarOccurrence(2033, spec(1, 1))).toBe("2033-01-31");
    expect(lunarOccurrence(2034, spec(1, 1))).toBe("2034-02-19");
    expect(lunarOccurrence(2033, spec(11, 1))).toBe("2033-11-22");
  });

  it("超出 1900–2100 范围返回 null / 空数组", () => {
    expect(lunarOccurrence(2101, spec(1, 1))).toBeNull();
    expect(nextLunarOccurrences(spec(1, 1), "2101-01-01", 1)).toEqual([]);
  });
});
