// =============================================================
// StudyMate – page Étudiants : recherche par nom et filtres (tâche 7)
// La liste se met à jour pendant la frappe (après une courte pause).
// =============================================================

const form = document.getElementById('form-recherche');
const zoneResultats = document.getElementById('resultats');
const zoneNombre = document.getElementById('nombre');

// Photo si elle existe, sinon les initiales (textes échappés : voir echapper() dans api.js)
function avatar(personne) {
    if (personne.photo) {
        return `<div class="h-12 w-12 shrink-0 rounded-full bg-cover bg-center" style="background-image:url('${encodeURI(personne.photo).replace(/'/g, '%27')}')"></div>`;
    }
    const initiales = echapper((personne.prenom[0] + personne.nom[0]).toUpperCase());
    return `<div class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primaire text-sm font-semibold text-white">${initiales}</div>`;
}

function carte(personne) {
    const details = [personne.programme, personne.niveauEtudes, personne.annee].filter(Boolean).map(echapper).join(' · ');
    return `
        <a href="/profil.html?id=${encodeURIComponent(personne.id)}" class="carte flex items-center gap-3 transition hover:border-primaire">
            ${avatar(personne)}
            <div class="min-w-0">
                <p class="flex items-center gap-2 truncate font-medium">
                    ${echapper(personne.prenom)} ${echapper(personne.nom)}
                    ${personne.enLigne ? '<span class="h-2 w-2 rounded-full bg-emerald-500" title="En ligne"></span>' : ''}
                    ${personne.estMoi ? '<span class="badge">Vous</span>' : ''}
                </p>
                <p class="truncate text-sm text-slate-500">${details || echapper(personne.etablissement) || 'Profil à compléter'}</p>
                ${personne.departement ? `<p class="truncate text-xs text-slate-400">${echapper(personne.departement.nom)}</p>` : ''}
                ${personne.interets?.length ? `<p class="mt-1 flex flex-wrap gap-1">${personne.interets.slice(0, 3).map(i => `<span class="badge">${echapper(i)}</span>`).join('')}</p>` : ''}
            </div>
        </a>`;
}

// Numéro de la dernière recherche : une réponse lente d'une ancienne
// recherche ne doit pas écraser les résultats de la plus récente
let numeroRecherche = 0;

async function rechercher() {
    const numero = ++numeroRecherche;
    const parametres = new URLSearchParams();
    for (const champ of ['nom', 'departement', 'niveau', 'programme']) {
        const valeur = form[champ].value.trim();
        if (valeur) parametres.set(champ, valeur);
    }

    try {
        const etudiants = await api('/utilisateurs?' + parametres);
        if (numero !== numeroRecherche || !etudiants) return;
        zoneNombre.textContent = etudiants.length === 0 ? 'Aucun étudiant trouvé.'
            : etudiants.length === 1 ? '1 étudiant' : `${etudiants.length} étudiants`;
        zoneResultats.innerHTML = etudiants.map(carte).join('');
    } catch (erreur) {
        zoneNombre.textContent = erreur.message;
    }
}

// Pendant la frappe : on attend 300 ms sans nouvelle touche avant de chercher
let minuteur;
form.addEventListener('input', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(rechercher, 300);
});
form.addEventListener('submit', event => {
    event.preventDefault();
    rechercher();
});

// Liste des départements, puis première recherche (tous les étudiants)
api('/auth/departements')
    .then(departements => departements.forEach(d => form.departement.add(new Option(d.nom, d.id))))
    .catch(() => { /* filtre sans départements */ })
    .finally(rechercher);
