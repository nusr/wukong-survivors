declare global {
  interface Window {
    __bundle_info?: {
      time?: string;
      commit_id?: string;
    };
  }
}

const SENTRY_HOST = "nusr.github.io";

/**
 * Error monitoring only runs on the production site, so the SDK is loaded
 * lazily there instead of being shipped in every visitor's initial bundle.
 */
export async function initSentry(): Promise<void> {
  if (
    typeof window === "undefined" ||
    window.location.hostname !== SENTRY_HOST
  ) {
    return;
  }

  const Sentry = await import("./sentryClient");
  if (Sentry.isInitialized()) return;

  Sentry.init({
    dsn: "https://b292d91ba509038c141ecfc7d10e7bb7@o4506851168092160.ingest.us.sentry.io/4506851171041280",
    integrations: [Sentry.browserTracingIntegration()],
    // Sample a fraction of sessions for performance tracing
    // https://docs.sentry.io/platforms/javascript/configuration/options/#traces-sample-rate
    tracesSampleRate: 0.1,
    tracePropagationTargets: [/^https:\/\/nusr\.github\.io/],
    release: window.__bundle_info?.commit_id,
  });
}
