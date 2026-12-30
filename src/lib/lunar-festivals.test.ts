import { describe, expect, it } from "vitest";
import {
  LUNAR_FESTIVAL_PRESETS,
  describeLunarRule,
  findLunarFestival,
  lunarDayLabel,
  lunarMonthLabel,
} from "./lunar-festivals";

describe("lunar-festivals", () => {
  it("农历月/日的中文标签", () => {
    expect(lunarMonthLabel(1)).toBe("正月");
    expect(lunarMonthLabel(11)).toBe("冬月");
    expect(lunarMonthLabel(12)).toBe("腊月");
    expect(lunarDayLabel(1)).toBe("初一");
    expect(lunarDayLabel(15)).toBe("十五");
    expect(lunarDayLabel(30)).toBe("三十");
  });

  it("预设节日描述；自定义日期只给农历标签", () => {
    expect(describeLunarRule(1, 1, false)).toBe("春节（农历正月初一）");
    expect(describeLunarRule(8, 15, false)).toBe("中秋节（农历八月十五）");
    expect(describeLunarRule(12, 30, true)).toBe("除夕（农历腊月最后一天）");
    expect(describeLunarRule(3, 12, false)).toBe("农历三月十二");
    expect(describeLunarRule(12, 30, false)).toBe("农历腊月三十");
  });

  it("findLunarFestival：除夕按 月 + last 匹配（不挑具体日）", () => {
    expect(findLunarFestival(12, 29, true)?.code).toBe("new_year_eve");
    expect(findLunarFestival(12, 8, true)?.code).toBe("new_year_eve");
    expect(findLunarFestival(12, 8, false)?.code).toBe("laba");
    expect(findLunarFestival(11, 29, true)).toBeUndefined();
  });

  it("预设 code 不重复", () => {
    const codes = LUNAR_FESTIVAL_PRESETS.map((p) => p.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
