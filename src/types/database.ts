// ============================================================
// 便捷类型别名 —— 基于 supabase gen-types 生成的 database.types.ts
// database.types.ts 由 pnpm gen-types 生成,不要手动编辑。
// 本文件是纯手写层:下游组件从此导入,不受 gen-types 覆盖影响。
// ============================================================

import type { Database } from "./database.types";

/** 再导出：业务组件要用 `createClient<Database>` 或表类型时，从这一层拿（**单一入口**），
 *  别各自去 import 生成文件 —— 那个文件由后端 CI 覆盖，本层才是给人用的手写面。 */
export type { Database };

type PublicSchema = Database["public"];

// ---- 表行类型 ----
export type ProfileRow = PublicSchema["Tables"]["profiles"]["Row"] & {
  /** profiles_roster 视图附加的团级职位；直查 profiles 表时不存在 */
  leadership_position?: PublicSchema["Enums"]["leadershipPosition"] | null;
};
export type RehearsalRow = PublicSchema["Tables"]["rehearsals"]["Row"];
export type RehearsalRepertoireRow = PublicSchema["Tables"]["rehearsal_repertoire"]["Row"];
export type AttendanceRow = PublicSchema["Tables"]["attendances"]["Row"];
export type AnnouncementRow = PublicSchema["Tables"]["announcements"]["Row"];
export type PostRow = PublicSchema["Tables"]["posts"]["Row"];
export type ScheduleRow = PublicSchema["Tables"]["schedules"]["Row"];
export type ScheduleGroupRow = PublicSchema["Tables"]["schedule_groups"]["Row"];
export type LeaveRequestRow = PublicSchema["Tables"]["leave_requests"]["Row"];
export type AttendanceChangeRequestRow =
  PublicSchema["Tables"]["attendance_change_requests"]["Row"];
export type NotificationRow = PublicSchema["Tables"]["notifications"]["Row"];
export type FeedbackRow = PublicSchema["Tables"]["feedback"]["Row"];
export type SystemNotificationRow = PublicSchema["Tables"]["system_notifications"]["Row"];
export type ScheduledNotificationRow = PublicSchema["Tables"]["scheduled_notifications"]["Row"];
export type SectionRow = PublicSchema["Tables"]["sections"]["Row"];
export type SectionGroupMemberRow = PublicSchema["Tables"]["section_group_members"]["Row"];
export type SectionLeaderRow = PublicSchema["Tables"]["section_leaders"]["Row"];
export type InstrumentPrincipalRow = PublicSchema["Tables"]["instrument_principals"]["Row"];
export type PresidentCapabilityRow = PublicSchema["Tables"]["president_capabilities"]["Row"];
export type LeadershipPositionRow = PublicSchema["Tables"]["leadership_positions"]["Row"];
export type ProfileRosterRow = PublicSchema["Views"]["profiles_roster"]["Row"];

// ---- 表写入类型(Update) ----
// `.update()` 的载荷用这些别名，别用 `Record<string, unknown>`：
// 后者把字段名和值一起放宽成 unknown（字段名写错也编译得过），
// 而 postgrest-js 收紧载荷检查后（新版会拒收多余属性）更会直接编译不过。
// 用到哪张表就加哪张。
export type AnnouncementUpdate = PublicSchema["Tables"]["announcements"]["Update"];
export type ProfileUpdate = PublicSchema["Tables"]["profiles"]["Update"];

// ---- 枚举类型(从 database.types.ts Enums 派生) ----
export type ProfileStatus = PublicSchema["Enums"]["profileStatus"];
export type ProfileRole = PublicSchema["Enums"]["profileRole"];
export type PostType = PublicSchema["Enums"]["postType"];
export type AttendanceStatus = PublicSchema["Enums"]["attendanceStatus"];
export type LeaveStatus = PublicSchema["Enums"]["leaveStatus"];
export type AttendanceChangeRequestStatus = PublicSchema["Enums"]["attendanceChangeRequestStatus"];
export type NotificationCategory = PublicSchema["Enums"]["notificationCategory"];

// ---- Join 扩展(Supabase join 返回的嵌套对象不在生成 schema 中) ----
export type PostRowWithAuthor = PostRow & {
  profiles?: { full_name?: string | null; instrument?: string | null } | null;
};
export type AttendanceRowWithUser = AttendanceRow & {
  profiles?: { full_name?: string | null; instrument?: string | null } | null;
};
export type LeaveRequestWithDetails = LeaveRequestRow & {
  profiles?: { full_name?: string | null; instrument?: string | null } | null;
  rehearsals?: {
    repertoire?: string | null;
    title?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    location?: string | null;
  } | null;
};

/** 出勤修改申请的列表行：target/requester/decider 是 API 的 to-one 嵌入别名。 */
export type AttendanceChangeRequestWithDetails = AttendanceChangeRequestRow & {
  target?: { full_name?: string | null; instrument?: string | null } | null;
  requester?: { full_name?: string | null; instrument?: string | null } | null;
  decider?: { full_name?: string | null } | null;
  rehearsals?: {
    repertoire?: string | null;
    title?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    type?: string | null;
    target_section?: string[] | null;
  } | null;
};
