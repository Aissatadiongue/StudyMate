// =============================================================
// Bloque l'accès aux routes si l'utilisateur n'est pas connecté
// Utilisation : router.get('/', connexionRequise, (req, res) => ...)
//
// Au passage, note la dernière activité de l'utilisateur (badge « En ligne »
// des profils), au plus une fois par minute pour ne pas surcharger la base.
// =============================================================
const db = require('../db');

const MINUTE = 60 * 1000;

function connexionRequise(req, res, next) {
    if (!req.session.utilisateurId) {
        return res.status(401).json({ erreur: 'Vous devez être connecté' });
    }

    const maintenant = Date.now();
    if (!req.session.activiteNotee || maintenant - req.session.activiteNotee > MINUTE) {
        req.session.activiteNotee = maintenant;
        db.query('UPDATE utilisateurs SET derniere_activite = now() WHERE id = $1', [req.session.utilisateurId])
            .catch(err => console.error('derniere_activite :', err.message)); // sans bloquer la requête
    }
    next();
}

module.exports = connexionRequise;
