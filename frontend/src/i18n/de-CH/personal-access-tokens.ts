export const personalAccessTokens = {
  title: 'Persönlicher Zugangs-Token | Persönliche Zugangs-Token',
  searchPlaceholder: 'Nach Namen suchen',
  fields: {
    expires: 'Gültig bis',
    lastVerify: 'Zuletzt benutzt',
    token: 'Token',
  },
  expiresHint: 'Token läuft nicht ab, wenn leer.',
  visibility: {
    own: 'Nur du siehst deine Token.',
    others:
      'Du kannst keine Token anderer User sehen. Tokens sind nur für ihre Besitzer:in sichtbar.',
  },
  tokenHidden:
    'Das vollständige Token wird nur bei der Erstellung angezeigt. Falls du das Token nicht mehr hast, lösche dieses und erstelle ein neues.',
  deleteAll: {
    button: 'Alle Zugangs-Token löschen',
    confirmation:
      'Alle persönlichen Zugangs-Token von {email} löschen? Alle Skripte und Tools, die ein Zugangs-Token verwenden, verlieren sofort den Zugriff. Das kann nicht rückgängig gemacht werden.',
    success: 'Alle Zugangs-Token gelöscht.',
  },
  created: {
    title: 'Persönliches Zugangs-Token erstellt',
    message:
      'Kopiere dein persönliches Zugangs-Token jetzt. Du wirst es später nicht mehr sehen können!',
    tokenCopied: 'Persönliches Zugangs-Token in die Zwischenablage kopiert.',
    tokenCopyFailed: 'Fehler beim Kopieren des persönlichen Zugangs-Tokens.',
    validUntilDate: 'Gültig bis gelöscht, höchstens aber bis {date}',
    validUntilDeleted: 'Gültig bis gelöscht',
  },
};
