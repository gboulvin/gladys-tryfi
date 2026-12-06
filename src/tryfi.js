// -----------------------------------------------------------------------------
// TryFi cloud client.
//
// TryFi has no local API: the collar talks to the TryFi cloud, and so does this
// client. It speaks the same protocol as the mobile app (and as the `pytryfi`
// library behind the Home Assistant integration): a REST login that opens a
// cookie session, then GraphQL queries and mutations on the same host.
//
// The network goes through an injectable `fetch`, so the tests never touch it.
// Nothing here logs the password, the session id or the cookies.
// -----------------------------------------------------------------------------

export const API_BASE = 'https://api.tryfi.com';

const MODE_LOST = 'LOST_DOG';
const MODE_NORMAL = 'NORMAL';

export class TryFiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = 'TryFiError';
    this.status = status;
    // 'auth' for refused credentials, 'network' for an unreachable service.
    this.code = code;
  }
}

const FRAGMENTS = `
fragment PositionCoordinates on Position { latitude longitude }
fragment LedColorDetails on LedColor { ledColorCode hexCode name }
fragment OperationParamsDetails on OperationParams { mode ledEnabled ledOffAt }
fragment ConnectionStateDetails on ConnectionState {
  __typename
  date
  ... on ConnectedToCellular { signalStrengthPercent }
}
fragment DeviceDetails on Device {
  id
  moduleId
  info
  nextLocationUpdateExpectedBy
  operationParams { ...OperationParamsDetails }
  lastConnectionState { ...ConnectionStateDetails }
  ledColor { ...LedColorDetails }
}
fragment OngoingActivityDetails on OngoingActivity {
  __typename
  start
  lastReportTimestamp
  areaName
  ... on OngoingWalk { positions { date position { ...PositionCoordinates } } }
  ... on OngoingRest { position { ...PositionCoordinates } place { name address } }
}
fragment ActivitySummaryDetails on ActivitySummary { totalSteps stepGoal totalDistance }
fragment RestFeedDetails on RestFeed { restSummary { sleepSecondsTotal napSecondsTotal } }
`;

const HOUSEHOLD_QUERY = `query { currentUser { userHouseholds { household { pets { id name device { ...DeviceDetails } } } } } }${FRAGMENTS}`;

const petQuery = (petId) =>
  `query { pet(id: ${JSON.stringify(petId)}) {
    ongoingActivity { ...OngoingActivityDetails }
    dailyStat: currentActivitySummary(period: DAILY) { ...ActivitySummaryDetails }
    dailySleep: restFeed(cursor: null, period: DAY) { ...RestFeedDetails }
    device { ...DeviceDetails }
  } }${FRAGMENTS}`;

const DEVICE_MUTATION = `mutation UpdateDeviceOperationParams($input: UpdateDeviceOperationParamsInput!) {
  updateDeviceOperationParams(input: $input) { ...DeviceDetails }
}${FRAGMENTS}`;

// The rest feed answers a list on some accounts and a single object on others.
const first = (value) => (Array.isArray(value) ? value[0] : value);

/**
 * Turn the raw device payload into the flat values the integration publishes.
 * Tolerant on purpose: a V2 collar has no `isCharging`, a collar that never
 * reported has no activity.
 */
export function normalizeDevice(device = {}) {
  const info = device.info ?? {};
  const params = device.operationParams ?? {};
  const connection = device.lastConnectionState ?? {};
  const battery = Number(info.batteryPercent);
  return {
    moduleId: device.moduleId ?? null,
    battery: Number.isFinite(battery) ? battery : null,
    charging: typeof info.isCharging === 'boolean' ? info.isCharging : null,
    lost: params.mode === MODE_LOST,
    ledOn: params.ledEnabled === true,
    ledColor: device.ledColor?.name ?? null,
    connectionType: connection.__typename ?? null,
    signal: Number.isFinite(Number(connection.signalStrengthPercent))
      ? Number(connection.signalStrengthPercent)
      : null,
  };
}

/**
 * Turn the ongoing activity into a position and an activity label.
 * A walk reports its path (the last point is the current one), a rest its
 * position and the place the dog rests at.
 */
export function normalizeActivity(activity) {
  if (!activity) {
    return { activity: null, latitude: null, longitude: null, place: null, area: null };
  }
  const isWalk = activity.__typename === 'OngoingWalk';
  const point = isWalk ? activity.positions?.at(-1)?.position : activity.position;
  const latitude = Number(point?.latitude);
  const longitude = Number(point?.longitude);
  return {
    activity: isWalk ? 'walk' : 'rest',
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    place: activity.place?.name ?? null,
    area: activity.areaName ?? null,
  };
}

function normalizePet(id, name, device, pet) {
  const daily = pet?.dailyStat ?? {};
  const sleep = first(pet?.dailySleep)?.restSummary ?? {};
  const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);
  return {
    id,
    name,
    ...normalizeDevice(device),
    ...normalizeActivity(pet?.ongoingActivity),
    steps: toNumber(daily.totalSteps),
    stepGoal: toNumber(daily.stepGoal),
    distance: toNumber(daily.totalDistance), // metres
    sleepSeconds: toNumber(sleep.sleepSecondsTotal),
    napSeconds: toNumber(sleep.napSecondsTotal),
  };
}

/**
 * Create a client. `fetchImpl` defaults to the global fetch (Node 22+).
 * The session is opened on first use and reopened once when the cloud refuses
 * it (an expired cookie answers 401/403 or a GraphQL "unauthenticated" error).
 */
export function createTryFiClient({ email, password, fetchImpl = globalThis.fetch } = {}) {
  let cookie = null;

  async function request(path, init) {
    let response;
    try {
      response = await fetchImpl(`${API_BASE}${path}`, init);
    } catch (err) {
      throw new TryFiError(`TryFi is unreachable: ${err.message}`, { code: 'network' });
    }
    return response;
  }

  async function login() {
    if (!email || !password) {
      throw new TryFiError('The TryFi email and password are not set.', { code: 'auth' });
    }
    const response = await request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email, password }).toString(),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.error) {
      throw new TryFiError(`TryFi refused the login: ${body.error?.message ?? response.status}`, {
        status: response.status,
        code: 'auth',
      });
    }
    const cookies = response.headers.getSetCookie?.() ?? [];
    cookie = cookies.map((entry) => entry.split(';')[0]).join('; ') || null;
    if (!cookie && body.sessionId) {
      cookie = `connect.sid=${body.sessionId}`;
    }
  }

  async function graphql(query, variables, retry = true) {
    if (cookie === null) {
      await login();
    }
    const response = await request('/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ query, variables }),
    });
    const body = await response.json().catch(() => ({}));
    const unauthenticated =
      response.status === 401 ||
      response.status === 403 ||
      body.errors?.some((e) => /unauthenticated|not logged in/i.test(e.message ?? ''));
    if (unauthenticated && retry) {
      cookie = null;
      return graphql(query, variables, false);
    }
    if (!response.ok || body.errors?.length) {
      throw new TryFiError(
        `TryFi request failed: ${body.errors?.[0]?.message ?? response.status}`,
        { status: response.status, code: unauthenticated ? 'auth' : undefined },
      );
    }
    return body.data;
  }

  return {
    /** Check the credentials: opens a fresh session. */
    async testLogin() {
      cookie = null;
      await login();
    },

    /** Every collar of the account, with its current state. */
    async getPets() {
      const data = await graphql(HOUSEHOLD_QUERY);
      const households = data?.currentUser?.userHouseholds ?? [];
      const pets = households.flatMap((entry) => entry.household?.pets ?? []);
      // A pet without a collar has nothing to track.
      const withCollar = pets.filter((pet) => pet.device && pet.device.moduleId);
      return Promise.all(
        withCollar.map(async (pet) => {
          const detail = (await graphql(petQuery(pet.id))).pet;
          return normalizePet(pet.id, pet.name, detail?.device ?? pet.device, detail);
        }),
      );
    },

    /** Switch the lost mode of a collar (its `moduleId`). */
    async setLostMode(moduleId, lost) {
      const data = await graphql(DEVICE_MUTATION, {
        input: { moduleId, mode: lost ? MODE_LOST : MODE_NORMAL },
      });
      return normalizeDevice(data?.updateDeviceOperationParams);
    },

    /** Switch the LED of a collar (its `moduleId`). */
    async setLed(moduleId, enabled) {
      const data = await graphql(DEVICE_MUTATION, {
        input: { moduleId, ledEnabled: Boolean(enabled) },
      });
      return normalizeDevice(data?.updateDeviceOperationParams);
    },
  };
}
