// -----------------------------------------------------------------------------
// Device registry.
//
// The integration has a single device type, the collar (src/devices/collar.js),
// instantiated once per dog of the TryFi account.
// -----------------------------------------------------------------------------

import { buildCollarDevice, collarExternalId } from './collar.js';

/**
 * Build the discovery payload for Gladys: one collar per pet.
 */
export function buildDiscoveredDevices(gladys, pets) {
  return pets.map((pet) => buildCollarDevice(gladys, pet));
}

/**
 * Find the pet that owns a device, from its external_id (routes onPoll and
 * onSetValue to the right collar).
 */
export function findPetByDevice(gladys, pets, device) {
  return pets.find((pet) => collarExternalId(gladys, pet.id) === device.external_id);
}
