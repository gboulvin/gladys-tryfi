// -----------------------------------------------------------------------------
// Tracker: the state shared by every surface of the integration.
//
// One TryFi session serves all the collars of the account, so a single read
// feeds them all: Gladys polls each device once a minute, the tracker turns
// that into at most one cloud read per `poll_frequency`. Every read publishes
// the states and fires the scene triggers on the TRANSITIONS (lost mode,
// activity, low battery), never once per read.
//
// Commands (device command, scene action, widget button) update the states but
// fire no scene event: a scene bound to the event could otherwise loop back
// into the command that caused it.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createTryFiClient } from './tryfi.js';
import { collarExternalId, collarStates, FEATURE, DEVICE_TYPE } from './devices/collar.js';
import { buildDiscoveredDevices } from './devices/index.js';

const logger = createLogger({ name: 'tracker' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field. Keys
// are forever: scenes store them, so a published key is never renamed.
export const TRIGGERS = {
  LOST_MODE_CHANGED: 'lost_mode_changed',
  ACTIVITY_CHANGED: 'activity_changed',
  BATTERY_LOW: 'battery_low',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 120 s interval does not slip to 180 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

export function createTracker({ clientFactory = createTryFiClient } = {}) {
  let client = null;
  let credentials = '';
  let pets = [];
  let lastRead = null;
  // Last observed values per pet id, to detect the transitions.
  const previous = new Map();
  let inFlight = null;

  function configure(config) {
    const key = `${config.email}\n${config.password}`;
    if (key !== credentials) {
      credentials = key;
      client = config.email && config.password ? clientFactory(config) : null;
      pets = [];
      lastRead = null;
      previous.clear();
    }
  }

  function requireClient() {
    if (!client) {
      throw new Error('The TryFi email and password are not set.');
    }
    return client;
  }

  async function publishPet(gladys, pet) {
    const ids = gladys.externalIds(DEVICE_TYPE, pet.id);
    for (const [key, value] of collarStates(pet)) {
      await gladys.publishState(ids.feature(key), value);
    }
  }

  async function fireTransitions(gladys, pet, config, before) {
    // The first observation is a baseline, not a transition.
    if (!before) {
      return;
    }
    const device = collarExternalId(gladys, pet.id);
    const events = [];
    if (before.lost !== pet.lost) {
      events.push([
        TRIGGERS.LOST_MODE_CHANGED,
        { device, pet: pet.name, mode: pet.lost ? 'lost' : 'normal' },
      ]);
    }
    if (pet.activity && before.activity && before.activity !== pet.activity) {
      events.push([
        TRIGGERS.ACTIVITY_CHANGED,
        { device, pet: pet.name, activity: pet.activity, place: pet.place ?? pet.area ?? null },
      ]);
    }
    const threshold = config.low_battery_threshold;
    if (
      pet.battery !== null &&
      before.battery !== null &&
      before.battery >= threshold &&
      pet.battery < threshold
    ) {
      events.push([TRIGGERS.BATTERY_LOW, { device, pet: pet.name, battery: pet.battery }]);
    }
    for (const [key, data] of events) {
      await gladys.publishSceneEvent(key, data);
    }
  }

  const remember = (pet) =>
    previous.set(pet.id, { lost: pet.lost, activity: pet.activity, battery: pet.battery });

  async function read(gladys, config) {
    const fresh = await requireClient().getPets();
    for (const pet of fresh) {
      const before = previous.get(pet.id);
      await publishPet(gladys, pet);
      remember(pet);
      try {
        await fireTransitions(gladys, pet, config, before);
      } catch (err) {
        logger.error(`Scene event failed for ${pet.name}`, err);
      }
    }
    pets = fresh;
    lastRead = Date.now();
    return pets;
  }

  return {
    configure,

    get pets() {
      return pets;
    },

    /** True once the credentials are set. */
    get ready() {
      return client !== null;
    },

    /** Read the cloud now (concurrent callers share one read). */
    refresh(gladys, config) {
      inFlight ??= read(gladys, config).finally(() => {
        inFlight = null;
      });
      return inFlight;
    },

    /**
     * Read the cloud when the refresh interval of the config is over; resolves
     * `true` when it did. A failed read is retried at the next poll.
     */
    async refreshIfDue(gladys, config) {
      const due =
        lastRead === null ||
        Date.now() - lastRead >= config.poll_frequency * 1000 - POLL_TOLERANCE_MS;
      if (!due) {
        return false;
      }
      await this.refresh(gladys, config);
      return true;
    },

    /** The pets, read from the cloud when none was read yet. */
    async ensurePets(gladys, config) {
      return pets.length > 0 ? pets : this.refresh(gladys, config);
    },

    discoveredDevices(gladys) {
      return buildDiscoveredDevices(gladys, pets);
    },

    /** Find a pet by its device external_id (reads the cloud if needed). */
    async findPet(gladys, config, externalId) {
      const known = await this.ensurePets(gladys, config);
      return known.find((pet) => collarExternalId(gladys, pet.id) === externalId);
    },

    /**
     * Switch the lost mode or the LED of a collar and publish the result,
     * without any scene event (see the header).
     */
    async command(gladys, config, externalId, feature, value) {
      const pet = await this.findPet(gladys, config, externalId);
      if (!pet || !pet.moduleId) {
        throw new Error(`Unknown TryFi collar: ${externalId}`);
      }
      const api = requireClient();
      const wanted = Boolean(value);
      // The cloud accepted the change (it throws otherwise): the requested
      // value is the new state, whatever the answer carries.
      let updated;
      if (feature === FEATURE.LOST_MODE) {
        await api.setLostMode(pet.moduleId, wanted);
        updated = { ...pet, lost: wanted };
      } else {
        await api.setLed(pet.moduleId, wanted);
        updated = { ...pet, ledOn: wanted };
      }
      pets = pets.map((entry) => (entry.id === pet.id ? updated : entry));
      remember(updated);
      await publishPet(gladys, updated);
      return updated;
    },

    async testLogin() {
      await requireClient().testLogin();
    },
  };
}
