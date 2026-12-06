// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// The `collar` widget shows one dog (chosen in the widget settings): live
// device-bound tiles (battery, steps), computed rows (activity, place,
// connection) and the buttons of the lost mode and the collar light.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, collarExternalId } from './devices/collar.js';
import { msg } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const COLLAR_WIDGET = 'collar';

// Keys of the `button` actions the collar content declares.
export const WIDGET_ACTIONS = { LOST_MODE: 'lost_mode', LIGHT: 'light' };

const ACTIVITY = {
  walk: msg('On a walk', 'En balade', 'Beim Spaziergang', 'De paseo'),
  rest: msg('Resting', 'Au repos', 'Ruht', 'Descansando'),
};
const UNKNOWN = msg('Unknown', 'Inconnu', 'Unbekannt', 'Desconocido');
const CONNECTION = {
  ConnectedToCellular: msg('Cellular', 'Cellulaire', 'Mobilfunk', 'Celular'),
  ConnectedToBase: msg('Charging base', 'Base de charge', 'Ladestation', 'Base de carga'),
  ConnectedToUser: msg('Phone', 'Téléphone', 'Telefon', 'Teléfono'),
};

export const WIDGETS = {
  [COLLAR_WIDGET]: {
    async get({ tracker, gladys, config }, { settings }) {
      logger.debug(`onWidgetGet <- ${COLLAR_WIDGET}`);
      const externalId = settings?.collar;
      const pet = externalId ? await tracker.findPet(gladys, config, externalId) : undefined;
      if (!pet) {
        // An empty content is a valid empty state.
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: msg(
                'Pick a collar in the widget settings.',
                'Choisissez un collier dans les réglages du widget.',
                'Wählen Sie ein Halsband in den Widget-Einstellungen.',
                'Elija un collar en los ajustes del widget.',
              ),
            },
          ],
        };
      }
      const ids = gladys.externalIds('collar', pet.id);
      const place = pet.place ?? pet.area;
      return {
        // The device-bound tiles are live; the rows below follow the polls.
        ttl_seconds: 120,
        components: [
          { type: 'text', variant: 'heading', text: pet.name },
          {
            type: 'value',
            label: msg('Battery', 'Batterie', 'Akku', 'Batería'),
            icon: 'battery',
            device_feature: ids.feature(FEATURE.BATTERY),
          },
          {
            type: 'value',
            label: msg('Steps', 'Pas', 'Schritte', 'Pasos'),
            icon: 'activity',
            device_feature: ids.feature(FEATURE.STEPS),
          },
          {
            type: 'status',
            items: [
              {
                label: msg('Activity', 'Activité', 'Aktivität', 'Actividad'),
                icon: 'activity',
                value: ACTIVITY[pet.activity] ?? UNKNOWN,
                color: pet.activity === 'walk' ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: msg('Place', 'Lieu', 'Ort', 'Lugar'),
                icon: 'map-pin',
                value: place ?? UNKNOWN,
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: msg('Connection', 'Connexion', 'Verbindung', 'Conexión'),
                icon: 'wifi',
                value: CONNECTION[pet.connectionType] ?? UNKNOWN,
                color: WIDGET_COLORS.INFO,
              },
              {
                label: msg('Lost mode', 'Mode perdu', 'Verloren-Modus', 'Modo perdido'),
                icon: 'alert-triangle',
                value: pet.lost
                  ? msg('On', 'Activé', 'An', 'Activado')
                  : msg('Off', 'Désactivé', 'Aus', 'Desactivado'),
                color: pet.lost ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
              },
            ],
          },
          // `params` are declared HERE and sent back as-is: the handler never
          // receives user input (a dashboard can hang on a public wall).
          {
            type: 'button',
            label: pet.lost
              ? msg('End lost mode', 'Fin du mode perdu', 'Verloren-Modus aus', 'Fin modo perdido')
              : msg('Lost mode', 'Mode perdu', 'Verloren-Modus', 'Modo perdido'),
            icon: 'alert-triangle',
            style: pet.lost ? 'secondary' : 'danger',
            action: {
              key: WIDGET_ACTIONS.LOST_MODE,
              params: { device: collarExternalId(gladys, pet.id), lost: !pet.lost },
              confirm: !pet.lost,
            },
          },
          {
            type: 'button',
            label: pet.ledOn
              ? msg('Light off', 'Éteindre la lumière', 'Licht aus', 'Apagar luz')
              : msg('Light on', 'Allumer la lumière', 'Licht an', 'Encender luz'),
            icon: 'sun',
            style: 'secondary',
            action: {
              key: WIDGET_ACTIONS.LIGHT,
              params: { device: collarExternalId(gladys, pet.id), on: !pet.ledOn },
            },
          },
        ],
      };
    },

    // Resolve a toast: after a successful action the core drops the cached
    // content and every open dashboard refetches it.
    async action({ tracker, gladys, config }, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${COLLAR_WIDGET}.${actionKey}`);
      if (actionKey === WIDGET_ACTIONS.LOST_MODE) {
        await tracker.command(gladys, config, params.device, FEATURE.LOST_MODE, params.lost);
        return params.lost
          ? msg(
              'Lost mode on.',
              'Mode perdu activé.',
              'Verloren-Modus an.',
              'Modo perdido activado.',
            )
          : msg(
              'Lost mode off.',
              'Mode perdu désactivé.',
              'Verloren-Modus aus.',
              'Modo perdido desactivado.',
            );
      }
      if (actionKey === WIDGET_ACTIONS.LIGHT) {
        await tracker.command(gladys, config, params.device, FEATURE.LED, params.on);
        return params.on
          ? msg('Light on.', 'Lumière allumée.', 'Licht an.', 'Luz encendida.')
          : msg('Light off.', 'Lumière éteinte.', 'Licht aus.', 'Luz apagada.');
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of waiting
 * for the content TTL (after a read of the cloud, a config change, a reconnect).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
