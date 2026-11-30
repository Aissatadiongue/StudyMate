// =============================================================
// StudyMate – pages Connexion et Inscription (tâche 5)
// Le même fichier sert aux deux pages : il agit selon le formulaire présent.
// =============================================================

const PAGE_APRES_CONNEXION = '/accueil.html';

const formConnexion = document.getElementById('form-connexion');
const formInscription = document.getElementById('form-inscription');
const zoneErreur = document.getElementById('erreur');

function afficherErreur(message) {
    zoneErreur.textContent = message;
    zoneErreur.classList.toggle('hidden', !message);
}

// Pendant l'envoi : bouton désactivé pour éviter un double clic
function patienter(form, enCours) {
    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = enCours;
    bouton.classList.toggle('opacity-60', enCours);
}

// Déjà connecté ? Inutile de rester sur ces pages
api('/auth/moi')
    .then(() => window.location.replace(PAGE_APRES_CONNEXION))
    .catch(() => { /* pas connecté : on reste sur la page */ });

/* ---------- Connexion ---------- */
if (formConnexion) {
    formConnexion.addEventListener('submit', async event => {
        event.preventDefault();
        afficherErreur('');

        const identifiant = formConnexion.identifiant.value.trim();
        const motDePasse = formConnexion.motDePasse.value;
        if (!identifiant || !motDePasse) {
            afficherErreur('Entrez votre identifiant et votre mot de passe.');
            return;
        }

        patienter(formConnexion, true);
        try {
            await api('/auth/connexion', {
                method: 'POST',
                body: { identifiant, motDePasse, seSouvenir: formConnexion.seSouvenir.checked }
            });
            window.location.href = PAGE_APRES_CONNEXION;
        } catch (erreur) {
            afficherErreur(erreur.message);
            formConnexion.motDePasse.value = '';
            formConnexion.motDePasse.focus();
            patienter(formConnexion, false);
        }
    });
}

/* ---------- Inscription ---------- */
if (formInscription) {
    // Liste des départements
    api('/auth/departements')
        .then(departements => {
            const liste = formInscription.departementId;
            departements.forEach(dep => liste.add(new Option(dep.nom, dep.id)));
        })
        .catch(() => { /* la liste reste vide : le champ est facultatif */ });

    formInscription.addEventListener('submit', async event => {
        event.preventDefault();
        afficherErreur('');
        const f = formInscription;

        // Vérifications rapides (le serveur refait toutes les vérifications)
        if (!f.checkValidity()) {
            const invalide = f.querySelector(':invalid');
            const nomChamp = f.querySelector(`label[for="${invalide.id}"]`)?.textContent.trim() || 'Un champ';
            afficherErreur(`${nomChamp} : ${invalide.validationMessage}`);
            invalide.focus();
            return;
        }
        if (f.motDePasse.value !== f.confirmation.value) {
            afficherErreur('Les deux mots de passe ne sont pas identiques.');
            f.confirmation.focus();
            return;
        }

        patienter(f, true);
        try {
            await api('/auth/inscription', {
                method: 'POST',
                body: {
                    prenom: f.prenom.value,
                    nom: f.nom.value,
                    nomUtilisateur: f.nomUtilisateur.value,
                    courriel: f.courriel.value,
                    motDePasse: f.motDePasse.value,
                    etablissement: f.etablissement.value,
                    niveauEtudes: f.niveauEtudes.value,
                    departementId: f.departementId.value || null
                }
            });
            window.location.href = PAGE_APRES_CONNEXION;
        } catch (erreur) {
            afficherErreur(erreur.message);
            patienter(f, false);
        }
    });
}
