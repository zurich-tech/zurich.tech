/** The four mainline series compared on the public Stats page. */
export const seriesLabels = ["NLP", "CV", "Robotics", "HW"] as const;
export type SeriesLabel = (typeof seriesLabels)[number];

/** Return the public slug used to identify a mainline series. */
export function seriesSlug(label: SeriesLabel) {
    return "zurich" + label.toLowerCase();
}

/** Identify the calendar day used for every event and observation window. */
export function zurichDay(time: number) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Zurich",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(time);
}

/** A completed edition, in chronological order, with confirmed registrations only. */
type Edition = {
    event: string;
    slug: string;
    date: string;
    series: SeriesLabel;
    people: Set<string>;
};

/** Count first visits forward and first returns backward; publish only cumulative counts. */
function cohorts(events: Edition[]) {
    const first = new Map<string, number>();
    events.forEach((event, index) => {
        for (const person of event.people) if (!first.has(person)) first.set(person, index);
    });
    const next = new Map<string, number>();
    return events
        .map((event, index) => ({
            event: event.event,
            slug: event.slug,
            date: event.date,
            size: event.people.size,
            newcomers: 0,
            returns: Array<number>(events.length - index - 1).fill(0),
            newcomerReturns: Array<number>(events.length - index - 1).fill(0),
        }))
        .reverse()
        .map((row, reverseIndex) => {
            const index = events.length - reverseIndex - 1;
            for (const person of events[index].people) {
                const newcomer = first.get(person) === index;
                if (newcomer) row.newcomers++;
                const later = next.get(person);
                if (later !== undefined) {
                    row.returns[later - index - 1]++;
                    if (newcomer) row.newcomerReturns[later - index - 1]++;
                }
                next.set(person, index);
            }
            for (let i = 1; i < row.returns.length; i++) {
                row.returns[i] += row.returns[i - 1];
                row.newcomerReturns[i] += row.newcomerReturns[i - 1];
            }
            return row;
        })
        .reverse();
}

/** Aggregate the event history without returning any registrant identifiers. */
export function engagementReport(events: Edition[], day: string) {
    const groups = seriesLabels.map((label) => events.filter((event) => event.series === label));
    const audiences = groups.map((group) => new Set(group.flatMap((event) => [...event.people])));
    const series = seriesLabels.map((label, i) => ({
        label,
        slug: seriesSlug(label),
        shared: audiences.map((other) => {
            let count = 0;
            for (const person of audiences[i]) if (other.has(person)) count++;
            return count;
        }),
    }));
    const reports: Record<string, ReturnType<typeof cohorts>> = { All: cohorts(events) };
    groups.forEach((group, index) => {
        reports[seriesLabels[index]] = cohorts(group);
    });
    return { day, series, cohorts: reports };
}
