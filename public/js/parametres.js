const contenu = document.querySelector('.contenu');

if (contenu) {
    const message = document.createElement('p');
    message.setAttribute('aria-live', 'polite');
    message.className = 'mb-4 text-sm';

    const formulaire = document.createElement('form');
    formulaire.className = 'carte grid max-w-xl gap-4 p-6';
    formulaire.noValidate = true;

    formulaire.innerHTML = `
        <div>
            <label for="param-prenom" class="etiquette">Prénom</label>
            <input id="param-prenom" name="prenom" type="text"
                   class="champ" maxlength="50" autocomplete="given-name">
        </div>

        <div>
            <label for="param-nom" class="etiquette">Nom</label>
            <input id="param-nom" name="nom" type="text"
                   class="champ" maxlength="50" autocomplete="family-name">
        </div>

        <div>
            <label for="param-programme" class="etiquette">Programme</label>
            <input id="param-programme" name="programme" type="text"
                   class="champ" maxlength="100">
        </div>

        <div>
            <label for="param-niveau" class="etiquette">Niveau d’études</label>
            <select id="param-niveau" name="niveau" class="champ">
                <option value="">Choisir un niveau</option>
                <option value="Baccalauréat">Baccalauréat</option>
                <option value="Certificat">Certificat</option>
                <option value="Maîtrise">Maîtrise</option>
                <option value="Doctorat">Doctorat</option>
            </select>
        </div>

        <div>
            <label for="param-bio" class="etiquette">Présentation</label>
            <textarea id="param-bio" name="bio" class="champ"
                      rows="4" maxlength="1000"></textarea>
        </div>

        <button class="btn btn-primaire justify-self-start" type="submit">Enregistrer les modifications</button>
    `;

    contenu.append(message, formulaire);

    chargerParametres();

    formulaire.addEventListener('submit', enregistrerParametres);

    async function chargerParametres() {
        message.textContent = 'Chargement des paramètres…';

        try {
            const profil = await api('/utilisateurs/moi');

            formulaire.elements.prenom.value = profil.prenom ?? '';
            formulaire.elements.nom.value = profil.nom ?? '';
            formulaire.elements.programme.value = profil.programme ?? '';
            formulaire.elements.niveau.value = profil.niveauEtudes ?? '';
            formulaire.elements.bio.value = profil.presentation ?? '';

            message.textContent = '';
        } catch (erreur) {
            message.textContent =
                erreur.message || 'Impossible de charger vos paramètres.';
        }
    }

    async function enregistrerParametres(event) {
        event.preventDefault();
        message.textContent = '';

        // Noms attendus par le serveur (PATCH /api/utilisateurs/moi)
        const donnees = {
            prenom: formulaire.elements.prenom.value.trim(),
            nom: formulaire.elements.nom.value.trim(),
            programme: formulaire.elements.programme.value.trim(),
            niveauEtudes: formulaire.elements.niveau.value,
            presentation: formulaire.elements.bio.value.trim()
        };

        if (!donnees.prenom || !donnees.nom) {
            message.textContent = 'Veuillez saisir votre prénom et votre nom.';
            formulaire.elements[donnees.prenom ? 'nom' : 'prenom'].focus();
            return;
        }

        const bouton = formulaire.querySelector('button[type="submit"]');
        bouton.disabled = true;
        bouton.textContent = 'Enregistrement…';

        try {
            // api() transforme lui-même l'objet en JSON : pas de JSON.stringify ici
            await api('/utilisateurs/moi', { method: 'PATCH', body: donnees });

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
