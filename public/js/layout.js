// =============================================================
// StudyMate – en-tête et menu latéral des pages connectées
// La page doit contenir <header id="entete"> et <nav id="menu-lateral">
// =============================================================

const LIENS_MENU = [
{ href: '/accueil.html', texte: 'Accueil', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/cours.html', texte: 'Mes cours', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/ressources.html', texte: 'Ressources', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/entraide.html', texte: 'Entraide', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/etudiants.html', texte: 'Étudiants', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/favoris.html', texte: 'Favoris', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/publier.html', texte: 'Publier', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/notifications.html', texte: 'Notifications', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/profil.html', texte: 'Profil', icone: '<svg class="w-5 h-5" ...>...</svg>' },
{ href: '/parametres.html', texte: 'Paramètres', icone: '<svg class="w-5 h-5" ...>...</svg>' }
];

function afficherMenu() {
const menu = document.getElementById('menu-lateral');
if (!menu) return; // page sans menu (pages publiques)

// TODO (tâche 4) : ajouter les icônes devant chaque lien
menu.innerHTML = LIENS_MENU
.map(lien => `<a href="${lien.href}"${location.pathname === lien.href ? ' class="actif"' : ''}>${lien.texte}</a>`)
.join('') + '<a href="/connexion.html" id="lien-deconnexion">Déconnexion</a>';

// Déconnexion (tâche 5) : on détruit la session sur le serveur, puis retour à la connexion
document.getElementById('lien-deconnexion').addEventListener('click', async event => {
event.preventDefault();
try {
await api('/auth/deconnexion', { method: 'POST' });
} finally {
window.location.href = '/connexion.html';
}
});
}

// Utilisateur connecté, chargé une seule fois pour toute la page.
// Les autres scripts peuvent faire : const moi = await utilisateurConnecte;
// Pas connecté : api() renvoie automatiquement vers /connexion.html.
const utilisateurConnecte = api('/auth/moi');

function afficherEntete() {
const entete = document.getElementById('entete');
if (!entete) return;

// TODO (tâche 4) : logo et barre de recherche à gauche
// Tâche 5 : nom et initiales de l'utilisateur connecté, à droite
// (textContent et non innerHTML : un nom ne doit jamais être lu comme du HTML)
const zoneUtilisateur = document.createElement('div');
zoneUtilisateur.className = 'ml-auto flex h-full items-center gap-2 px-6 text-sm font-medium';
const initiales = document.createElement('span');
initiales.className = 'grid h-8 w-8 place-items-center rounded-full bg-primaire text-xs font-semibold text-white';
const nom = document.createElement('span');
zoneUtilisateur.append(initiales, nom);
entete.classList.add('flex');
entete.append(zoneUtilisateur);

utilisateurConnecte
.then(moi => {
if (!moi) return; // redirection vers la connexion en cours
initiales.textContent = (moi.prenom[0] + moi.nom[0]).toUpperCase();
nom.textContent = moi.prenom;
})
.catch(() => { /* erreur réseau : en-tête sans nom */ });
}

afficherMenu();
afficherEntete();