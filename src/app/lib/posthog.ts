import type { JsonValue } from "@/shared/types";

// Telemetry removed in this fork: every analytics call is a no-op and no
// third-party script is ever loaded. The API surface stays so callers do
// not change.
export type EventProperties = Record<string, JsonValue | undefined>;

export function resumeAnalyticsIfConsented() {}

export function grantAnalyticsConsent() {}

export function revokeAnalyticsConsent() {}

const posthog = {
  capture(_event: string, _properties?: EventProperties) {},
  identify(_id: string, _properties?: EventProperties) {},
  reset() {},
  captureException(_cause: Error, _properties?: EventProperties) {},
};

export default posthog;
