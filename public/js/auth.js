// =============================================================
// StudyMate – pages Connexion et Inscription (tâche 5)
// Le même fichier sert aux deux pages : il agit selon le formulaire présent.
// =============================================================

const PAGE_APRES_CONNEXION = '/accueil.html';

const formConnexion = document.getElementById('form-connexion');
const formInscription = document.getElementById('form-inscription');
const zoneErreur = document.getElementById('erreur');
const formMotDePasseOublie =
    document.getElementById('form-mot-de-passe-oublie');
const zoneConfirmation =
    document.getElementById('confirmation');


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

// Déjà connecté ? Redirection uniquement depuis Connexion ou Inscription
if (formConnexion || formInscription) {
    api('/auth/moi')
        .then(() => window.location.replace(PAGE_APRES_CONNEXION))
        .catch(() => { /* pas connecté : on reste sur la page */ });
}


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
// Prénom, nom, nom d'utilisateur et mot de passe suffisent ; le reste se complète dans le profil
if (formInscription) {
    formInscription.addEventListener('submit', async event => {
        event.preventDefault();
        afficherErreur('');
        const f = formInscription;

        // Vérifications rapides (le serveur refait toutes les vérifications)
        if (!f.checkValidity()) {
            const invalide = f.querySelector(':invalid');
            const nomChamp = f.querySelector(`label[for="${invalide.id}"]`)?.childNodes[0].textContent.trim() || 'Un champ';
            afficherErreur(`${nomChamp} : ${invalide.validationMessage}`);
            invalide.focus();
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
                    motDePasse: f.motDePasse.value,
                    courriel: f.courriel.value
                }
            });
            // Le compte est créé ET la session ouverte : on entre directement dans le site
            window.location.href = PAGE_APRES_CONNEXION;
        } catch (erreur) {
            afficherErreur(erreur.message);
            patienter(f, false);
        }
    });
}
/* ---------- Mot de passe oublié ---------- */
if (formMotDePasseOublie) {
    formMotDePasseOublie.addEventListener('submit', async event => {
        event.preventDefault();
        afficherErreur('');

        zoneConfirmation.textContent = '';
        zoneConfirmation.classList.add('hidden');

        const champCourriel =
            formMotDePasseOublie.elements.namedItem('courriel');
        const courriel = champCourriel.value.trim();

        if (!champCourriel.checkValidity() || !courriel) {
            afficherErreur('Entrez une adresse courriel valide.');
            champCourriel.focus();
            return;
        }

        patienter(formMotDePasseOublie, true);

        try {
            await api('/auth/mot-de-passe-oublie', {
                method: 'POST',
                body: { courriel }
            });

            zoneConfirmation.textContent =
                'Si un compte correspond à cette adresse, vous recevrez les instructions de réinitialisation.';
            zoneConfirmation.classList.remove('hidden');
            formMotDePasseOublie.reset();
        } catch (erreur) {
            afficherErreur(erreur.message || 'Une erreur est survenue. Réessayez.');
        } finally {
            patienter(formMotDePasseOublie, false);
        }
    });
}

