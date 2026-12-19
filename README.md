# StudyMate

Plateforme d'entraide académique pour les étudiants : partager des ressources de cours, poser des questions (avec l'aide d'un assistant IA), trouver des étudiants qui suivent les mêmes cours.

**Équipe** : Kader Diop et Aissata Diongue

## Technologies

- **Front** : HTML + [Tailwind CSS](https://tailwindcss.com) v4 + JavaScript, dans `public/`
- **Back** : [Node.js](https://nodejs.org) + [Express](https://expressjs.com) 5, dans `server/`
- **Base de données** : PostgreSQL sur [Supabase](https://supabase.com), voir [docs/schema-bdd.md](docs/schema-bdd.md)
- **Fichiers** (PDF, photos) : Supabase Storage
- **Assistant d'entraide** : recherche plein texte de PostgreSQL dans StudyMate (gratuit), voir [Assistant](#assistant-dentraide)

## Installation (une seule fois)

Prérequis : Node.js 20 ou plus récent.

### 1. Supabase

1. Créer un projet sur https://supabase.com (un seul projet pour toute l'équipe).
2. **Storage → New bucket** : créer `ressources` (privé) et `photos` (public).

### 2. Le projet

```bash
npm install
cp .env.example .env
```

Remplir `.env` :

| Variable | Où la trouver dans Supabase |
|---|---|
| `DATABASE_URL` | bouton **Connect** → **Session pooler** → URI (remplacer `[YOUR-PASSWORD]`) |
| `SUPABASE_URL` | **Project Settings → API** → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **Project Settings → API** → clé `service_role` (secrète !) |
| `SESSION_SECRET` | à générer : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

Puis créer les tables et les données de départ :

```bash
npm run db:init
```

## Lancer le projet

```bash
npm run dev
```

Ouvrir http://localhost:3000. Le serveur redémarre et le CSS se recompile automatiquement à chaque modification.

| Commande | Rôle |
|---|---|
| `npm run dev` | développement : serveur + Tailwind en mode surveillance |
| `npm run db:init` | crée les tables et ajoute les données de départ (à relancer après un changement de `schema.sql`) |
| `npm run build` | génère le CSS final (pour la mise en ligne) |
| `npm start` | lance le serveur (mise en ligne) |

## Organisation

```
public/                  front : ce que voit le navigateur
├── *.html               une page par écran de la maquette
├── css/style.css        généré par Tailwind (ne pas modifier, ignoré par Git)
├── js/                  api.js (appels au serveur), layout.js (menu), un fichier par page
└── img/
styles/app.css           source Tailwind : couleurs de la maquette + composants (.btn, .carte…)
server/                  back
├── server.js            point d'entrée
├── db.js                connexion PostgreSQL (Supabase)
├── supabase.js          envoi et téléchargement de fichiers (Supabase Storage)
├── assistant.js         assistant d'entraide (recherche dans StudyMate)
├── database/            schema.sql, seed.sql, init.js
├── middlewares/         auth.js (connexion requise), upload.js (fichiers)
└── routes/              une route par fonctionnalité (/api/...)
docs/                    documentation (schéma de la base, plan de travail)
```

## Ajouter une fonctionnalité

1. Récupérer la dernière version : `git pull`
2. Coder la route dans `server/routes/` (elle doit exporter un `express.Router()`).
3. Dans `server/server.js`, décommenter la ligne `app.use('/api/...', require('./routes/...'))` correspondante.
4. Coder la page dans `public/` et son JavaScript dans `public/js/`.
5. Tester (`npm run dev`), puis `git add`, `git commit` et `git push` sur `main`.

## Assistant d'entraide

Sur une discussion de catégorie **Question**, le bouton **« Demander à l'assistant »** ajoute une réponse automatique. Elle apparaît avec un badge **Assistant**, après les réponses des étudiants, et ne peut pas être « acceptée ».

- **Fonctionnement** (`server/assistant.js`) : l'assistant cherche dans StudyMate les **discussions résolues** et les **ressources** qui ressemblent à la question (recherche plein texte en français de PostgreSQL, celles du même cours d'abord), et les propose avec des liens. Les mots trop courants (« les », « comment »…) sont ignorés. S'il ne trouve rien, il le dit et n'enregistre rien.
- **Limite** : 5 questions à l'assistant par étudiant et par jour, et une seule réponse de l'assistant par question.
- Gratuit et sans clé : il ne dépend d'aucun service extérieur.

**Changement par rapport au plan de travail.** Le plan prévoyait que l'API Claude (Anthropic) réponde aux questions. Cette API est payante et ne propose pas d'offre gratuite : nous n'avions pas la possibilité de l'utiliser dans le cadre du cours. Faute de temps en fin de session, nous avons donc choisi un assistant gratuit qui s'appuie sur le contenu déjà partagé dans StudyMate. Le reste du fonctionnement prévu est conservé : bouton, badge, limite par jour.

## Mise en ligne (Render)

Le fichier `render.yaml` décrit le service : Render l'installe et le lance tout seul.

1. Sur https://render.com, se connecter avec GitHub, puis **New → Blueprint** et choisir le dépôt StudyMate.
2. Render demande les 3 valeurs secrètes : `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (les mêmes que dans `.env`). `SESSION_SECRET` est créé automatiquement.
3. **Apply** : après quelques minutes, le site est en ligne à l'adresse `https://studymate-….onrender.com`.

Chaque `git push` sur `main` remet le site à jour automatiquement. Offre gratuite : le site s'endort après 15 minutes sans visite, et le premier chargement prend alors environ 30 secondes.

## Sécurité

- Ne jamais publier `.env` (déjà dans `.gitignore`) ni la clé `service_role`.
- Requêtes SQL toujours avec des paramètres : `db.query('... WHERE id = $1', [id])`.
- Mots de passe hachés avec `bcryptjs`, jamais stockés en clair.

## Travailler à deux

- Depuis décembre 2026, chacun pousse directement sur `main` après avoir testé ; l'autre membre relit les changements après coup (onglet *Commits* de GitHub).
  Au début du projet (tâches 4, 5 et 7), chaque fonctionnalité passait par une branche et une pull request ; nous avons simplifié pour gagner du temps en fin de session.
- Faire `git pull` avant de commencer à travailler, et des petits commits fréquents pour limiter les conflits.
- Vous partagez la même base Supabase : prévenir l'autre avant de modifier `schema.sql`.
