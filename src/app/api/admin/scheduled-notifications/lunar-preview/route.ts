import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/verify-admin";
import { beijingToday, nextLunarOccurrences } from "@/lib/lunar-calendar";

export const runtime = "nodejs";

/**
 * 农历节日日期预览（管理员）：给定农历月/日，返回接下来 count 次的公历日期（YYYY-MM-DD）。
 * 换算只在服务端用 lunar-typescript 完成——不调外部 API，不进客户端 bundle。
 */
export async function POST(request: Request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.ok) return auth.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
    }
    const b = body as Record<string, unknown>;

    const lunarMonth = b.lunarMonth;
    const lunarDay = b.lunarDay;
    const lunarDayLast = b.lunarDayLast === undefined ? false : b.lunarDayLast;
    if (
      typeof lunarMonth !== "number" ||
      !Number.isInteger(lunarMonth) ||
      lunarMonth < 1 ||
      lunarMonth > 12
    ) {
      return NextResponse.json({ error: "农历月份应为 1–12 的整数" }, { status: 400 });
    }
    if (
      typeof lunarDay !== "number" ||
      !Number.isInteger(lunarDay) ||
      lunarDay < 1 ||
      lunarDay > 30
    ) {
      return NextResponse.json({ error: "农历日期应为 1–30 的整数" }, { status: 400 });
    }
    if (typeof lunarDayLast !== "boolean") {
      return NextResponse.json({ error: "lunarDayLast 应为布尔值" }, { status: 400 });
    }
    const count =
      typeof b.count === "number" && Number.isInteger(b.count)
        ? Math.min(Math.max(b.count, 1), 5)
        : 3;

    const dates = nextLunarOccurrences(
      { lunarMonth, lunarDay, lunarDayLast },
      beijingToday(),
      count,
    );
    return NextResponse.json({ dates });
  } catch (error: unknown) {
    console.error("[Lunar Preview] 服务器错误:", error);
    return NextResponse.json({ error: "服务器内部错误" }, { status: 500 });
  }
}
