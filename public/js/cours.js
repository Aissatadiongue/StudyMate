const cours = [
  {
    nom: 'Programmation Web',
    code: 'INF-101',
    description: 'HTML, CSS, JavaScript et développement Web.',
    enseignant: 'M. Tremblay'
  },
  {
    nom: 'Sécurité des réseaux',
    code: 'INF-138',
    description: 'Sécurité des réseaux et du Web.',
    enseignant: 'M. Thullier'
  },
  {
    nom: 'Base de données',
    code: 'INF-204',
    description: 'Modélisation, SQL et gestion des données.',
    enseignant: 'Mme Gagnon'
  }
];

const liste = document.getElementById('liste-cours');
const recherche = document.getElementById('recherche-cours');
const message = document.getElementById('message-cours');

function afficherCours() {
  const terme = recherche.value.toLowerCase().trim();

  const resultat = cours.filter(cours => {
    return `${cours.nom} ${cours.code} ${cours.description}`
      .toLowerCase()
      .includes(terme);
  });

  liste.innerHTML = '';

  if (resultat.length === 0) {
    message.textContent = 'Aucun cours trouvé.';
    message.classList.remove('hidden');
    return;
  }

  message.classList.add('hidden');

  resultat.forEach(cours => {
    const carte = document.createElement('article');
    carte.className = 'rounded-xl bg-white p-5 shadow-sm';

    carte.innerHTML = `
      <span class="text-sm font-semibold text-primaire">
        ${cours.code}
      </span>
      <h2 class="mt-2 text-lg font-bold">${cours.nom}</h2>
      <p class="mt-2 text-sm text-slate-600">
        ${cours.description}
      </p>
      <p class="mt-4 text-sm text-slate-500">
        Enseignant : ${cours.enseignant}
      </p>
      <a href="/ressources.html"
         class="mt-4 inline-block rounded-lg bg-primaire px-3 py-2
                text-sm font-semibold text-white hover:bg-primaire-fonce">
        Voir les ressources
      </a>
    `;

    liste.appendChild(carte);
  });
}

recherche.addEventListener('input', afficherCours);
afficherCours();
