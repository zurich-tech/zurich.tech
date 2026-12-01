import { query } from "@solidjs/router";
import { api } from "../../convex/_generated/api";
import { zurichDay, type engagementReport } from "../../convex/statistics/engagement";
import { publicClient } from "../auth/convex";
import { cachedPublic } from "../data/cache";

/** Share one anonymous report per Zurich day and backend, including client-side navigation. */
export const getEngagement = query(async (): Promise<ReturnType<typeof engagementReport>> => {
    "use server";
    const day = zurichDay(Date.now());
    return cachedPublic(
        `${import.meta.env.VITE_CONVEX_URL}:engagement:${day}`,
        () => publicClient().query(api.statistics.queries.engagement, { day }),
        undefined,
        86400,
    );
}, "dailyEngagement");
