const ressources = [
    {
        titre: 'Résumé HTML et CSS',
        cours: 'Programmation Web',
        type: 'Résumé',
        auteur: 'Aissata',
        description: 'Résumé des notions principales du cours.'
    },
    {
        titre: 'Introduction aux réseaux',
        cours: 'Réseaux',
        type: 'Notes de cours',
        auteur: 'Kader',
        description: 'Notes concernant les réseaux informatiques.'
    },
    {
        titre: 'Exercices SQL',
        cours: 'Base de données',
        type: 'Exercices',
        auteur: 'Aissata',
        description: 'Série d’exercices sur les requêtes SQL.'
    }
];

const liste = document.getElementById('liste-ressources');
const recherche = document.getElementById('recherche-ressource');
const filtre = document.getElementById('filtre-cours');
const message = document.getElementById('message-ressource');

function afficherRessources() {
    const texte = recherche.value.toLowerCase().trim();
    const cours = filtre.value;

    const resultat = ressources.filter(ressource => {
        const correspondTexte =
            `${ressource.titre} ${ressource.description} ${ressource.type}`
                .toLowerCase()
                .includes(texte);

        return correspondTexte && (!cours || ressource.cours === cours);
    });

    liste.innerHTML = '';

    if (resultat.length === 0) {
        message.textContent = 'Aucune ressource trouvée.';
        message.classList.remove('hidden');
        return;
    }

    message.classList.add('hidden');

    resultat.forEach(ressource => {
        const carte = document.createElement('article');
        carte.className = 'rounded-xl bg-white p-5 shadow-sm';

        carte.innerHTML = `
            <span class="text-sm font-medium text-primaire">
                ${ressource.type}
            </span>
            <h2 class="mt-2 text-lg font-bold">${ressource.titre}</h2>
            <p class="mt-2 text-sm text-slate-600">
                ${ressource.description}
            </p>
            <p class="mt-4 text-sm text-slate-500">
                ${ressource.cours} · Par ${ressource.auteur}
            </p>
            <button class="mt-4 rounded-lg border border-primaire px-3 py-2
                           text-sm text-primaire hover:bg-primaire-clair">
                Consulter
            </button>
        `;

        liste.appendChild(carte);
    });
}

recherche.addEventListener('input', afficherRessources);
filtre.addEventListener('change', afficherRessources);
afficherRessources();
