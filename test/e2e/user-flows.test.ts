/**
 * The user flows from specs/user-flows-timesheets.md, played by an MCP client against every
 * shipped server this run prepared (repo build, npm-installed tarball, unpacked .mcpb), with
 * the SAP fake behind it. Each flow gets a fresh fake and a fresh server process.
 *
 * Seed (test/fixtures/fake-xflow.ts): September 2026 is open, July/August are closed; on Sept 1
 * 8h Acme chargeable are booked, on Sept 2 4h NovaLabs; every other working day is empty.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, type McpSession, type SignedInWorld, signedInWorld, why } from "./helpers/harness.js";
import { allTargets } from "./helpers/targets.js";

const SEPT = { from: "2026-09-01", to: "2026-09-30" };
/** Working days of September 2026 (Mon–Fri). */
const SEPT_WORKING_DAYS = 22;

type Day = { date: string; filled: boolean; missingHours: number; bookedHours: number; entries: unknown[] };

describe.each(allTargets())("user flows · $name", (target) => {
  let world: SignedInWorld;
  let s: McpSession;

  /** Fresh fake + fresh server for each flow; asserts the seeded session is accepted before anything else. */
  function freshWorld() {
    beforeAll(async () => {
      world = await signedInWorld();
      s = await connect(target, world.env);
      const st = await s.call("session_status");
      expect(st.json(), why(s, st)).toMatchObject({ loggedIn: true, method: "cached", user: { id: "8765432" } });
    });
    afterAll(async () => {
      await s?.close();
      await world?.close();
    });
  }

  describe("see which days are missing, fill the open period with one code, verify", () => {
    freshWorld();

    it("std_days shows filled and missing working days", async () => {
      const r = await s.call("std_days", SEPT);
      expect(r.isError, why(s, r)).toBe(false);
      const days = r.json<Day[]>();
      expect(days).toHaveLength(SEPT_WORKING_DAYS);
      expect(days.find((d) => d.date === "2026-09-01")).toMatchObject({ filled: true, missingHours: 0 });
      expect(days.find((d) => d.date === "2026-09-02")).toMatchObject({
        filled: false,
        bookedHours: 4,
        missingHours: 4,
      });
      expect(days.filter((d) => !d.filled)).toHaveLength(SEPT_WORKING_DAYS - 1);
    });

    it("std_open_days lists only the days still missing hours", async () => {
      const open = (await s.call("std_open_days", SEPT)).json<Day[]>();
      expect(open.map((d) => d.date)).not.toContain("2026-09-01");
      expect(open.reduce((a, d) => a + d.missingHours, 0)).toBe(4 + 20 * 8);
    });

    it("a closed month has nothing to fill", async () => {
      const open = (await s.call("std_open_days", { from: "2026-08-01", to: "2026-08-31" })).json<Day[]>();
      expect(open).toEqual([]);
    });

    it("std_fill_open dry run plans each open day's missing hours and books nothing", async () => {
      const before = world.sap.state.entries.length;
      const r = await s.call("std_fill_open", { ...SEPT, item: { attendanceType: "0077" }, dryRun: true });
      expect(r.isError, why(s, r)).toBe(false);
      const plan = r.json<{ dryRun: boolean; days: { date: string; hours: number }[] }>();
      expect(plan.dryRun).toBe(true);
      expect(plan.days).toHaveLength(SEPT_WORKING_DAYS - 1);
      expect(plan.days[0]).toEqual({ date: "2026-09-02", hours: 4 });
      expect(world.sap.state.entries).toHaveLength(before);
    });

    it("std_fill_open books the whole open period", async () => {
      const r = await s.call("std_fill_open", { ...SEPT, item: { attendanceType: "0077" } });
      expect(r.isError, why(s, r)).toBe(false);
      const res = r.json<{ ok: boolean; hours: number }[]>();
      expect(res).toHaveLength(SEPT_WORKING_DAYS - 1);
      expect(res.every((x) => x.ok)).toBe(true);
    });

    it("afterwards no day is missing and the jobcode report shows the admin code on every filled day", async () => {
      expect((await s.call("std_open_days", SEPT)).json()).toEqual([]);
      const days = (await s.call("std_days", SEPT)).json<Day[]>();
      expect(days.every((d) => d.filled)).toBe(true);
      const codes = (await s.call("std_jobcodes", { ...SEPT, codes: ["0077"] })).json<
        { days: number; hours: number }[]
      >();
      expect(codes).toHaveLength(1);
      expect(codes[0]).toMatchObject({ days: SEPT_WORKING_DAYS - 1, hours: 4 + 20 * 8 });
    });
  });

  describe("book a chargeable sales order by its code; the only item is filled in automatically", () => {
    freshWorld();

    it("std_chargeable_orders resolves the order by its number", async () => {
      const r = await s.call("std_chargeable_orders", { query: "2150634" });
      expect(r.json()).toEqual([
        expect.objectContaining({ code: "2150634", text: "Pega-Migration BImA", client: "BUND" }),
      ]);
    });

    it("std_sales_order_items shows it has exactly one item", async () => {
      const items = (await s.call("std_sales_order_items", { salesOrder: "2150634", ...SEPT })).json<
        { code: string }[]
      >();
      expect(items.map((i) => i.code)).toEqual(["000112"]);
    });

    it("std_fill with only the sales order books it with that item", async () => {
      const r = await s.call("std_fill", {
        dates: ["2026-09-14", "2026-09-15"],
        item: { attendanceType: "0800", salesOrder: "2150634" },
        hours: 8,
      });
      expect(r.isError, why(s, r)).toBe(false);
      expect(r.json<{ ok: boolean }[]>().every((x) => x.ok)).toBe(true);
      const entries = (await s.call("std_entries", { from: "2026-09-14", to: "2026-09-15" })).json<
        { salesOrder?: { code: string }; salesOrderItem?: { code: string } }[]
      >();
      expect(entries).toHaveLength(2);
      for (const e of entries)
        expect(e).toMatchObject({ salesOrder: { code: "2150634" }, salesOrderItem: { code: "000112" } });
    });

    it("std_fill_open auto-fills the item too (dry run shows the resolved item)", async () => {
      const r = await s.call("std_fill_open", {
        from: "2026-09-16",
        to: "2026-09-16",
        item: { attendanceType: "0800", salesOrder: "2150634" },
        dryRun: true,
      });
      expect(r.json()).toMatchObject({
        dryRun: true,
        item: { salesOrder: "2150634", salesOrderItem: "000112" },
        days: [{ date: "2026-09-16", hours: 8 }],
      });
    });

    it("an order with several items is refused with the choices instead of guessing", async () => {
      const before = world.sap.state.entries.length;
      const r = await s.call("std_fill", {
        dates: ["2026-09-17"],
        item: { attendanceType: "0800", salesOrder: "3136787" },
        hours: 8,
      });
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/000401/);
      expect(r.text).toMatch(/000112/);
      expect(world.sap.state.entries).toHaveLength(before);
    });
  });

  describe("multiproject: split days across two projects, then read the proportions back", () => {
    freshWorld();

    it("mp_months shows September open and August closed", async () => {
      const months = (await s.call("mp_months")).json<{ year: number; month: number; status: string }[]>();
      expect(months).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ year: 2026, month: 9, status: "YACTION" }),
          expect.objectContaining({ year: 2026, month: 8, status: "PER_CLOSED" }),
        ]),
      );
    });

    it("mp_allocate_many dry run previews 2h + 6h per day and saves nothing", async () => {
      const before = world.sap.state.entries.length;
      const r = await s.call("mp_allocate_many", {
        year: 2026,
        month: 9,
        slots: [
          {
            project: { order: "900004", attendanceType: "0081" },
            range: { from: "2026-09-21", to: "2026-09-25" },
            hours: 2,
          },
          { project: { attendanceType: "0077" }, range: { from: "2026-09-21", to: "2026-09-25" }, hours: 6 },
        ],
        dryRun: true,
      });
      expect(r.isError, why(s, r)).toBe(false);
      expect(r.json()).toMatchObject({ dryRun: true });
      expect(world.sap.state.entries).toHaveLength(before);
    });

    it("mp_allocate_many saves both projects on every working day of the range", async () => {
      const r = await s.call("mp_allocate_many", {
        year: 2026,
        month: 9,
        slots: [
          {
            project: { order: "900004", attendanceType: "0081" },
            range: { from: "2026-09-21", to: "2026-09-25" },
            hours: 2,
          },
          { project: { attendanceType: "0077" }, range: { from: "2026-09-21", to: "2026-09-25" }, hours: 6 },
        ],
      });
      expect(r.isError, why(s, r)).toBe(false);
      expect(world.sap.state.lock.held, "the timesheet lock is released after the save").toBe(false);
    });

    it("mp_stats reports 25% / 75% over the range", async () => {
      const r = await s.call("mp_stats", { year: 2026, month: 9, from: "2026-09-21", to: "2026-09-25" });
      expect(r.isError, why(s, r)).toBe(false);
      const stats = r.json<{
        totalHours: number;
        projects: { project: { order: string; attendanceType: string }; hours: number; share: number; days: number }[];
      }>();
      expect(stats.totalHours).toBe(40);
      const ops = stats.projects.find((p) => Number(p.project.order) === 900004);
      const admin = stats.projects.find((p) => p.project.attendanceType === "0077" && !Number(p.project.order));
      expect(ops, r.text).toMatchObject({ hours: 10, share: 25, days: 5 });
      expect(admin).toMatchObject({ hours: 30, share: 75, days: 5 });
    });

    it("std_days sees the same days as filled (both apps share the data)", async () => {
      const days = (await s.call("std_days", { from: "2026-09-21", to: "2026-09-25" })).json<Day[]>();
      expect(days.map((d) => d.filled)).toEqual([true, true, true, true, true]);
    });

    it("a closed month is refused", async () => {
      const r = await s.call("mp_allocate", {
        year: 2026,
        month: 8,
        project: { attendanceType: "0077" },
        days: [{ date: "2026-08-20", hours: 8 }],
      });
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/closed/i);
    });
  });

  describe("retrieve the staffing plan and book it", () => {
    freshWorld();

    it("std_staffing shows the planned days, std_staffing_apply books the ones still missing", async () => {
      const plan = (await s.call("std_staffing", SEPT)).json<{ date: string; status: string }[]>();
      expect(plan.length).toBeGreaterThan(0);
      expect(plan.every((p) => p.status === "Planned")).toBe(true);

      const dry = (await s.call("std_staffing_apply", { ...SEPT, dryRun: true })).json<{
        toBook: { date: string }[];
        skipped: { date: string }[];
      }>();
      expect(dry.skipped.map((x) => x.date)).toContain("2026-09-01"); // already full

      const r = await s.call("std_staffing_apply", SEPT);
      expect(r.isError, why(s, r)).toBe(false);
      const res = r.json<{ created: { ok: boolean; date: string }[] }>();
      expect(res.created.map((c) => c.date)).toEqual(dry.toBook.map((t) => t.date));
      const open = (await s.call("std_open_days", { from: "2026-09-03", to: "2026-09-11" })).json<Day[]>();
      expect(open).toEqual([]);
    });
  });

  describe("dry-run safety", () => {
    freshWorld();

    // PRODUCT BUG: std_fill has no dryRun parameter, and unknown arguments are silently dropped,
    // so an agent that passes `dryRun: true` (as it can on std_set / std_fill_open / mp_*) gets a
    // REAL booking. It should either support dryRun or reject the unknown argument.
    it.fails("std_fill with dryRun: true does not book anything", async () => {
      const before = world.sap.state.entries.length;
      const r = await s.call("std_fill", {
        dates: ["2026-09-29"],
        item: { attendanceType: "0077" },
        hours: 8,
        dryRun: true,
      });
      // Fixed either way: a dry run (no booking) or a rejected unknown argument. Only "it booked" fails.
      if (r.isError) return expect(r.text).toMatch(/dryRun/);
      expect(world.sap.state.entries).toHaveLength(before);
    });
  });
});
