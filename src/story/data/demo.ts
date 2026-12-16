/**
 * Démo TECHNIQUE du moteur de scènes (visible seulement avec `npm run dev`).
 * Sert à tester chaque type de plan. Ce n'est pas l'histoire.
 */
import type { StoryData } from '../types.ts';

export const DEMO: StoryData = {
  characters: [
    {
      id: 'demo-a',
      name: 'Personnage A',
      color: '#e3b955',
      portrait: {
        skin: '#f0c8a8',
        hair: { style: 'chignon', color: '#cfcfcf' },
        outfit: { style: 'col-roule', color: '#22304f' },
        accessories: ['lunettes', 'collier'],
        age: 'age',
      },
    },
    {
      id: 'demo-b',
      name: 'Personnage B',
      color: '#5ad1ff',
      portrait: {
        skin: '#c98e6a',
        hair: { style: 'herisse', color: '#2a1d17' },
        outfit: { style: 'blouson', color: '#7a1f2b' },
        accessories: ['barbe-courte', 'echarpe'],
        face: 'carre',
      },
    },
    {
      id: 'demo-croupier',
      name: 'Croupier',
      color: '#8ff0bd',
      portrait: {
        skin: '#e8b48c',
        hair: { style: 'plaque', color: '#4a3020' },
        outfit: { style: 'gilet-croupier', color: '#7a1f2b', accent: '#e3b955' },
        accessories: ['moustache'],
      },
    },
  ],
  tables: [
    {
      id: 'demo-vert',
      casino: 'Casino Démo',
      felt: '#126a49',
      printed: 'Le blackjack paie 3 pour 2',
      limits: 'Mise 5 € – 500 €',
      dealer: 'demo-croupier',
    },
    {
      id: 'demo-bleu',
      casino: 'Grand Casino Test',
      felt: '#1d4f8a',
      rail: '#3a2416',
      printed: 'Le blackjack paie 6 pour 5',
      limits: 'Mise 10 € – 1 000 €',
      rules: { blackjackPays: 1.2 },
    },
    {
      id: 'demo-rouge',
      casino: 'Casino Machine',
      felt: '#8a2230',
      printed: 'Mélange automatique continu',
      limits: 'Mise 5 € – 200 €',
      rules: { shuffle: 'csm' },
    },
  ],
  chapters: [
    {
      id: 0,
      title: 'Démo technique',
      lesson: 'Test de tous les plans du moteur',
      teaser: 'Visible seulement en développement.',
      scenes: [
        {
          id: 'demo-1',
          title: 'Tous les plans',
          nodes: [
            { t: 'title', text: 'Démo technique', sub: 'Moteur de scènes' },
            { t: 'bg', loc: 'plateau', time: 'nuit', cut: 'iris' },
            { t: 'place', text: 'Plateau — 23 h 12' },
            { t: 'cinema', on: true },
            { t: 'clap', scene: 1, take: 1 },
            { t: 'cast', left: 'demo-a', right: 'demo-b' },
            { t: 'say', who: 'demo-a', text: 'Réplique de test, expression contente.', mood: 'content' },
            { t: 'say', who: 'demo-b', text: 'Réplique de test, gros plan, surpris.', mood: 'surpris', cam: 'gros-plan' },
            { t: 'cam', move: 'large' },
            { t: 'say', who: 'moi', text: 'Réplique du joueur.' },
            { t: 'say', who: 'narr', text: 'Une ligne de narration.' },
            {
              t: 'choice',
              prompt: 'Choix de test',
              options: [
                { text: 'Option A (+1 avec A)', rel: { 'demo-a': 1 }, then: [{ t: 'say', who: 'demo-a', text: 'Branche A.', mood: 'rire' }] },
                { text: 'Option B (drapeau)', set: ['demo-b'], then: [{ t: 'say', who: 'demo-b', text: 'Branche B.', mood: 'narquois' }] },
              ],
            },
            { t: 'cut', kind: 'volet' },
            { t: 'bg', loc: 'casino', time: 'nuit' },
            { t: 'cast', left: null, right: 'demo-croupier' },
            { t: 'say', who: 'demo-croupier', text: 'Mesdames, messieurs, faites vos jeux.', cam: 'travelling' },
            { t: 'hand', table: 'demo-vert', player: ['10♠', '6♥'], dealer: ['10♦'], caption: 'Main scénarisée : 16 contre 10.' },
            {
              t: 'take',
              table: 'demo-vert',
              families: ['faible-fort'],
              count: 3,
              goal: 2,
              scene: 2,
              success: [{ t: 'say', who: 'demo-a', text: 'Prise réussie.', mood: 'content' }],
              fail: [
                { t: 'cam', move: 'tremble' },
                { t: 'say', who: 'demo-a', text: 'Coupez ! Prise ratée.', mood: 'fache' },
              ],
            },
            {
              t: 'pick',
              prompt: 'Mini-jeu : choisis ta table.',
              tables: [
                { table: 'demo-bleu', desc: 'Blackjack payé 6 pour 5.', good: false, why: 'Le 6:5 coûte environ 1,4 % de plus.' },
                { table: 'demo-vert', desc: 'Sabot à la main, blackjack payé 3 pour 2.', good: true, why: 'Les meilleures règles des trois.' },
                { table: 'demo-rouge', desc: 'Machine à mélange continu.', good: false, why: 'Compter y est inutile.' },
              ],
              success: [{ t: 'say', who: 'demo-a', text: 'Bon choix.', mood: 'content' }],
              fail: [{ t: 'say', who: 'demo-a', text: 'Mauvais choix, recommence.', mood: 'triste' }],
            },
            { t: 'if', flag: 'demo-b', then: [{ t: 'say', who: 'demo-b', text: 'Réplique débloquée par le drapeau.' }] },
            { t: 'cut', kind: 'noir' },
            // ---- V3 : décor de nuit, arrêt sur image, épreuves de comptage ----
            { t: 'bg', loc: 'salle-nuit', time: 'nuit' },
            { t: 'cast', left: 'demo-a', right: 'demo-b' },
            { t: 'say', who: 'demo-a', text: 'Salle de jeu de nuit.', mood: 'inquiet' },
            { t: 'cam', move: 'arret' },
            { t: 'say', who: 'narr', text: 'Arrêt sur image.' },
            { t: 'cam', move: 'large' },
            { t: 'drill', kind: 'count', table: 'demo-vert', count: 2, goal: 1, cards: 5, ms: 500, scene: 'D1',
              success: [{ t: 'say', who: 'demo-a', text: 'Compte juste.' }], fail: [{ t: 'say', who: 'demo-a', text: 'Raté.' }] },
            { t: 'drill', kind: 'truecount', table: 'demo-vert', count: 2, goal: 1, guides: true, clap: false },
            { t: 'drill', kind: 'bet', table: 'demo-vert', count: 2, goal: 1, fromRc: true, clap: false },
            { t: 'drill', kind: 'deviation', table: 'demo-vert', count: 2, goal: 1, only: ['16v10', 'ins'], clap: false },
            { t: 'drill', kind: 'chatter', table: 'demo-vert', count: 1, goal: 1, cards: 8, ms: 700, asker: 'demo-a',
              lines: [
                { who: 'demo-b', text: 'Vous venez souvent ?', replies: ['Jamais.', 'Le jeudi.'] },
                { who: 'demo-a', text: 'Il fait chaud, non ?', replies: ['Un peu.', 'Pas du tout.'] },
              ] },
            { t: 'quiz', prompt: 'Le compte plonge. Que fais-tu ?',
              options: [
                { text: 'Je mise tout.', good: false, why: 'Un compte négatif : la maison a l’avantage.' },
                { text: 'Je me lève.', good: true, why: 'Exactement.' },
              ],
              fail: [{ t: 'say', who: 'demo-a', text: 'Non. Encore.' }] },
            { t: 'bg', loc: 'terrasse', time: 'nuit' },
            { t: 'cast', left: 'demo-a', right: null },
            { t: 'say', who: 'demo-a', text: 'Fin de la démo.', mood: 'triste' },
          ],
        },
      ],
    },
  ],
};
