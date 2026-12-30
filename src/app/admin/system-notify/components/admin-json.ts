import { supabase } from "@/lib/supabase";

/** 定时祝福 API 的返回形状（成功 / 失败都在 data 里） */
export type AdminJsonData = {
  success?: boolean;
  error?: string;
  id?: string;
  dates?: string[];
};

export type AdminJsonResult = {
  ok: boolean;
  status: number;
  data: AdminJsonData | null;
};

/** 带管理员 Bearer token 的 JSON 请求（与 /api/admin/* 的 verifyAdmin 对齐） */
export async function adminJsonFetch(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body: unknown,
): Promise<AdminJsonResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const response = await window.fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as AdminJsonData | null;
  return { ok: response.ok, status: response.status, data };
}
