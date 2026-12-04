import * as Sentry from '@sentry/react-native';

/**
 * Crash reporting is OFF until the user turns it on in Profile, and only runs when a DSN is configured.
 * No personal data is sent: no user id/email, no breadcrumbs (they could contain verses or notes), no tracing.
 * Declare "crash logs / diagnostics" under Data collected in the Play Data safety form if you ship a DSN.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';
export const crashReportingAvailable = DSN.length > 0;
let started = false;

export function setCrashReporting(enabled: boolean) {
  if (!crashReportingAvailable) return;
  if (enabled && !started) {
    Sentry.init({
      dsn: DSN, sendDefaultPii: false, tracesSampleRate: 0, enableAutoSessionTracking: false,
      beforeBreadcrumb: () => null,
      beforeSend: (e) => { delete e.user; delete e.request; return e; },
    });
    started = true;
  } else if (!enabled && started) {
    void Sentry.close();
    started = false;
  }
}
