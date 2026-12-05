# ADR : confort d'usage sur les iPhone moins récents

- **Statut :** validé par Rida le 2026-12-05. Remplace la version de phase 2. Révisé le 2026-12-05 après la première passe de code (classement d'une poule, séances passées, marges des boutons, grille horaire, pied de la nouvelle demande).
- **Base :** [analyse](01-analyse.md). User stories : [03-user-stories.md](03-user-stories.md).

## Contexte

- La version iOS minimale de l'app est 16.4, valeur par défaut d'Expo SDK 57.
- Aucune API de l'app n'exige une version d'iOS plus récente : aucun repli à écrire.
- Le texte de l'app suit la taille choisie par l'utilisateur, plafonnée à ×1,6 (`MAX_FONT_SCALE`, `src/design/typography.ts`). Plusieurs composants ne prévoient pas cet agrandissement. Les défauts se démontrent par le calcul à partir du code. Exemples :
  - un bouton pleine largeur offre 311 pt utiles sur un écran de 375 pt, mais « Demander un autre créneau » en texte ×1,6 demande davantage, et le libellé est limité à une ligne ;
  - une pastille de 24 pt de haut contient un texte qui demande environ 29 pt en texte ×1,6 ;
  - une colonne de 38 pt contient « +312 », qui demande environ 56 pt en texte ×1,6.

## Décision

1. **La cible reste 16.4**, celle du SDK. Elle n'est ni modifiée ni écrite dans la configuration.
2. **Périmètre : iOS 17 et plus.** Aucun code de repli, aucun contrôle de version, aucun correctif réservé à iOS 16.
3. **Une cause, une solution.** Les corrections sont regroupées en 4 lots, un par cause, et corrigées au niveau des composants partagés.
4. **Même correction sur iOS et Android.** Pas de `Platform.OS` ni de `Platform.select` ajouté.
5. **Pas de changement d'Expo SDK, de React Native ni de paquet.**
6. **Le rendu en texte standard ne change pas** sur un écran de 375 pt ou plus.

## Conséquences

- **Gagné :** l'app reste lisible et utilisable en texte agrandi et sur les petits écrans, avec un code sans branche par version, par modèle ni par plateforme.
- **Inchangé :** les appareils qui peuvent installer l'app (iOS 16.4 et plus).
- **À respecter sur les nouveaux écrans :** les règles R1 à R5.
- **À surveiller :** une future montée d'Expo SDK pourra relever la version minimale.

## Règles de mise en page

| Règle | Contenu |
|---|---|
| R1 | Un conteneur de texte n'a pas de hauteur fixe : `minHeight` à la place de `height`. |
| R2 | Une colonne de texte de largeur fixe grandit avec le texte, via `scaleWithText` (plafond ×1,6). |
| R3 | Le libellé d'une action tient sur 2 lignes au plus, plutôt que d'être coupé par « … ». |
| R4 | Aucun test de modèle, de version d'iOS ni de plateforme. |
| R5 | En texte standard, le rendu ne change pas. Seule exception acceptée : un libellé de bouton qui était déjà coupé par « … » passe sur deux lignes. |

## Conception par lot

### Lot 1 : libellés (R3)

- `src/components/ui/Button.tsx` : libellé sur 2 lignes au plus, centré.
- `src/components/ui/SegmentedControl.tsx` : même règle.
- `Button` : marge verticale `spacing.sm` (8 pt), pour que le texte sur deux lignes ne touche pas les bords. En texte standard, la hauteur ne change pas : 22 + 2 × 8 = 38 pt, sous le minimum de 44 pt (48 pt en taille `lg`).
- Un libellé qui tient sur une ligne ne change pas.

### Lot 2 : hauteurs fixes (R1)

La hauteur actuelle devient une hauteur minimale. Une marge verticale garde le texte décollé des bords quand il grandit.

- `src/features/matches/MatchesView.tsx` : `chip` (36 pt).
- `src/app/(app)/(tabs)/resultats.tsx` : `chip` (36 pt).
- `src/features/derogations/parts.tsx` : `chip` (24 pt).
- `src/features/derogations/SlotPicker.tsx` : `day` (72 pt) et `awaySlot` (44 pt).
- `src/app/(app)/c/[clubSlug]/joueurs/[licencieId].tsx` : `heroChip` (28 pt).
- `src/app/(app)/c/[clubSlug]/matchs/[matchId]/index.tsx` : `tab` (40 pt).

### Lot 3 : largeurs fixes (R2)

Une seule fonction pure et un seul hook, dans `src/design/` :

- `scaleWithText(base, fontScale)` = `base × min(max(fontScale, 1), MAX_FONT_SCALE)` ;
- `useScaleWithText()` lit `useWindowDimensions().fontScale` et renvoie une fonction `(base) => nombre`.

Colonnes concernées :

- `src/features/results/StandingsTable.tsx` : `pos` (26), `num` (28), `diff` (38) ;
- `src/app/(app)/c/[clubSlug]/tables/classement.tsx` : `rowRank` (26) ;
- `src/app/(app)/c/[clubSlug]/admin/reservation-salle.tsx` : `time` (56) ;
- `src/app/(app)/c/[clubSlug]/admin/integrations.tsx` : `rowLabel` (110) ;
- `src/app/(app)/c/[clubSlug]/tables/index.tsx` : `timeBox` (64) ;
- `src/features/derogations/SlotPicker.tsx` : `ROW` (48) et la colonne des heures `scale` (48). Toutes les positions de la grille se déduisent déjà de `ROW` : elles suivent. Le décalage vertical de l'étiquette d'heure (8 pt) suit aussi le texte (`scaled(8)`), pour que l'heure reste centrée sur sa ligne.

#### Classement d'une poule : disposition sur deux lignes en texte agrandi

Élargir les colonnes de chiffres ne laisse plus de place au nom de l'équipe (de 119 pt à environ 13 pt sur 375 pt en texte ×1,6). Règle :

- une fonction pure `standingsLayout(windowWidth, fontScale)` renvoie `"inline"` ou `"stacked"` ;
- largeur du nom = largeur de l'écran − marges de l'écran et de la ligne − colonnes de chiffres élargies − espacements ;
- si cette largeur est **inférieure à 88 pt** (logo de 30 pt + environ 58 pt de texte), la disposition est `"stacked"` ;
- `"inline"` : disposition actuelle sur une ligne. Les colonnes de chiffres suivent aussi la taille du texte (R2) : en texte standard, rendu inchangé ; dès le premier cran d'agrandissement, « +312 » n'est plus coupé (constaté en `extra-large` avant correction) ;
- `"stacked"` : ligne 1 = rang, logo et nom sur toute la largeur ; ligne 2 = les colonnes de chiffres, alignées à droite. L'en-tête garde les intitulés des chiffres alignés sur la ligne 2.

Repères : 375 pt en texte ×1 → `inline` (119 pt) ; 375 pt en texte ×1,6 → `stacked` (environ 13 pt).

### Lot 4 : clavier

- `src/components/ui/Screen.tsx` : `automaticallyAdjustKeyboardInsets` activé par défaut sur le `ScrollView`, et désactivable par un écran qui le demande. L'écran remonte quand le clavier s'ouvre et revient à son état initial quand il se ferme.
- `src/app/(app)/c/[clubSlug]/derogations/nouvelle.tsx` : la même propriété sur son propre `ScrollView`.
- Android ignore cette propriété : le système y gère déjà le clavier.
- `nouvelle.tsx` a un pied fixe (bouton d'envoi) hors du `ScrollView` : le clavier le cache. On extrait le mécanisme déjà présent dans `Sheet.tsx` (`KeyboardAvoidingView` avec `behavior="padding"` sur iOS, rien sur Android) dans un composant partagé `KeyboardAvoidingRoot` (`src/components/ui/`). `Sheet.tsx` et `nouvelle.tsx` l'utilisent tous les deux. Le test de plateforme existe déjà : il est déplacé, pas ajouté.
- Constaté sur simulateur après la passe 2 : `KeyboardAvoidingRoot` seul ne suffit pas, le bouton d'envoi reste caché, car le décalage entre le haut de l'écran et le haut de l'écran de l'app n'est pas compté. Correction :
  - `KeyboardAvoidingRoot` mesure lui-même sa position verticale dans la fenêtre (`measureInWindow` au `onLayout`) et l'utilise comme `keyboardVerticalOffset`. Aucune dépendance à la barre de titre ni à un module interne d'`expo-router`. Dans une feuille (`Sheet`, plein écran), la position vaut 0 : comportement inchangé ;
  - `nouvelle.tsx` : quand le clavier est affiché et que le champ « Message au coordinateur (facultatif) » a le focus, la zone défilante amène ce champ entier au-dessus du pied. Le pied et le bouton d'envoi ne changent pas de place.
- Pied de `nouvelle.tsx` : le bouton d'envoi peut rétrécir (`flexShrink: 1`, passé par `style` à l'appel) pour que son libellé passe sur deux lignes en texte agrandi au lieu de déborder. Le bouton « Retour » ne change pas. Correction locale : c'est le seul pied de l'app avec deux boutons sur une ligne. `Button` lui-même ne change pas, pour ne pas risquer d'écraser des boutons ailleurs.
- Option écartée : déplacer le bouton d'envoi dans la zone défilante. Il changerait de place en texte standard, à toutes les étapes.

## Hors périmètre

| Sujet | Raison |
|---|---|
| Barre du bas à 6 onglets | « Dérogations » peut être légèrement rogné : accepté par Rida |
| Podium des tables de marque | tient à 375 pt d'après le calcul |
| Longues listes (matchs, classement des tables, dérogations officielles) | ne se reproduisent que sur un iPhone réel : chantier séparé si un défaut est constaté |
| Largeur de 320 pt | aucune source officielle ; référence 375 pt |
| Colonne de date des séances passées (`entrainements/index.tsx`, `pastDay`) | l'élargir ne laisserait plus de place au texte d'assiduité ; la date passe à la ligne sans couper l'heure |
| Titre du match dans les tables de marque | réduit de 113 à environ 75 pt en texte maximal ; à observer par Rida, corrigé seulement si des mots sont coupés |
| iOS 27 et cycle de vie « scène » | chantier séparé |

## Stratégie de test

### Tests automatisés (agent)

- Avant de modifier un composant sans test, écrire le test qui fixe son comportement actuel : libellés, rôle d'accessibilité, action au toucher.
- `scaleWithText` : tests unitaires avec des valeurs sentinelles (échelle 0,8, 1, 1,3, 1,6 et 3, qui doit être plafonnée à 1,6).
- Lot 1 : le texte du libellé a `numberOfLines` à 2.
- Lot 2 : le style aplati a `minHeight` et n'a pas de `height`.
- Lot 3 : avec une échelle de texte simulée à 1 puis à 1,6, la largeur rendue d'une colonne vaut la base puis la base × 1,6.
- Lot 3, classement : `standingsLayout` testée avec des valeurs sentinelles (375 × 1 → `inline` ; 375 × 1,6 → `stacked` ; 430 × 1 → `inline` ; valeur juste au-dessus et juste au-dessous du seuil de 88 pt) ; rendu `stacked` : nom, rang et 5 valeurs présents.
- Lot 4 : le `ScrollView` de `Screen` a `automaticallyAdjustKeyboardInsets` à `true`, et un écran peut le passer à `false`.
- Pas de tests de snapshot. Jest ne calcule pas la mise en page : la preuve visuelle vient des tests manuels.

### Tests manuels (Rida)

- Simulateurs : iPhone SE (3e génération) sous iOS 26.5, un iPhone sous iOS 17.0, un iPhone récent, et un émulateur Android à petit écran.
- Taille de texte : `xcrun simctl ui booted content_size accessibility-extra-extra-extra-large`, puis `large`.
- Pour voir le clavier sur simulateur : menu I/O, Keyboard, désactiver le clavier matériel.
- Captures avant et après pour chaque lot, avec des données fictives uniquement (dépôt public).
