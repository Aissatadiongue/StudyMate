// =============================================================
// StudyMate – page Entraide : liste des discussions (tâche 9)
// Onglets par catégorie, filtre par cours et recherche pendant la frappe.
// =============================================================

const zoneOnglets = document.getElementById('onglets');
const formFiltres = document.getElementById('filtres');
const zoneListe = document.getElementById('liste');
const zoneNombre = document.getElementById('nombre');

let categorie = '';   // '' = toutes

const ICONE_LIKE = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';
const ICONE_REPONSES = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

// Une ligne de la liste (écran 4 de la maquette)
function ligne(d) {
    const pluriel = d.nbReponses > 1 ? 's' : '';
    const meta = [d.cours?.nom || d.categorie.libelle, `${d.nbReponses} réponse${pluriel}`, ilYa(d.dateCreation)];
    return `
        <li>
            <a href="/discussion.html?id=${encodeURIComponent(d.id)}" class="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                ${avatar(d.auteur)}
                <div class="min-w-0 flex-1">
                    <p class="flex flex-wrap items-center gap-2 font-medium">
                        <span class="truncate">${echapper(d.titre)}</span>
                        ${d.resolue ? '<span class="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">✓ Résolue</span>' : ''}
                    </p>
                    <p class="truncate text-xs text-slate-500">${meta.map(echapper).join(' · ')}</p>
                </div>
                <span class="flex shrink-0 items-center gap-3 text-xs text-slate-500">
                    <span class="flex items-center gap-1 ${d.jaime ? 'text-primaire' : ''}" title="J'aime">${ICONE_LIKE}${d.nbLikes}</span>
                    <span class="flex items-center gap-1" title="Réponses">${ICONE_REPONSES}${d.nbReponses}</span>
                </span>
            </a>
        </li>`;
}

// Numéro de la dernière recherche : une réponse lente d'une ancienne
// recherche ne doit pas écraser les résultats de la plus récente
let numeroRecherche = 0;

async function charger() {
    const numero = ++numeroRecherche;
    const parametres = new URLSearchParams();
    if (categorie) parametres.set('categorie', categorie);
    if (formFiltres.cours.value) parametres.set('cours', formFiltres.cours.value);
    const recherche = formFiltres.recherche.value.trim();
    if (recherche) parametres.set('recherche', recherche);

    try {
        const discussions = await api('/discussions?' + parametres);
        if (numero !== numeroRecherche || !discussions) return;
        zoneNombre.textContent = discussions.length === 0 ? '' : discussions.length === 1 ? '1 discussion' : `${discussions.length} discussions`;
        zoneListe.innerHTML = discussions.length
            ? discussions.map(ligne).join('')
            : `<li class="px-4 py-8 text-center text-sm text-slate-500">Aucune discussion pour l'instant.
                   <a href="/nouvelle-discussion.html" class="font-medium text-primaire hover:underline">Posez la première question</a></li>`;
    } catch (erreur) {
        zoneNombre.textContent = erreur.message;
    }
}

// Onglets : « Toutes » + une par catégorie, au pluriel comme sur la maquette
const PLURIELS = { question: 'Questions', groupe_etude: 'Groupes d\'étude', conseil: 'Conseils', autre: 'Autre' };

function afficherOnglets(categories) {
    const onglets = [{ valeur: '', libelle: 'Toutes' }, ...categories.map(c => ({ ...c, libelle: PLURIELS[c.valeur] || c.libelle }))];
    zoneOnglets.innerHTML = onglets.map(o => `
        <button type="button" role="tab" data-categorie="${o.valeur}"
                class="whitespace-nowrap border-b-2 px-3 py-2 text-sm ${o.valeur === categorie ? 'border-primaire font-medium text-primaire' : 'border-transparent text-slate-500 hover:text-slate-800'}"
                aria-selected="${o.valeur === categorie}">${echapper(o.libelle)}</button>`).join('');
    zoneOnglets.querySelectorAll('button').forEach(bouton => {
        bouton.addEventListener('click', () => {
            categorie = bouton.dataset.categorie;
            afficherOnglets(categories);
            charger();
        });
    });
}

// Recherche : on attend 300 ms sans nouvelle touche ; cours : tout de suite
let minuteur;
formFiltres.recherche.addEventListener('input', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(charger, 300);
});
formFiltres.cours.addEventListener('change', charger);
formFiltres.addEventListener('submit', event => {
    event.preventDefault();
    charger();
});

// Cours et catégories, puis première liste
// entraide.html?cours=2 (lien de « Mes cours ») : le cours est déjà choisi
api('/discussions/options')
    .then(({ cours, categories }) => {
        cours.forEach(c => formFiltres.cours.add(new Option(c.nom, c.id)));
        const coursDemande = new URLSearchParams(location.search).get('cours');
        if (coursDemande) formFiltres.cours.value = coursDemande;
        afficherOnglets(categories);
    })
    .catch(() => afficherOnglets([]))
    .finally(charger);
