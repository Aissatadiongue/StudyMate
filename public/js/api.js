// =============================================================
// StudyMate – appels au serveur
// Toutes les pages passent par api() pour parler à /api/...
//
// Exemples :
//   const cours = await api('/cours');
//   await api('/auth/connexion', { method: 'POST', body: { courriel, motDePasse } });
// En cas d'erreur, api() lance une Error avec le message du serveur.
// =============================================================

// Pages accessibles sans être connecté : pas de redirection sur une erreur 401
const PAGES_PUBLIQUES = ['/', '/index.html', '/connexion.html', '/inscription.html', '/mot-de-passe-oublie.html'];

// Rend un texte sûr avant de l'insérer dans du HTML (innerHTML) :
// un nom comme « <script>… » s'affiche tel quel au lieu de s'exécuter.
function echapper(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Photo ronde si elle existe, sinon les initiales sur fond violet.
// taille : classes Tailwind de largeur/hauteur (ex. 'h-10 w-10 text-sm')
function avatar(personne, taille = 'h-10 w-10 text-sm') {
    if (personne.photo) {
        const url = encodeURI(personne.photo).replace(/'/g, '%27');
        return `<span class="${taille} inline-block shrink-0 rounded-full bg-cover bg-center" style="background-image:url('${url}')" aria-hidden="true"></span>`;
    }
    const initiales = echapper(((personne.prenom || '?')[0] + (personne.nom || '')[0]).toUpperCase());
    return `<span class="${taille} grid shrink-0 place-items-center rounded-full bg-primaire font-semibold text-white" aria-hidden="true">${initiales}</span>`;
}

// Date relative comme sur la maquette : « à l'instant », « il y a 5 min », « il y a 2 h », « il y a 3 jours »
function ilYa(date) {
    const secondes = Math.max(0, (Date.now() - new Date(date)) / 1000);
    if (secondes < 60) return 'à l\'instant';
    if (secondes < 3600) return `il y a ${Math.floor(secondes / 60)} min`;
    if (secondes < 86400) return `il y a ${Math.floor(secondes / 3600)} h`;
    const jours = Math.floor(secondes / 86400);
    if (jours < 7) return jours === 1 ? 'hier' : `il y a ${jours} jours`;
    return new Date(date).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' });
}

async function api(chemin, options = {}) {
    const estFormulaire = options.body instanceof FormData;

    const reponse = await fetch('/api' + chemin, {
        ...options,
        credentials: 'same-origin', // envoie le cookie de session
        headers: estFormulaire ? options.headers : { 'Content-Type': 'application/json', ...options.headers },
        body: estFormulaire || options.body === undefined ? options.body : JSON.stringify(options.body)
    });

    // Session expirée sur une page réservée aux connectés : retour à la connexion
    if (reponse.status === 401 && !PAGES_PUBLIQUES.includes(location.pathname)) {
        window.location.href = '/connexion.html';
        return;
    }

    const donnees = await reponse.json().catch(() => null);
    if (!reponse.ok) {
        throw new Error(donnees?.erreur || 'Une erreur est survenue');
    }
    return donnees;
}
