// =============================================================
// StudyMate – assistant d'entraide (tâche 11)
//
// Gratuit et toujours disponible : l'assistant cherche dans StudyMate les
// discussions résolues et les ressources qui ressemblent à la question,
// et les propose avec des liens. Aucune clé ni service extérieur.
// =============================================================
const db = require('./db');

const MAX_SUGGESTIONS = 3;   // par sorte (discussions, ressources)

// L'assistant ne dépend d'aucun service extérieur : il est toujours disponible
function disponible() {
    return true;
}

/* ---------- Recherche dans StudyMate ---------- */

// Mots trop courants pour dire de quoi parle une question
// (sinon « les » ou « comment » suffiraient à trouver n'importe quelle discussion)
const MOTS_VIDES = new Set(`les des une est sont pas que qui quoi quel quelle quels quelles comment pourquoi
    quand dans avec pour par sur sous mais donc car comme plus moins tres très bien aussi tout tous toute toutes
    mon mes ton tes son ses notre nos votre vos leur leurs cette ces cet celui celle ceux elle elles ils nous vous
    moi toi lui ont avoir faire fait fais être etre peut peux veux dois doit suis était arrive arrivez arriver
    comprends comprend comprendre compris aide aider besoin question questions problème probleme svp merci bonjour
    salut quelqu quelque chose exemple cours exercice exercices devoir travail plusieurs autre autres même meme
    entre faut ceci cela non oui alors encore déjà deja avant après apres`.split(/\s+/));

// Mots de la question → requête PostgreSQL « mot1 | mot2 | … » (au moins un mot en commun).
// Seulement des lettres et des chiffres : rien d'autre ne peut entrer dans la requête.
function motsCles(texte) {
    const mots = (texte.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(mot => !MOTS_VIDES.has(mot));
    return [...new Set(mots)].slice(0, 25).join(' | ');
}

async function chercher({ discussionId, titre, contenu, coursId }) {
    const requete = motsCles(`${titre} ${contenu}`);
    if (!requete) return { discussions: [], ressources: [] };

    // Recherche plein texte en français (« exercices » trouve « exercice »…),
    // les résultats du même cours d'abord, puis les plus proches
    const { rows: discussions } = await db.query(
        `SELECT d.id, d.titre, c.nom AS cours_nom
         FROM discussions d LEFT JOIN cours c ON c.id = d.cours_id,
              to_tsquery('french', $1) q
         WHERE d.resolue AND d.id <> $2
           AND to_tsvector('french', d.titre || ' ' || d.contenu) @@ q
         ORDER BY (d.cours_id IS NOT DISTINCT FROM $3) DESC,
                  ts_rank(to_tsvector('french', d.titre || ' ' || d.contenu), q) DESC
         LIMIT ${MAX_SUGGESTIONS}`,
        [requete, discussionId, coursId]
    );
    const { rows: ressources } = await db.query(
        `SELECT r.id, r.titre, c.nom AS cours_nom
         FROM ressources r JOIN cours c ON c.id = r.cours_id,
              to_tsquery('french', $1) q
         WHERE to_tsvector('french', r.titre || ' ' || coalesce(r.description, '')) @@ q
         ORDER BY (r.cours_id IS NOT DISTINCT FROM $2) DESC,
                  ts_rank(to_tsvector('french', r.titre || ' ' || coalesce(r.description, '')), q) DESC
         LIMIT ${MAX_SUGGESTIONS}`,
        [requete, coursId]
    );
    return { discussions, ressources };
}

// Les liens /discussion.html?id=… et /api/ressources/…/telecharger deviennent
// des liens cliquables sur la page (public/js/discussion.js)
function texteSuggestions({ discussions, ressources }) {
    const ligne = s => `• « ${s.titre} »${s.cours_nom ? ` (${s.cours_nom})` : ''}`;
    const blocs = [];
    if (discussions.length) {
        blocs.push('Discussions résolues qui ressemblent à votre question :\n'
            + discussions.map(d => `${ligne(d)} → /discussion.html?id=${d.id}`).join('\n'));
    }
    if (ressources.length) {
        blocs.push('Ressources qui peuvent vous aider :\n'
            + ressources.map(r => `${ligne(r)} → /api/ressources/${r.id}/telecharger`).join('\n'));
    }
    return blocs.join('\n\n');
}

/* ---------- Réponse complète ---------- */

// Renvoie le texte de la réponse, ou null si l'assistant n'a rien à proposer
async function repondre({ discussionId, titre, contenu, coursId }) {
    const suggestions = texteSuggestions(await chercher({ discussionId, titre, contenu, coursId }));
    if (!suggestions) return null;
    return `Voici ce que j'ai trouvé dans StudyMate.\n\n${suggestions}\n\n`
        + 'Ce sont des suggestions automatiques : les autres étudiants peuvent aussi vous répondre ci-dessous.';
}

module.exports = { disponible, repondre };
