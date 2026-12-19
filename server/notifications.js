// =============================================================
// StudyMate – création des notifications (tâche 12)
// Appelé par les routes quand quelque chose arrive à un étudiant.
// Une notification qui échoue ne doit jamais faire échouer l'action
// principale (répondre, commenter) : l'erreur est seulement affichée.
// =============================================================
const db = require('./db');

// Nouvelle réponse : prévient ceux qui suivent la discussion, sauf celui qui a répondu
async function nouvelleReponse(discussionId, auteurId, estIa = false) {
    try {
        await db.query(
            `INSERT INTO notifications (utilisateur_id, type, message, lien)
             SELECT s.utilisateur_id, 'reponse',
                    CASE WHEN $3 THEN 'L''assistant IA a répondu à « ' || d.titre || ' »'
                         ELSE u.prenom || ' a répondu à « ' || d.titre || ' »' END,
                    '/discussion.html?id=' || d.id
             FROM discussion_abonnements s
             JOIN discussions d ON d.id = s.discussion_id
             JOIN utilisateurs u ON u.id = $2
             WHERE s.discussion_id = $1 AND s.utilisateur_id <> $2`,
            [discussionId, auteurId, estIa]
        );
    } catch (erreur) {
        console.error('Notification (réponse) :', erreur.message);
    }
}

// Nouveau commentaire : prévient l'auteur de la ressource (sauf s'il commente lui-même)
async function nouveauCommentaire(ressourceId, auteurId) {
    try {
        await db.query(
            `INSERT INTO notifications (utilisateur_id, type, message, lien)
             SELECT r.auteur_id, 'commentaire',
                    u.prenom || ' a commenté votre ressource « ' || r.titre || ' »',
                    '/ressources.html?cours=' || r.cours_id
             FROM ressources r JOIN utilisateurs u ON u.id = $2
             WHERE r.id = $1 AND r.auteur_id <> $2`,
            [ressourceId, auteurId]
        );
    } catch (erreur) {
        console.error('Notification (commentaire) :', erreur.message);
    }
}

module.exports = { nouvelleReponse, nouveauCommentaire };
