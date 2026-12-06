// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the TryFi tracker (src/tracker.js). It
// holds NO TryFi logic. It only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the collars found in the TryFi account.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { findPetByDevice } from './src/devices/index.js';
import { MESSAGES, failureMessage } from './src/i18n.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { createTracker } from './src/tracker.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const tracker = createTracker();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// What the scene action and widget handlers share. `config` is a getter: it is
// replaced on every configuration update.
const context = {
  tracker,
  gladys,
  get config() {
    return config;
  },
};

// Ids of the collars last published, to re-publish only when they change.
let publishedIds = '';
// Last connection status reported, to report only the changes.
let reportedStatus = null;

async function reportStatus(err) {
  const key = err ? `error:${err.code ?? err.message}` : 'ok';
  if (key === reportedStatus) {
    return;
  }
  reportedStatus = key;
  await (
    err ? gladys.setConnectionStatus(false, failureMessage(err)) : gladys.setConnectionStatus(true)
  ).catch(() => {});
}

// Publish the collars of the account (idempotent: upsert by external_id).
async function publishDevices({ force = false } = {}) {
  const ids = tracker.pets.map((pet) => pet.id).join(',');
  if (!force && ids === publishedIds) {
    return;
  }
  publishedIds = ids;
  await gladys.publishDiscoveredDevices(tracker.discoveredDevices(gladys));
}

// Read the cloud now, publish the devices and report the connection status.
async function syncAccount() {
  if (!tracker.ready) {
    await gladys.setConnectionStatus(false, MESSAGES.noCredentials).catch(() => {});
    reportedStatus = 'credentials';
    return;
  }
  try {
    await tracker.refresh(gladys, config);
    await publishDevices();
    await reportStatus();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('TryFi read failed', err.message);
    await reportStatus(err);
    throw err;
  }
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the TryFi account');
  await syncAccount();
  await publishDevices({ force: true });
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const pet = findPetByDevice(gladys, await tracker.ensurePets(gladys, config), device);
  if (!pet) {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`No TryFi collar for ${device.external_id}`);
  }
  // The feature key is the last segment of the feature external id.
  const key = feature.external_id.split(':').pop();
  await tracker.command(gladys, config, device.external_id, key, value);
});

// --- Polling: Gladys asks to refresh a device --------------------------------
// One read of the cloud feeds every collar: the tracker applies the refresh
// interval of the config and skips the polls in between.
gladys.onPoll(async () => {
  if (!tracker.ready) {
    return;
  }
  try {
    if (await tracker.refreshIfDue(gladys, config)) {
      await publishDevices();
      await reportStatus();
      refreshWidgets(gladys);
    }
  } catch (err) {
    logger.error('onPoll: TryFi read failed', err.message);
    await reportStatus(err);
    throw err;
  }
});

// --- Manifest action: button in the Configuration screen ---------------------
gladys.onAction('test_connection', async () => {
  if (!tracker.ready) {
    return MESSAGES.noCredentials;
  }
  try {
    await tracker.testLogin();
    return MESSAGES.loginOk;
  } catch (err) {
    logger.error('test_connection failed', err.message);
    return failureMessage(err);
  }
});

// --- Scene actions: operations a scene author placed in a scene -------------
// The scene TRIGGERS need no handler: the tracker fires them with
// publishSceneEvent when a read of the cloud shows a transition.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(context, fields));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(context, request));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(context, { actionKey, params, settings }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  tracker.configure(config);
  reportedStatus = null;
  await syncAccount().catch(() => {});
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    // Fetch the config filled in by the user, then read the account.
    config = normalizeConfig(await gladys.getConfig());
    tracker.configure(config);
    await syncAccount();
  } catch (err) {
    // syncAccount already reported a TryFi failure; this one is the rest.
    logger.error('Post-connection initialization failed', err.message);
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the TryFi integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
