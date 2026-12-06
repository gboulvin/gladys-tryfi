import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCENE_TRIGGER_KEYS, TRIGGERS, createTracker } from '../src/tracker.js';
import { collarExternalId } from '../src/devices/collar.js';
import { normalizeConfig } from '../src/config.js';
import { CREDENTIALS, PET, createFakeClient } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig(CREDENTIALS);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function setup() {
  const client = createFakeClient();
  const tracker = createTracker({ clientFactory: () => client });
  tracker.configure(config);
  const gladys = createFakeGladys();
  return { client, context: { tracker, gladys, config }, gladys };
}

test('set_lost_mode turns the lost mode on and off, and returns the declared output', async () => {
  const { client, context, gladys } = setup();
  const device = collarExternalId(gladys, PET.id);
  assert.deepEqual(await SCENE_ACTIONS.set_lost_mode(context, { device, mode: 'lost' }), {
    lost: true,
  });
  assert.deepEqual(await SCENE_ACTIONS.set_lost_mode(context, { device, mode: 'normal' }), {
    lost: false,
  });
  assert.deepEqual(
    client.calls.filter(([n]) => n === 'setLostMode'),
    [
      ['setLostMode', 'MOD1', true],
      ['setLostMode', 'MOD1', false],
    ],
  );
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires an event');
});

test('set_light turns the collar light on', async () => {
  const { client, context, gladys } = setup();
  const device = collarExternalId(gladys, PET.id);
  assert.deepEqual(await SCENE_ACTIONS.set_light(context, { device, state: 'on' }), {
    light_on: true,
  });
  assert.deepEqual(client.calls.at(-1), ['setLed', 'MOD1', true]);
});

test('refresh_collars reads the cloud and counts the collars', async () => {
  const { client, context } = setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_collars(context, {}), { collars: 1 });
  assert.equal(client.calls.filter(([n]) => n === 'getPets').length, 1);
});

test('a scene action on an unknown collar throws, so only that action fails', async () => {
  const { context } = setup();
  await assert.rejects(
    SCENE_ACTIONS.set_light(context, { device: 'ext:nope', state: 'on' }),
    /Unknown TryFi collar/,
  );
});

test('scene action outputs match the manifest', async () => {
  const { context, gladys } = setup();
  const device = collarExternalId(gladys, PET.id);
  const calls = {
    set_lost_mode: { device, mode: 'lost' },
    set_light: { device, state: 'off' },
    refresh_collars: {},
  };
  for (const [key, fields] of Object.entries(calls)) {
    const outputs = await SCENE_ACTIONS[key](context, fields);
    const declared = keysOf(declarationOf('scene_actions', key).outputs);
    assert.deepEqual(Object.keys(outputs).sort(), declared.sort(), key);
  }
});

test('trigger data only carries keys the trigger declares, as primitives', async () => {
  const client = createFakeClient();
  const tracker = createTracker({ clientFactory: () => client });
  tracker.configure(config);
  const gladys = createFakeGladys();
  await tracker.refresh(gladys, config);
  client.pets = [{ ...PET, lost: true, activity: 'walk', battery: 10 }];
  await tracker.refresh(gladys, config);

  const fired = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual([...fired].sort(), [...SCENE_TRIGGER_KEYS].sort(), 'each trigger fires');
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = declarationOf('scene_triggers', key);
    // The core keeps the `fields` (filters) and `variables` keys only.
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} would be dropped`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} is flat`);
    }
  }
  assert.ok(Object.values(TRIGGERS).every((key) => fired.includes(key)));
});
