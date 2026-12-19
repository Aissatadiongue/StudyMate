// =============================================================
// /api/notifications – Notifications (tâche 12)
//
//   GET   /             mes 50 dernières notifications (+ nombre de non lues)
//   PATCH /:id/lue      marquer une notification comme lue
//   PATCH /lues         tout marquer comme lu
//
// Les notifications sont créées par server/notifications.js
// (nouvelle réponse à une discussion suivie, commentaire sur une ressource).
// Toutes les routes demandent d'être connecté.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');

const router = express.Router();
router.use(connexionRequise);

const TITRES = {
    reponse: 'Nouvelle réponse',
    like: 'Nouveau « J\'aime »',
    commentaire: 'Nouveau commentaire',
    nouvelle_ressource: 'Nouvelle ressource'
};

/* ---------- GET / ---------- */
router.get('/', async (req, res) => {
    const { rows } = await db.query(
        `SELECT id, type, message, lien, lue, date_creation FROM notifications
         WHERE utilisateur_id = $1 ORDER BY date_creation DESC LIMIT 50`,
        [req.session.utilisateurId]
    );
    res.json({
        nonLues: rows.filter(n => !n.lue).length,
        notifications: rows.map(n => ({
            id: n.id,
            titre: TITRES[n.type] || 'Notification',
            message: n.message,
            url: n.lien,
            lue: n.lue,
            date: n.date_creation
        }))
    });
});

/* ---------- PATCH /lues : tout marquer comme lu ---------- */
router.patch('/lues', async (req, res) => {
    await db.query('UPDATE notifications SET lue = true WHERE utilisateur_id = $1 AND NOT lue', [req.session.utilisateurId]);
    res.json({ lue: true });
});

/* ---------- PATCH /:id/lue ---------- */
router.patch('/:id/lue', async (req, res) => {
    const id = Number(req.params.id);
    // « AND utilisateur_id » : impossible de toucher aux notifications d'un autre
    const { rowCount } = Number.isInteger(id) && id > 0
        ? await db.query('UPDATE notifications SET lue = true WHERE id = $1 AND utilisateur_id = $2', [id, req.session.utilisateurId])
        : { rowCount: 0 };
    if (rowCount === 0) return res.status(404).json({ erreur: 'Notification introuvable' });
    res.json({ lue: true });
});

module.exports = router;
