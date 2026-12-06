import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { TRIGGERS, createTracker } from '../src/tracker.js';
import { FEATURE, collarExternalId } from '../src/devices/collar.js';
import { normalizeConfig } from '../src/config.js';
import { CREDENTIALS, PET, createFakeClient } from './fixtures.js';

const config = normalizeConfig(CREDENTIALS);

function setup(pets) {
  const client = createFakeClient(pets);
  const tracker = createTracker({ clientFactory: () => client });
  tracker.configure(config);
  const gladys = createFakeGladys();
  return { client, tracker, gladys };
}

test('a read publishes the states of every collar', async () => {
  const { tracker, gladys } = setup();
  await tracker.refresh(gladys, config);
  const ids = gladys.externalIds('collar', PET.id);
  assert.equal(gladys.fake.lastState(ids.feature(FEATURE.BATTERY)), 80);
  assert.equal(gladys.fake.lastState(ids.feature(FEATURE.LATITUDE)), 48.85);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is a baseline');
});

test('a transition fires one event, a repeated value none', async () => {
  const { client, tracker, gladys } = setup();
  await tracker.refresh(gladys, config);
  client.pets = [{ ...PET, lost: true, activity: 'walk', battery: 15 }];
  await tracker.refresh(gladys, config);
  const keys = gladys.fake.sceneEvents.map((e) => e.key).sort();
  assert.deepEqual(keys, [
    TRIGGERS.ACTIVITY_CHANGED,
    TRIGGERS.BATTERY_LOW,
    TRIGGERS.LOST_MODE_CHANGED,
  ]);
  const lost = gladys.fake.sceneEvents.find((e) => e.key === TRIGGERS.LOST_MODE_CHANGED);
  assert.deepEqual(lost.data, {
    device: collarExternalId(gladys, PET.id),
    pet: 'Rex',
    mode: 'lost',
  });

  await tracker.refresh(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 3, 'nothing changed, nothing fired');
});

test('the low battery event fires once when crossing the threshold, not while below', async () => {
  const { client, tracker, gladys } = setup([{ ...PET, battery: 22 }]);
  await tracker.refresh(gladys, config);
  for (const battery of [19, 18, 17]) {
    client.pets = [{ ...PET, battery }];
    await tracker.refresh(gladys, config);
  }
  const low = gladys.fake.sceneEvents.filter((e) => e.key === TRIGGERS.BATTERY_LOW);
  assert.equal(low.length, 1);
  assert.equal(low[0].data.battery, 19);
});

test('refreshIfDue applies the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { client, tracker, gladys } = setup();
  assert.equal(await tracker.refreshIfDue(gladys, config), true);
  t.mock.timers.tick(60_000);
  assert.equal(await tracker.refreshIfDue(gladys, config), false, 'skipped at 1 min');
  // Gladys' tick may land a little early: the read is still due at 2 min.
  t.mock.timers.tick(60_000 - 50);
  assert.equal(await tracker.refreshIfDue(gladys, config), true);
  assert.equal(client.calls.filter(([name]) => name === 'getPets').length, 2);
});

test('a failed read is retried at the next poll', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { client, tracker, gladys } = setup();
  const original = client.getPets;
  client.getPets = async () => {
    throw new Error('down');
  };
  await assert.rejects(tracker.refreshIfDue(gladys, config), /down/);
  client.getPets = original;
  t.mock.timers.tick(60_000);
  assert.equal(await tracker.refreshIfDue(gladys, config), true);
});

test('concurrent refreshes share one cloud read', async () => {
  const { client, tracker, gladys } = setup();
  await Promise.all([tracker.refresh(gladys, config), tracker.refresh(gladys, config)]);
  assert.equal(client.calls.filter(([name]) => name === 'getPets').length, 1);
});

test('a command updates the state and fires no scene event', async () => {
  const { client, tracker, gladys } = setup();
  await tracker.refresh(gladys, config);
  const device = collarExternalId(gladys, PET.id);
  const pet = await tracker.command(gladys, config, device, FEATURE.LOST_MODE, true);
  assert.equal(pet.lost, true);
  assert.deepEqual(client.calls.at(-1), ['setLostMode', 'MOD1', true]);
  const ids = gladys.externalIds('collar', PET.id);
  assert.equal(gladys.fake.lastState(ids.feature(FEATURE.LOST_MODE)), 1);
  // The next read sees the same mode: no event either.
  client.pets = [{ ...PET, lost: true }];
  await tracker.refresh(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a command on an unknown collar is refused', async () => {
  const { tracker, gladys } = setup();
  await assert.rejects(
    tracker.command(gladys, config, 'ext:unknown', FEATURE.LED, true),
    /Unknown TryFi collar/,
  );
});

test('without credentials the tracker is not ready and reads nothing', async () => {
  const tracker = createTracker({ clientFactory: () => createFakeClient() });
  tracker.configure(normalizeConfig());
  assert.equal(tracker.ready, false);
  await assert.rejects(tracker.refresh(createFakeGladys(), config), /email and password/);
});
