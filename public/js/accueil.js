async function chargerDonneesAccueil() {
    try {
        // Supposons que ces endpoints existent et retournent des tableaux
        const mesCours = await api('/cours/mes-cours');
        afficherCours(mesCours);

        const notifications = await api('/notifications/recentes');
        afficherNotifications(notifications);

    } catch (err) {
        console.error('Erreur chargement accueil:', err);
        afficherErreur('Impossible de charger les données, réessayez plus tard.');
    }
}

function afficherCours(cours) {
    const conteneur = document.getElementById('liste-cours');
    if (!conteneur) return;

    if (!cours.length) {
        conteneur.innerHTML = '<p>Aucun cours trouvé.</p>';
        return;
    }

    conteneur.innerHTML = cours.map(c => `
        <div class="p-4 border rounded mb-2 bg-white shadow-sm">
            <h3 class="font-semibold">${c.nom}</h3>
            <p class="text-sm text-gray-600">${c.description || ''}</p>
        </div>
    `).join('');
}

function afficherNotifications(notifs) {
    const conteneur = document.getElementById('liste-notifications');
    if (!conteneur) return;

    if (!notifs.length) {
        conteneur.innerHTML = '<p>Aucune notification récente.</p>';
        return;
    }

    conteneur.innerHTML = notifs.map(n => `
        <div class="p-3 border-b last:border-b-0 bg-white shadow-sm">
            <p>${n.message}</p>
            <small class="text-xs text-gray-400">${new Date(n.date).toLocaleString()}</small>
        </div>
    `).join('');
}

function afficherErreur(msg) {
    alert(msg); // Simple alerte, tu peux créer une zone dédiée dans ta page si tu veux plus joli
}

window.addEventListener('DOMContentLoaded', () => {
    chargerDonneesAccueil();
});
