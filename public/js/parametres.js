const contenu = document.querySelector('.contenu');

if (contenu) {
    const message = document.createElement('p');
    message.setAttribute('aria-live', 'polite');
    message.className = 'mb-4 text-sm';

    const formulaire = document.createElement('form');
    formulaire.className = 'carte grid gap-4';
    formulaire.noValidate = true;

    formulaire.innerHTML = `
        <div>
            <label for="param-nom">Nom</label>
            <input id="param-nom" name="nom" type="text"
                   class="champ" maxlength="100" autocomplete="name">
        </div>

        <div>
            <label for="param-programme">Programme</label>
            <input id="param-programme" name="programme" type="text"
                   class="champ" maxlength="100">
        </div>

        <div>
            <label for="param-niveau">Niveau d’études</label>
            <select id="param-niveau" name="niveau" class="champ">
                <option value="">Choisir un niveau</option>
                <option value="Baccalauréat">Baccalauréat</option>
                <option value="Certificat">Certificat</option>
                <option value="Maîtrise">Maîtrise</option>
                <option value="Doctorat">Doctorat</option>
            </select>
        </div>

        <div>
            <label for="param-bio">Présentation</label>
            <textarea id="param-bio" name="bio" class="champ"
                      rows="4" maxlength="500"></textarea>
        </div>

        <label>
            <input name="notifications" type="checkbox">
            Recevoir des notifications
        </label>

        <button class="bouton" type="submit">Enregistrer les modifications</button>
    `;

    contenu.append(message, formulaire);

    chargerParametres();

    formulaire.addEventListener('submit', enregistrerParametres);

    async function chargerParametres() {
        message.textContent = 'Chargement des paramètres…';

        try {
            const reponse = await api('/utilisateur/profil');
            const profil = reponse.profil ?? reponse.data ?? reponse;

            formulaire.elements.nom.value = profil.nom ?? '';
            formulaire.elements.programme.value = profil.programme ?? '';
            formulaire.elements.niveau.value = profil.niveau ?? '';
            formulaire.elements.bio.value = profil.bio ?? '';
            formulaire.elements.notifications.checked =
                profil.notifications ?? true;

            message.textContent = '';
        } catch (erreur) {
            message.textContent =
                erreur.message || 'Impossible de charger vos paramètres.';
        }
    }

    async function enregistrerParametres(event) {
        event.preventDefault();
        message.textContent = '';

        const donnees = {
            nom: formulaire.elements.nom.value.trim(),
            programme: formulaire.elements.programme.value.trim(),
            niveau: formulaire.elements.niveau.value,
            bio: formulaire.elements.bio.value.trim(),
            notifications: formulaire.elements.notifications.checked
        };

        if (!donnees.nom) {
            message.textContent = 'Veuillez saisir votre nom.';
            formulaire.elements.nom.focus();
            return;
        }

        const bouton = formulaire.querySelector('button[type="submit"]');
        bouton.disabled = true;
        bouton.textContent = 'Enregistrement…';

        try {
            await api('/utilisateur/profil', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(donnees)
            });

            message.textContent = 'Vos paramètres ont été enregistrés.';
        } catch (erreur) {
            message.textContent =
                erreur.message || 'Impossible d’enregistrer vos paramètres.';
        } finally {
            bouton.disabled = false;
            bouton.textContent = 'Enregistrer les modifications';
        }
    }
}
