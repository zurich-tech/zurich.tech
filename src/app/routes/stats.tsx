import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import { useLocation } from "@solidjs/router";
import { getStatistics } from "../../statistics/queries";
import { CommunityAudience } from "../../statistics/audience";
import { SeriesAudience } from "../../statistics/series";
import { HistoryChart } from "../../statistics/chart";
import { StatisticsOverview, metrics } from "../../statistics/overview";
import { Card } from "../../components/card";
import { Page, PageHeader } from "../page";
import { Seo } from "../seo";

/** Public statistics views, including the local series preview. */
const views = [
    { id: "growth", label: "Growth" },
    ...(import.meta.env.DEV ? [{ id: "series", label: "Engagement" }] : []),
    { id: "survey", label: "Audience" },
];

/** Explore community totals and growth. */
export default function Route() {
    const location = useLocation();
    const [isMounted, setMounted] = createSignal(false);
    const [selection, setSelection] = createSignal<string>();
    onMount(() => setMounted(true));

    // retain existing links to survey results and individual metrics
    const view = () => {
        const fragment = isMounted() && location.hash;
        const legacy =
            fragment === "#audience"
                ? "survey"
                : fragment === "#series-audience"
                  ? "series"
                  : "growth";
        const requested = location.query.view ?? legacy;

        return views.find(({ id }) => id === requested)?.id ?? "growth";
    };
    const statistics = getStatistics.use(() => (view() === "growth" ? [] : undefined));

    // compare every metric against the same calendar extent
    const range = createMemo(() => {
        const current = statistics();
        if (!current) return undefined;
        const dates = metrics
            .flatMap(({ field }) => {
                const values = current.history[field];
                return values.length ? [values[0].date, values.at(-1)!.date] : [];
            })
            .sort();

        return dates.length ? { start: dates[0], end: dates.at(-1)! } : undefined;
    });

    // resolve the fragment after hydration because the server never receives it
    const selected = () =>
        metrics.find((metric) =>
            selection()
                ? metric.id === selection()
                : isMounted() && `#${metric.id}` === location.hash,
        ) ?? metrics[0];

    return (
        <>
            <Seo
                title="Stats"
                description="zurich.tech events, members and registrations over time."
            />
            <Page class="stats-page publication">
                <PageHeader
                    title="Stats"
                    actions={
                        <nav class="stats-navigation" aria-label="Statistics sections">
                            <For each={views}>
                                {({ id, label }) => (
                                    <a
                                        href={id === "growth" ? "/stats" : `/stats?view=${id}`}
                                        data-noscroll
                                        aria-current={view() === id ? "page" : undefined}
                                        onClick={() => setSelection(undefined)}
                                    >
                                        {label}
                                    </a>
                                )}
                            </For>
                        </nav>
                    }
                />
                <Show when={statistics()}>
                    {(current) => (
                        <section class="stats-history" aria-label="Community growth">
                            <StatisticsOverview
                                statistics={current()}
                                selected={selected().field}
                                onSelect={setSelection}
                            />
                            <Card
                                title={selected().label}
                                class="stats-chart-card"
                                toolbar={
                                    <Show when={selected().field === "events"}>
                                        <div class="stats-legend" aria-label="Event attribution">
                                            <span>
                                                <i class="stats-swatch stats-swatch--ours" />
                                                Ours{" "}
                                                <strong>
                                                    {current()
                                                        .history.events.at(-1)
                                                        ?.ours.toLocaleString()}
                                                </strong>
                                            </span>
                                            <span>
                                                <i class="stats-swatch stats-swatch--external" />
                                                Partner{" "}
                                                <strong>
                                                    {current()
                                                        .history.events.at(-1)
                                                        ?.external.toLocaleString()}
                                                </strong>
                                            </span>
                                        </div>
                                    </Show>
                                }
                            >
                                <HistoryChart
                                    label={selected().label}
                                    values={current().history[selected().field]}
                                    range={range()}
                                    milestones={current().milestones}
                                />
                            </Card>
                        </section>
                    )}
                </Show>
                <Show when={import.meta.env.DEV && view() === "series"}>
                    <SeriesAudience />
                </Show>
                <Show when={view() === "survey"}>
                    <CommunityAudience />
                </Show>
            </Page>
        </>
    );
}
