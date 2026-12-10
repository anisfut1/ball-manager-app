# Notifications push

APNs (iOS) et FCM (Android) **directs** depuis `ball-manager-back` (voir `docs/IOS_PUSH.md` du web et `src/modules/push` du back). Ni OneSignal, ni Expo Push Service. Firebase ne sert qu'au transport Android.

## Côté app

- **Permission** : jamais au lancement à froid. La fenêtre système s'ouvre juste après la connexion (`syncPushOnSignIn`), une seule fois ; ensuite la carte « Recevez vos convocations et changements de match. » (accueil, puis Profil → Notifications) rattrape ceux qui ont dit non.
- **Jeton** : `Notifications.getDevicePushTokenAsync()` (jeton natif APNs ou FCM, pas `getExpoPushTokenAsync`), pour **chaque** club connecté : `PUT …/auth/session/push-token` (lien personnel) ou `PUT …/account/push-token` (compte), avec `platform`.
- **Environnement** (iOS seulement) : `Application.getIosPushNotificationServiceEnvironmentAsync()`, lu dans le profil de signature, jamais déduit de `__DEV__`/`NODE_ENV` (un jeton sandbox déclaré production ne recevrait rien). Simulateur ou inconnu : aucun enregistrement. Build Xcode Debug = `development`, TestFlight et App Store = `production`.
- **Renouvellement** : `addPushTokenListener` met à jour le serveur, sans boucle (clé `environnement:jeton` déjà envoyée ignorée).
- **Reconnexion** : après chaque connexion (compte ou lien personnel), le jeton est renvoyé si l'autorisation est accordée, sans relancer l'app ni redemander l'autorisation.
- **Routage** : le champ `path` du payload passe par le **même résolveur** que les Universal Links ; démarrage à froid via `getLastNotificationResponseAsync`.
- **Premier plan** : bannière + données rafraîchies en silence ; ni toast, ni navigation automatique.

## Android

- **Canal** : `vie-du-club` (« Vie du club », importance haute), créé avant la demande d'autorisation (Android 13 ne l'ouvre pas sans canal) et déclaré canal par défaut dans `app.config.ts`, avec l'icône blanche et la teinte d'accent.
- **Autorisation unique** : Android 13 permet de redemander après un refus, l'app ne le fait pas.
- **Drapeaux** (`expo-secure-store`) : `bm.push.asked` (la demande a été faite) et `bm.push.token-read` (le jeton a déjà été demandé à Firebase). Sans ce second drapeau, aucune déconnexion ne lit le jeton : cela enverrait un identifiant à Google sans autorisation.
- **Plugin** `plugins/withFirebaseAutoInitDisabled` : pas d'initialisation automatique de Firebase Messaging, collecte Analytics désactivée. Rien ne part vers Google avant la demande explicite du jeton.
- **Variable EAS** `GOOGLE_SERVICES_JSON` (type fichier) : `google-services.json`, jamais versionné. Un build Android sur EAS échoue si elle manque.

## Déconnexion

Immédiate sur le téléphone, même hors ligne. La révocation se fait en fond.

1. Le club est bloqué : ni l'écouteur ni un envoi en cours n'enregistrent plus rien pour lui.
2. La révocation est mémorisée dans le trousseau (`bm.revocations.v1`).
3. La session locale est effacée.
4. Le retrait du jeton est tenté, puis la session est fermée : `POST /v1/account/sign-out` (compte, cette session seulement) ou `DELETE …/auth/session` (lien personnel, qui retire aussi ses jetons).

Une entrée non confirmée est rejouée au lancement et à chaque retour au premier plan (`src/auth/revocations.ts`). 8 entrées et 30 jours au plus. Aucun jeton ni secret n'est journalisé.

| Réponse de `sign-out` | Entrée |
|---|---|
| `204` | supprimée |
| `400 INVALID_REFRESH_TOKEN` | supprimée |
| `400 BAD_REQUEST` | supprimée et journalisée (défaut de l'app) |
| `429`, `503`, hors ligne, délai de 45 s dépassé, autre `5xx`, `404` | gardée |

Pour un lien personnel : `204` ou `401` suppriment l'entrée, le reste la garde.

Le jeton de rafraîchissement d'une session quittée n'est plus jamais envoyé à `/v1/account/refresh` (`src/auth/account-refresh.ts`) ; un rafraîchissement déjà parti est attendu, et c'est son jeton qui est envoyé à `sign-out`.

## Entitlement

`expo-notifications` avec `mode: development` (variante development) ou `production` (preview, production) dans `app.config.ts`.

## État de validation

IMPLEMENTED + UNIT TESTED (chemin de notification, environnement APNs, clé d'enregistrement).

**Vérifié sur iPhone le 2026-10-13** : clé APNs (.p8 « Ball Manager Push », Sandbox & Production, Team Scoped) dans Vercel (`APNS_TEAM_ID`, `APNS_KEY_ID`, `APNS_PRIVATE_KEY`, projet club-manager-api, Production) ; build EAS interne (jeton `production`) ; « Envoyer une notification de test » (Profil → Notifications, `POST …/auth/session/push-test`, cet iPhone seulement) → reçue.

Pas encore observé : une notification déclenchée par un vrai événement (convocation, changement de match…) reçue par une famille, ni un build TestFlight.

Diagnostic du bouton de test : `not_configured` = variables APNs absentes du back ; `InvalidProviderToken` = Key ID et clé privée ne correspondent pas (ou Team ID faux) ; `BadDeviceToken` = jeton d'un autre environnement.

**Android** : réception vérifiée sur un vrai téléphone (lot 3a), ainsi que l'arrêt après une déconnexion avec réseau.

**Déconnexion hors ligne** : testée en simulation seulement. À vérifier sur un build preview Android puis sur TestFlight :

1. Mode avion, se déconnecter ; réactiver le réseau, ouvrir l'app puis la mettre en arrière-plan ; envoyer depuis l'administration une notification vers une fiche test que seul ce compte suit : rien n'arrive.
2. Se reconnecter sans relancer l'app, puis Profil → notification de test : elle arrive.
3. Avec réseau, se déconnecter puis renvoyer la même notification : rien n'arrive.
4. Avec deux clubs : se déconnecter de l'un, l'autre reçoit toujours.
