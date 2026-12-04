# User stories : confort d'usage sur les iPhone moins récents

Voir la [conception](02-conception.md). Périmètre : iOS 17 et plus.

## Règles communes

### Critère d'entrée (US-01 à US-14)

**Défaut reproduit et capturé**, dans les conditions indiquées par l'US, avant toute modification. Sinon l'US est **abandonnée** et notée ici avec la capture qui montre l'absence de défaut.

Un défaut est : une information ou une action nécessaire tronquée, rognée, superposée, hors écran ou inaccessible. Un nom long abrégé par « … » mais reconnaissable n'en est pas un.

### Conditions de référence

- **Appareil A :** iPhone SE (3e génération), 375 × 667 pt, iOS 26.5.
- **Appareil B :** iPhone XS ou SE (2e génération), iOS 17.0.
- **Texte standard :** `large`. **Texte maximal :** `accessibility-extra-extra-extra-large`.
- Données fictives uniquement.

### Definition of Done

- [ ] `npm run lint -- --max-warnings 0` sans warning.
- [ ] `npx tsc --noEmit` sans erreur.
- [ ] `npm test` vert, nombre de tests avant et après rapporté.
- [ ] Build iOS en configuration Release qui passe (`npx expo run:ios --configuration Release`, simulateur).
- [ ] Aucune régression Android : écran concerné contrôlé sur émulateur. Si c'est impossible, le dire.
- [ ] Captures avant et après sur l'appareil A ; contrôle sur l'appareil B.
- [ ] CI verte sur la branche poussée.
- [ ] Documentation à jour (statut de l'US dans ce fichier).
- [ ] Commits atomiques portant la référence de l'US.

**Condition préalable pour la CI :** `.github/workflows/ci.yml` ne se déclenche que sur `main` et sur les PR vers `main`. Un simple push de la branche ne lance rien. Proposition : Rida ouvre une **PR en brouillon** au début de la phase 3 ; l'agent n'en ouvre pas.

## Ordre et vue d'ensemble

| US | Titre | Lot | Taille | Dépend de |
|---|---|---|---|---|
| US-00 | Banc d'observation et constats | préalable | M | aucune |
| US-01 | Barre du bas à 6 onglets | C2 | S | US-00 |
| US-02 | Classement d'une poule | C2 | M | US-00 |
| US-03 | Podium des tables de marque | C2 | S | US-00 |
| US-04 | Pastilles à hauteur fixe | C2 | S | US-00 |
| US-05 | Choix du jour et de l'horaire d'une dérogation | C2 | S | US-00 |
| US-06 | Grille horaire des gymnases | C2 | M | US-00 |
| US-07 | Libellés des boutons et sélecteurs | C2 | S | US-00 |
| US-08 | Colonnes de largeur fixe | C2 | S | US-00 |
| US-09 | Clavier : message d'une dérogation | C3 | S | US-00 |
| US-10 | Clavier : nouvelle demande de dérogation | C3 | S | US-00 |
| US-11 | Clavier : convocation | C3 | S | US-00 |
| US-12 | Liste des matchs de la saison | C4 | M | US-00 |
| US-13 | Classement complet des tables de marque | C4 | S | US-00, après US-03 |
| US-14 | Dérogations officielles | C4 | M | US-00 |

US-01 à US-12 et US-14 sont indépendantes entre elles. US-13 touche le même écran qu'US-03.

---

## US-00 : banc d'observation et constats (M)

**En tant que** staff **je veux** savoir quels défauts existent réellement **afin de** n'investir que dans des corrections utiles.

```gherkin
Étant donné la branche après "npm ci"
Quand l'app est compilée et lancée sur l'appareil A
Alors elle s'ouvre sur l'écran de bienvenue, ou le blocage est rapporté et le travail s'arrête

Étant donné un serveur local de données fictives, hors dépôt
Quand chaque écran visé par US-01 à US-11 est affiché sur l'appareil A, en texte standard puis maximal
Alors chaque US reçoit le statut "reproduit" avec sa capture, ou "abandonnée" avec sa capture
Et aucune requête d'écriture n'atteint l'API de production
```

Livrable : `docs/compat-ios/observations/` et un tableau des statuts. Si l'agent ne peut pas atteindre un écran ou afficher le clavier, il le dit et Rida fait la capture. **Arrêt après US-00** pour que Rida valide la liste des US conservées.

---

## C2 : mise en page

### US-01 : barre du bas à 6 onglets (S)

**En tant que** parent **je veux** lire le nom de chaque onglet **afin de** trouver la bonne rubrique.

Fichier : `app/(app)/(tabs)/_layout.tsx`. La taille du texte système n'agit pas sur ces libellés. Aucun onglet n'est renommé ni retiré.

```gherkin
Étant donné l'appareil A, 375 pt de large, texte standard
Quand j'ouvre l'espace d'un club
Alors les libellés "Accueil", "Équipe", "Résultats", "Matchs", "Tables" et "Dérogations" sont lisibles en entier
Et les 6 onglets restent touchables
```

### US-02 : classement d'une poule (M)

**En tant que** licencié **je veux** lire le classement de mon équipe **afin de** connaître sa position.

Fichier : `features/results/StandingsTable.tsx`. Règle R2 ; défilement horizontal si la largeur ne suffit pas.

```gherkin
Étant donné l'appareil A et une poule dont une équipe se nomme "Union Sportive Basket de la Vallée - 2"
Quand j'ouvre le classement en texte standard
Alors le nom de l'équipe est reconnaissable et les colonnes Pts, J, G, P, +/- sont lisibles

Étant donné le même écran en texte maximal
Quand une équipe a 28 points et une différence de +312
Alors aucun nombre n'est coupé sur deux lignes ni superposé
```

### US-03 : podium des tables de marque (S)

**En tant que** parent bénévole **je veux** voir le podium en entier **afin de** reconnaître les trois premiers.

Fichier : `app/(app)/c/[clubSlug]/tables/classement.tsx`. La taille des médaillons se déduit de la largeur disponible (R4). Le calcul prévoit que le médaillon tient à 375 pt : US probablement abandonnée en texte standard.

```gherkin
Étant donné l'appareil A et un podium de 3 personnes
Quand j'ouvre le classement, en texte standard puis maximal
Alors les 3 médaillons sont entiers, sans chevauchement
Et le rang et le nombre de tables de chacun sont lisibles
```

### US-04 : pastilles à hauteur fixe (S)

**En tant que** licencié qui agrandit le texte **je veux** que les filtres ne soient pas rognés **afin de** les lire et les toucher.

Fichiers : `features/matches/MatchesView.tsx`, `app/(app)/(tabs)/resultats.tsx`, `features/derogations/parts.tsx`. Règle R1.

```gherkin
Étant donné l'appareil A en texte maximal
Quand j'ouvre Matchs, Résultats puis Dérogations
Alors le texte de chaque pastille est entier, haut et bas compris

Étant donné le texte standard
Quand j'ouvre les mêmes écrans
Alors les pastilles gardent leur hauteur actuelle (36 pt pour les filtres, 24 pt pour l'état d'une dérogation)
```

### US-05 : choix du jour et de l'horaire d'une dérogation (S)

**En tant que** coach **je veux** lire les jours et les heures proposés **afin de** choisir le bon créneau.

Fichier : `features/derogations/SlotPicker.tsx` (jours, créneaux à l'extérieur). Règle R1.

```gherkin
Étant donné l'appareil A en texte maximal et une nouvelle demande de dérogation
Quand le choix des week-ends et des heures à l'extérieur s'affiche
Alors chaque jour et chaque heure sont entiers et sélectionnables
```

### US-06 : grille horaire des gymnases (M)

**En tant que** coach **je veux** lire les créneaux d'un gymnase **afin de** proposer une heure libre.

Fichier : `features/derogations/SlotPicker.tsx` (`VenuePlanning`). La hauteur d'une ligne suit la taille de texte (R2) ; les positions restent calculées à partir d'elle.

```gherkin
Étant donné l'appareil A en texte maximal et un gymnase avec un match de 14:00 à 16:00
Quand la grille s'affiche
Alors "Choisir", les heures et le nom du match sont lisibles sans chevauchement
Et chaque créneau reste aligné sur son heure
```

### US-07 : libellés des boutons et sélecteurs (S)

**En tant que** parent **je veux** lire en entier le libellé d'une action **afin de** savoir ce qu'elle fait.

Fichiers : `components/ui/Button.tsx`, `SegmentedControl.tsx`, `Badge.tsx`. Règle R3. Composants utilisés partout : vérifier aussi les écrans voisins.

```gherkin
Étant donné l'appareil A en texte maximal
Quand un écran affiche "Demander un autre créneau" ou "Réinitialiser les filtres"
Alors le libellé est lisible en entier, au besoin sur deux lignes
Et en texte standard les boutons gardent leur hauteur actuelle
```

### US-08 : colonnes de largeur fixe (S)

**En tant que** staff **je veux** lire les heures et les intitulés **afin de** gérer le club depuis mon téléphone.

Fichiers : `app/(app)/c/[clubSlug]/admin/integrations.tsx`, `admin/reservation-salle.tsx`, `tables/index.tsx`. Règle R2.

```gherkin
Étant donné l'appareil A en texte maximal
Quand j'ouvre les intégrations, la réservation de salle puis les tables de marque
Alors aucune heure n'est coupée en deux et aucun intitulé n'est superposé à sa valeur
```

---

## C3 : clavier

### US-09 : message d'une dérogation (S)

**En tant que** coach **je veux** voir ce que j'écris **afin d'** envoyer le bon message.

Fichier : `app/(app)/c/[clubSlug]/derogations/[requestId].tsx`.

```gherkin
Étant donné l'appareil A et une conversation dont le champ est en bas de page
Quand je touche "Écrire un message…" et que le clavier s'ouvre
Alors le champ et le bouton "Envoyer le message" sont visibles, au besoin après défilement
Et quand le clavier se ferme, l'écran revient à son état initial
```

### US-10 : nouvelle demande de dérogation (S)

**En tant que** coach **je veux** remplir mon nom et mon message clavier ouvert **afin de** finir ma demande.

Fichier : `app/(app)/c/[clubSlug]/derogations/nouvelle.tsx`.

```gherkin
Étant donné l'appareil A à la dernière étape de la demande
Quand je saisis le champ "Message au coordinateur (facultatif)"
Alors le champ reste visible au-dessus du clavier
Et le bouton d'envoi reste atteignable par défilement
```

### US-11 : convocation (S)

**En tant que** coach **je veux** saisir l'heure et le message aux familles **afin de** préparer la convocation.

Fichier : `app/(app)/c/[clubSlug]/matchs/[matchId]/convocation.tsx`.

```gherkin
Étant donné l'appareil A sur la préparation d'une convocation
Quand je saisis "Message aux familles (facultatif)"
Alors le champ reste visible au-dessus du clavier
```

---

## C4 : longues listes

**Critère d'entrée particulier :** le défaut doit être reproduit et filmé par **Rida sur un iPhone réel sous iOS 17 ou plus**, de préférence ancien. Seuil proposé : plus de 1 seconde entre le toucher et l'affichage de la liste, ou défilement visiblement saccadé, ou fermeture de l'app. Un simulateur ne suffit pas. Sans cette preuve, l'US est abandonnée.

Aucune donnée, aucun tri, aucun filtre ne change.

### US-12 : liste des matchs de la saison (M)

**En tant que** parent **je veux** afficher les matchs passés sans attendre **afin de** retrouver un résultat.

Fichiers : `features/matches/MatchesView.tsx`, `app/(app)/(tabs)/matchs.tsx`. `SectionList`.

```gherkin
Étant donné le défaut reproduit sur le filtre "Passés"
Quand je touche "Passés" avec le même volume de matchs
Alors la liste s'affiche en moins d'une seconde et défile sans saccade
Et l'ordre, les sections par week-end et le "tirer pour rafraîchir" sont inchangés
```

### US-13 : classement complet des tables de marque (S)

**En tant que** bénévole **je veux** parcourir le classement sans saccade **afin de** trouver mon rang.

Fichier : `app/(app)/c/[clubSlug]/tables/classement.tsx`. `FlatList`, podium en en-tête.

```gherkin
Étant donné le défaut reproduit sur le classement
Quand je fais défiler jusqu'à la dernière personne
Alors le défilement est fluide, le podium et les rangs ex æquo sont inchangés
```

### US-14 : dérogations officielles (M)

**En tant que** coordinateur **je veux** ouvrir les dérogations sans attendre **afin de** répondre à temps.

Fichiers : `features/derogations/Official.tsx`, `app/(app)/c/[clubSlug]/derogations/index.tsx`. La liste est imbriquée dans un écran qui contient aussi les demandes : ne jamais imbriquer une liste virtualisée dans un `ScrollView` vertical.

```gherkin
Étant donné le défaut reproduit sur les dérogations officielles
Quand j'ouvre l'écran avec le même volume
Alors il s'affiche en moins d'une seconde
Et les filtres, les archives et les réponses "accepter" et "refuser" fonctionnent comme avant
```
