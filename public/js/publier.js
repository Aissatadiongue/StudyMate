// =============================================================
// StudyMate – page Publier une ressource (tâche 8)
// Le fichier part avec le formulaire (FormData) ; le serveur vérifie
// son format, sa taille et son contenu. publier.html?cours=2 : cours déjà choisi
// =============================================================

const form = document.getElementById('form-publier');
const zoneErreur = document.getElementById('erreur');
const TAILLE_MAX = 10 * 1024 * 1024;   // 10 Mo, comme sur le serveur

function afficherErreur(message) {
    zoneErreur.textContent = message;
    zoneErreur.classList.toggle('hidden', !message);
}

// Type « Lien » : on demande une adresse web au lieu d'un fichier
function majTypeLien() {
    const estLien = form.type.value === 'lien';
    document.getElementById('zone-fichier').classList.toggle('hidden', estLien);
    document.getElementById('zone-lien').classList.toggle('hidden', !estLien);
}
form.type.addEventListener('change', majTypeLien);

// Cours et types venant de la base
api('/ressources/options')
    .then(({ cours, types }) => {
        cours.forEach(c => form.coursId.add(new Option(c.nom, c.id)));
        types.forEach(t => form.type.add(new Option(t.libelle, t.valeur)));
        const coursDemande = new URLSearchParams(location.search).get('cours');
        if (coursDemande) form.coursId.value = coursDemande;
        majTypeLien();
    })
    .catch(erreur => afficherErreur(erreur.message));

form.addEventListener('submit', async event => {
    event.preventDefault();
    afficherErreur('');

    // Vérifications rapides (le serveur refait toutes les vérifications)
    const estLien = form.type.value === 'lien';
    if (form.titre.value.trim().length < 3) return afficherErreur('Donnez un titre (3 caractères minimum).');
    if (!form.coursId.value) return afficherErreur('Choisissez un cours.');
    if (estLien && !/^https?:\/\//i.test(form.lien.value.trim())) return afficherErreur('Le lien doit commencer par https://');
    const fichier = form.fichier.files[0];
    if (!estLien && !fichier) return afficherErreur('Ajoutez un fichier.');
    if (!estLien && fichier.size > TAILLE_MAX) return afficherErreur('Fichier trop lourd : 10 Mo maximum.');

    const donnees = new FormData();
    donnees.append('titre', form.titre.value);
    donnees.append('coursId', form.coursId.value);
    donnees.append('type', form.type.value);
    donnees.append('description', form.description.value);
    if (estLien) donnees.append('lien', form.lien.value.trim());
    else donnees.append('fichier', fichier);

    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = true;
    bouton.textContent = 'Envoi en cours…';
    try {
        const { coursId } = await api('/ressources', { method: 'POST', body: donnees });
        // Retour à la liste, filtrée sur le cours de la ressource publiée
        window.location.href = '/ressources.html?cours=' + encodeURIComponent(coursId);
    } catch (erreur) {
        afficherErreur(erreur.message);
        bouton.disabled = false;
        bouton.textContent = 'Publier';
    }
});
