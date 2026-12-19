const contenu = document.querySelector('.contenu');

if (contenu) {
    const message = document.createElement('p');
    message.setAttribute('aria-live', 'polite');

    const liste = document.createElement('ul');
    liste.className = 'liste-notifications';

    contenu.append(message, liste);

    chargerNotifications();

    async function chargerNotifications() {
        message.textContent = 'Chargement des notifications…';
        liste.replaceChildren();

        try {
            const reponse = await api('/notifications');
            const notifications = Array.isArray(reponse)
                ? reponse
                : reponse.notifications ?? reponse.data ?? [];

            if (notifications.length === 0) {
                message.textContent = 'Vous n’avez aucune notification.';
                return;
            }

            message.textContent = '';
            notifications.forEach(afficherNotification);
        } catch (erreur) {
            message.textContent =
                erreur.message || 'Impossible de charger les notifications.';
        }
    }

    function afficherNotification(notification) {
        const element = document.createElement('li');
        const estLue = notification.lue ?? notification.read ?? false;

        element.className = estLue
            ? 'notification notification-lue'
            : 'notification notification-non-lue';

        const titre = document.createElement('h2');
        titre.textContent = notification.titre || 'Notification';
        element.appendChild(titre);

        if (notification.message) {
            const texte = document.createElement('p');
            texte.textContent = notification.message;
            element.appendChild(texte);
        }

        const dateTexte = notification.date || notification.created_at;
        if (dateTexte) {
            const date = document.createElement('time');
            date.textContent = formaterDate(dateTexte);
            date.dateTime = dateTexte;
            element.appendChild(date);
        }

        if (!estLue && notification.id != null) {
            const bouton = document.createElement('button');
            bouton.type = 'button';
            bouton.textContent = 'Marquer comme lue';

            bouton.addEventListener('click', async () => {
                bouton.disabled = true;

                try {
                    await api(
                        `/notifications/${encodeURIComponent(notification.id)}/lue`,
                        { method: 'PATCH' }
                    );

                    element.classList.remove('notification-non-lue');
                    element.classList.add('notification-lue');
                    bouton.remove();
                } catch (erreur) {
                    message.textContent =
                        erreur.message || 'Impossible de mettre à jour la notification.';
                    bouton.disabled = false;
                }
            });

            element.appendChild(bouton);
        }

        const url = obtenirLienSecurise(notification.url);
        if (url) {
            const lien = document.createElement('a');
            lien.href = url;
            lien.textContent = 'Voir';
            element.appendChild(lien);
        }

        liste.appendChild(element);
    }

    function formaterDate(valeur) {
        const date = new Date(valeur);

        if (Number.isNaN(date.getTime())) {
            return valeur;
        }

        return new Intl.DateTimeFormat('fr-FR', {
            dateStyle: 'medium',
            timeStyle: 'short'
        }).format(date);
    }

    function obtenirLienSecurise(url) {
        if (!url) return null;

        try {
            const lien = new URL(url, window.location.origin);
            return ['http:', 'https:'].includes(lien.protocol) ? lien.href : null;
        } catch {
            return null;
        }
    }
}
