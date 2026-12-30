import { describe, expect, it } from "vitest";
import {
  beijingDateTimeInputFromISO,
  beijingDateTimeInputToISO,
  formatBeijingDateTime,
} from "./beijing-time";

describe("beijing-time", () => {
  it("datetime-local 值按固定 +08:00 解析为 ISO", () => {
    expect(beijingDateTimeInputToISO("2027-01-01T00:00")).toBe("2026-12-31T16:00:00.000Z");
    expect(beijingDateTimeInputToISO("2027-09-15T08:30")).toBe("2027-09-15T00:30:00.000Z");
  });

  it("ISO 按北京时间格式化为 datetime-local 值 / 展示文本", () => {
    expect(beijingDateTimeInputFromISO("2026-12-31T16:00:00+00:00")).toBe("2027-01-01T00:00");
    expect(formatBeijingDateTime("2026-12-31T16:00:00.000Z")).toBe("2027-01-01 00:00");
  });

  it("非法输入返回 null / 空串（含自动进位的日期）", () => {
    expect(beijingDateTimeInputToISO("")).toBeNull();
    expect(beijingDateTimeInputToISO("2027-01-01 00:00")).toBeNull();
    expect(beijingDateTimeInputToISO("2027-02-31T00:00")).toBeNull();
    expect(beijingDateTimeInputFromISO("not-a-date")).toBe("");
  });
});
