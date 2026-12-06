# TryFi

TryFi GPS dog collars: location, battery, activity, lost mode

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **TryFi** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your TryFi account (the one of the mobile app). Click **Test the connection** to check them, then save.

- **Refresh interval**: how often the TryFi cloud is read (120 s by default, one minute minimum). Gladys polls once a minute and the integration skips the polls in between.
- **Low battery threshold**: the level (20 % by default) under which the _Battery low_ trigger fires.

The integration works through the TryFi cloud: TryFi offers no local API, so an Internet connection is required. Your password is stored by Gladys and only sent to TryFi.

## Devices

Run a **Discovery** scan: every dog with a collar shows up as a device named _Name (TryFi)_. Features: battery, charging, lost mode (switch), collar light (switch), latitude, longitude, on a walk, place, steps today, distance today (m) and sleep today (s). Latitude and longitude are separate features; use them in a scene or on a map. A value TryFi does not report (for instance charging on a V2 collar) is not published.

## Scenes and dashboards

**Triggers**: _Lost mode changed_, _Activity changed_ (walk or rest, with the place) and _Battery low_. They fire once per change, never once per read, and carry the dog name as a variable.

**Actions**: _Set the lost mode_, _Set the collar light_ and _Refresh the collars_. An action never fires a trigger, so a scene cannot loop on itself.

**Dashboard**: add the _Dog collar_ widget and pick the collar in its settings. It shows battery and steps live, the activity, place, connection and lost mode, and two buttons: lost mode (with a confirmation) and collar light.

## Limits

The position comes from the last report of the collar: it is refreshed every few minutes, much more often in lost mode. The integration is not affiliated with TryFi.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-tryfi/issues).
