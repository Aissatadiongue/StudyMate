// =============================================================
// StudyMate – page Mes cours (tâche 6)
// Onglets « Mes cours » (cours suivis) et « Tous les cours », recherche,
// bouton Suivre / Ne plus suivre, liens vers les ressources et
// l'entraide du cours. Première version des cartes : Aissata.
// =============================================================

const liste = document.getElementById('liste-cours');
const formFiltres = document.getElementById('filtres');
const message = document.getElementById('message-cours');
const onglets = document.querySelectorAll('.onglet-cours');

let onglet = 'suivis';   // 'suivis' ou 'tous'

const ICONE_COURS = '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>';

// 1 ressource, 2 ressources
function compte(nombre, mot) {
    return `${nombre} ${mot}${nombre > 1 ? 's' : ''}`;
}

function carte(c) {
    const details = [compte(c.nbRessources, 'ressource'), compte(c.nbDiscussions, 'discussion'), compte(c.nbEtudiants, 'étudiant')];
    return `
        <article class="carte flex flex-col p-5" data-id="${encodeURIComponent(c.id)}">
            <div class="flex items-start gap-3">
                <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primaire-clair text-primaire">${ICONE_COURS}</span>
                <div class="min-w-0 flex-1">
                    <span class="text-xs font-medium text-primaire" title="${echapper(c.departement)}">${echapper(c.niveau || c.departement)}</span>
                    <h2 class="font-semibold">${echapper(c.nom)}</h2>
                </div>
                <button type="button" class="btn-suivre btn shrink-0 px-3 py-1 text-sm ${c.suivi ? 'btn-secondaire' : 'btn-primaire'}"
                        aria-pressed="${c.suivi}">${c.suivi ? '✓ Suivi' : 'Suivre'}</button>
            </div>
            ${c.description ? `<p class="mt-2 text-sm text-slate-600">${echapper(c.description)}</p>` : ''}
            <p class="mt-3 text-xs text-slate-500">${details.join(' · ')}</p>

            <div class="mt-auto flex flex-wrap gap-2 pt-4 text-sm">
                <a href="/ressources.html?cours=${encodeURIComponent(c.id)}" class="btn btn-secondaire">Ressources</a>
                <a href="/entraide.html?cours=${encodeURIComponent(c.id)}" class="btn btn-secondaire">Entraide</a>
            </div>
        </article>`;
}

function brancherCarte(element) {
    const bouton = element.querySelector('.btn-suivre');
    bouton.addEventListener('click', async () => {
        const suivi = bouton.getAttribute('aria-pressed') === 'true';
        bouton.disabled = true;
        try {
            await api(`/cours/${element.dataset.id}/suivre`, { method: suivi ? 'DELETE' : 'POST' });
            charger();   // compteurs et onglet « Mes cours » à jour
        } catch (erreur) {
            alert(erreur.message);
            bouton.disabled = false;
        }
    });
    // Au survol, « ✓ Suivi » propose de ne plus suivre
    if (bouton.getAttribute('aria-pressed') === 'true') {
        bouton.addEventListener('mouseenter', () => { bouton.textContent = 'Ne plus suivre'; });
        bouton.addEventListener('mouseleave', () => { bouton.textContent = '✓ Suivi'; });
    }
}

/* ---------- Liste ---------- */
// Numéro de la dernière recherche : une réponse lente d'une ancienne
// recherche ne doit pas écraser les résultats de la plus récente
let numeroRecherche = 0;

async function charger() {
    const numero = ++numeroRecherche;
    const parametres = new URLSearchParams();
    if (onglet === 'suivis') parametres.set('suivis', '1');
    const recherche = formFiltres.recherche.value.trim();
    if (recherche) parametres.set('recherche', recherche);

    try {
        const cours = await api('/cours?' + parametres);
        if (numero !== numeroRecherche || !cours) return;

        if (cours.length === 0 && onglet === 'suivis' && !recherche) {
            // Aucun cours suivi : on invite à en choisir
            message.innerHTML = 'Vous ne suivez encore aucun cours. '
                + '<button type="button" id="voir-tous" class="font-medium text-primaire hover:underline">Parcourir tous les cours</button>';
            document.getElementById('voir-tous').addEventListener('click', () => choisirOnglet('tous'));
        } else {
            message.textContent = cours.length === 0 ? 'Aucun cours trouvé.' : `${cours.length} cours`;
        }
        liste.innerHTML = cours.map(carte).join('');
        liste.querySelectorAll('article').forEach(brancherCarte);
    } catch (erreur) {
        message.textContent = erreur.message;
    }
}

/* ---------- Onglets ---------- */
function choisirOnglet(nom) {
    onglet = nom;
    onglets.forEach(bouton => {
        const actif = bouton.dataset.onglet === nom;
        bouton.setAttribute('aria-selected', actif);
        bouton.classList.toggle('border-primaire', actif);
        bouton.classList.toggle('font-medium', actif);
        bouton.classList.toggle('text-primaire', actif);
        bouton.classList.toggle('border-transparent', !actif);
        bouton.classList.toggle('text-slate-500', !actif);
    });
    charger();
}
onglets.forEach(bouton => bouton.addEventListener('click', () => choisirOnglet(bouton.dataset.onglet)));

// Recherche : on attend 300 ms sans nouvelle touche
let minuteur;
formFiltres.recherche.addEventListener('input', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(charger, 300);
});
formFiltres.addEventListener('submit', event => {
    event.preventDefault();
    charger();
});

choisirOnglet('suivis');
