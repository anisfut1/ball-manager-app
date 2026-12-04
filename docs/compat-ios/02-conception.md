# ADR : confort d'usage sur les iPhone moins récents

- **Statut :** option C validée par Rida le 2026-12-05. Le détail ci-dessous attend `GO phase 3`.
- **Base :** [analyse](01-analyse.md). User stories : [03-user-stories.md](03-user-stories.md).

## Contexte

- La version iOS minimale de l'app est 16.4, valeur par défaut d'Expo SDK 57 et plancher de cette version.
- Aucune API de l'app n'exige plus récent : aucun repli à écrire.
- La lecture du code relève des risques de mise en page, de clavier et de longues listes. **Aucun n'a été observé.**

## Décision

1. **La cible reste 16.4**, celle du SDK. Elle n'est ni modifiée ni écrite dans la configuration. La source de vérité unique est le SDK.
2. **Le périmètre de cette tâche est iOS 17 et plus.** Aucun code de repli, aucun contrôle de version, aucun correctif réservé à iOS 16.
3. **Observer d'abord, corriger ensuite.** Une US de correction ne démarre que si son défaut est reproduit et capturé. Sinon elle est abandonnée.
4. **Pas de changement d'Expo SDK, de React Native ni de paquet.**

## Conséquences

- **Gagné :** les défauts réellement constatés disparaissent, sur tous les iPhone concernés, avec un code sans branche par version ni par modèle.
- **Inchangé :** les appareils qui peuvent installer l'app (iOS 16.4 et plus). iOS 16 reste installable mais n'est ni testé ni corrigé.
- **Plus coûteux :** quelques règles de mise en page à respecter sur les nouveaux écrans (§ Règles).
- **À surveiller :** une future montée d'Expo SDK pourra relever la version minimale. Ce point sera traité à ce moment-là.

## Alternatives écartées

| Alternative | Pourquoi |
|---|---|
| A : abaisser la cible sans changer de SDK | sans objet, la cible est au plancher |
| B : revenir à Expo SDK 55 (iOS 15.1) | rétrogradation lourde et temporaire, pour des appareils bloqués à iOS 15 |
| C1 : écrire `16.4` dans la configuration avec un test sentinelle | retirée par Rida : la valeur par défaut du SDK suffit |
| Correctifs par modèle ou par version | complexité sans bénéfice dans le périmètre |

Conséquence du retrait de C1 : le « test de configuration » demandé dans le brief initial n'est pas créé.

## Conception

### Stratégie de repli des API

Sans objet (analyse, § 4).

### Règles de mise en page

| Règle | Contenu |
|---|---|
| R1 | Un conteneur de texte n'a pas de hauteur fixe : `minHeight` à la place de `height`. |
| R2 | Une colonne de texte de largeur fixe grandit avec la taille de texte, avec le même plafond que le texte (`MAX_FONT_SCALE`, 1,6). |
| R3 | Le libellé d'une action reste lisible en entier : retour à la ligne plutôt que « … ». |
| R4 | Aucun test de modèle ni de version d'iOS. La mise en page se déduit de la largeur disponible et de la taille de texte. |
| R5 | À taille de texte standard sur un écran de 390 pt et plus, le rendu ne change pas. |

Le plafond de 1,6 reste tel quel.

### Clavier

Solution envisagée : la propriété `automaticallyAdjustKeyboardInsets` du `ScrollView` de React Native, déclarée parmi les propriétés propres à iOS (`ScrollView.d.ts`, `ScrollViewPropsIOS`). `Screen` transmet déjà ses propriétés au `ScrollView` (`components/ui/Screen.tsx:21-25`) : le changement se limite aux écrans concernés. **Son effet n'est pas vérifié** ; il se contrôle à l'écran dans chaque US.

### Longues listes

`FlatList` ou `SectionList`, incluses dans React Native. L'écran passe en `Screen scroll={false}` et la liste reprend les marges, l'en-tête et le « tirer pour rafraîchir ».

### Android

Les composants corrigés sont partagés : une correction de mise en page s'applique aussi à Android. Le brief initial impose de s'arrêter si un changement touche Android.

**Décision attendue avec `GO phase 3` :**

- **Recommandé :** appliquer la même correction aux deux plateformes, puis vérifier sur un émulateur Android. Un seul code.
- **Sinon :** limiter à iOS avec `Platform.OS`, ce qui ajoute des branches à maintenir.

La propriété de clavier ne concerne que iOS.

## Observation

### Largeurs retenues

- **Référence : 375 pt** (iPhone SE 3e génération en simulateur).
- **320 pt n'est pas retenu.** Je n'ai trouvé aucune source Apple indiquant que le Zoom d'affichage donne cette largeur. Des sources tierces concordantes le rapportent ([Geoff Hackworth](https://hacknicity.medium.com/how-ios-apps-adapt-to-the-various-iphone-12-screen-sizes-e45c021e1b8b), [Benjamin Mayo](https://bzamayo.com/display-zoom-small-iphone)), mais elles ne sont pas officielles. [La page Apple du réglage](https://support.apple.com/guide/iphone/iphd6804774e/ios) ne donne pas de dimension.

### Tailles de texte

`large` (standard) et `accessibility-extra-extra-extra-large` (la plus grande). L'app plafonne l'agrandissement à 1,6.

Les libellés de la barre du bas font exception : sur iOS 13 et plus, la bibliothèque de navigation désactive leur agrandissement (`expo-router/build/react-navigation/bottom-tabs/views/BottomTabItem.js:12,17`).

### Environnement

| Usage | Simulateur |
|---|---|
| Observation et correction | iPhone SE (3e génération), iOS 26.5 |
| Version la plus basse testée | iPhone XS ou SE (2e génération), iOS 17.0 |
| Non-régression récente | un iPhone récent, iOS 26.5 |

- **iOS 27 n'est pas utilisé sur cette branche** : un build fait avec Xcode 27 ne s'y lance pas correctement sans le cycle de vie « scène », traité dans un chantier séparé.
- **Non vérifié :** que le projet se compile avec Xcode 27.2. C'est le premier contrôle de la phase 3.
- Le runtime iOS 17.0 n'est pas installé.

### Données

Le dépôt GitHub est **public** : aucune capture ne doit montrer une donnée réelle (noms, photos, mineurs).

- Un petit serveur local de données fictives, écrit dans un dossier temporaire et **non commité**, sert les cas limites (noms longs, classement complet, listes volumineuses). L'app accepte une URL `localhost` (`config/env.ts`).
- Aucune écriture vers l'API de production pendant les observations.
- Captures commitées dans `docs/compat-ios/observations/`, nommées `US-xx-avant.png` et `US-xx-apres.png`.

### Ce qu'un simulateur ne montre pas

La vitesse et la mémoire d'un simulateur sont celles du Mac. Les défauts de longues listes (C4) ne peuvent être établis que sur un **iPhone réel**, par Rida.

## Stratégie de test

### Tests automatisés

Pour chaque US de correction :

1. Aucun test de composant existant ne couvre les écrans visés : écrire d'abord le test qui fixe le comportement actuel (libellés, actions, états).
2. Ajouter le test de la règle appliquée (par exemple : le style a `minHeight` et pas `height`).

**Limite :** Jest ne calcule pas la mise en page. Un test ne peut pas prouver qu'un texte n'est pas tronqué, même en simulant une largeur de 375 pt. La preuve visuelle est la paire de captures avant et après.

### Tests manuels (Rida)

#### Préparation

1. Installer le runtime iOS 17.0 : Xcode, réglages des composants, ou `xcodebuild -downloadPlatform iOS -buildVersion 17.0` (disponibilité du téléchargement non vérifiée).
2. Créer le simulateur :

```bash
xcrun simctl create "XS iOS 17" com.apple.CoreSimulator.SimDeviceType.iPhone-XS com.apple.CoreSimulator.SimRuntime.iOS-17-0
```

3. Changer la taille du texte d'un simulateur démarré :

```bash
xcrun simctl ui booted content_size accessibility-extra-extra-extra-large
xcrun simctl ui booted content_size large
```

4. Pour voir le clavier à l'écran, désactiver le clavier matériel du simulateur (menu I/O, Keyboard).

Les étapes et résultats attendus de chaque US sont dans ses critères d'acceptation.

#### TestFlight sur un iPhone ancien (facultatif)

- Il faut un appareil **encore sous iOS 17** (XR, XS, SE 2e génération par exemple). Un appareil déjà passé à iOS 18 ne convient pas.
- Construire avec le profil `production` (`npx eas-cli@latest build --platform ios --profile production`), envoyer avec `eas submit`, puis installer depuis TestFlight. C'est Rida qui le fait ; l'agent ne soumet rien.
- Vérifier dans le journal du build, étape « Spin up build environment », que la version de Xcode n'est pas une 27.

#### Non-régression rapide

Sur un iPhone récent (iOS 26.5) **et** sur Android :

- [ ] accueil, connexion par lien, choix du club, dans cet ordre habituel ;
- [ ] les 6 onglets s'ouvrent ;
- [ ] résultats et classement d'une poule ;
- [ ] matchs : Journée, À venir, Passés ;
- [ ] classement des tables de marque ;
- [ ] saisie d'un message de dérogation, sur le club de démonstration ;
- [ ] texte standard : aucun changement visuel non voulu.

## Points ouverts

| Point | État |
|---|---|
| Défauts propres à iOS 16 | aucun identifié ; non testé, non traité |
| `Intl` avec fuseau horaire sur iOS 16.x | non vérifié, hors périmètre |
| Largeur de 320 pt (Zoom d'affichage) | écartée faute de source officielle ; à revoir si Rida la mesure sur un appareil |
| CI sur la branche | ne se déclenche que pour `main` et les PR vers `main` : voir la Definition of Done |
| Build avec Xcode 27.2 | non vérifié |
| `node_modules` décalé du lock | `npm ci` au début de la phase 3 |
| iOS 27 et cycle de vie « scène » | chantier séparé |
