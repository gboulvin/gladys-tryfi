// Shared test doubles. Nothing here touches the network.

export const PET = {
  id: 'pet-1',
  name: 'Rex',
  moduleId: 'MOD1',
  battery: 80,
  charging: false,
  lost: false,
  ledOn: false,
  ledColor: 'BLUE',
  connectionType: 'ConnectedToCellular',
  signal: 70,
  activity: 'rest',
  latitude: 48.85,
  longitude: 2.35,
  place: 'Home',
  area: 'Paris',
  steps: 4200,
  stepGoal: 8000,
  distance: 3100.5,
  sleepSeconds: 28800,
  napSeconds: 600,
};

/** A TryFi client double: serves `pets`, records the commands. */
export function createFakeClient(pets = [PET]) {
  const client = {
    pets,
    calls: [],
    async getPets() {
      client.calls.push(['getPets']);
      return client.pets.map((pet) => ({ ...pet }));
    },
    async setLostMode(moduleId, lost) {
      client.calls.push(['setLostMode', moduleId, lost]);
      return { lost };
    },
    async setLed(moduleId, on) {
      client.calls.push(['setLed', moduleId, on]);
      return { ledOn: on };
    },
    async testLogin() {
      client.calls.push(['testLogin']);
    },
  };
  return client;
}

export const CREDENTIALS = { email: 'me@example.com', password: 'secret', poll_frequency: 120 };

/** A `fetch` double answering from a list of `[matcher, response]` rules. */
export function createFakeFetch(rules) {
  const requests = [];
  async function fakeFetch(url, init = {}) {
    requests.push({ url, ...init });
    for (const [matches, reply] of rules) {
      if (matches(url, init)) {
        const { status = 200, body = {}, cookies = [] } = reply;
        return {
          ok: status >= 200 && status < 300,
          status,
          headers: { getSetCookie: () => cookies },
          json: async () => body,
        };
      }
    }
    throw new Error(`unexpected request ${url}`);
  }
  fakeFetch.requests = requests;
  return fakeFetch;
}
