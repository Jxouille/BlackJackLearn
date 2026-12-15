/**
 * Format des données de l'histoire (écrites par le scénariste dans src/story/data/).
 *
 * Une scène est une liste de « plans » (nœuds) joués dans l'ordre, comme un
 * script de tournage : décor, personnages, répliques, mouvements de caméra,
 * coupures, prises jouables, choix…
 */
import type { Rules } from '../engine/rules.ts';
import type { FamilyId } from '../strategy/principles.ts';

// ---------- Personnages ----------

export type Expression = 'neutre' | 'content' | 'rire' | 'fache' | 'surpris' | 'triste' | 'narquois' | 'inquiet';

export type HairStyle =
  | 'chignon' // cheveux relevés en chignon
  | 'court' // court classique
  | 'carre' // carré
  | 'long' // longs
  | 'boucles' // bouclés
  | 'queue' // queue de cheval
  | 'plaque' // gominés en arrière
  | 'herisse' // en pétard
  | 'degarni' // dégarni sur le dessus
  | 'chauve';

export type Accessory =
  | 'lunettes'
  | 'lunettes-rondes'
  | 'lunettes-soleil'
  | 'barbe'
  | 'barbe-courte'
  | 'moustache'
  | 'echarpe'
  | 'beret'
  | 'casquette'
  | 'boucles-oreilles'
  | 'noeud-pap'
  | 'cravate'
  | 'rouge-levres'
  | 'casque-audio'
  | 'cigarette-eteinte'
  | 'collier'
  | 'grain-de-beaute';

export type Outfit = 'costume' | 'gilet-croupier' | 'pull' | 'veste' | 'chemise' | 'robe' | 'blouson' | 'col-roule' | 'tailleur';

export interface PortraitSpec {
  /** Couleur de peau (hex). */
  skin: string;
  hair: { style: HairStyle; color: string };
  outfit: { style: Outfit; color: string; accent?: string };
  accessories?: Accessory[];
  /** Âge apparent : ajoute des rides ou adoucit les traits. */
  age?: 'jeune' | 'adulte' | 'age';
  /** Visage plus ou moins large. */
  face?: 'fin' | 'rond' | 'carre';
}

export interface Character {
  id: string;
  name: string;
  /** Couleur de l'étiquette de nom. */
  color: string;
  portrait: PortraitSpec;
}

// ---------- Décors et tables ----------

export type LocationId =
  | 'casino'
  | 'table'
  | 'bar'
  | 'plateau'
  | 'loge'
  | 'hotel'
  | 'terrasse'
  | 'parking'
  | 'projection'
  | 'bureau'
  | 'salon' // salon privé de grand casino
  | 'surveillance' // salle de surveillance, mur d'écrans
  | 'noir';

export type TimeOfDay = 'jour' | 'nuit';

/** Une table de blackjack avec son look et ses règles. */
export interface TableDesign {
  id: string;
  /** Nom imprimé sur le tapis. */
  casino: string;
  /** Couleur du tapis. */
  felt: string;
  /** Couleur du bord (boudin). */
  rail?: string;
  /** Phrase réglementaire imprimée (« LE BLACKJACK PAIE 3 POUR 2 »). */
  printed: string;
  /** Limites affichées (« Mise 5 € – 500 € »). */
  limits?: string;
  /** Personnage croupier de cette table. */
  dealer?: string;
  /** Règles qui diffèrent du préréglage du joueur (6:5, CSM…). */
  rules?: Partial<Rules>;
}

/** Carte imposée dans une main scénarisée : « A♠ », « 10♥ », « K♦ », « 7♣ », ou « ? » (face cachée). */
export type CardSpec = string;

// ---------- Plans (nœuds) ----------

export type Camera = 'large' | 'gros-plan' | 'travelling' | 'zoom' | 'tremble';
export type CutKind = 'sec' | 'noir' | 'volet' | 'iris' | 'blanc';

/** id de personnage ; 'moi' = le héros (personnage fixe défini avec l'id 'moi') ; 'narr' = narration. */
export type Who = string;

export type Node =
  /** Carton plein écran (titre de chapitre, texte de générique). */
  | { t: 'title'; text: string; sub?: string }
  /** Bandeau lieu + heure en bas d'écran (« Vichy — 23 h 12 »). */
  | { t: 'place'; text: string }
  /** Clap de cinéma : « SCÈNE 12 — PRISE 3 ». */
  | { t: 'clap'; scene: string | number; take?: number }
  /** Changement de décor (avec une coupure optionnelle). */
  | { t: 'bg'; loc: LocationId; time?: TimeOfDay; cut?: CutKind }
  /** Qui est à l'écran (gauche / droite). null = personne. */
  | { t: 'cast'; left?: string | null; right?: string | null }
  /** Une réplique. `mood` change l'expression du personnage. */
  | { t: 'say'; who: Who; text: string; mood?: Expression; cam?: Camera }
  /** Change l'expression sans parler. */
  | { t: 'mood'; who: string; mood: Expression }
  /** Mouvement de caméra. */
  | { t: 'cam'; move: Camera; on?: string }
  /** Coupure (transition). */
  | { t: 'cut'; kind: CutKind }
  /** Bandes noires cinéma on/off. */
  | { t: 'cinema'; on: boolean }
  /** Main scénarisée montrée en gros plan sur une table. */
  | { t: 'hand'; table: string; player: CardSpec[]; dealer: CardSpec[]; caption?: string }
  /** Prise jouable : N décisions de blackjack ; si l'objectif est raté, on rejoue `fail` puis la prise. */
  | {
      t: 'take';
      table: string;
      /** Familles de principes travaillées (vide = toutes). */
      families?: FamilyId[];
      count: number;
      goal: number;
      scene?: string | number;
      success?: Node[];
      fail?: Node[];
    }
  /** Choix de dialogue. */
  | {
      t: 'choice';
      prompt?: string;
      options: { text: string; rel?: Record<string, number>; set?: string[]; then?: Node[] }[];
    }
  /** Embranchement selon un drapeau ou une relation. */
  | { t: 'if'; flag?: string; rel?: { who: string; min: number }; then: Node[]; else?: Node[] }
  /** Pose un drapeau (réplique débloquée, etc.). */
  | { t: 'set'; flag: string }
  /** Mini-jeu « choisir sa table » (chapitre 8). */
  | {
      t: 'pick';
      prompt: string;
      tables: { table: string; desc: string; good: boolean; why: string }[];
      success?: Node[];
      fail?: Node[];
    }
  /** Épreuve type examen (boss) : décisions chronométrées sans aide. */
  | { t: 'exam'; table: string; count: number; goal: number; seconds?: number; success?: Node[]; fail?: Node[] }
  /** Pause dramatique (ms). */
  | { t: 'wait'; ms: number };

export interface Scene {
  id: string;
  title: string;
  nodes: Node[];
}

export interface Chapter {
  id: number;
  title: string;
  /** Leçon en une ligne (affichée sur la carte du chapitre). */
  lesson: string;
  /** Petite accroche affichée avant de lancer le chapitre. */
  teaser?: string;
  scenes: Scene[];
}

export interface StoryData {
  characters: Character[];
  tables: TableDesign[];
  chapters: Chapter[];
}
