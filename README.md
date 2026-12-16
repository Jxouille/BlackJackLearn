# BlackJackLearn

Web app (PWA) pour apprendre le blackjack **par la logique** : la stratégie de base d’abord, le comptage de cartes ensuite.
100 % hors ligne, installable sur iPhone, utilisable aussi sur PC. Tout est en français.

> La stratégie de base ne fait pas gagner : elle réduit l’avantage de la maison au minimum (environ 0,5 %).
> L’app le dit, et explique ce qui annule tout avantage (blackjack payé 6:5, machines à mélange continu…).

## Ce que contient l’app

- **Entraînement** : une situation, tu joues, le coach réagit ensuite. Par famille de principes, « révision du jour » ou « mes erreurs ».
- **Coach** : explication en langage naturel quand tu te trompes, bouton **Pourquoi ?** (gain moyen de chaque action, calculé exactement, chance de bust du dealer, coût de l’erreur sur 1 000 mains), **indices en 3 niveaux**.
- **Mon carnet** : le tableau de stratégie, grisé au départ, qui se colore case par case quand tu la maîtrises (répétition espacée de Leitner).
- **Table libre** : vraies mains avec sabot, bankroll fictive, coach activable.
- **Examen** : 20 décisions, chronométrées, sans aide.
- **Règles** : préréglage « Casino français » (pas de carte cachée, toutes mises perdues sur blackjack du dealer, double sur 9-10-11), Las Vegas S17/H17, ou personnalisées.
- **🎬 Histoire** : « Silence, on compte ! », 15 chapitres de film dont tu es le héros ; chaque prise est une vraie série de décisions.
- **🧮 Comptage** (niveau avancé) : valeurs Hi-Lo, running count, true count (avec le bac de défausse), mises selon le compte, écarts de stratégie, table de comptage complète.
- **Bankroll et risque de ruine** : ce que le comptage rapporte vraiment (souvent très peu), selon la table, la rampe de mise, la bankroll et la durée.
- **Sauvegarde** automatique sur l’appareil + **export / import** d’un fichier (l’import fusionne : idéal pour passer de l’iPhone au PC).

## Développement

Prérequis : Node.js 24 ou plus récent.

```bash
npm install          # une seule fois
npm run dev          # serveur de dev → http://localhost:5173/BlackJackLearn/
npm test             # tous les tests (moteur, stratégie, apprentissage, stockage)
npm run audit:strategy   # audit complet des tableaux de stratégie (≈ 1 min)
npm run build        # version de production dans dist/
npm run preview      # tester la version de production → http://localhost:4173/BlackJackLearn/
```

### Organisation du code

```
src/
  engine/      moteur pur (sans React) : cartes, sabot, déroulé d'une main ENHC / carte cachée, paiements
  strategy/    tableaux de référence, choix de la stratégie, familles de principes, explications du coach
  sim/         calcul exact des EV (+ Web Worker), simulateur Monte-Carlo
  counting/    Hi-Lo, true count, rampes de mise, statistiques par true count (figées)
  story/       format, compilation et données de l'histoire (chapitres)
  learning/    situations (cases du carnet), répétition espacée Leitner, choix des questions
  storage/     progression (IndexedDB), export / import / fusion
  ui/          écrans et composants React
scripts/gen-icons.mjs   génère les icônes PNG (npm run icons)
```

### Comment la justesse est vérifiée

- Les tableaux de stratégie de base sont ceux publiés (carte cachée S17 et H17, ENHC européen S17).
- Un **calculateur exact** (qui dépend de la composition du sabot) recalcule l’EV de chaque action.
- `src/strategy/strategy.test.ts` vérifie les cases sensibles (12 contre 2/3/4, 11 contre 10/As, A-7 contre 9/10, 8-8 contre As, 16 contre 10…).
- `npm run audit:strategy` compare **toutes** les cases : 0 désaccord sur les trois tableaux.
- `src/sim/sim.test.ts` vérifie que le Monte-Carlo (indépendant) confirme le calcul exact.
- **Écarts de stratégie** (`src/strategy/deviations.ts`) : recalculés pour les règles françaises avec le calculateur exact.
  La même méthode retrouve les 18 indices américains publiés à ±1 près (`PRINT=1 npx vitest run src/strategy/deviations.test.ts`).
- **Comptage** : les statistiques par true count viennent de 6 millions de mains simulées par type de table
  (`GEN=1 npx vitest run src/counting/tcStats.gen.test.ts` pour les régénérer) ; un test les compare à une nouvelle simulation.

---

## Mise en ligne (guide débutant)

L’app est publiée gratuitement par **GitHub Pages**. Une fois réglé, chaque `git push` met le site à jour tout seul
(le fichier `.github/workflows/deploy.yml` lance les tests, construit l’app et la publie).

### 1. Pousser le code sur GitHub

Le dépôt `Jxouille/BlackJackLearn` existe déjà et le lien est configuré. Depuis le dossier du projet, dans le terminal WSL :

```bash
cd ~/project/BlackJackLearn
git push -u origin main
```

GitHub demande alors de t’identifier. **Le mot de passe du compte ne marche pas** en ligne de commande : il faut un *jeton*.
Le plus simple :

1. Sur github.com : photo de profil → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Nom : `BlackJackLearn`, expiration au choix, *Repository access* : **Only select repositories** → `BlackJackLearn`.
3. *Permissions* → *Repository permissions* : **Contents : Read and write** et **Workflows : Read and write**.
4. **Generate token**, puis copie le jeton (il ne sera plus affiché).
5. Relance `git push -u origin main` : nom d’utilisateur = `Jxouille`, mot de passe = **colle le jeton**.

Pour ne pas le retaper à chaque fois : `git config --global credential.helper store` (le jeton est alors enregistré en clair
dans `~/.git-credentials` de WSL : à réserver à ton ordinateur personnel).

### 2. Activer GitHub Pages

Sur la page du dépôt : **Settings** → **Pages** → *Build and deployment* → **Source : GitHub Actions**.

Puis onglet **Actions** : le workflow « Déployer sur GitHub Pages » tourne (1 à 2 minutes). S’il a échoué parce que Pages
n’était pas encore activé, ouvre-le et clique **Re-run all jobs**.

### 3. L’adresse de l’app

**https://jxouille.github.io/BlackJackLearn/**

(On la retrouve aussi dans Settings → Pages, ou dans le résumé du workflow.)

### 4. Installer sur l’iPhone

1. Ouvre l’adresse dans **Safari** (pas Chrome : sur iPhone, seul Safari sait installer une web app).
2. Bouton **Partager** (carré avec une flèche vers le haut) → **Sur l’écran d’accueil** → **Ajouter**.
3. Lance l’app depuis l’icône : elle s’ouvre en plein écran, comme une vraie app.

### 5. Vérifier le mode hors ligne

1. Ouvre l’app une fois avec du réseau (attends le message « L’app fonctionne maintenant hors ligne »).
2. Passe en **mode avion**.
3. Ferme complètement l’app (balaye-la vers le haut dans le sélecteur d’apps), puis relance-la : tout doit fonctionner.

### Mises à jour

Après un nouveau `git push`, l’app installée affiche **« Mise à jour disponible — Recharger »** à la prochaine ouverture
(il faut avoir du réseau à ce moment-là). Ta progression est conservée.

### Utiliser l’app sur PC

Ouvre la même adresse dans Chrome ou Edge. Raccourcis clavier : **T** tirer, **R** rester, **D** doubler, **S** séparer,
**A** abandonner, **I** indice, **P** pourquoi, **Entrée** continuer. Chrome/Edge proposent aussi d’« installer » l’app (icône dans la barre d’adresse).

### Garder sa progression (iPhone ⇄ PC)

La progression est enregistrée **sur chaque appareil**, séparément (aucun serveur). iOS peut effacer les données d’une
web app inutilisée pendant plusieurs semaines : pense à exporter de temps en temps.

- **Réglages → Exporter** : crée un fichier de sauvegarde (sur iPhone : AirDrop, Fichiers, iCloud Drive, Mail…).
- **Réglages → Importer** sur l’autre appareil : la progression est **fusionnée** (pour chaque case, la révision la plus récente est gardée).

### Si tu renommes le dépôt

Change la constante `REPO` en haut de `vite.config.ts`, puis pousse.

---

## Jeu responsable

L’argent de l’app est fictif. Dans la vraie vie : budget fixé à l’avance, jamais pour « se refaire ».
Joueurs Info Service : **09 74 75 13 13** (7j/7, appel non surtaxé).
