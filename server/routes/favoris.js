// =============================================================
// /api/favoris – Favoris : ressources et discussions (tâche 10)
//
//   GET    /                    mes favoris, les plus récents en premier
//   POST   /ressources/:id      ajouter / retirer une ressource (bascule)
//   POST   /discussions/:id     ajouter / retirer une discussion (bascule)
//   DELETE /:cle                retirer un favori (cle = "ressource-12" ou "discussion-5")
//
// Toutes les routes demandent d'être connecté.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');

const router = express.Router();
router.use(connexionRequise);

// Table et colonne de chaque sorte de favori (noms fixes, jamais venant de la requête)
const SORTES = {
    ressource: { table: 'favoris_ressources', colonne: 'ressource_id', nom: 'Ressource' },
    discussion: { table: 'favoris_discussions', colonne: 'discussion_id', nom: 'Discussion' }
};

function idValide(texte) {
    const id = Number(texte);
    return Number.isInteger(id) && id > 0 ? id : null;
}

/* ---------- GET / ---------- */
router.get('/', async (req, res) => {
    const { rows } = await db.query(
        `SELECT 'ressource' AS sorte, r.id, r.titre, r.description, c.nom AS cours_nom, f.date_ajout
         FROM favoris_ressources f
         JOIN ressources r ON r.id = f.ressource_id
         JOIN cours c ON c.id = r.cours_id
         WHERE f.utilisateur_id = $1
         UNION ALL
         SELECT 'discussion', d.id, d.titre, left(d.contenu, 160), c.nom, f.date_ajout
         FROM favoris_discussions f
         JOIN discussions d ON d.id = f.discussion_id
         LEFT JOIN cours c ON c.id = d.cours_id
         WHERE f.utilisateur_id = $1
         ORDER BY date_ajout DESC`,
        [req.session.utilisateurId]
    );
    res.json(rows.map(f => ({
        id: `${f.sorte}-${f.id}`,
        titre: f.titre,
        type: [SORTES[f.sorte].nom, f.cours_nom].filter(Boolean).join(' · '),
        description: f.description,
        url: f.sorte === 'ressource' ? `/api/ressources/${f.id}/telecharger` : `/discussion.html?id=${f.id}`,
        dateAjout: f.date_ajout
    })));
});

/* ---------- POST /ressources/:id et /discussions/:id : bascule ---------- */
for (const sorte of Object.keys(SORTES)) {
    router.post(`/${sorte}s/:id`, async (req, res) => {
        const id = idValide(req.params.id);
        if (!id) return res.status(404).json({ erreur: `${SORTES[sorte].nom} introuvable` });
        const { table, colonne } = SORTES[sorte];
        const moi = req.session.utilisateurId;

        // Même principe que « J'aime » : on retire, et si rien n'était là, on ajoute
        const retire = await db.query(`DELETE FROM ${table} WHERE utilisateur_id = $1 AND ${colonne} = $2`, [moi, id]);
        if (retire.rowCount === 0) {
            try {
                await db.query(`INSERT INTO ${table} (utilisateur_id, ${colonne}) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [moi, id]);
            } catch (erreur) {
                if (erreur.code === '23503') return res.status(404).json({ erreur: `${SORTES[sorte].nom} introuvable` });
                throw erreur;
            }
        }
        res.json({ favori: retire.rowCount === 0 });
    });
}

/* ---------- DELETE /:cle ---------- */
router.delete('/:cle', async (req, res) => {
    const [sorte, texteId] = String(req.params.cle).split('-');
    const id = idValide(texteId);
    if (!SORTES[sorte] || !id) return res.status(404).json({ erreur: 'Favori introuvable' });
    const { table, colonne } = SORTES[sorte];
    await db.query(`DELETE FROM ${table} WHERE utilisateur_id = $1 AND ${colonne} = $2`, [req.session.utilisateurId, id]);
    res.json({ retire: true });
});

module.exports = router;
