# User stories : confort d'usage sur les iPhone moins récents

Voir la [conception](02-conception.md). Périmètre : iOS 17 et plus, iOS et Android avec le même code. Remplace la version de phase 2 (15 US).

## Conditions de référence

- **Appareil A :** iPhone SE (3e génération), 375 × 667 pt, iOS 26.5.
- **Appareil B :** un iPhone sous iOS 17.0.
- **Texte standard :** `large`. **Texte maximal :** `accessibility-extra-extra-extra-large` (l'app plafonne à ×1,6).
- Données fictives uniquement.

## Definition of Done (chaque US)

- [ ] `npm run lint -- --max-warnings 0` sans warning.
- [ ] `npm run typecheck` sans erreur.
- [ ] `npm test` vert, nombre de tests avant et après rapporté.
- [ ] Les commandes de la CI (`.github/workflows/ci.yml`) passent en local, puis la CI est verte sur la PR en brouillon ouverte par Rida.
- [ ] Aucun `Platform.OS`, aucun nouveau paquet.
- [ ] Commits atomiques portant la référence de l'US.
- [ ] Tests manuels faits par Rida sur les appareils A et B et sur Android.

## Vue d'ensemble

| US | Titre | Taille | Dépend de |
|---|---|---|---|
| US-01 | Libellés des boutons et sélecteurs | S | aucune |
| US-02 | Pastilles et cases à hauteur fixe | S | aucune |
| US-03 | Saisie au-dessus du clavier | S | aucune |
| US-04 | Colonnes qui suivent la taille du texte | M | aucune |

---

## US-01 : libellés des boutons et sélecteurs (S)

**En tant que** parent qui agrandit le texte **je veux** lire en entier le libellé d'une action **afin de** savoir ce qu'elle fait.

```gherkin
Étant donné l'appareil A en texte maximal
Quand un écran affiche le bouton "Demander un autre créneau" ou "Réinitialiser les filtres"
Alors le libellé est lisible en entier, sur deux lignes au plus

Étant donné un sélecteur à 3 options en texte maximal
Quand il s'affiche
Alors chaque option est lisible, sur deux lignes au plus, et reste touchable

Étant donné le texte standard
Quand les mêmes écrans s'affichent
Alors boutons et sélecteurs sont identiques à avant
```

## US-02 : pastilles et cases à hauteur fixe (S)

**En tant que** licencié qui agrandit le texte **je veux** que les filtres et les cases ne soient pas rognés **afin de** les lire et les toucher.

```gherkin
Étant donné l'appareil A en texte maximal
Quand j'ouvre Matchs, Résultats, Dérogations, une nouvelle demande de dérogation, une fiche joueur puis le détail d'un match
Alors le texte de chaque pastille, jour et créneau est entier, haut et bas compris

Étant donné le texte standard
Quand j'ouvre les mêmes écrans
Alors chaque élément garde sa hauteur actuelle
```

## US-03 : saisie au-dessus du clavier (S)

**En tant que** coach **je veux** voir ce que j'écris **afin d'** envoyer le bon message.

```gherkin
Étant donné l'appareil A, le clavier logiciel affiché
Quand je touche "Écrire un message…" dans une dérogation
Alors le champ et le bouton d'envoi restent visibles, au besoin après défilement
Et quand le clavier se ferme, l'écran revient à son état initial

Étant donné la dernière étape d'une nouvelle demande de dérogation
Quand je saisis "Message au coordinateur (facultatif)"
Alors le champ et le bouton d'envoi restent visibles au-dessus du clavier

Étant donné la préparation d'une convocation
Quand je saisis "Message aux familles (facultatif)"
Alors le champ reste visible au-dessus du clavier

Étant donné un écran sans champ de saisie
Quand il s'affiche
Alors il est identique à avant
```

## US-04 : colonnes qui suivent la taille du texte (M)

**En tant que** licencié ou staff qui agrandit le texte **je veux** lire les nombres, les heures et les intitulés **afin de** consulter le club depuis mon téléphone.

```gherkin
Étant donné l'appareil A en texte maximal et une équipe à 28 points avec une différence de +312
Quand j'ouvre le classement de sa poule
Alors le nom de chaque équipe est lisible sur sa propre ligne
Et les chiffres sont sur la ligne suivante, sans nombre coupé ni superposé

Étant donné le texte standard sur l'appareil A
Quand j'ouvre le même classement
Alors il est identique à avant, sur une seule ligne par équipe

Étant donné le texte maximal
Quand j'ouvre le classement des tables, la réservation de salle, les intégrations puis les tables de marque
Alors aucune heure n'est coupée en deux et aucun intitulé n'est superposé à sa valeur

Étant donné le texte maximal et un gymnase avec un match de 14:00 à 16:00
Quand la grille horaire d'une nouvelle demande s'affiche
Alors les heures et le nom du match sont lisibles sans chevauchement
Et chaque créneau et chaque étiquette d'heure restent alignés sur leur ligne

Étant donné le texte standard
Quand j'ouvre les mêmes écrans
Alors chaque colonne garde sa largeur actuelle
```
