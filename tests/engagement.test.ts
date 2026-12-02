import { expect, test } from "bun:test";
import { engagementReport, zurichDay } from "../convex/statistics/engagement";

test("count a return once across later events and recompute first visits per series", () => {
    const report = engagementReport(
        [
            {
                event: "A",
                slug: "edition-one",
                date: "2026-10-01",
                series: "CV",
                people: new Set(["one", "two"]),
            },
            {
                event: "B",
                slug: "edition-two",
                date: "2026-10-10",
                series: "NLP",
                people: new Set(["one", "three"]),
            },
            {
                event: "C",
                slug: "edition-three",
                date: "2026-10-20",
                series: "CV",
                people: new Set(["one", "two"]),
            },
        ],
        "2026-11-01",
    );
    expect(report.cohorts.All[0].returns).toEqual([1, 2]);
    expect(report.cohorts.All[0].slug).toBe("edition-one");
    expect(report.cohorts.CV[1].slug).toBe("edition-three");
    expect(report.cohorts.All[1].newcomerReturns).toEqual([0]);
    expect(report.cohorts.CV[0].returns).toEqual([2]);
    expect(report.cohorts.NLP[0].newcomers).toBe(2);
    expect(report.series[1].shared).toEqual([1, 2, 0, 0]);
    expect(report.series[1].slug).toBe("zurichcv");
    expect(report.cohorts.HW).toEqual([]);
    expect(JSON.stringify(report)).not.toContain('"one"');
});

test("roll the daily report over at Zurich midnight in summer and winter", () => {
    expect(zurichDay(Date.parse("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
    expect(zurichDay(Date.parse("2026-12-01T23:00:00Z"))).toBe("2026-12-02");
});
