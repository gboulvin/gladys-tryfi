import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, findPetByDevice } from '../src/devices/index.js';
import { FEATURE, collarExternalId, collarStates } from '../src/devices/collar.js';
import { PET } from './fixtures.js';

const gladys = createFakeGladys();
const pets = [PET, { ...PET, id: 'pet-2', name: 'Luna' }];

test('one collar device per pet, with a stable external id', () => {
  const devices = buildDiscoveredDevices(gladys, pets);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].external_id, collarExternalId(gladys, 'pet-1'));
  assert.notEqual(devices[0].external_id, devices[1].external_id);
  // The id comes from the TryFi pet id, never from the name.
  const renamed = buildDiscoveredDevices(gladys, [{ ...PET, name: 'Max' }]);
  assert.equal(renamed[0].external_id, devices[0].external_id);
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, pets));
  assert.equal(fresh.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores them NOT NULL: a missing one fails when the user clicks "Add".
  for (const device of buildDiscoveredDevices(gladys, pets)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the collar is polled once a minute, and only lost mode and light are writable', () => {
  const [device] = buildDiscoveredDevices(gladys, pets);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(device.should_poll, true);
  const ids = gladys.externalIds('collar', 'pet-1');
  const writable = device.features.filter((f) => !f.read_only).map((f) => f.external_id);
  assert.deepEqual(
    writable.sort(),
    [ids.feature(FEATURE.LED), ids.feature(FEATURE.LOST_MODE)].sort(),
  );
});

test('every published state belongs to a declared feature', () => {
  const [device] = buildDiscoveredDevices(gladys, pets);
  const declared = device.features.map((f) => f.external_id);
  const ids = gladys.externalIds('collar', 'pet-1');
  for (const [key] of collarStates(PET)) {
    assert.ok(declared.includes(ids.feature(key)), `${key} is not a declared feature`);
  }
});

test('collarStates leaves out what TryFi did not report', () => {
  const states = Object.fromEntries(
    collarStates({ ...PET, charging: null, latitude: null, longitude: null, activity: null }),
  );
  assert.equal(states[FEATURE.CHARGING], undefined);
  assert.equal(states[FEATURE.LATITUDE], undefined);
  assert.equal(states[FEATURE.WALKING], undefined);
  assert.equal(states[FEATURE.BATTERY], 80);
  assert.equal(states[FEATURE.LOST_MODE], 0);
  assert.deepEqual(states[FEATURE.PLACE], { text: 'Home' });
});

test('findPetByDevice routes a device to its pet', () => {
  const device = { external_id: collarExternalId(gladys, 'pet-2') };
  assert.equal(findPetByDevice(gladys, pets, device).name, 'Luna');
  assert.equal(findPetByDevice(gladys, pets, { external_id: 'nope' }), undefined);
});
