// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// Each action declared in the manifest `scene_actions` field is handled here,
// keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`. Handlers receive the RESOLVED fields and
// return the declared `outputs` (scalars only). Throwing fails THIS action
// only: the scene logs it and continues.
//
// The scene TRIGGERS (lost mode, activity, low battery) are fired by the
// tracker (src/tracker.js), when a read of the cloud shows a transition.
// -----------------------------------------------------------------------------

import { FEATURE } from './devices/collar.js';

export const SCENE_ACTIONS = {
  // Turn the lost mode of a collar on or off: in lost mode the collar reports
  // its position much more often, and the TryFi app warns the family.
  async set_lost_mode({ tracker, gladys, config }, fields) {
    const lost = fields.mode === 'lost';
    const pet = await tracker.command(gladys, config, fields.device, FEATURE.LOST_MODE, lost);
    return { lost: pet.lost };
  },

  // Turn the light of the collar on or off, to find the dog in the dark.
  async set_light({ tracker, gladys, config }, fields) {
    const on = fields.state === 'on';
    const pet = await tracker.command(gladys, config, fields.device, FEATURE.LED, on);
    return { light_on: pet.ledOn };
  },

  // Read the TryFi cloud now instead of waiting for the next poll.
  async refresh_collars({ tracker, gladys, config }) {
    const pets = await tracker.refresh(gladys, config);
    return { collars: pets.length };
  },
};
