import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_BASE,
  TryFiError,
  createTryFiClient,
  normalizeActivity,
  normalizeDevice,
} from '../src/tryfi.js';
import { createFakeFetch } from './fixtures.js';

const isLogin = (url) => url === `${API_BASE}/auth/login`;
const isGraphql = (url) => url === `${API_BASE}/graphql`;
const body = (request) => JSON.parse(request.body);

const DEVICE = {
  id: 'd1',
  moduleId: 'MOD1',
  info: { batteryPercent: 55, isCharging: true },
  operationParams: { mode: 'LOST_DOG', ledEnabled: true },
  ledColor: { name: 'RED' },
  lastConnectionState: { __typename: 'ConnectedToCellular', signalStrengthPercent: 60 },
};

test('normalizeDevice flattens the collar and tolerates a V2 without isCharging', () => {
  const device = normalizeDevice(DEVICE);
  assert.equal(device.battery, 55);
  assert.equal(device.charging, true);
  assert.equal(device.lost, true);
  assert.equal(device.ledOn, true);
  assert.equal(device.signal, 60);
  const v2 = normalizeDevice({ ...DEVICE, info: { batteryPercent: 10 } });
  assert.equal(v2.charging, null);
  assert.equal(normalizeDevice({}).battery, null);
});

test('normalizeActivity reads the last point of a walk and the place of a rest', () => {
  const walk = normalizeActivity({
    __typename: 'OngoingWalk',
    areaName: 'Park',
    positions: [
      { position: { latitude: 1, longitude: 2 } },
      { position: { latitude: 3, longitude: 4 } },
    ],
  });
  assert.deepEqual(
    [walk.activity, walk.latitude, walk.longitude, walk.area],
    ['walk', 3, 4, 'Park'],
  );
  const rest = normalizeActivity({
    __typename: 'OngoingRest',
    position: { latitude: '48.5', longitude: '2.5' },
    place: { name: 'Home' },
  });
  assert.deepEqual([rest.activity, rest.latitude, rest.place], ['rest', 48.5, 'Home']);
  assert.equal(normalizeActivity(null).activity, null);
});

function accountFetch(extra = []) {
  return createFakeFetch([
    [isLogin, { body: { userId: 'u', sessionId: 's' }, cookies: ['sid=abc; Path=/; HttpOnly'] }],
    [
      (url, init) => isGraphql(url) && body(init).query.includes('userHouseholds'),
      {
        body: {
          data: {
            currentUser: {
              userHouseholds: [
                {
                  household: {
                    pets: [
                      { id: 'p1', name: 'Rex', device: DEVICE },
                      { id: 'p2', name: 'No collar', device: null },
                    ],
                  },
                },
              ],
            },
          },
        },
      },
    ],
    [
      (url, init) => isGraphql(url) && body(init).query.includes('pet(id:'),
      {
        body: {
          data: {
            pet: {
              device: DEVICE,
              ongoingActivity: {
                __typename: 'OngoingRest',
                position: { latitude: 48.8, longitude: 2.3 },
                place: { name: 'Home' },
              },
              dailyStat: { totalSteps: 1234, stepGoal: 5000, totalDistance: 900 },
              dailySleep: [{ restSummary: { sleepSecondsTotal: 3600, napSecondsTotal: 60 } }],
            },
          },
        },
      },
    ],
    ...extra,
  ]);
}

test('getPets logs in with the form, then sends the session cookie', async () => {
  const fetchImpl = accountFetch();
  const client = createTryFiClient({ email: 'me@example.com', password: 'pw', fetchImpl });
  const pets = await client.getPets();

  assert.equal(pets.length, 1, 'the pet without a collar is ignored');
  assert.equal(pets[0].name, 'Rex');
  assert.equal(pets[0].steps, 1234);
  assert.equal(pets[0].sleepSeconds, 3600);
  assert.equal(pets[0].latitude, 48.8);

  const [login, ...queries] = fetchImpl.requests;
  assert.equal(login.body, 'email=me%40example.com&password=pw');
  assert.ok(queries.length >= 2);
  for (const query of queries) {
    assert.equal(query.headers.cookie, 'sid=abc');
  }
});

test('a refused login is an auth error', async () => {
  const fetchImpl = createFakeFetch([
    [isLogin, { status: 401, body: { error: { message: 'bad' } } }],
  ]);
  const client = createTryFiClient({ email: 'a', password: 'b', fetchImpl });
  await assert.rejects(client.getPets(), (err) => err instanceof TryFiError && err.code === 'auth');
});

test('missing credentials are an auth error, without any request', async () => {
  const fetchImpl = createFakeFetch([]);
  const client = createTryFiClient({ email: '', password: '', fetchImpl });
  await assert.rejects(client.testLogin(), (err) => err.code === 'auth');
  assert.equal(fetchImpl.requests.length, 0);
});

test('an unreachable cloud is a network error', async () => {
  const fetchImpl = async () => {
    throw new Error('offline');
  };
  const client = createTryFiClient({ email: 'a', password: 'b', fetchImpl });
  await assert.rejects(client.testLogin(), (err) => err.code === 'network');
});

test('an expired session is reopened once', async () => {
  let graphqlCalls = 0;
  const fetchImpl = createFakeFetch([
    [isLogin, { body: {}, cookies: ['sid=new'] }],
    [
      isGraphql,
      {
        get status() {
          graphqlCalls += 1;
          return graphqlCalls === 1 ? 401 : 200;
        },
        body: { data: { currentUser: { userHouseholds: [] } } },
      },
    ],
  ]);
  const client = createTryFiClient({ email: 'a', password: 'b', fetchImpl });
  assert.deepEqual(await client.getPets(), []);
  assert.equal(fetchImpl.requests.filter((r) => isLogin(r.url)).length, 2);
});

test('the lost mode and the light go through the device mutation', async () => {
  const fetchImpl = accountFetch([
    [
      (url, init) => isGraphql(url) && body(init).query.includes('mutation'),
      { body: { data: { updateDeviceOperationParams: DEVICE } } },
    ],
  ]);
  const client = createTryFiClient({ email: 'a', password: 'b', fetchImpl });
  await client.setLostMode('MOD1', true);
  await client.setLed('MOD1', false);
  const inputs = fetchImpl.requests
    .filter((r) => isGraphql(r.url))
    .map((r) => body(r).variables?.input);
  assert.deepEqual(inputs, [
    { moduleId: 'MOD1', mode: 'LOST_DOG' },
    { moduleId: 'MOD1', ledEnabled: false },
  ]);
});

test('the password never appears in an error message', async () => {
  const fetchImpl = createFakeFetch([[isLogin, { status: 401, body: {} }]]);
  const client = createTryFiClient({ email: 'a', password: 'hunter2', fetchImpl });
  await assert.rejects(client.testLogin(), (err) => !err.message.includes('hunter2'));
});
