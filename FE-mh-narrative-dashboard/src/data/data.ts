import {DatasourceIconTypes, DataSourceType, InsightType, type RetrospectOptions,} from "../types/props";
import { syntheticPatients } from "./synthetic";


export const nameList = [
     "Gabriella Lin", "Lucy Sutton", "Alison Daniels",
     ...syntheticPatients.map((p) => p.name),
];

export const nameListMap = {
    "Gabriella": "Gabriella Lin",
    "Lucy": "Lucy Sutton",
    "Alison": "Alison Daniels",
    // Synthetic psychosis patients (BE-mh-narrative-dashboard/synthetic/)
    ...Object.fromEntries(syntheticPatients.map((p) => [p.firstName, p.name])),
} as Record<string, string>

export const retrospectHorizon: RetrospectOptions = {
    "Since last encounter": 14,
    "Last month": 30,
    "Last 3 months": 90,
    "Last 6 months": 180,
    "Last year": 365,
};
