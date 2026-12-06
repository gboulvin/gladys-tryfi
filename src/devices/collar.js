// -----------------------------------------------------------------------------
// Device type: TRYFI COLLAR (one device per dog that wears a collar).
//
// The collars are not known in advance: they come from the TryFi account, one
// per pet. The external id is built from the TryFi pet id, which never changes
// (the dog's name does, and the collar can be replaced).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'collar';

// Feature keys are forever: Gladys keys the history and the scenes on them.
export const FEATURE = {
  BATTERY: 'battery',
  CHARGING: 'charging',
  LOST_MODE: 'lost-mode',
  LED: 'led',
  LATITUDE: 'latitude',
  LONGITUDE: 'longitude',
  WALKING: 'walking',
  PLACE: 'place',
  STEPS: 'steps',
  DISTANCE: 'distance',
  SLEEP: 'sleep',
};

export const collarExternalId = (gladys, petId) => gladys.externalIds(DEVICE_TYPE, petId).device;

const base = { has_feedback: false, read_only: true, keep_history: true };

/**
 * The discovery payload of one collar. Every feature carries `name`, `min`,
 * `max`, `read_only` and `has_feedback` (Gladys stores them NOT NULL).
 */
export function buildCollarDevice(gladys, pet) {
  const ids = gladys.externalIds(DEVICE_TYPE, pet.id);
  const feature = (key, definition) => ({
    ...base,
    external_id: ids.feature(key),
    ...definition,
  });
  return {
    name: `${pet.name} (TryFi)`,
    external_id: ids.device,
    // Gladys polls once a minute at most; the refresh interval of the config
    // is applied by skipping polls (see the tracker).
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    should_poll: true,
    features: [
      feature(FEATURE.BATTERY, {
        name: 'Battery',
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
      }),
      feature(FEATURE.CHARGING, {
        name: 'Charging',
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.CHARGING,
        min: 0,
        max: 1,
      }),
      feature(FEATURE.LOST_MODE, {
        name: 'Lost mode',
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
      }),
      feature(FEATURE.LED, {
        name: 'Collar light',
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
      }),
      feature(FEATURE.LATITUDE, {
        name: 'Latitude',
        category: DEVICE_FEATURE_CATEGORIES.ANGLE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.DEGREE,
        min: -90,
        max: 90,
      }),
      feature(FEATURE.LONGITUDE, {
        name: 'Longitude',
        category: DEVICE_FEATURE_CATEGORIES.ANGLE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.DEGREE,
        min: -180,
        max: 180,
      }),
      feature(FEATURE.WALKING, {
        name: 'On a walk',
        category: DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
        min: 0,
        max: 1,
      }),
      feature(FEATURE.PLACE, {
        name: 'Place',
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        keep_history: false,
      }),
      feature(FEATURE.STEPS, {
        name: 'Steps today',
        category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        min: 0,
        max: 1000000,
      }),
      feature(FEATURE.DISTANCE, {
        name: 'Distance today',
        category: DEVICE_FEATURE_CATEGORIES.DISTANCE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.M,
        min: 0,
        max: 1000000,
      }),
      feature(FEATURE.SLEEP, {
        name: 'Sleep today',
        category: DEVICE_FEATURE_CATEGORIES.DURATION,
        type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        unit: DEVICE_FEATURE_UNITS.SECONDS,
        min: 0,
        max: 86400,
      }),
    ],
  };
}

/**
 * The states to publish for a pet, as `[featureKey, value]`. A value TryFi did
 * not report (null) is left out: publishing it would invent a reading.
 */
export function collarStates(pet) {
  const bool = (value) => (value ? 1 : 0);
  const states = [
    [FEATURE.BATTERY, pet.battery],
    [FEATURE.CHARGING, pet.charging === null ? null : bool(pet.charging)],
    [FEATURE.LOST_MODE, bool(pet.lost)],
    [FEATURE.LED, bool(pet.ledOn)],
    [FEATURE.LATITUDE, pet.latitude],
    [FEATURE.LONGITUDE, pet.longitude],
    [FEATURE.WALKING, pet.activity === null ? null : bool(pet.activity === 'walk')],
    [FEATURE.PLACE, (pet.place ?? pet.area) ? { text: pet.place ?? pet.area } : null],
    [FEATURE.STEPS, pet.steps],
    [FEATURE.DISTANCE, pet.distance],
    [FEATURE.SLEEP, pet.sleepSeconds],
  ];
  return states.filter(([, value]) => value !== null && value !== undefined);
}
