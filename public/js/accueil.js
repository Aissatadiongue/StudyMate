// =============================================================
// StudyMate – page Accueil (après connexion)
// Pour l'instant : le bandeau « Bonjour … ». Les compteurs et les listes
// récentes arriveront avec le tableau de bord (tâche 10, GET /api/tableau-de-bord).
// =============================================================

// utilisateurConnecte vient de layout.js (GET /api/auth/moi, chargé une seule fois)
utilisateurConnecte
    .then(moi => {
        if (moi) document.getElementById('prenom').textContent = moi.prenom;
    })
    .catch(() => { /* erreur réseau : « Bonjour 👋 » sans prénom */ });
