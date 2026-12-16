# Format d'écriture des chapitres (pour le scénariste)

Les chapitres sont des fichiers **TypeScript** dans `src/story/data/`. La référence exacte des types est
`src/story/types.ts` : relis-le avant d'écrire. Respecte la syntaxe à la lettre (le code ne compile pas
sinon). Utilise des apostrophes typographiques `’` dans le texte pour éviter de casser les chaînes `'...'`,
ou des guillemets doubles `"..."` autour des chaînes qui contiennent `'`.

## Fichiers

| Fichier | Export | Contenu |
|---|---|---|
| `src/story/data/characters.ts` | `export const CHARACTERS: Character[]` | tous les personnages |
| `src/story/data/tables.ts` | `export const TABLES: TableDesign[]` | toutes les tables |
| `src/story/data/ch01.ts` … `ch15.ts` | `export const CH01: Chapter` … | un chapitre par fichier |

En-tête de chaque fichier : `import type { Chapter } from '../types.ts';` (ou `Character`, `TableDesign`).

## Le héros

Le héros est un **personnage fixe**, défini dans `CHARACTERS` avec **`id: 'moi'`** (nom, portrait).
Ses répliques : `{ t: 'say', who: 'moi', text: '…' }`. Il peut apparaître à l'écran via `cast` comme les autres.

## Personnages (`Character`)

```ts
{ id: 'josiane', name: 'Josiane', color: '#e3b955',
  portrait: { skin: '#f0c8a8', hair: { style: 'chignon', color: '#cfcfcf' },
              outfit: { style: 'col-roule', color: '#22304f' },
              accessories: ['lunettes', 'collier'], age: 'age', face: 'fin' } }
```
- `hair.style` : chignon, court, carre, long, boucles, queue, plaque, herisse, degarni, chauve
- `outfit.style` : costume, gilet-croupier, pull, veste, chemise, robe, blouson, col-roule, tailleur (`accent` = couleur de chemise/boutons)
- `accessories` : lunettes, lunettes-rondes, lunettes-soleil, barbe, barbe-courte, moustache, echarpe, beret, casquette, boucles-oreilles, noeud-pap, cravate, rouge-levres, casque-audio, cigarette-eteinte, collier, grain-de-beaute
- `age` : jeune, adulte, age — `face` : fin, rond, carre
- `color` : couleur vive et lisible de l'étiquette du nom (chaque personnage la sienne)

## Tables (`TableDesign`)

```ts
{ id: 'vichy', casino: 'Casino de Vichy', felt: '#1d4f8a', rail: '#3a2416',
  printed: 'Le blackjack paie 3 pour 2', limits: 'Mise 10 € – 500 €', dealer: 'samia',
  rules: { blackjackPays: 1.2 } }
```
`rules` (facultatif) ne contient QUE ce qui diffère des règles françaises par défaut :
`blackjackPays` (1.5 ou 1.2), `shuffle` ('hand' ou 'csm'), `doubleOn` ('any', '9-11', '10-11'),
`doubleAfterSplit`, `penetration` (0.5–0.9), `decks`.

## Plans (nœuds) — résumé

```ts
{ t: 'title', text: 'Chapitre 1', sub: 'Le premier jour' }          // carton plein écran (tap)
{ t: 'place', text: 'Bagnoles-de-l’Orne — 9 h 04' }                 // bandeau lieu/heure
{ t: 'clap', scene: 12, take: 1 }                                    // clap animé
{ t: 'bg', loc: 'casino', time: 'nuit', cut: 'noir' }                // décor (+ coupure)
{ t: 'cast', left: 'josiane', right: 'gaspard' }                     // qui est à l'écran (null = personne)
{ t: 'say', who: 'josiane', text: '…', mood: 'narquois', cam: 'gros-plan' }
{ t: 'mood', who: 'kenzo', mood: 'fache' }                           // expression sans parler
{ t: 'cam', move: 'tremble' }                                        // large, gros-plan, travelling, zoom, tremble, arret
{ t: 'cut', kind: 'volet' }                                          // sec, noir, volet, iris, blanc
{ t: 'cinema', on: true }                                            // bandes noires
{ t: 'hand', table: 'vichy', player: ['10♠', '6♥'], dealer: ['10♦'], caption: '…' }   // croupier: 'moi' | null (« Banque ») pour changer qui tient la banque
{ t: 'wait', ms: 800 }
{ t: 'set', flag: 'kenzo-confie' }
{ t: 'if', flag: 'kenzo-confie', then: [ … ], else: [ … ] }
{ t: 'if', rel: { who: 'josiane', min: 2 }, then: [ … ] }
{ t: 'choice', prompt: '…', options: [
    { text: '…', rel: { josiane: 1 }, then: [ … ] },
    { text: '…', rel: { kenzo: -1 }, set: ['flag'], then: [ … ] } ] }
{ t: 'take', table: 'repetition', families: ['faible-fort'], count: 8, goal: 6, scene: 12,
  success: [ … ], fail: [ … ] }                                      // fail est joué puis la prise RECOMMENCE
{ t: 'pick', prompt: '…', tables: [ { table: 'aix-65', desc: '…', good: false, why: '…' }, … ],
  success: [ … ], fail: [ … ] }                                      // chapitre 8
{ t: 'exam', table: '…', count: 20, goal: 18, seconds: 10, success: [ … ], fail: [ … ] } // chapitre 9
```

- **Décors** (`loc`) : casino, table, bar, plateau, loge, hotel, terrasse, parking, projection, bureau, salon, surveillance, salle-nuit (salle de jeu à 3 h du matin : néons, fumée, joueurs anonymes), noir.
- **Expressions** (`mood`) : neutre, content, rire, fache, surpris, triste, narquois, inquiet.
- **Cartes** : `'A♠'`, `'10♥'`, `'K♦'`, `'Q♣'`, `'J♠'`, `'7♣'`, et `'?'` pour une carte face cachée. Couleurs : ♠ ♥ ♦ ♣.
- **Familles** pour `take.families` : `'faible-fort'` (13-16 contre 2-6 / 7-As), `'douze'`, `'extremes'` (≤8, 17+),
  `'doubles'`, `'souples'`, `'paires'`, `'assurance'`, `'enhc'` (spécificités sans carte cachée). Plusieurs possibles.
- `cast` garde ce qui n'est pas précisé : `{ t: 'cast', right: 'kenzo' }` ne touche pas la gauche.
- Une scène commence en général par `bg` + `place` + `cast`. Le décor persiste d'une scène à l'autre.

## Règles de mise en scène

- **Répliques courtes** : 1 à 2 lignes sur téléphone (≈ 140 caractères max). Mieux vaut 3 répliques courtes qu'une longue.
- **Varier les plans** : alterner `cam`, `mood`, `cut`, `hand`, `clap`. Une scène = 1 à 3 minutes.
- **La pédagogie est faite par le coach de l'app pendant les prises** : ne pas expliquer la stratégie dans les dialogues.
  Les personnages réagissent, taquinent, mettent la pression, donnent l'ENJEU.
- **Prises** : `count` 6 à 12, `goal` ≈ 75 % (ex. 8/10). Le `fail` est court (1 à 3 répliques : « COUPEZ ! », une pique) car il est rejoué à chaque échec. Varier la réaction avec un `if` sur un drapeau si on veut.
- Chaque chapitre a 2 à 4 scènes (`scenes`), et finit sur une **accroche**.
- `id` de scène unique dans tout le jeu : `'c01-s1'`, `'c01-s2'`…
- `lesson` du chapitre : une ligne (ex. « Dealer faible : mains dures contre 2 à 6 »). `teaser` : une phrase d'appât.

## V3 : épreuves de comptage (chapitres 10 à 15)

`arret` (caméra) = **arrêt sur image** façon pellicule (image figée, sépia, grain, « ❚❚ ARRÊT SUR IMAGE ») ;
il dure jusqu'au prochain `{ t: 'cam', move: 'large' }`. Personnage `figurant` = le croupier des rushes de 2009.

Toutes les tables de l'histoire jouent en règles françaises (6 jeux, pas de carte cachée). La table `riviera`
(Palais Riviera, Cannes) existe déjà. Pour les épreuves de comptage hors casino : table `entrainement`.

```ts
// Running count : des cartes défilent, donner le compte à la fin. count = séries, goal = séries justes.
{ t: 'drill', kind: 'count', table: 'entrainement', count: 8, goal: 6, cards: 10, ms: 900, scene: 31,
  success: [ … ], fail: [ … ] }
// Par paires (deux cartes à la fois) : pairs: true
// True count : running count affiché + bac de défausse → donner le true count. guides: true = graduations (débutant).
{ t: 'drill', kind: 'truecount', table: 'bleue', count: 10, goal: 8, guides: false, … }
// Mise selon le compte (rampe 1-2-4-6-8 unités). fromRc: true = il faut d'abord calculer le true count.
{ t: 'drill', kind: 'bet', table: 'bleue', count: 10, goal: 8, fromRc: true, … }
// Écarts : une main + le true count affiché ; jouer selon le compte. only = limiter à certains écarts.
{ t: 'drill', kind: 'deviation', table: 'riviera', count: 8, goal: 7, only: ['16v10', '12v3', 'ins'], … }
// Compter pendant qu'on te parle (ch. 14) : les cartes défilent SANS s'arrêter, des répliques apparaissent
// (2 par série) avec 2 réponses à toucher vite ; à la fin, `asker` demande le compte (par signe).
// Série réussie = compte juste ET répondu à tout.
{ t: 'drill', kind: 'chatter', table: 'riviera', count: 4, goal: 3, cards: 12, ms: 1000, asker: 'josiane',
  lines: [ { who: 'mpaul', text: 'Vous êtes de la région ?', replies: ['Paris, hélas.', 'De passage.'] }, … ],
  success: [ … ], fail: [ … ] }
// Question (ex. le choix final « se lever ») : mauvaise réponse → why affiché, `fail` joué, on repose la question.
{ t: 'quiz', prompt: 'Le compte plonge à −3. Le vieux scénario dit : « il reste et mise tout ».',
  options: [ { text: 'Je mise tout.', good: false, why: '…' }, { text: 'Je me lève.', good: true, why: '…' } ],
  success: [ … ], fail: [ … ] }
```

- `clap: false` sur `take` ou `drill` = pas de clap ni de numéro de prise (« SANS COUPE ») : pour le **plan-séquence**
  du ch. 15 (un seul clap au début, posé à la main avec `{ t: 'clap', scene: 99 }`).
- Écarts disponibles en France (`only`) : `ins` (assurance ≥ +3), `16v10` (rester ≥ +1), `15v10` (rester ≥ +4),
  `TTv5` / `TTv6` (séparer 10-10 ≥ +5), `12v3` (rester ≥ +1), `12v2` (rester ≥ +3), `11v10` (doubler ≥ +4, propre à la France),
  `9v2` (doubler ≥ +1), `9v7` (doubler ≥ +3), `16v9` (rester ≥ +6), `13v2` (tirer < −1), `12v4` (tirer < 0), `12v5` (tirer < −2),
  `12v6` (tirer < −1), `13v3` (tirer < −2). **Pas en France** (sans carte cachée, doubler contre 10 ou As ne paie jamais) :
  `10v10`, `11vA`, `10vA` — ne pas les utiliser, et c'est une info que Josiane peut constater (« Ici, on ne double pas contre un As. Jamais. »).
- Vérités à ne pas trahir dans les dialogues : le comptage est **légal** en France mais le casino peut te demander de partir ;
  il est **inutile** avec une machine à mélange continu ou un blackjack payé 6:5 ; l'avantage d'un compteur parfait reste
  **minuscule** (de l'ordre de +0,1 à +0,5 % des mises) avec une forte variance : on peut jouer parfaitement et perdre longtemps.
- Les mots du comptage : « running count » / « compte courant », « true count » / « compte réel », « la défausse », « la rampe ».

### Drapeaux posés dans les chapitres 1 à 9 (pour les rappels)
`ch1-franc` / `ch1-frime` / `ch1-vite` · `ch2-defi` / `ch2-kenzo-aide` / `ch2-silence` · `ch3-cinema` / `ch3-vrai` / `ch3-deux` ·
`ch4-franc` / `ch4-frime` / `ch4-role` · `ch5-pret` (tu as prêté 200 € à Kenzo) / `ch5-refus` / `ch5-pourquoi` ·
`ch6-josiane` / `ch6-gaspard` / `ch6-lulu` · `ch7-obeir` / `ch7-refus` / `ch7-negocie` · `ch8-public` / `ch8-prive` ·
`ch9-denonce` / `ch9-tait` / `ch9-face`. Relations : `josiane`, `gaspard`, `kenzo`, `samia`, `helene` (via `rel`).

### Drapeaux posés dans les chapitres 10 à 15
`ch10-dit` / `ch10-secret` · `ch11-public` / `ch11-prive` / `ch11-attendre` · `ch12-pret` / `ch12-jis` / `ch12-gaspard` ·
`ch13-direct` / `ch13-attendre` / `ch13-gaspard` · `ch14-colere` / `ch14-pourquoi` / `ch14-humour` ·
`ch15-demasque` / `ch15-chance` / `ch15-gaspard`.
