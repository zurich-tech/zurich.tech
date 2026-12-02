import { isListed } from "../events/visibility";
import { eventAttribution } from "../events/attribution";
import { query, internalMutation, type QueryCtx } from "../_generated/server";
import { cumulative, currentPoint, date, growth, eventHistory } from "./history";
import { history as subscriptionHistory } from "./subscriptions";
import { engagementReport, seriesLabels, seriesSlug, zurichDay } from "./engagement";
import { v } from "convex/values";

/** Public events marking the community's series launches and featured talk. */
const milestoneEvents = [
    { slug: "zurichnlp-1", label: "ZurichNLP", description: "ZurichNLP launched" },
    { slug: "zurichcv-1", label: "ZurichCV", description: "ZurichCV launched" },
    { slug: "zurichrobotics-1", label: "ZurichRobotics", description: "ZurichRobotics launched" },
    { slug: "jurgen-schmidhuber", label: "Schmidhuber", description: "Jürgen Schmidhuber" },
];

/** Read totals and dated records without exposing identities through the public query. */
async function records(ctx: QueryCtx) {
    const [events, totals, registrations, series] = await Promise.all([
        ctx.db.query("events").collect(),
        ctx.db.query("communityTotals").unique(),
        ctx.db.query("registrationDays").collect(),
        ctx.db.query("series").collect(),
    ]);
    const past = events.filter(
        (event) => isListed(event) && event.status !== "cancelled" && event.startsAt < Date.now(),
    );

    const listed = new Set(events.filter(isListed).map((event) => event._id));
    const publicRegistrations = registrations.filter((row) => listed.has(row.eventId));
    const seriesById = new Map(series.map((item) => [item._id, item]));
    const attributed = past.map((event) => ({
        at: event.startsAt,
        attribution: eventAttribution(
            event,
            event.seriesId ? seriesById.get(event.seriesId) : undefined,
        ),
    }));

    return {
        milestones: milestoneEvents.flatMap((milestone) => {
            const event = past.find((event) => event.slug === milestone.slug);

            return event
                ? [{ ...milestone, date: date(event.startsAt), href: `/events/${event.slug}` }]
                : [];
        }),
        attributed,
        registrations: publicRegistrations,
        totals: {
            events: past.length,
            subscribers: totals?.subscribers ?? 0,
            registrations: publicRegistrations.reduce((total, row) => total + row.count, 0),
        },
    };
}

/** Count current community subscriptions without loading event or registration histories. */
export const subscribers = query({
    args: {},
    handler: async (ctx) => {
        const totals = await ctx.db.query("communityTotals").unique();

        return totals?.subscribers ?? 0;
    },
});

/** Read confirmed registrations from completed, listed mainline editions for the daily report. */
export const engagement = query({
    args: { day: v.string() },
    handler: async (ctx, { day }) => {
        if (day !== zurichDay(Date.now())) throw new Error("invalid engagement report date");
        const series = await ctx.db.query("series").collect();
        const labels = new Map(
            series.flatMap((row) => {
                const label = seriesLabels.find((label) => row.slug === seriesSlug(label));
                return label ? [[row._id, label] as const] : [];
            }),
        );
        const events = (await ctx.db.query("events").collect()).sort(
            (a, b) => a.startsAt - b.startsAt || a.slug.localeCompare(b.slug),
        );
        const editions = events.flatMap((event) => {
            const series = event.seriesId && labels.get(event.seriesId);
            if (
                !series ||
                !isListed(event) ||
                event.status === "cancelled" ||
                zurichDay(event.endsAt ?? event.startsAt) >= day
            )
                return [];
            return [
                {
                    id: event._id,
                    event: event.title,
                    slug: event.slug,
                    date: zurichDay(event.startsAt),
                    series,
                },
            ];
        });
        return engagementReport(
            await Promise.all(
                editions.map(async (edition) => {
                    const registrations = await ctx.db
                        .query("registrations")
                        .withIndex("by_event", (q) => q.eq("eventId", edition.id))
                        .collect();
                    const people = new Set(
                        registrations
                            .filter((row) => row.status === "going")
                            .map((row) => row.email.trim().toLowerCase()),
                    );
                    return { ...edition, people };
                }),
            ),
            day,
        );
    },
});

/** Read event, subscription and registration growth from their dated histories. */
export const community = query({
    args: {},
    handler: async (ctx) => {
        const current = await records(ctx);
        const now = Date.now();
        const history = {
            events: eventHistory(current.attributed, now),
            subscribers: currentPoint(
                await subscriptionHistory(ctx, now),
                current.totals.subscribers,
                now,
            ),
            registrations: currentPoint(
                cumulative(
                    current.registrations.map((registration) => ({
                        at: Date.parse(`${registration.date}T12:00:00Z`),
                        value: registration.count,
                    })),
                ),
                current.totals.registrations,
                now,
            ),
        };

        // use our event counts for the headline and growth, retaining both groups in the chart
        const ours = history.events.map((point) => ({ date: point.date, value: point.ours }));

        return {
            milestones: [
                ...current.milestones,
                // use the organiser's move date, linking to the later announcement
                {
                    date: "2026-09-09",
                    label: "zurich.tech",
                    description: "ZurichAI became zurich.tech",
                    href: "/news/2026/09/28/introducing-zurich-tech",
                },
            ].sort((left, right) => left.date.localeCompare(right.date)),
            totals: { ...current.totals, events: ours.at(-1)!.value },
            history,
            growth: [30, 90, 365].map((days) => ({
                days,
                events: growth(ours, now, days),
                subscribers: growth(history.subscribers, now, days),
                registrations: growth(history.registrations, now, days),
            })),
        };
    },
});

/** Retain daily totals alongside the underlying dated records. */
export const record = internalMutation({
    args: {},
    handler: async (ctx) => {
        const current = await records(ctx);
        const today = date(Date.now());
        const existing = await ctx.db
            .query("statistics")
            .withIndex("by_date", (q) => q.eq("date", today))
            .unique();
        const values = { date: today, ...current.totals };
        if (existing) await ctx.db.patch(existing._id, values);
        else await ctx.db.insert("statistics", values);
    },
});
