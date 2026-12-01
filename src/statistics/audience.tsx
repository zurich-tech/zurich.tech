import { For, Show, type JSX } from "solid-js";
import { AudienceChart } from "../members/chart";
import { Card } from "../components/card";
import { Arrow } from "../components/arrow";
import { getAudience } from "./queries";
import "./style.css";

/** Group survey results by the subject of each question. */
const sections = [
    {
        title: "Background",
        fields: [
            "roles",
            "experience",
            "education",
            "residence",
            "languages",
            "age",
            "citizenships",
        ],
    },
    { title: "Interests", fields: ["interests", "motivations", "participation"] },
    {
        title: "Event preferences",
        fields: ["eventKinds", "eventFrequency", "eventsAttended", "discovery"],
    },
];
const sponsor = [{ title: "Audience", fields: ["interests", "roles", "motivations"] }];

/** Show public survey distributions without exposing absolute response counts. */
export function CommunityAudience(props: { compact?: boolean; children?: JSX.Element }) {
    const questions = getAudience.use(() => []);
    return (
        <Card
            id="audience"
            title={props.compact ? "Audience" : "Survey results"}
            class="community-audience"
            toolbar={
                <Show when={props.compact}>
                    <a class="action-link" href="/stats#audience">
                        All survey results <Arrow />
                    </a>
                </Show>
            }
        >
            {props.children}
            <p class="audience-caption">
                Respondents living in Switzerland or neighbouring countries.{" "}
                {props.compact
                    ? "Leading responses; multiple choices allowed."
                    : "Multiple choices where applicable."}
            </p>
            <Show when={questions()}>
                <For each={props.compact ? sponsor : sections}>
                    {(section) => (
                        <>
                            <Show when={!props.compact}>
                                <h3 class="audience-section-heading">{section.title}</h3>
                            </Show>
                            <div
                                class="audience-charts"
                                classList={{ "audience-charts--compact": props.compact }}
                            >
                                <For
                                    each={section.fields.flatMap(
                                        (field) =>
                                            questions()?.filter(
                                                (question) => question.field === field,
                                            ) ?? [],
                                    )}
                                >
                                    {(question) => (
                                        <AudienceChart
                                            {...question}
                                            hideCounts
                                            limit={7}
                                            expandable={!props.compact}
                                            showQuestion={!props.compact}
                                        />
                                    )}
                                </For>
                            </div>
                        </>
                    )}
                </For>
            </Show>
        </Card>
    );
}
