// =============================================================
// /api/cours – Mes cours (tâche 6)
//
//   GET    /                 liste des cours (?suivis=1 : seulement les miens,
//                            ?recherche= : nom ou description)
//   POST   /:id/suivre       suivre un cours
//   DELETE /:id/suivre       ne plus suivre un cours
//
// Toutes les routes demandent d'être connecté.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');

const router = express.Router();
router.use(connexionRequise);

function erreurClient(message, status = 400) {
    const erreur = new Error(message);
    erreur.status = status;
    return erreur;
}

// Identifiant numérique positif dans l'adresse, sinon 404
function idValide(texte) {
    const id = Number(texte);
    if (!Number.isInteger(id) || id <= 0) throw erreurClient('Cours introuvable', 404);
    return id;
}

/* ---------- GET / : liste des cours ---------- */
router.get('/', async (req, res) => {
    const conditions = [];
    const valeurs = [req.session.utilisateurId];

    if (req.query.suivis === '1') conditions.push('s.utilisateur_id IS NOT NULL');

    const recherche = typeof req.query.recherche === 'string' ? req.query.recherche.trim().slice(0, 100) : '';
    if (recherche) {
        // % et _ tapés par l'utilisateur sont cherchés tels quels
        valeurs.push('%' + recherche.replace(/[\\%_]/g, c => '\\' + c) + '%');
        conditions.push(`(c.nom ILIKE $${valeurs.length} OR c.description ILIKE $${valeurs.length})`);
    }

    // Les compteurs servent à montrer si un cours est actif
    const { rows } = await db.query(`
        SELECT c.id, c.nom, c.description, c.niveau, d.nom AS departement,
               s.utilisateur_id IS NOT NULL AS suivi,
               (SELECT count(*) FROM ressources r    WHERE r.cours_id = c.id)::int  AS nb_ressources,
               (SELECT count(*) FROM discussions di  WHERE di.cours_id = c.id)::int AS nb_discussions,
               (SELECT count(*) FROM cours_suivis cs WHERE cs.cours_id = c.id)::int AS nb_etudiants
        FROM cours c
        JOIN departements d ON d.id = c.departement_id
        LEFT JOIN cours_suivis s ON s.cours_id = c.id AND s.utilisateur_id = $1
        ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
        ORDER BY c.nom`, valeurs);

    res.json(rows.map(c => ({
        id: c.id,
        nom: c.nom,
        description: c.description,
        niveau: c.niveau,
        departement: c.departement,
        suivi: c.suivi,
        nbRessources: c.nb_ressources,
        nbDiscussions: c.nb_discussions,
        nbEtudiants: c.nb_etudiants
    })));
});

/* ---------- POST /:id/suivre ---------- */
router.post('/:id/suivre', async (req, res) => {
    const id = idValide(req.params.id);
    const { rowCount } = await db.query('SELECT 1 FROM cours WHERE id = $1', [id]);
    if (!rowCount) throw erreurClient('Cours introuvable', 404);

    // Déjà suivi : rien ne change (pas d'erreur si on clique deux fois)
    await db.query(`INSERT INTO cours_suivis (utilisateur_id, cours_id) VALUES ($1, $2)
                    ON CONFLICT DO NOTHING`, [req.session.utilisateurId, id]);
    res.json({ suivi: true });
});

/* ---------- DELETE /:id/suivre ---------- */
router.delete('/:id/suivre', async (req, res) => {
    const id = idValide(req.params.id);
    await db.query('DELETE FROM cours_suivis WHERE utilisateur_id = $1 AND cours_id = $2',
        [req.session.utilisateurId, id]);
    res.json({ suivi: false });
});

module.exports = router;
