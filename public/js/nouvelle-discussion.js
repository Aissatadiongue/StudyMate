// =============================================================
// StudyMate – page Nouvelle discussion (tâche 9)
// nouvelle-discussion.html?cours=3 : le cours est déjà choisi
// =============================================================

const form = document.getElementById('form-discussion');
const zoneErreur = document.getElementById('erreur');

function afficherErreur(message) {
    zoneErreur.textContent = message;
    zoneErreur.classList.toggle('hidden', !message);
}

// Cours et catégories
api('/discussions/options')
    .then(({ cours, categories }) => {
        categories.forEach(c => form.categorie.add(new Option(c.libelle, c.valeur)));
        cours.forEach(c => form.cours.add(new Option(c.nom, c.id)));
        const coursDemande = new URLSearchParams(location.search).get('cours');
        if (coursDemande) form.cours.value = coursDemande;
    })
    .catch(erreur => afficherErreur(erreur.message));

form.addEventListener('submit', async event => {
    event.preventDefault();
    afficherErreur('');

    // Vérifications rapides (le serveur refait toutes les vérifications)
    if (!form.checkValidity()) {
        const invalide = form.querySelector(':invalid');
        const nomChamp = form.querySelector(`label[for="${invalide.id}"]`)?.childNodes[0].textContent.trim() || 'Un champ';
        afficherErreur(`${nomChamp} : ${invalide.validationMessage}`);
        invalide.focus();
        return;
    }

    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = true;
    try {
        const { id } = await api('/discussions', {
            method: 'POST',
            body: {
                titre: form.titre.value,
                categorie: form.categorie.value,
                coursId: form.cours.value || null,
                contenu: form.contenu.value
            }
        });
        window.location.href = '/discussion.html?id=' + encodeURIComponent(id);
    } catch (erreur) {
        afficherErreur(erreur.message);
        bouton.disabled = false;
    }
});
