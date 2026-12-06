import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { COLLAR_WIDGET, WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import { createTracker } from '../src/tracker.js';
import { collarExternalId } from '../src/devices/collar.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { CREDENTIALS, PET, createFakeClient } from './fixtures.js';

const config = normalizeConfig(CREDENTIALS);
const widget = WIDGETS[COLLAR_WIDGET];

function setup(pet = PET) {
  const client = createFakeClient([pet]);
  const tracker = createTracker({ clientFactory: () => client });
  tracker.configure(config);
  const gladys = createFakeGladys();
  const context = { tracker, gladys, config };
  const settings = { collar: collarExternalId(gladys, pet.id) };
  return { client, context, gladys, settings };
}

test('the collar content is rendered exactly as sent', async () => {
  const { context, settings } = setup();
  const content = await widget.get(context, { settings });
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(content), []);
});

test('the lost mode content is valid and offers to end it', async () => {
  const { context, settings } = setup({ ...PET, lost: true, activity: 'walk', ledOn: true });
  const content = await widget.get(context, { settings });
  assert.deepEqual(validateWidgetContent(content), []);
  const buttons = content.components.filter((c) => c.type === 'button');
  const lostButton = buttons.find((b) => b.action.key === WIDGET_ACTIONS.LOST_MODE);
  assert.equal(lostButton.action.params.lost, false);
  assert.ok(!lostButton.action.confirm, 'ending the lost mode needs no confirmation');
});

test('turning the lost mode on asks for a confirmation', async () => {
  const { context, settings } = setup();
  const content = await widget.get(context, { settings });
  const button = content.components.find((c) => c.action?.key === WIDGET_ACTIONS.LOST_MODE);
  assert.equal(button.action.confirm, true);
  assert.equal(button.action.params.lost, true);
});

test('the live tiles reference features the integration publishes', async () => {
  const { context, gladys, settings } = setup();
  await context.tracker.refresh(gladys, config);
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, context.tracker.pets).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await widget.get(context, { settings })).components.filter(
    (c) => c.device_feature,
  );
  assert.ok(tiles.length > 0, 'at least one device-bound tile');
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('without a chosen collar the widget shows a valid empty state', async () => {
  const { context } = setup();
  const content = await widget.get(context, { settings: {} });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.length, 1);
});

test('the lost mode button runs the command and answers a toast', async () => {
  const { client, context, settings } = setup();
  const toast = await widget.action(context, {
    actionKey: WIDGET_ACTIONS.LOST_MODE,
    params: { device: settings.collar, lost: true },
  });
  assert.ok(toast.en);
  assert.deepEqual(client.calls.at(-1), ['setLostMode', 'MOD1', true]);
});

test('the light button runs the command', async () => {
  const { client, context, settings } = setup();
  await widget.action(context, {
    actionKey: WIDGET_ACTIONS.LIGHT,
    params: { device: settings.collar, on: true },
  });
  assert.deepEqual(client.calls.at(-1), ['setLed', 'MOD1', true]);
});

test('an unknown widget action is refused', async () => {
  const { context } = setup();
  await assert.rejects(widget.action(context, { actionKey: 'nope', params: {} }), /Unknown/);
});
