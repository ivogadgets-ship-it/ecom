'use client';

const OPEN_PREFERENCES_EVENT = 'gadget-ivo:analytics-preferences-open';

export function AnalyticsPreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT))}
      className="hover:text-ink transition-colors"
    >
      Cookie Preferences
    </button>
  );
}
