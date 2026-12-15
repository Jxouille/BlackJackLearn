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
| `src/story/data/ch01.ts` … `ch09.ts` | `export const CH01: Chapter` … | un chapitre par fichier |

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
{ t: 'cam', move: 'tremble' }                                        // large, gros-plan, travelling, zoom, tremble
{ t: 'cut', kind: 'volet' }                                          // sec, noir, volet, iris, blanc
{ t: 'cinema', on: true }                                            // bandes noires
{ t: 'hand', table: 'vichy', player: ['10♠', '6♥'], dealer: ['10♦'], caption: '…' }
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

- **Décors** (`loc`) : casino, table, bar, plateau, loge, hotel, terrasse, parking, projection, bureau, salon, surveillance, noir.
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
