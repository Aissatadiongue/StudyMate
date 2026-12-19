const contenu = document.querySelector('.contenu');

if (contenu) {
    const message = document.createElement('p');
    message.setAttribute('aria-live', 'polite');

    const liste = document.createElement('ul');
    liste.className = 'liste-favoris';

    contenu.append(message, liste);

    chargerFavoris();

    async function chargerFavoris() {
        message.textContent = 'Chargement des favoris…';
        liste.replaceChildren();

        try {
            const reponse = await api('/favoris');
            const favoris = Array.isArray(reponse)
                ? reponse
                : reponse.favoris ?? reponse.data ?? [];

            if (!favoris.length) {
                message.textContent = 'Vous n’avez pas encore de favoris.';
                return;
            }

            message.textContent = '';

            favoris.forEach(ajouterFavori);
        } catch (erreur) {
            message.textContent =
                erreur.message || 'Impossible de charger vos favoris.';
        }
    }

    function ajouterFavori(favori) {
        const id = favori.id ?? favori.favori_id;

        const carte = document.createElement('li');
        carte.className = 'carte-favori';

        const titre = document.createElement('h2');
        titre.textContent = favori.titre || 'Ressource sans titre';
        carte.appendChild(titre);

        if (favori.type) {
            const type = document.createElement('p');
            type.textContent = favori.type;
            carte.appendChild(type);
        }

        if (favori.description) {
            const description = document.createElement('p');
            description.textContent = favori.description;
            carte.appendChild(description);
        }

        const lienSecurise = obtenirLienSecurise(favori.url);

        if (lienSecurise) {
            const lien = document.createElement('a');
            lien.href = lienSecurise;
            lien.textContent = 'Consulter';
            carte.appendChild(lien);
        }

        const bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.textContent = 'Retirer des favoris';
        bouton.disabled = id == null;

        bouton.addEventListener('click', async () => {
            bouton.disabled = true;

            try {
                await api(`/favoris/${encodeURIComponent(id)}`, {
                    method: 'DELETE'
                });

                carte.remove();

                if (!liste.children.length) {
                    message.textContent = 'Vous n’avez pas encore de favoris.';
                }
            } catch (erreur) {
                message.textContent =
                    erreur.message || 'Impossible de retirer ce favori.';
                bouton.disabled = false;
            }
        });

        carte.appendChild(bouton);
        liste.appendChild(carte);
    }

    function obtenirLienSecurise(url) {
        if (!url) return null;

        try {
            const lien = new URL(url, window.location.origin);

            if (lien.protocol === 'http:' || lien.protocol === 'https:') {
                return lien.href;
            }
        } catch {
            return null;
        }

        return null;
    }
}
