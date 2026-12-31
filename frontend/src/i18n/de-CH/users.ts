export const users = {
  title: 'User | Users',
  searchPlaceholder: 'Nach E-Mail suchen',
  fields: {
    email: 'E-Mail',
    locale: 'Sprache',
    failedSigninAttempts: 'Fehlerhafte Anmeldeversuche',
    lastSignin: 'Letzte Anmeldung',
    lastSeen: 'Zuletzt gesehen',
    password: 'Passwort',
    newPassword: 'Neues Passwort',
  },
  validation: {
    invalidEmail: 'Ungültige E-Mail-Adresse',
    invalidPassword:
      'Mache das Passwort länger oder komplexer. (8 Zeichen wenn: Großbuchstaben+Kleinbuchstaben+Nummer+Sonderzeichen, 12 Zeichen wenn: Großbuchstaben+Kleinbuchstaben+Nummer, sonst 32 Zeichen)',
    emailNotUnique:
      'Es gibt bereits ein Konto mit dieser E-Mail-Adresse. Bitte nutze das bestehende Konto.',
  },
  deleteConfirmation: 'Benutzer wirklich löschen?',
  changePassword: 'Passwort ändern',
  changePasswordWarning: {
    logoutMe:
      'Mit der Änderung des Passworts wirst du sofort auf allen Geräten abgemeldet, einschliesslich diesem.',
    logoutOthers:
      'Mit der Änderung des Passworts wird dieser User sofort auf allen Geräten abgemeldet.',
    keepPatMe:
      'Deine persönlichen Zugangs-Token bleiben gültig. Falls andere eines davon kennen könnten, lösche es separat.',
    keepPatOthers:
      'Die persönlichen Zugangs-Token dieses Users bleiben gültig. Falls andere eines davon kennen könnten, muss der User es selbst löschen.',
  },
  changePasswordDeleteTokens: {
    label: 'Auch alle persönlichen Zugangs-Token löschen',
    hint: 'Wähle dies, falls eines der Token in falsche Hände gekommen sein könnte. Alle Skripte und Tools, die ein Token verwenden, verlieren sofort den Zugriff.',
  },
};
