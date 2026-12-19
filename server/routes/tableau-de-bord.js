// =============================================================
// /api/tableau-de-bord – Tableau de bord de la page Accueil (tâche 10)
//
//   GET /   compteurs, ressources et discussions récentes, notifications non lues
//
// Les ressources et discussions récentes viennent des cours suivis par
// l'étudiant ; s'il ne suit encore aucun cours, de tous les cours.
// Les noms des champs sont ceux attendus par public/js/accueil.js.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');

const router = express.Router();
router.use(connexionRequise);

const NB_RECENTS = 5;

router.get('/', async (req, res) => {
    const moi = req.session.utilisateurId;

    const { rows: [c] } = await db.query(
        `SELECT u.prenom,
                (SELECT count(*)::int FROM cours_suivis WHERE utilisateur_id = $1) AS cours_suivis,
                (SELECT count(*)::int FROM ressources WHERE auteur_id = $1) AS ressources,
                (SELECT count(*)::int FROM discussions WHERE auteur_id = $1) AS discussions,
                (SELECT count(*)::int FROM favoris_ressources WHERE utilisateur_id = $1)
                  + (SELECT count(*)::int FROM favoris_discussions WHERE utilisateur_id = $1) AS favoris,
                (SELECT count(*)::int FROM notifications WHERE utilisateur_id = $1 AND NOT lue) AS notifications
         FROM utilisateurs u WHERE u.id = $1`,
        [moi]
    );
    const suitDesCours = c.cours_suivis > 0;

    // $2 = false : pas de filtre par cours (l'étudiant ne suit encore rien)
    const filtreCours = `(NOT $2 OR %s IN (SELECT cours_id FROM cours_suivis WHERE utilisateur_id = $1))`;

    const { rows: ressources } = await db.query(
        `SELECT r.id, r.titre, r.cours_id, co.nom AS nom_cours
         FROM ressources r JOIN cours co ON co.id = r.cours_id
         WHERE ${filtreCours.replace('%s', 'r.cours_id')}
         ORDER BY r.date_publication DESC LIMIT ${NB_RECENTS}`,
        [moi, suitDesCours]
    );
    const { rows: discussions } = await db.query(
        `SELECT d.id, d.titre, d.resolue,
                (SELECT count(*)::int FROM reponses rep WHERE rep.discussion_id = d.id) AS nb_reponses
         FROM discussions d
         WHERE ${filtreCours.replace('%s', 'd.cours_id')}
         ORDER BY d.date_creation DESC LIMIT ${NB_RECENTS}`,
        [moi, suitDesCours]
    );

    res.json({
        utilisateur: { prenom: c.prenom },
        compteurs: {
            coursSuivis: c.cours_suivis,
            ressources: c.ressources,
            discussions: c.discussions,
            favoris: c.favoris
        },
        suitAuMoinsUnCours: suitDesCours,
        ressourcesRecentes: ressources.map(r => ({ id: r.id, titre: r.titre, coursId: r.cours_id, nomCours: r.nom_cours })),
        discussionsRecentes: discussions.map(d => ({ id: d.id, titre: d.titre, resolue: d.resolue, nombreReponses: d.nb_reponses })),
        notificationsNonLues: c.notifications
    });
});

module.exports = router;
