# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-06

### Added

- TryFi integration: one Gladys device per dog collar of the TryFi account (cloud, email and password), with battery, charging, GPS position (latitude and longitude), place, walk state, steps, distance and sleep of the day.
- Lost mode and collar light, controllable from Gladys (devices, scenes, dashboard).
- Scene triggers: lost mode changed, activity changed (walk or rest), battery low (configurable threshold).
- Scene actions: set the lost mode, set the collar light, refresh the collars.
- Dashboard widget showing one dog (battery, steps, activity, place, connection) with lost mode and light buttons.
- "Test the connection" button in the Configuration screen.
- Manifest texts, action messages and widget texts in English, French, German and Spanish.

### Changed

- The integration only uses the cloud transport (TryFi has no local API).
- `@gladysassistant/integration-sdk` checked against its latest version (0.16.1).

### Removed

- The demonstration devices, the Open-Meteo weather example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-tryfi/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-tryfi/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-tryfi/releases/tag/v1.1.0
