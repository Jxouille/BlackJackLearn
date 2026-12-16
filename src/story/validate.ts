/**
 * Vérifie la cohérence des données de l'histoire (personnages et tables
 * référencés, cartes valides, objectifs atteignables…). Utilisé par les tests :
 * une faute de frappe dans un chapitre est détectée avant la mise en ligne.
 */
import { FAMILIES } from '../strategy/principles.ts';
import { compileScene } from './compile.ts';
import type { Node, StoryData } from './types.ts';
import { DEVIATION_SPECS, FR_INDICES } from '../strategy/deviations.ts';

const DRILLS = new Set(['count', 'truecount', 'bet', 'deviation', 'chatter']);
const DEVS = new Set(DEVIATION_SPECS.map((d) => d.id));

const CARD = /^(A|[2-9]|10|J|Q|K)[♠♥♦♣]$/;
const LOCS = new Set(['casino', 'table', 'bar', 'plateau', 'loge', 'hotel', 'terrasse', 'parking', 'projection', 'bureau', 'salon', 'surveillance', 'salle-nuit', 'noir']);
const MOODS = new Set(['neutre', 'content', 'rire', 'fache', 'surpris', 'triste', 'narquois', 'inquiet']);
const CAMS = new Set(['large', 'gros-plan', 'travelling', 'zoom', 'tremble', 'arret']);
const CUTS = new Set(['sec', 'noir', 'volet', 'iris', 'blanc']);

export function validateStory(data: StoryData): string[] {
  const errors: string[] = [];
  const chars = new Set(data.characters.map((c) => c.id));
  const tables = new Set(data.tables.map((t) => t.id));
  const families = new Set(FAMILIES.map((f) => f.id));
  const sceneIds = new Set<string>();

  for (const t of data.tables) if (t.dealer && !chars.has(t.dealer)) errors.push(`table ${t.id} : croupier inconnu « ${t.dealer} »`);

  const who = (where: string, id: string | null | undefined) => {
    if (id && id !== 'narr' && !chars.has(id) && id !== 'moi') errors.push(`${where} : personnage inconnu « ${id} »`);
  };

  const walk = (where: string, nodes: Node[]) => {
    for (const n of nodes) {
      switch (n.t) {
        case 'bg':
          if (!LOCS.has(n.loc)) errors.push(`${where} : décor inconnu « ${n.loc} »`);
          if (n.cut && !CUTS.has(n.cut)) errors.push(`${where} : coupure inconnue « ${n.cut} »`);
          break;
        case 'cast':
          who(where, n.left);
          who(where, n.right);
          break;
        case 'say':
          who(where, n.who);
          if (n.mood && !MOODS.has(n.mood)) errors.push(`${where} : expression inconnue « ${n.mood} »`);
          if (n.cam && !CAMS.has(n.cam)) errors.push(`${where} : caméra inconnue « ${n.cam} »`);
          if (n.text.length > 220) errors.push(`${where} : réplique trop longue (${n.text.length} car.) « ${n.text.slice(0, 40)}… »`);
          break;
        case 'mood':
          who(where, n.who);
          if (!MOODS.has(n.mood)) errors.push(`${where} : expression inconnue « ${n.mood} »`);
          break;
        case 'cam':
          if (!CAMS.has(n.move)) errors.push(`${where} : caméra inconnue « ${n.move} »`);
          break;
        case 'cut':
          if (!CUTS.has(n.kind)) errors.push(`${where} : coupure inconnue « ${n.kind} »`);
          break;
        case 'hand':
          if (!tables.has(n.table)) errors.push(`${where} : table inconnue « ${n.table} »`);
          who(where, n.croupier);
          for (const c of [...n.player, ...n.dealer]) if (c !== '?' && !CARD.test(c)) errors.push(`${where} : carte invalide « ${c} »`);
          break;
        case 'take':
        case 'exam':
          if (!tables.has(n.table)) errors.push(`${where} : table inconnue « ${n.table} »`);
          if (n.goal > n.count || n.goal < 1) errors.push(`${where} : objectif ${n.goal}/${n.count} impossible`);
          if (n.t === 'take') for (const f of n.families ?? []) if (!families.has(f)) errors.push(`${where} : famille inconnue « ${f} »`);
          walk(where, n.success ?? []);
          walk(where, n.fail ?? []);
          break;
        case 'drill': {
          if (!tables.has(n.table)) errors.push(`${where} : table inconnue « ${n.table} »`);
          if (n.goal > n.count || n.goal < 1) errors.push(`${where} : objectif ${n.goal}/${n.count} impossible`);
          if (!DRILLS.has(n.kind)) errors.push(`${where} : épreuve inconnue « ${n.kind} »`);
          for (const id of n.only ?? []) if (!DEVS.has(id)) errors.push(`${where} : écart inconnu « ${id} »`);
          if (n.only && n.only.some((id) => FR_INDICES[id] === null)) errors.push(`${where} : écart sans intérêt en France dans « only »`);
          if (n.kind === 'chatter' && !(n.lines && n.lines.length > 0)) errors.push(`${where} : épreuve « chatter » sans répliques`);
          for (const l of n.lines ?? []) {
            who(where, l.who);
            if (l.text.length > 140) errors.push(`${where} : réplique d’épreuve trop longue « ${l.text.slice(0, 40)}… »`);
            for (const r of l.replies ?? []) if (r.length > 60) errors.push(`${where} : réponse trop longue « ${r.slice(0, 40)}… »`);
          }
          who(where, n.asker);
          walk(where, n.success ?? []);
          walk(where, n.fail ?? []);
          break;
        }
        case 'quiz':
          if (n.options.length < 2) errors.push(`${where} : une question doit avoir au moins 2 réponses`);
          if (!n.options.some((o) => o.good)) errors.push(`${where} : aucune bonne réponse`);
          walk(where, n.success ?? []);
          walk(where, n.fail ?? []);
          break;
        case 'pick':
          for (const o of n.tables) if (!tables.has(o.table)) errors.push(`${where} : table inconnue « ${o.table} »`);
          if (!n.tables.some((o) => o.good)) errors.push(`${where} : aucune bonne table dans le mini-jeu`);
          walk(where, n.success ?? []);
          walk(where, n.fail ?? []);
          break;
        case 'choice':
          if (n.options.length < 2) errors.push(`${where} : un choix doit avoir au moins 2 options`);
          for (const o of n.options) {
            for (const w of Object.keys(o.rel ?? {})) who(where, w);
            walk(where, o.then ?? []);
          }
          break;
        case 'if':
          if (n.rel) who(where, n.rel.who);
          walk(where, n.then);
          walk(where, n.else ?? []);
          break;
      }
    }
  };

  for (const ch of data.chapters) {
    if (ch.scenes.length === 0) errors.push(`chapitre ${ch.id} : aucune scène`);
    for (const s of ch.scenes) {
      const where = `ch.${ch.id} / ${s.id}`;
      if (sceneIds.has(s.id)) errors.push(`${where} : id de scène en double`);
      sceneIds.add(s.id);
      walk(where, s.nodes);
      try {
        compileScene(s.nodes);
      } catch (e) {
        errors.push(`${where} : ${String(e)}`);
      }
    }
  }
  return errors;
}
