// Texts shown by the code (action messages, widget content) in the four
// languages of the integration. The SDK picks the one of the user.
export const msg = (en, fr, de, es) => ({ en, fr, de, es });

export const MESSAGES = {
  noCredentials: msg(
    'Enter your TryFi email and password first.',
    "Saisissez d'abord l'e-mail et le mot de passe TryFi.",
    'Geben Sie zuerst E-Mail und Passwort von TryFi ein.',
    'Introduzca primero el correo y la contraseña de TryFi.',
  ),
  loginOk: msg(
    'Connected to TryFi.',
    'Connecté à TryFi.',
    'Mit TryFi verbunden.',
    'Conectado a TryFi.',
  ),
  loginFailed: msg(
    'TryFi refused the connection: check the email and password.',
    "TryFi a refusé la connexion : vérifiez l'e-mail et le mot de passe.",
    'TryFi hat die Verbindung abgelehnt: Prüfen Sie E-Mail und Passwort.',
    'TryFi rechazó la conexión: compruebe el correo y la contraseña.',
  ),
  unreachable: msg(
    'TryFi is unreachable, try again later.',
    'TryFi est injoignable, réessayez plus tard.',
    'TryFi ist nicht erreichbar, versuchen Sie es später erneut.',
    'TryFi no responde, inténtelo más tarde.',
  ),
  initFailed: msg(
    'Could not read the TryFi account, check the integration logs.',
    'Lecture du compte TryFi impossible, consultez les logs de l’intégration.',
    'Das TryFi-Konto konnte nicht gelesen werden, prüfen Sie die Logs.',
    'No se pudo leer la cuenta TryFi, consulte los registros.',
  ),
};

/** The message that tells the user what went wrong with a TryFi call. */
export function failureMessage(err) {
  if (err?.code === 'auth') {
    return MESSAGES.loginFailed;
  }
  if (err?.code === 'network') {
    return MESSAGES.unreachable;
  }
  return MESSAGES.initFailed;
}
