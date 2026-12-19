// =============================================================
// /api/discussions – Entraide (tâche 9, écrans 4 et 5 de la maquette)
//
//   GET  /options                 cours et catégories (formulaires et filtres)
//   GET  /                        liste (?categorie=&cours=&recherche=)
//   POST /                        nouvelle discussion
//   GET  /:id                     détail + réponses
//   POST /:id/reponses            répondre
//   POST /:id/like                aimer / ne plus aimer
//   POST /:id/suivre              suivre / ne plus suivre (être notifié des nouvelles réponses)
//   POST /:id/assistant           réponse de l'assistant (recherche dans StudyMate ; questions seulement, limite par jour)
//   PUT  /:id/reponses/:rid/acceptee   accepter une réponse (auteur de la discussion
//                                      seulement) : la discussion devient « résolue »
//
// Toutes les routes demandent d'être connecté.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');
const { urlPublique } = require('../supabase');
const assistant = require('../assistant');
const notifier = require('../notifications');

const router = express.Router();
router.use(connexionRequise);

const CATEGORIES = {
    question: 'Question',
    groupe_etude: 'Groupe d\'étude',
    conseil: 'Conseil',
    autre: 'Autre'
};
const MAX_RESULTATS = 50;
const QUESTIONS_IA_PAR_JOUR = 5;

// Nombre de réponses de l'assistant demandées aujourd'hui par un étudiant (heure du Québec)
async function questionsIaRestantes(utilisateurId) {
    const { rows } = await db.query(
        `SELECT count(*)::int AS n FROM reponses
         WHERE est_ia AND auteur_id = $1
           AND (date_creation AT TIME ZONE 'America/Toronto')::date = (now() AT TIME ZONE 'America/Toronto')::date`,
        [utilisateurId]
    );
    return Math.max(0, QUESTIONS_IA_PAR_JOUR - rows[0].n);
}

function erreurClient(message, status = 400) {
    const erreur = new Error(message);
    erreur.status = status;
    return erreur;
}

// Identifiant numérique positif dans l'adresse, sinon 404
function idValide(texte) {
    const id = Number(texte);
    if (!Number.isInteger(id) || id <= 0) throw erreurClient('Discussion introuvable', 404);
    return id;
}

// Texte obligatoire, sans espaces autour, avec une longueur limitée
function texteObligatoire(valeur, min, max, nomChamp) {
    const propre = typeof valeur === 'string' ? valeur.trim() : '';
    if (propre.length < min) throw erreurClient(`${nomChamp} : ${min} caractère${min > 1 ? 's' : ''} minimum`);
    if (propre.length > max) throw erreurClient(`${nomChamp} : ${max} caractères maximum`);
    return propre;
}

// Auteur affiché à côté d'un message (jamais son courriel)
function auteur(ligne) {
    return {
        id: ligne.auteur_id,
        prenom: ligne.auteur_prenom,
        nom: ligne.auteur_nom,
        photo: ligne.auteur_photo ? urlPublique('photos', ligne.auteur_photo) : null,
        niveauEtudes: ligne.auteur_niveau,
        annee: ligne.auteur_annee
    };
}

// Abonne un étudiant à une discussion (sans erreur s'il la suit déjà)
function suivre(utilisateurId, discussionId) {
    return db.query(
        `INSERT INTO discussion_abonnements (utilisateur_id, discussion_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [utilisateurId, discussionId]
    );
}

// Colonnes de l'auteur, pour une table jointe sous l'alias « a »
const COLONNES_AUTEUR = `a.id AS auteur_id, a.prenom AS auteur_prenom, a.nom AS auteur_nom, a.photo AS auteur_photo,
    a.niveau_etudes AS auteur_niveau, a.annee AS auteur_annee`;

/* ---------- GET /options ---------- */
router.get('/options', async (req, res) => {
    const { rows } = await db.query('SELECT id, nom FROM cours ORDER BY nom');
    res.json({
        cours: rows,
        categories: Object.entries(CATEGORIES).map(([valeur, libelle]) => ({ valeur, libelle }))
    });
});

/* ---------- GET / : liste des discussions ---------- */
router.get('/', async (req, res) => {
    const moi = req.session.utilisateurId;
    const conditions = [];
    const valeurs = [moi];   // $1 = moi (pour savoir si j'ai aimé)

    if (CATEGORIES[req.query.categorie]) {
        valeurs.push(req.query.categorie);
        conditions.push(`d.categorie = $${valeurs.length}`);
    }
    const cours = Number(req.query.cours);
    if (Number.isInteger(cours) && cours > 0) {
        valeurs.push(cours);
        conditions.push(`d.cours_id = $${valeurs.length}`);
    }
    const recherche = typeof req.query.recherche === 'string' ? req.query.recherche.trim().slice(0, 100) : '';
    if (recherche) {
        // % et _ ont un sens spécial dans ILIKE : on les neutralise
        valeurs.push('%' + recherche.replace(/[\\%_]/g, c => '\\' + c) + '%');
        conditions.push(`(d.titre ILIKE $${valeurs.length} OR d.contenu ILIKE $${valeurs.length})`);
    }

    const { rows } = await db.query(
        `SELECT d.id, d.titre, left(d.contenu, 160) AS extrait, d.categorie, d.resolue, d.date_creation,
                c.id AS cours_id, c.nom AS cours_nom, ${COLONNES_AUTEUR},
                (SELECT count(*)::int FROM reponses r WHERE r.discussion_id = d.id) AS nb_reponses,
                (SELECT count(*)::int FROM discussion_likes l WHERE l.discussion_id = d.id) AS nb_likes,
                EXISTS (SELECT 1 FROM discussion_likes l WHERE l.discussion_id = d.id AND l.utilisateur_id = $1) AS jaime
         FROM discussions d
         JOIN utilisateurs a ON a.id = d.auteur_id
         LEFT JOIN cours c ON c.id = d.cours_id
         ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
         ORDER BY d.date_creation DESC
         LIMIT ${MAX_RESULTATS}`,
        valeurs
    );
    res.json(rows.map(d => ({
        id: d.id,
        titre: d.titre,
        extrait: d.extrait,
        categorie: { valeur: d.categorie, libelle: CATEGORIES[d.categorie] },
        cours: d.cours_id ? { id: d.cours_id, nom: d.cours_nom } : null,
        auteur: auteur(d),
        resolue: d.resolue,
        dateCreation: d.date_creation,
        nbReponses: d.nb_reponses,
        nbLikes: d.nb_likes,
        jaime: d.jaime
    })));
});

/* ---------- POST / : nouvelle discussion ---------- */
router.post('/', async (req, res) => {
    const corps = req.body || {};
    const titre = texteObligatoire(corps.titre, 5, 150, 'Titre');
    const contenu = texteObligatoire(corps.contenu, 10, 5000, 'Message');
    const categorie = CATEGORIES[corps.categorie] ? corps.categorie : null;
    if (!categorie) throw erreurClient('Catégorie invalide');
    const coursId = corps.coursId ? Number(corps.coursId) : null;
    if (coursId !== null && (!Number.isInteger(coursId) || coursId <= 0)) throw erreurClient('Cours invalide');

    try {
        const { rows } = await db.query(
            `INSERT INTO discussions (titre, contenu, categorie, cours_id, auteur_id)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [titre, contenu, categorie, coursId, req.session.utilisateurId]
        );
        // L'auteur suit automatiquement sa propre discussion
        await suivre(req.session.utilisateurId, rows[0].id);
        res.status(201).json({ id: rows[0].id });
    } catch (erreur) {
        if (erreur.code === '23503') throw erreurClient('Cours invalide');   // cours inexistant
        throw erreur;
    }
});

/* ---------- GET /:id : détail + réponses ---------- */
router.get('/:id', async (req, res) => {
    const id = idValide(req.params.id);
    const moi = req.session.utilisateurId;

    const { rows } = await db.query(
        `SELECT d.id, d.titre, d.contenu, d.categorie, d.resolue, d.date_creation,
                c.id AS cours_id, c.nom AS cours_nom, ${COLONNES_AUTEUR},
                (SELECT count(*)::int FROM discussion_likes l WHERE l.discussion_id = d.id) AS nb_likes,
                EXISTS (SELECT 1 FROM discussion_likes l WHERE l.discussion_id = d.id AND l.utilisateur_id = $2) AS jaime,
                EXISTS (SELECT 1 FROM discussion_abonnements s WHERE s.discussion_id = d.id AND s.utilisateur_id = $2) AS suivie,
                EXISTS (SELECT 1 FROM favoris_discussions f WHERE f.discussion_id = d.id AND f.utilisateur_id = $2) AS favori
         FROM discussions d
         JOIN utilisateurs a ON a.id = d.auteur_id
         LEFT JOIN cours c ON c.id = d.cours_id
         WHERE d.id = $1`,
        [id, moi]
    );
    const d = rows[0];
    if (!d) throw erreurClient('Discussion introuvable', 404);

    // Réponses : la réponse acceptée en premier, puis celles des étudiants,
    // puis celle de l'assistant IA (toujours après les étudiants)
    const { rows: reponses } = await db.query(
        `SELECT r.id, r.contenu, r.acceptee, r.est_ia, r.date_creation, ${COLONNES_AUTEUR}
         FROM reponses r JOIN utilisateurs a ON a.id = r.auteur_id
         WHERE r.discussion_id = $1
         ORDER BY r.acceptee DESC, r.est_ia, r.date_creation`,
        [id]
    );

    res.json({
        id: d.id,
        titre: d.titre,
        contenu: d.contenu,
        categorie: { valeur: d.categorie, libelle: CATEGORIES[d.categorie] },
        cours: d.cours_id ? { id: d.cours_id, nom: d.cours_nom } : null,
        auteur: auteur(d),
        resolue: d.resolue,
        dateCreation: d.date_creation,
        nbLikes: d.nb_likes,
        jaime: d.jaime,
        suivie: d.suivie,
        favori: d.favori,
        estAuteur: String(d.auteur_id) === String(moi),
        assistant: {
            disponible: assistant.disponible(),
            restantes: await questionsIaRestantes(moi)
        },
        reponses: reponses.map(r => ({
            id: r.id,
            contenu: r.contenu,
            acceptee: r.acceptee,
            estIa: r.est_ia,
            dateCreation: r.date_creation,
            auteur: auteur(r),   // pour une réponse IA : l'étudiant qui l'a demandée
            estMoi: String(r.auteur_id) === String(moi)
        }))
    });
});

/* ---------- POST /:id/reponses : répondre ---------- */
router.post('/:id/reponses', async (req, res) => {
    const id = idValide(req.params.id);
    const contenu = texteObligatoire((req.body || {}).contenu, 2, 5000, 'Réponse');
    try {
        const { rows } = await db.query(
            'INSERT INTO reponses (contenu, discussion_id, auteur_id) VALUES ($1, $2, $3) RETURNING id',
            [contenu, id, req.session.utilisateurId]
        );
        // Celui qui répond suit la discussion, pour voir la suite
        await suivre(req.session.utilisateurId, id);
        // Ceux qui suivent la discussion reçoivent une notification
        await notifier.nouvelleReponse(id, req.session.utilisateurId);
        res.status(201).json({ id: rows[0].id });
    } catch (erreur) {
        if (erreur.code === '23503') throw erreurClient('Discussion introuvable', 404);
        throw erreur;
    }
});

/* ---------- POST /:id/like : aimer / ne plus aimer ---------- */
router.post('/:id/like', async (req, res) => {
    const id = idValide(req.params.id);
    const moi = req.session.utilisateurId;
    // On essaie de retirer le « j'aime » ; s'il n'existait pas, on l'ajoute
    const retire = await db.query('DELETE FROM discussion_likes WHERE utilisateur_id = $1 AND discussion_id = $2', [moi, id]);
    if (retire.rowCount === 0) {
        try {
            await db.query('INSERT INTO discussion_likes (utilisateur_id, discussion_id) VALUES ($1, $2)', [moi, id]);
        } catch (erreur) {
            if (erreur.code === '23503') throw erreurClient('Discussion introuvable', 404);
            if (erreur.code !== '23505') throw erreur;   // double clic très rapide : déjà aimé
        }
    }
    const { rows } = await db.query('SELECT count(*)::int AS n FROM discussion_likes WHERE discussion_id = $1', [id]);
    res.json({ jaime: retire.rowCount === 0, nbLikes: rows[0].n });
});

/* ---------- POST /:id/suivre : suivre / ne plus suivre ---------- */
router.post('/:id/suivre', async (req, res) => {
    const id = idValide(req.params.id);
    const moi = req.session.utilisateurId;
    // Même principe que « J'aime » : on retire l'abonnement, sinon on l'ajoute
    const retire = await db.query('DELETE FROM discussion_abonnements WHERE utilisateur_id = $1 AND discussion_id = $2', [moi, id]);
    if (retire.rowCount === 0) {
        try {
            await suivre(moi, id);
        } catch (erreur) {
            if (erreur.code === '23503') throw erreurClient('Discussion introuvable', 404);
            throw erreur;
        }
    }
    res.json({ suivie: retire.rowCount === 0 });
});

/* ---------- POST /:id/assistant : réponse de l'assistant ---------- */
router.post('/:id/assistant', async (req, res) => {
    const id = idValide(req.params.id);
    const moi = req.session.utilisateurId;

    if (!assistant.disponible()) throw erreurClient('Assistant indisponible', 503);

    const { rows } = await db.query(
        `SELECT d.titre, d.contenu, d.categorie, d.cours_id,
                EXISTS (SELECT 1 FROM reponses r WHERE r.discussion_id = d.id AND r.est_ia) AS deja
         FROM discussions d
         WHERE d.id = $1`,
        [id]
    );
    const d = rows[0];
    if (!d) throw erreurClient('Discussion introuvable', 404);
    if (d.categorie !== 'question') throw erreurClient('L\'assistant répond seulement aux questions');
    if (d.deja) throw erreurClient('L\'assistant a déjà répondu à cette question', 409);
    if (await questionsIaRestantes(moi) === 0) {
        throw erreurClient(`Limite atteinte : ${QUESTIONS_IA_PAR_JOUR} questions à l'assistant par jour. Revenez demain !`, 429);
    }

    let texte;
    try {
        texte = await assistant.repondre({
            discussionId: id, titre: d.titre, contenu: d.contenu, coursId: d.cours_id
        });
    } catch (erreur) {
        console.error('Assistant :', erreur.message);   // le détail reste dans le terminal du serveur
        throw erreurClient('Assistant indisponible pour le moment. Réessayez plus tard.', 503);
    }
    // Rien de semblable trouvé : on n'enregistre rien et la question ne compte pas dans la limite
    if (!texte) {
        throw erreurClient('L\'assistant n\'a rien trouvé de semblable dans StudyMate pour l\'instant. '
            + 'Les autres étudiants peuvent vous répondre ci-dessous.', 404);
    }

    const { rows: cree } = await db.query(
        'INSERT INTO reponses (contenu, discussion_id, auteur_id, est_ia) VALUES ($1, $2, $3, true) RETURNING id',
        [texte.slice(0, 5000), id, moi]
    );
    await suivre(moi, id);
    await notifier.nouvelleReponse(id, moi, true);
    res.status(201).json({ id: cree[0].id });
});

/* ---------- PUT /:id/reponses/:rid/acceptee : accepter une réponse ---------- */
router.put('/:id/reponses/:rid/acceptee', async (req, res) => {
    const id = idValide(req.params.id);
    const reponseId = idValide(req.params.rid);

    const { rows } = await db.query('SELECT auteur_id FROM discussions WHERE id = $1', [id]);
    if (!rows[0]) throw erreurClient('Discussion introuvable', 404);
    if (String(rows[0].auteur_id) !== String(req.session.utilisateurId)) {
        throw erreurClient('Seul l\'auteur de la discussion peut accepter une réponse', 403);
    }

    // Transaction : une seule réponse acceptée, et la discussion devient résolue
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('UPDATE reponses SET acceptee = (id = $2) WHERE discussion_id = $1', [id, reponseId]);
        const { rows: trouvee } = await client.query('SELECT auteur_id, est_ia FROM reponses WHERE id = $1 AND discussion_id = $2', [reponseId, id]);
        if (!trouvee[0]) {
            await client.query('ROLLBACK');
            throw erreurClient('Réponse introuvable', 404);
        }
        if (trouvee[0].est_ia) {
            await client.query('ROLLBACK');
            throw erreurClient('La réponse de l\'assistant ne peut pas être acceptée', 403);
        }
        if (String(trouvee[0].auteur_id) === String(req.session.utilisateurId)) {
            await client.query('ROLLBACK');
            throw erreurClient('Vous ne pouvez pas accepter votre propre réponse', 403);
        }
        await client.query('UPDATE discussions SET resolue = true WHERE id = $1', [id]);
        await client.query('COMMIT');
    } catch (erreur) {
        await client.query('ROLLBACK').catch(() => {});
        throw erreur;
    } finally {
        client.release();
    }
    res.json({ resolue: true });
});

module.exports = router;
