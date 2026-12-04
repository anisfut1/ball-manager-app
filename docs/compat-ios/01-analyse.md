# Compatibilité avec les iPhone moins récents : analyse (phase 1)

Date : 2026-12-05. Base : `7dcfb20` (« Version 1.0.1 (#43) »), branche `feat/ios-anciens-iphones`. Aucun code modifié.

## En bref

- La version iOS minimale est **16.4** (iPhone 8, iPhone X et modèles suivants).
- C'est **déjà le plancher** d'Expo SDK 57. Sans changer de SDK, on ne peut pas descendre.
- Descendre à **15.1** (iPhone 6s, 7, SE 1re génération) impose de revenir à Expo SDK 55.
- **Recommandation : option C** (garder 16.4, la verrouiller, corriger l'affichage et le confort sur les petits écrans).
- **Un point urgent, hors périmètre :** l'app n'adopte pas le cycle de vie « scène » d'UIKit. Compilée avec le SDK iOS 27, elle ne se lancerait pas correctement sur iOS 27 (voir § 7).

## 1. Inventaire de la stack

### 1.1 Versions

| Élément | Version | Où |
|---|---|---|
| Expo | `~57.0.27` (installé : 57.0.27) | `package.json:8` |
| React Native | `0.86.3` | `package.json:28` |
| React | `19.2.3` | `package.json:26` |
| Hermes | `hermes-compiler` 250829098.0.17, moteur `hermes` | `node_modules/hermes-compiler`, `Podfile.properties.json` généré |

### 1.2 Configuration

| Sujet | Constat | Où |
|---|---|---|
| Plugins | `expo-router`, `expo-secure-store` (sans Face ID), `expo-notifications`, `expo-splash-screen` | `app.config.ts:66-80` |
| `ios.*` | Bundle ID, Team ID, `supportsTablet: false`, domaines associés, manifeste de confidentialité, `infoPlist` | `app.config.ts:32-53` |
| `ios.deploymentTarget` | **absent** | `app.config.ts:32-53` |
| `expo-build-properties` | **absent** (ni dépendance, ni plugin) | `package.json`, `app.config.ts` |
| Profils EAS | `development`, `preview`, `production` | `eas.json:6-33` |
| Image EAS / Xcode | **non fixée** (aucune clé `image`) | `eas.json` |
| Dossier `ios/` | non versionné et ignoré : prebuild (CNG) | `.gitignore:42` |

Le dépôt local contient un `ios/` généré le 19 octobre. Il est périmé (`CFBundleShortVersionString` 1.0.0) et ne fait pas foi. Les valeurs ci-dessous viennent d'un **prebuild neuf** fait dans un dossier temporaire :

| Réglage natif généré | Valeur |
|---|---|
| `platform :ios` (Podfile, ligne 25) | `podfile_properties['ios.deploymentTarget'] \|\| '16.4'`, propriété non définie |
| `IPHONEOS_DEPLOYMENT_TARGET` (`.pbxproj`) | `16.4` |
| `TARGETED_DEVICE_FAMILY` | `1` (iPhone) |
| `UIRequiredDeviceCapabilities` | `arm64` |

### 1.3 Dépendances avec du code natif iOS

Liste issue de l'autolinking (`expo-modules-autolinking`), avec le minimum déclaré par chaque `podspec`.

| Paquet | iOS min | Source (sous `node_modules/`) |
|---|---|---|
| `expo` | 16.4 | `expo/Expo.podspec:38` |
| `expo-modules-core` | 16.4 | `expo-modules-core/ExpoModulesCore.podspec:53` |
| `expo-modules-jsi` | 16.4 | `expo-modules-jsi/apple/ExpoModulesJSI.podspec:13` |
| `expo-application`, `expo-asset`, `expo-constants`, `expo-crypto`, `expo-device`, `expo-file-system`, `expo-font`, `expo-haptics`, `expo-keep-awake`, `expo-linking`, `expo-manifests`, `expo-secure-store`, `expo-splash-screen`, `expo-system-ui`, `expo-web-browser`, `expo-notifications`, `expo-updates-interface`, `expo-json-utils` | 16.4 | leur `podspec` (`ios/*.podspec`) |
| `expo-image` | 16.4 | `expo-image/ios/ExpoImage.podspec:22` |
| `expo-router` | 16.4 | `expo-router/ios/ExpoRouter.podspec:21` |
| `@expo/ui`, `expo-glass-effect`, `expo-symbols` (tirés par `expo-router`) | 16.4 | leur `podspec` |
| `@expo/log-box`, `@expo/dom-webview` | 16.4 | leur `podspec` |
| `expo-dev-client`, `expo-dev-launcher`, `expo-dev-menu`, `expo-dev-menu-interface` | 16.4 | leur `podspec` |
| `react-native` (pods React) | 15.1 | `react-native/scripts/cocoapods/helpers.rb:83-85` |
| `hermes-engine` | 15.1 | `react-native/sdks/hermes-engine/hermes-engine.podspec:53` |
| `react-native-screens` | 15.1 | `react-native-screens/RNScreens.podspec:13` |
| `react-native-reanimated` | 13.4 | `react-native-reanimated/RNReanimated.podspec:12` |
| `react-native-worklets` | 13.4 | `react-native-worklets/RNWorklets.podspec:8` |
| `react-native-safe-area-context` | 12.4 | `.../react-native-safe-area-context.podspec:15` |
| `react-native-gesture-handler` | 11.0 | `react-native-gesture-handler/RNGestureHandler.podspec:23` |
| `@react-native-masked-view/masked-view` (transitive) | 9.0 | `.../RNCMaskedView.podspec:13` |

## 2. Version iOS minimale actuelle

**16.4.** Chaîne de décision :

1. `app.config.ts` ne définit pas `ios.deploymentTarget`.
2. Le prebuild n'écrit donc rien dans `Podfile.properties.json`.
3. Le `Podfile` du modèle Expo SDK 57 applique sa valeur par défaut, `16.4`.
4. Le projet Xcode généré porte `IPHONEOS_DEPLOYMENT_TARGET = 16.4`.

L'historique Git n'a connu qu'une version d'Expo (`~57.0.27`, depuis `d62306a`). Toute version publiée construite depuis ce dépôt est donc en 16.4.

**Non vérifié :** le binaire publié lui-même. Pour le confirmer, regarder la rubrique « Compatibilité » de la fiche App Store (elle doit indiquer iOS 16.4 ou version ultérieure).

## 3. Plancher technique

| Élément | iOS min | Source officielle |
|---|---|---|
| Expo SDK 57 | **16.4** (Xcode 26.4+) | [Référence SDK 57](https://docs.expo.dev/versions/v57.0.0/) |
| Montée de 15.1 à 16.4 | arrivée avec SDK 56 | [Notes SDK 56](https://expo.dev/changelog/sdk-56) |
| React Native 0.86.3 | 15.1 | [README 0.86.3](https://raw.githubusercontent.com/facebook/react-native/v0.86.3/README.md) |
| React 19.2.3 | aucun plancher propre (bibliothèque JavaScript) | sans objet |
| Dépendances natives | de 9.0 à 16.4 | `podspec`, § 1.3 |
| Xcode 26.4.1 à 27 | cible possible à partir d'iOS 15 | [Xcode, tableau de compatibilité](https://developer.apple.com/support/xcode/) |
| Envoi sur App Store Connect | cible iOS 13 ou plus ; Xcode 26 ou plus | [Exigences à venir](https://developer.apple.com/news/upcoming-requirements/) |

**Plancher réel : 16.4**, fixé par Expo (`expo`, `expo-modules-core` et tous les modules `expo-*`). Les notes de SDK 56 disent que ce passage a retiré les iPhone 6s, 6s Plus, 7, 7 Plus et SE (1re génération).

## 4. Usage d'API récentes dans le code de l'app

Aucun usage d'API exigeant plus que iOS 16.4 n'a été trouvé dans `src/`.

| Recherche | Résultat |
|---|---|
| Contrôles de version (`Platform.Version`, `Platform.constants`, `@available`) | aucun |
| `Platform.OS` | `push/apns-environment.ts:18`, `push/registration.ts:20,50`, `components/ui/Sheet.tsx:23`, `api/queryClient.ts:26` |
| API JavaScript récentes (`toSorted`, `Object.groupBy`, `Promise.withResolvers`, `AbortSignal.timeout`, etc.) | aucune |
| `Intl` avec fuseau horaire | utilisé largement (`lib/dates.ts`, `lib/weekend.ts`…) ; à vérifier sur un appareil en 16.x |

| Matériel supposé | Constat |
|---|---|
| Face ID / Touch ID | non utilisés (`app.config.ts:69`, aucun `requireAuthentication` dans `auth/secure-storage.ts:16`) |
| Appareil photo, photos, localisation | non utilisés (aucune permission correspondante dans l'`Info.plist` généré) |
| Notifications | facultatives, iOS uniquement (`push/registration.ts`) |
| Retour haptique | erreurs ignorées (`components/motion/PressableScale.tsx:20`) |

Les bibliothèques natives contiennent des gardes `#available(iOS …)` pour les API récentes. Aucun repli n'est à écrire côté app.

## 5. Risques sur les petits écrans et les appareils peu puissants

Ces risques viennent de la **lecture du code et de calculs de largeur**. Rien n'a été observé sur simulateur ni sur appareil, et aucune performance n'a été mesurée.

### 5.1 Quelles largeurs viser

Apple donne [320 × 568 pt pour l'iPhone SE (1re génération), 375 × 667 pt pour les iPhone 6s, 7 et 8](https://developer.apple.com/library/archive/documentation/DeviceInformation/Reference/iOSDeviceCompatibility/Displays/Displays.html). Le SE 1re génération ne peut pas installer l'app (iOS 15 au maximum).

**Non vérifié :** le réglage [Zoom d'affichage](https://support.apple.com/guide/iphone/iphd6804774e/ios) ramènerait certains iPhone couverts à 320 pt de large. Je n'ai pas trouvé de source Apple donnant cette valeur. La cible de 320 pt reste prudente ; à confirmer sur un appareil.

### 5.2 Largeurs et hauteurs fixes

| Risque | Où | Calcul ou effet attendu |
|---|---|---|
| Barre du bas à 6 onglets | `app/(app)/(tabs)/_layout.tsx:36-44` | environ 53 pt par onglet à 320 pt, 62 pt à 375 pt : « Dérogations » probablement tronqué |
| Tableau de classement | `features/results/StandingsTable.tsx:84-87` | colonnes fixes : environ 34 pt pour le nom d'équipe à 320 pt, 89 pt à 375 pt |
| Podium des tables de marque | `app/(app)/c/[clubSlug]/tables/classement.tsx:73,85,141` | médaillon de 106 pt dans une colonne d'environ 90 pt à 320 pt : débordement |
| Pastille à hauteur fixe (24 pt) | `features/derogations/parts.tsx:129` | texte rogné avec le texte agrandi |
| Pastilles de filtre à hauteur fixe (36 pt) | `features/matches/MatchesView.tsx:192`, `app/(app)/(tabs)/resultats.tsx:141` | idem ; sous la zone tactile de 44 pt |
| Jours (72 pt) et horaires (44 pt) fixes | `features/derogations/SlotPicker.tsx:346,371` | texte à l'étroit avec le texte agrandi |
| Grille horaire en positions absolues (48 pt par créneau) | `features/derogations/SlotPicker.tsx:26,200` | contenu rogné avec le texte agrandi |
| Colonnes de largeur fixe | `admin/integrations.tsx:334` (110), `admin/reservation-salle.tsx:140` (56), `tables/index.tsx:231` (64), sous `app/(app)/c/[clubSlug]/` | retours à la ligne avec le texte agrandi |
| Libellés sur une seule ligne | `components/ui/Button.tsx:45`, `components/ui/SegmentedControl.tsx:13`, `components/ui/Badge.tsx:19` | libellés longs tronqués à 320 pt |

Les grands halos décoratifs (320 à 360 pt, `tables/classement.tsx:138`, `joueurs/[licencieId].tsx:248`) sont en position absolue : pas de risque de mise en page identifié.

### 5.3 Zones sûres

Gérées de façon centralisée : `components/ui/Screen.tsx:19`, `components/ui/Sheet.tsx:10,32`, `navigation/RefusedClubNotices.tsx:21`, `app/bienvenue.tsx:56`. Pas de valeur propre à un modèle. À contrôler visuellement sur un écran à bouton home.

### 5.4 Clavier sur écran court

Seules les feuilles modales évitent le clavier (`components/ui/Sheet.tsx:23`). `Screen` ne le fait pas (`components/ui/Screen.tsx:21-28`). Sur 667 pt de haut, un champ peut être masqué : message de dérogation (`derogations/[requestId].tsx:223`), nouvelle demande (`derogations/nouvelle.tsx:105,203`), convocation (`matchs/[matchId]/convocation.tsx:125-138`).

### 5.5 Texte agrandi (Dynamic Type)

Bien traité à la base : texte système, plafonné à 1,6 (`design/typography.ts:23`, `components/ui/AppText.tsx:24-26`), plafond repris sur les 4 champs de saisie. Les problèmes viennent des tailles fixes du § 5.2.

### 5.6 Listes, images, animations, mémoire

| Sujet | Constat |
|---|---|
| Listes | **aucune** `FlatList` ni `SectionList` : tout est rendu d'un bloc dans un `ScrollView` |
| Matchs de la saison | `features/matches/MatchesView.tsx:94,133-146` ; jusqu'à 5 000 matchs chargés (`api/endpoints/clubSpace.ts:26-45`). La vue par défaut (une journée) est légère, « À venir » et « Passés » peuvent être lourdes |
| Classement des tables | `app/(app)/c/[clubSlug]/tables/classement.tsx:60` : une ligne avec photo par licencié classé |
| Dérogations | jusqu'à 200 demandes (`api/endpoints/derogations.ts:29`) ; liste officielle sans limite (`features/derogations/Official.tsx:322`) |
| Images | `expo-image`, réduction à la taille d'affichage activée par défaut. Taille des photos servies : non vérifiée |
| Animations | pilote natif ; « réduire les animations » respecté par `Enter`, `CountUp`, `Countdown`. Pas de point coûteux évident |
| Cache | données conservées 30 minutes en mémoire (`api/queryClient.ts:15`) |

## 6. Matrice de compatibilité et options

Sources Apple des modèles : [appareils compatibles iOS 16](https://support.apple.com/en-us/HT213411) et [mises à jour de sécurité](https://support.apple.com/en-us/100100) (dernières versions : iOS 15.8.8 pour les iPhone 6s, 7 et SE 1 ; iOS 16.7.16 pour les iPhone 8 et X).

| Cible | iPhone couverts | À changer | Risque | Effort |
|---|---|---|---|---|
| **16.4 (actuelle)** | iPhone 8, 8 Plus, X, XR, XS, SE (2e et 3e gén.), 11 et suivants | rien | nul | aucun |
| 16.0 | mêmes modèles (seuls des appareils non mis à jour en plus) | revenir à SDK 55 | élevé | L |
| 15.1 | ajoute iPhone 6s, 6s Plus, 7, 7 Plus, SE (1re gén.) | revenir à SDK 55 | élevé | L |
| sous 15.1 | aucun modèle de plus à viser | impossible : React Native 0.86 exige 15.1, Xcode exige 15 | sans objet | sans objet |

Un iPhone 8 ou X resté sur une version antérieure à 16.4 peut se mettre à jour (jusqu'à 16.7.16).

### Option A : abaisser la cible au plancher de la stack actuelle

**Sans objet : la cible est déjà au plancher.** Forcer 15.1 avec SDK 57 se heurterait aux `podspec` en 16.4. Seul geste utile : écrire `16.4` explicitement (repris dans l'option C).

### Option B : revenir à Expo SDK 55 (iOS 15.1)

- **Gain :** iPhone 6s, 6s Plus, 7, 7 Plus, SE (1re génération).
- **Coût :** rétrogradation de deux versions majeures ([SDK 55 : iOS 15.1+, Xcode 26.2+](https://docs.expo.dev/versions/v57.0.0/)) : Expo, React Native et tous les modules natifs ; code et tests à réadapter ; non-régression complète iOS et Android.
- **Maintenance :** on repart sur une version qu'il faudra remonter, et la remontée supprimera de nouveau ces modèles.
- **Sécurité :** la CI note des avis hauts dont le correctif demande déjà de **monter** le SDK (`.github/workflows/ci.yml`, étape d'audit). Descendre va à l'opposé.
- **App Store :** SDK 55 se compile avec Xcode 26 aujourd'hui. **Non vérifié :** sa compatibilité avec Xcode 27 et le cycle de vie « scène », nécessaire si l'exigence du § 7 se confirme.

### Option C : garder 16.4 et corriger

| Lot | Contenu | Effort |
|---|---|---|
| C1 | Fixer `ios.deploymentTarget: "16.4"` dans `app.config.ts` ([propriété native](https://docs.expo.dev/versions/v57.0.0/config/app/), aucun paquet) avec un test sentinelle | S |
| C2 | Mise en page à 320 et 375 pt et texte agrandi (§ 5.2) | M |
| C3 | Champs masqués par le clavier (§ 5.4) | S à M |
| C4 | Virtualiser les longues listes (`FlatList` / `SectionList`, incluses dans React Native) (§ 5.6) | M |

### Recommandation

**Option C**, dans l'ordre C1, C2, C3, C4.

- L'option B coûte cher pour cinq modèles bloqués à iOS 15, et ce gain serait temporaire.
- Les défauts d'affichage touchent des appareils **déjà couverts** : les corriger sert tout de suite.
- C4 mérite d'abord une mesure sur un appareil ancien : le gain n'est pas démontré.

Je ne reconsidérerais B que si une part importante du club utilise un iPhone 6s ou 7.

### Ce que Rida peut regarder pour trancher

**Dans App Store Connect**, partie analytique de l'app :

1. Métrique « Appareils actifs au cours des 30 derniers jours » ou « Sessions ».
2. Filtre **Platform Version** : répartition des versions d'iOS. Une part visible en 16.x signale des iPhone 8 et X, ou des appareils non mis à jour.
3. Filtre **Device** : il distingue iPhone, iPad, etc., **pas les modèles d'iPhone**.

Limites ([filtres](https://developer.apple.com/help/app-store-connect-analytics/reference/filters-and-dimensions), [usage](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage)) : seuls les utilisateurs ayant accepté le partage sont comptés, et les petits volumes peuvent être masqués. Surtout, **ces chiffres ignorent les personnes qui n'ont pas pu installer l'app**. Pour l'option B, la donnée utile est donc à demander au club : combien de licenciés ou de parents ont un iPhone 6s, 7 ou SE 1 ?

## 7. Points hors périmètre à traiter

### 7.1 Cycle de vie « scène » et iOS 27 (urgent)

- Les [notes Expo SDK 57](https://expo.dev/changelog/sdk-57) indiquent qu'une app compilée avec le SDK iOS 27 doit adopter le cycle de vie « scène », sinon elle ne se lance pas correctement sur iOS 27. La [note technique Apple TN3187](https://developer.apple.com/documentation/technotes/tn3187-migrating-to-the-uikit-scene-based-life-cycle) annonce la même obligation.
- Le projet généré ne déclare pas de scène. L'activer passe par `ios.enableSceneSupport` d'`expo-build-properties`, donc **un nouveau paquet**, à valider.
- Cette machine a **Xcode 27.2** : un build local publié ou testé sur iOS 27 serait concerné.
- `eas.json` ne fixe pas l'image. La [documentation EAS](https://docs.expo.dev/build-reference/infrastructure/) associe SDK 57 à Xcode 26.6. **Non vérifié :** l'image réellement choisie pour la 1.0.1.
- **Non vérifié sur une page Apple :** l'obligation d'envoyer avec le SDK iOS 27 à partir d'avril 2027, rapportée par des sources tierces ([exemple](https://pull.house/blog/april-2027-ios-27-sdk-requirement/)).

### 7.2 Conséquences pour les tests

- Xcode 27 ne propose [que des simulateurs iOS 17 ou plus](https://developer.apple.com/support/xcode/). Pour tester iOS 16.4, il faut **Xcode 26 installé à côté**, ou un iPhone 8 / X réel via TestFlight.
- Simulateurs installés ici : 18.2, 26.2, 26.5, 27.0. Aucun en 16.x.

### 7.3 État de l'environnement

- `node_modules` n'est pas aligné sur `package-lock.json` (par exemple Jest 29.7.0 installé, 30.5.2 verrouillé). Les paquets Expo et React Native concordent. Lancer `npm ci` avant la phase 3.
- Le dépôt **a une CI** (`.github/workflows/ci.yml` : lint, typecheck, tests, audit, gitleaks), contrairement à l'hypothèse de départ. Elle ne fait aucun build iOS.

## 8. Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| `npm run lint -- --max-warnings 0` | réussi |
| `npx tsc --noEmit` | réussi |
| `npm test` | 43 suites, 269 tests réussis, avec des messages console existants (`expo-notifications`, `act(...)`) ; exécuté avec Jest 29.7.0 (§ 7.3) |
| Prebuild iOS neuf, dossier temporaire, `--no-install` | réussi |
| `npx expo-doctor` | **non exécuté** : paquet absent, `npx` aurait dû le télécharger |
| `pod install`, build de release, simulateur | **non exécutés** (phase 1) |
