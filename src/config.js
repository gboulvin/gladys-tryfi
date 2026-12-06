// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // TryFi account (the same as in the mobile app). No default: the user's own.
  email: '',
  password: '',
  // Seconds between two reads of the TryFi cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see the tracker).
  poll_frequency: 120,
  // The `battery_low` scene trigger fires when the battery falls below it (%).
  low_battery_threshold: 20,
};

function numberOr(value, fallback) {
  const parsed = Number(value);
  return value === undefined || value === null || value === '' || !Number.isFinite(parsed)
    ? fallback
    : parsed;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    // Force the types: config may arrive as strings from a form.
    poll_frequency: numberOr(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
    low_battery_threshold: numberOr(
      raw.low_battery_threshold,
      DEFAULT_CONFIG.low_battery_threshold,
    ),
  };
}
