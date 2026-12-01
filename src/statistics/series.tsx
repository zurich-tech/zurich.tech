import { createMemo, createSignal, For, Show } from "solid-js";
import { Card } from "../components/card";
import { FilterPills } from "../components/filter-pills";
import cohorts from "./cohorts.json";
import "./series.css";

/** Mainline series registration totals and intersections on 1 December 2026. */
const series = [
    {
        label: "NLP",

        shared: [1650, 589, 293, 53],
    },
    {
        label: "CV",

        shared: [589, 1515, 375, 56],
    },
    {
        label: "Robotics",

        shared: [293, 375, 892, 47],
    },
    { label: "HW", shared: [53, 56, 47, 138] },
];

/** Scale all audience bars against the largest series. */
const largest = Math.max(...series.map((row, index) => row.shared[index]));

/** Compare distinct registrants and directional overlaps in the local design preview. */
export function SeriesAudience() {
    return (
        <div id="series-audience" class="series-comparison">
            <Card title="Series reach">
                <p class="audience-caption">Distinct registrants in each series.</p>
                <table class="series-reach" aria-label="Unique registrants by series">
                    <thead>
                        <tr>
                            <th scope="col">Series</th>
                            <th scope="col">Events</th>
                            <th scope="col">Registrants</th>
                        </tr>
                    </thead>
                    <tbody>
                        <For each={series}>
                            {(row, index) => (
                                <tr>
                                    <th scope="row">Zurich{row.label}</th>
                                    <td>{cohorts[row.label as keyof typeof cohorts].length}</td>
                                    <td>
                                        <strong>
                                            {row.shared[index()].toLocaleString("de-CH")}
                                        </strong>
                                        <span class="series-track" aria-hidden="true">
                                            <i
                                                style={{
                                                    width: `${(100 * row.shared[index()]) / largest}%`,
                                                }}
                                            />
                                        </span>
                                    </td>
                                </tr>
                            )}
                        </For>
                    </tbody>
                </table>
            </Card>
            <Card title="Audience overlap">
                <p class="audience-caption">
                    Share of each series’ registrants who also registered for another.
                </p>
                <table class="series-overlap" aria-label="Audience overlap by series">
                    <thead>
                        <tr>
                            <th scope="col">Series</th>
                            <For each={series}>{(col) => <th scope="col">{col.label}</th>}</For>
                        </tr>
                    </thead>
                    <tbody>
                        <For each={series}>
                            {(row, index) => (
                                <tr>
                                    <th scope="row">{row.label}</th>
                                    <For each={row.shared}>
                                        {(count, column) => {
                                            const total = row.shared[index()];
                                            return index() === column() ? (
                                                <td class="series-self" aria-label="Same series">
                                                    –
                                                </td>
                                            ) : (
                                                <HeatCell
                                                    count={count}
                                                    total={total}
                                                    detail={`${count} of ${total} Zurich${row.label} registrants also registered for Zurich${series[column()].label}`}
                                                />
                                            );
                                        }}
                                    </For>
                                </tr>
                            )}
                        </For>
                    </tbody>
                </table>
            </Card>
            <Retention />
        </div>
    );
}

/** Compare returns to later events within the selected series. */
function Retention() {
    const [group, setGroup] = createSignal<keyof typeof cohorts>("All");
    const [metric, setMetric] = createSignal("repeat");
    const [window, setWindow] = createSignal("events");
    const durations = [
        ...[7, 30, 60, 90, 180].map((days) => ({ days, years: 0, label: `${days} days` })),
        ...[1, 2, 3].map((years) => ({
            days: 0,
            years,
            label: years === 1 ? "1 year" : `${years} years`,
        })),
    ];
    const isShare = () => metric() === "share";
    const source = () => cohorts[group()];
    const rows = createMemo(() => {
        const events = source();
        const dates = events.map((row) => Date.parse(row.date));
        return events.map((row, index) => {
            const newcomer = metric() === "retention";
            const counts = newcomer ? row.newcomerReturns : row.returns;
            let returns = counts;
            // reuse the cumulative count at the last event inside each elapsed window
            if (!isShare() && window() === "time") {
                returns = [];
                let next = index + 1;
                for (const duration of durations) {
                    const anniversary = new Date(dates[index]);
                    const month = anniversary.getUTCMonth();
                    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + duration.years);
                    if (anniversary.getUTCMonth() !== month) anniversary.setUTCDate(0);
                    const end = anniversary.getTime() + duration.days * 86_400_000;
                    if (end >= Date.UTC(2026, 11, 1)) break;
                    while (next < dates.length && dates[next] <= end) next++;
                    returns.push(next === index + 1 ? 0 : counts[next - index - 2]);
                }
            }
            return { ...row, size: newcomer ? row.newcomers : row.size, returns };
        });
    });
    const windows = () => rows()[0]?.returns.length ?? 0;
    const columns = createMemo(() =>
        Array.from(
            { length: isShare() ? 2 : window() === "time" ? durations.length : windows() },
            (_, index) => index,
        ),
    );
    const latest = createMemo(() => rows().toReversed());
    return (
        <div class="series-retention">
            <Card title="New and returning registrants">
                <div class="cohort-toolbar">
                    <FilterPills
                        label="Registration metric"
                        value={metric()}
                        onChange={setMetric}
                        options={[
                            { value: "repeat", label: "Repeat registration" },
                            { value: "retention", label: "Newcomer retention" },
                            { value: "share", label: "Newcomer share" },
                        ]}
                    />
                    <FilterPills
                        label="Cohort series"
                        options={Object.keys(cohorts).map((value) => ({ value, label: value }))}
                        value={group()}
                        onChange={(value) => setGroup(value as keyof typeof cohorts)}
                    />
                </div>
                <div class="cohort-toolbar cohort-context">
                    <p class="audience-caption">
                        {metric() === "share"
                            ? "Share registering for the first time"
                            : metric() === "retention"
                              ? "First-time registrants who registered again within each window"
                              : "Registrants who registered again within each window"}{" "}
                        {group() === "All" ? "across the four series" : `in Zurich${group()}`}.
                    </p>

                    <Show when={!isShare()}>
                        <div class="window-control">
                            <small>Blank = window still open</small>
                            <FilterPills
                                label="Return window"
                                value={window()}
                                onChange={setWindow}
                                options={[
                                    { value: "events", label: "Events" },
                                    { value: "time", label: "Time" },
                                ]}
                            />
                        </div>
                    </Show>
                </div>
                <div class="cohort-scroll" id="return-windows">
                    <table
                        aria-label={
                            isShare() ? "Audience mix by event" : "Cumulative return rate by event"
                        }
                    >
                        <thead>
                            <tr>
                                <th scope="col">Event</th>
                                <th scope="col">
                                    {metric() === "retention" ? "Newcomers" : "Registrants"}
                                </th>
                                <For each={columns()}>
                                    {(offset) => (
                                        <th scope="col">
                                            {isShare()
                                                ? offset === 0
                                                    ? "First-time"
                                                    : "Returning"
                                                : window() === "time"
                                                  ? durations[offset].label
                                                  : offset === 0
                                                    ? "Next event"
                                                    : `Within ${offset + 1}`}
                                        </th>
                                    )}
                                </For>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={latest()}>
                                {(row) => (
                                    <tr>
                                        <th scope="row">
                                            {row.event}
                                            <small>{row.date}</small>
                                        </th>
                                        <td>{row.size}</td>
                                        <For each={columns()}>
                                            {(offset) => {
                                                const count = isShare()
                                                    ? offset === 0
                                                        ? row.newcomers
                                                        : row.size - row.newcomers
                                                    : row.returns[offset];
                                                if (count === undefined || !row.size)
                                                    return <td aria-label="Not available" />;
                                                const detail = isShare()
                                                    ? `${count} of ${row.size} ${offset === 0 ? "first-time" : "returning"} registrants`
                                                    : `${count} of ${row.size} registered for another event within ${window() === "time" ? durations[offset].label : `${offset + 1} ${offset === 0 ? "event" : "events"}`}`;
                                                return (
                                                    <HeatCell
                                                        count={count}
                                                        total={row.size}
                                                        detail={detail}
                                                    />
                                                );
                                            }}
                                        </For>
                                    </tr>
                                )}
                            </For>
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}

/** Display an observed registration share on the common heatmap scale. */
function HeatCell(props: { count: number; total: number; detail: string }) {
    const percent = () => Math.round((100 * props.count) / props.total);
    return (
        <td
            class="heat-value"
            title={props.detail}
            style={{ "--intensity": `${percent() * 0.42}%` }}
        >
            {percent()}%
            <small>
                {props.count}/{props.total}
            </small>
        </td>
    );
}
