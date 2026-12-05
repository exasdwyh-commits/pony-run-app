import { calculateEffectiveSteps, type HealthSource } from '@pony-run/shared';

export interface HealthSyncPayload {
  rawSteps: number;
  source: HealthSource;
  date?: string;
}

export function normalizeHealthSyncPayload(payload: HealthSyncPayload) {
  const capped = calculateEffectiveSteps(payload.rawSteps);
  return {
    ...capped,
    source: payload.source,
    date: payload.date,
  };
}
