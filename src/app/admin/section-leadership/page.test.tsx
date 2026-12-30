// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import SectionLeadershipPage from "./page";
import { renderWithProviders } from "@/__tests__/render-with-providers";
import type {
  LeadershipPositionRow,
  PresidentCapabilityRow,
  ProfileRosterRow,
  SectionGroupMemberRow,
  SectionLeaderRow,
  SectionRow,
} from "@/types/database";

const h = vi.hoisted(() => {
  const sections: SectionRow[] = [
    {
      name: "第一小提琴",
      kind: "instrument",
      sort_order: 10,
      can_lead: true,
      can_principal: true,
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      name: "长笛",
      kind: "instrument",
      sort_order: 20,
      can_lead: true,
      can_principal: true,
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      name: "木管",
      kind: "group",
      sort_order: 30,
      can_lead: true,
      can_principal: false,
      created_at: "2026-10-01T00:00:00Z",
    },
  ];
  const groupMembers: SectionGroupMemberRow[] = [
    { group_name: "木管", member_name: "长笛", sort_order: 10 },
  ];
  const roster: ProfileRosterRow[] = [
    {
      id: "u1",
      full_name: "张三",
      instrument: "第一小提琴",
      status: "approved",
      role: "member",
      avatar_url: null,
      college: null,
      created_at: null,
      email: null,
      hide_college: null,
      hide_email: null,
      hide_join_date: null,
      birthday: null,
      hide_birthday: false,
      hide_phone: null,
      is_in_orchestra: true,
      is_principal: false,
      is_section_leader: false,
      join_date: null,
      leadership_position: null,
      phone_number: null,
      flowers_count: null,
      likes_count: null,
    },
    {
      id: "u2",
      full_name: "李四",
      instrument: "第一小提琴",
      status: "approved",
      role: "member",
      avatar_url: null,
      college: null,
      created_at: null,
      email: null,
      hide_college: null,
      hide_email: null,
      hide_join_date: null,
      birthday: null,
      hide_birthday: false,
      hide_phone: null,
      is_in_orchestra: true,
      is_principal: false,
      is_section_leader: false,
      join_date: null,
      leadership_position: null,
      phone_number: null,
      flowers_count: null,
      likes_count: null,
    },
  ];
  return {
    sections,
    groupMembers,
    roster,
    leaders: [] as SectionLeaderRow[],
    principals: [] as { instrument: string; principal_id: string }[],
    presidents: [] as PresidentCapabilityRow[],
    positions: [] as LeadershipPositionRow[],
    fetchMock: vi.fn(),
  };
});

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "token" } },
      }),
    },
    from: (table: string) => ({
      select: () => {
        if (table === "sections") {
          return { order: () => Promise.resolve({ data: h.sections, error: null }) };
        }
        if (table === "section_group_members") {
          return { order: () => Promise.resolve({ data: h.groupMembers, error: null }) };
        }
        if (table === "section_leaders") {
          return Promise.resolve({ data: h.leaders, error: null });
        }
        if (table === "instrument_principals") {
          return Promise.resolve({ data: h.principals, error: null });
        }
        if (table === "president_capabilities") {
          return Promise.resolve({ data: h.presidents, error: null });
        }
        if (table === "leadership_positions") {
          return Promise.resolve({ data: h.positions, error: null });
        }
        return Promise.resolve({ data: h.roster, error: null });
      },
    }),
  },
}));

describe("角色任命页（P0c）", () => {
  beforeEach(() => {
    h.leaders = [];
    h.principals = [];
    h.presidents = [];
    h.positions = [];
    h.fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as {
        action: string;
        section?: string;
        userId: string;
      };
      if (body.action === "set_section_leader" && body.section) {
        h.leaders = [
          {
            section: body.section,
            leader_id: body.userId,
            assigned_by: null,
            assigned_at: "2026-10-01T00:00:00Z",
          },
        ];
      }
      const capabilityRows = (userId: string) =>
        [
          "rehearsal",
          "leave_approval",
          "membership_approval",
          "announcement",
          "attendance",
          "attendance_approval",
          "attendance_export",
        ].map((capability) => ({
          user_id: userId,
          capability,
          granted_by: null,
          granted_at: "2026-10-01T00:00:00Z",
        }));

      if (body.action === "set_president" || body.action === "set_vice_president") {
        h.presidents = capabilityRows(body.userId);
        h.positions = [
          {
            user_id: body.userId,
            position: body.action === "set_president" ? "president" : "vice_president",
            appointed_by: null,
            appointed_at: "2026-10-01T00:00:00Z",
          },
        ];
      }
      if (body.action === "remove_president" || body.action === "remove_vice_president") {
        h.presidents = h.presidents.filter((row) => row.user_id !== body.userId);
        h.positions = h.positions.filter((row) => row.user_id !== body.userId);
      }
      return { ok: true, json: async () => ({ ok: true }) };
    });
    vi.stubGlobal("fetch", h.fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("按作用域列出声部长候选人，任命后显示现任", async () => {
    renderWithProviders(<SectionLeadershipPage />);

    expect(await screen.findByText("第一小提琴")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "任命声部长" })[0]);

    fireEvent.click(screen.getByRole("radio", { name: /张三/ }));
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => {
      expect(h.fetchMock).toHaveBeenCalledWith(
        "/api/admin/section-leadership",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            action: "set_section_leader",
            section: "第一小提琴",
            userId: "u1",
          }),
        }),
      );
    });

    expect(await screen.findByText("现任：张三")).toBeInTheDocument();
  });

  it("首席 tab 只列 can_principal 的乐器", async () => {
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "首席" }));

    expect(screen.getByText("长笛")).toBeInTheDocument();
    expect(screen.queryByText("木管")).not.toBeInTheDocument();
  });

  it("搜索把已选成员过滤掉后，保存按钮失效（不能提交不可见的人）", async () => {
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");
    fireEvent.click(screen.getAllByRole("button", { name: "任命声部长" })[0]);

    fireEvent.click(screen.getByRole("radio", { name: /张三/ }));
    expect(screen.getByRole("button", { name: "保存" })).toBeEnabled();

    fireEvent.change(screen.getByPlaceholderText("搜索姓名"), {
      target: { value: "李四" },
    });
    expect(screen.getByRole("button", { name: "保存" })).toBeDisabled();
  });

  it("团长 tab：显示现任能力；一名团长时禁止再任命，撤销后可任命", async () => {
    h.presidents = [
      "rehearsal",
      "leave_approval",
      "membership_approval",
      "announcement",
      "attendance",
      "attendance_approval",
      "attendance_export",
    ].map((capability) => ({
      user_id: "u1",
      capability,
      granted_by: null,
      granted_at: "2026-10-01T00:00:00Z",
    }));
    h.positions = [
      {
        user_id: "u1",
        position: "president",
        appointed_by: null,
        appointed_at: "2026-10-01T00:00:00Z",
      },
    ];
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "团长" }));
    expect(screen.getByText("张三")).toBeInTheDocument();
    expect(screen.getByText("排练管理")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "任命团长" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "撤销团长" }));
    await waitFor(() => {
      expect(h.fetchMock).toHaveBeenCalledWith(
        "/api/admin/section-leadership",
        expect.objectContaining({
          body: JSON.stringify({ action: "remove_president", userId: "u1" }),
        }),
      );
    });
    expect(await screen.findByText("暂无团长")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "任命团长" }));
    fireEvent.click(screen.getByRole("radio", { name: /李四/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认任命" }));

    await waitFor(() => {
      expect(h.fetchMock).toHaveBeenCalledWith(
        "/api/admin/section-leadership",
        expect.objectContaining({
          body: JSON.stringify({ action: "set_president", userId: "u2" }),
        }),
      );
    });
    expect(await screen.findByText("李四")).toBeInTheDocument();
  });

  it("副团长 tab：显示职位；任命/撤销调用对应 action", async () => {
    h.presidents = [
      "rehearsal",
      "leave_approval",
      "membership_approval",
      "announcement",
      "attendance",
      "attendance_approval",
      "attendance_export",
    ].map((capability) => ({
      user_id: "u1",
      capability,
      granted_by: null,
      granted_at: "2026-10-01T00:00:00Z",
    }));
    h.positions = [
      {
        user_id: "u1",
        position: "vice_president",
        appointed_by: null,
        appointed_at: "2026-10-01T00:00:00Z",
      },
    ];
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "副团长" }));
    expect(screen.getByText("张三")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "任命副团长" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "撤销副团长" }));
    await waitFor(() => {
      expect(h.fetchMock).toHaveBeenCalledWith(
        "/api/admin/section-leadership",
        expect.objectContaining({
          body: JSON.stringify({ action: "remove_vice_president", userId: "u1" }),
        }),
      );
    });
    expect(await screen.findByText("暂无副团长")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "任命副团长" }));
    fireEvent.click(screen.getByRole("radio", { name: /李四/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认任命" }));

    await waitFor(() => {
      expect(h.fetchMock).toHaveBeenCalledWith(
        "/api/admin/section-leadership",
        expect.objectContaining({
          body: JSON.stringify({ action: "set_vice_president", userId: "u2" }),
        }),
      );
    });
    expect(await screen.findByText("李四")).toBeInTheDocument();
  });

  it("团长搜索把已选成员过滤掉后，确认按钮失效", async () => {
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "团长" }));
    fireEvent.click(screen.getByRole("button", { name: "任命团长" }));
    fireEvent.click(screen.getByRole("radio", { name: /李四/ }));
    expect(screen.getByRole("button", { name: "确认任命" })).toBeEnabled();

    fireEvent.change(screen.getByPlaceholderText("搜索姓名"), {
      target: { value: "张三" },
    });
    expect(screen.getByRole("button", { name: "确认任命" })).toBeDisabled();
  });

  it("团长不出现在声部长候选人里", async () => {
    h.presidents = [
      {
        user_id: "u1",
        capability: "rehearsal",
        granted_by: null,
        granted_at: "2026-10-01T00:00:00Z",
      },
    ];
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getAllByRole("button", { name: "任命声部长" })[0]);

    expect(screen.queryByRole("radio", { name: /张三/ })).toBeNull();
    expect(screen.getByRole("radio", { name: /李四/ })).toBeInTheDocument();
  });

  it("声部长不出现在团长候选人里", async () => {
    h.leaders = [
      {
        section: "第一小提琴",
        leader_id: "u2",
        assigned_by: null,
        assigned_at: "2026-10-01T00:00:00Z",
      },
    ];
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "团长" }));
    fireEvent.click(screen.getByRole("button", { name: "任命团长" }));

    expect(screen.getByRole("radio", { name: /张三/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /李四/ })).toBeNull();
  });

  it("团长同时是首席时显示首席徽章", async () => {
    h.principals = [{ instrument: "第一小提琴", principal_id: "u1" }];
    h.presidents = [
      {
        user_id: "u1",
        capability: "attendance",
        granted_by: null,
        granted_at: "2026-10-01T00:00:00Z",
      },
    ];
    h.positions = [
      {
        user_id: "u1",
        position: "president",
        appointed_by: null,
        appointed_at: "2026-10-01T00:00:00Z",
      },
    ];
    renderWithProviders(<SectionLeadershipPage />);
    await screen.findByText("第一小提琴");

    fireEvent.click(screen.getByRole("button", { name: "团长" }));

    // tab 按钮与徽章都写着「首席」，徽章是 span、tab 是 button，这里只认徽章
    expect(screen.getByText("首席", { selector: "span" })).toBeInTheDocument();
  });
});
