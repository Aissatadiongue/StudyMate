// =============================================================
// StudyMate – en-tête et menu latéral des pages connectées
// La page doit contenir <header id="entete"> et <nav id="menu-lateral">
// =============================================================

// Icônes (style « lucide », traits de 2 px) : seulement le contenu du <svg>
const ICONES = {
    accueil: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    cours: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    ressources: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/>',
    entraide: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    etudiants: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    favoris: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    publier: '<path d="M12 5v14M5 12h14"/>',
    notifications: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    profil: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    parametres: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    deconnexion: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    recherche: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    logo: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>'
};

// <svg> complet pour une icône de la liste ci-dessus
function icone(nom, classes = 'h-5 w-5') {
    return `<svg class="${classes} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"`
        + ` stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nom]}</svg>`;
}

const LIENS_MENU = [
    { href: '/accueil.html', texte: 'Accueil', icone: 'accueil' },
    { href: '/cours.html', texte: 'Mes cours', icone: 'cours' },
    { href: '/ressources.html', texte: 'Ressources', icone: 'ressources' },
    { href: '/entraide.html', texte: 'Entraide', icone: 'entraide', aussi: ['/discussion.html', '/nouvelle-discussion.html'] },
    { href: '/etudiants.html', texte: 'Étudiants', icone: 'etudiants' },
    { href: '/favoris.html', texte: 'Favoris', icone: 'favoris' },
    { href: '/publier.html', texte: 'Publier', icone: 'publier' },
    { href: '/notifications.html', texte: 'Notifications', icone: 'notifications' },
    { href: '/profil.html', texte: 'Profil', icone: 'profil' },
    { href: '/parametres.html', texte: 'Paramètres', icone: 'parametres' }
];

function afficherMenu() {
    const menu = document.getElementById('menu-lateral');
    if (!menu) return; // page sans menu (pages publiques)

    // Une icône devant chaque lien ; le lien de la page actuelle est en violet (classe « actif »).
    // « aussi » : pages qui dépendent de ce lien (une discussion fait partie de l'Entraide)
    const estActif = lien => location.pathname === lien.href || (lien.aussi || []).includes(location.pathname);
    menu.innerHTML = LIENS_MENU
        .map(lien => `<a href="${lien.href}"${estActif(lien) ? ' class="actif" aria-current="page"' : ''}>`
            + `${icone(lien.icone)}<span>${lien.texte}</span></a>`)
        .join('')
        + `<a href="/connexion.html" id="lien-deconnexion">${icone('deconnexion')}<span>Déconnexion</span></a>`;

    // Sur téléphone (menu horizontal), on fait défiler jusqu'au lien de la page actuelle
    menu.querySelector('.actif')?.scrollIntoView({ inline: 'center', block: 'nearest' });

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

    // À gauche : logo et barre de recherche (décorative pour l'instant)
    entete.classList.add('flex', 'min-h-14', 'items-center', 'gap-4', 'px-4');
    entete.innerHTML = `
        <a href="/accueil.html" class="flex shrink-0 items-center gap-2 text-lg font-bold text-primaire md:w-[188px]">
            ${icone('logo', 'h-6 w-6')} StudyMate
        </a>
        <form class="relative hidden w-full max-w-md sm:block" role="search" onsubmit="return false">
            <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">${icone('recherche', 'h-4 w-4')}</span>
            <input type="search" class="champ pl-9" placeholder="Rechercher…" aria-label="Rechercher">
        </form>`;

    // À droite (tâche 5) : initiales et prénom de l'utilisateur connecté
    // (textContent et non innerHTML : un nom ne doit jamais être lu comme du HTML)
    const zoneUtilisateur = document.createElement('div');
    zoneUtilisateur.className = 'ml-auto flex h-full items-center gap-2 text-sm font-medium';
    const initiales = document.createElement('span');
    initiales.className = 'grid h-8 w-8 place-items-center rounded-full bg-primaire text-xs font-semibold text-white';
    const nom = document.createElement('span');
    zoneUtilisateur.append(initiales, nom);
    entete.append(zoneUtilisateur);

    utilisateurConnecte
        .then(moi => {
            if (!moi) return;   // redirection vers la connexion en cours
            if (moi.photo) {
                initiales.style.backgroundImage = `url("${encodeURI(moi.photo)}")`;
                initiales.classList.add('bg-cover', 'bg-center');
            } else {
                initiales.textContent = (moi.prenom[0] + moi.nom[0]).toUpperCase();
            }
            nom.textContent = moi.prenom;
        })
        .catch(() => { /* erreur réseau : en-tête sans nom */ });
}

afficherMenu();
afficherEntete();
