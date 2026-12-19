// =============================================================
// StudyMate – page Ressources (tâche 8)
// Cartes des ressources partagées, recherche et filtres (cours, type, tri),
// téléchargement, « J'aime », commentaires et suppression par l'auteur.
// ressources.html?cours=2 : le cours est déjà choisi
// =============================================================

const liste = document.getElementById('liste-ressources');
const formFiltres = document.getElementById('filtres');
const message = document.getElementById('message-ressource');

const ICONE_LIKE = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';
const ICONE_COMMENTAIRE = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const ICONE_FAVORI = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
const ICONE_FAVORI_VIDE = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
const ICONE_FICHIER = '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/></svg>';
const ICONE_LIEN = '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

// 2457600 -> « 2,3 Mo »
function formaterTaille(octets) {
    if (!octets) return '';
    if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} Ko`;
    return `${(octets / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
}

// Une carte (même présentation que la première version d'Aissata)
function carte(r) {
    const details = [r.estLien ? 'Lien' : [r.format, formaterTaille(r.taille)].filter(Boolean).join(' · '),
        `par ${r.auteur.prenom}`, ilYa(r.datePublication)].filter(Boolean);
    return `
        <article class="carte flex flex-col p-5" data-id="${encodeURIComponent(r.id)}">
            <div class="flex items-start gap-3">
                <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg ${r.estLien ? 'bg-sky-50 text-sky-600' : 'bg-red-50 text-red-500'}">${r.estLien ? ICONE_LIEN : ICONE_FICHIER}</span>
                <div class="min-w-0 flex-1">
                    <span class="text-xs font-medium text-primaire">${echapper(r.type.libelle)} · ${echapper(r.cours.nom)}</span>
                    <h2 class="font-semibold">${echapper(r.titre)}</h2>
                </div>
            </div>
            ${r.description ? `<p class="mt-2 text-sm whitespace-pre-line text-slate-600">${echapper(r.description)}</p>` : ''}
            <p class="mt-3 text-xs text-slate-500">${details.map(echapper).join(' · ')}</p>

            <div class="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <a href="/api/ressources/${encodeURIComponent(r.id)}/telecharger" target="_blank" rel="noopener"
                   class="btn btn-secondaire btn-telecharger">${r.estLien ? 'Ouvrir le lien' : 'Télécharger'}</a>
                <button type="button" class="btn-like flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 ${r.jaime ? 'text-primaire' : ''}"
                        aria-pressed="${r.jaime}" title="J'aime">${ICONE_LIKE}<span>${r.nbLikes}</span></button>
                <button type="button" class="btn-commentaires flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
                        aria-expanded="false" title="Commentaires">${ICONE_COMMENTAIRE}<span>${r.nbCommentaires}</span></button>
                <button type="button" class="btn-favori flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 ${r.favori ? 'text-amber-500' : ''}"
                        aria-pressed="${r.favori}" title="Ajouter à mes favoris">${r.favori ? ICONE_FAVORI : ICONE_FAVORI_VIDE}<span class="sr-only">Favori</span></button>
                ${r.estAuteur ? '<button type="button" class="btn-supprimer ml-auto text-xs text-red-600 hover:underline">Supprimer</button>' : ''}
            </div>

            <!-- Commentaires, chargés au premier clic -->
            <div class="zone-commentaires mt-3 hidden border-t border-slate-100 pt-3">
                <ul class="space-y-2 text-sm"></ul>
                <form class="mt-2 flex gap-2">
                    <label class="sr-only" for="commentaire-${encodeURIComponent(r.id)}">Votre commentaire</label>
                    <input id="commentaire-${encodeURIComponent(r.id)}" name="contenu" class="champ" maxlength="1000" placeholder="Votre commentaire…" required>
                    <button type="submit" class="btn btn-primaire">Envoyer</button>
                </form>
            </div>
        </article>`;
}

/* ---------- Actions sur une carte ---------- */
async function chargerCommentaires(element) {
    const id = element.dataset.id;
    const commentaires = await api(`/ressources/${id}/commentaires`);
    element.querySelector('.zone-commentaires ul').innerHTML = commentaires.length
        ? commentaires.map(c => `
            <li class="flex gap-2">
                ${avatar(c.auteur, 'h-7 w-7 text-[10px]')}
                <p><span class="font-medium">${echapper(c.auteur.prenom)}</span>
                   <span class="text-xs text-slate-400">${echapper(ilYa(c.dateCreation))}</span><br>
                   <span class="whitespace-pre-line text-slate-600">${echapper(c.contenu)}</span></p>
            </li>`).join('')
        : '<li class="text-slate-400">Pas encore de commentaire.</li>';
    element.querySelector('.btn-commentaires span').textContent = commentaires.length;
}

function brancherCarte(element) {
    const id = element.dataset.id;

    element.querySelector('.btn-like').addEventListener('click', async event => {
        const bouton = event.currentTarget;
        try {
            const { jaime, nbLikes } = await api(`/ressources/${id}/like`, { method: 'POST' });
            bouton.querySelector('span').textContent = nbLikes;
            bouton.classList.toggle('text-primaire', jaime);
            bouton.setAttribute('aria-pressed', jaime);
        } catch (erreur) {
            alert(erreur.message);
        }
    });

    element.querySelector('.btn-favori').addEventListener('click', async event => {
        const bouton = event.currentTarget;
        try {
            const { favori } = await api(`/favoris/ressources/${id}`, { method: 'POST' });
            bouton.classList.toggle('text-amber-500', favori);
            bouton.setAttribute('aria-pressed', favori);
            bouton.title = favori ? 'Retirer de mes favoris' : 'Ajouter à mes favoris';
            bouton.querySelector('svg').setAttribute('fill', favori ? 'currentColor' : 'none');
        } catch (erreur) {
            alert(erreur.message);
        }
    });

    element.querySelector('.btn-commentaires').addEventListener('click', async event => {
        const zone = element.querySelector('.zone-commentaires');
        const ouvrir = zone.classList.contains('hidden');
        zone.classList.toggle('hidden', !ouvrir);
        event.currentTarget.setAttribute('aria-expanded', ouvrir);
        if (ouvrir) {
            await chargerCommentaires(element).catch(erreur => alert(erreur.message));
            zone.querySelector('input').focus();
        }
    });

    element.querySelector('.zone-commentaires form').addEventListener('submit', async event => {
        event.preventDefault();
        const champ = event.currentTarget.contenu;
        if (!champ.value.trim()) return;
        try {
            await api(`/ressources/${id}/commentaires`, { method: 'POST', body: { contenu: champ.value } });
            champ.value = '';
            await chargerCommentaires(element);
        } catch (erreur) {
            alert(erreur.message);
        }
    });

    // Le compteur de téléchargements augmente côté serveur : rien à faire ici
    element.querySelector('.btn-supprimer')?.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette ressource ?')) return;
        try {
            await api(`/ressources/${id}`, { method: 'DELETE' });
            charger();
        } catch (erreur) {
            alert(erreur.message);
        }
    });
}

/* ---------- Liste ---------- */
// Numéro de la dernière recherche : une réponse lente d'une ancienne
// recherche ne doit pas écraser les résultats de la plus récente
let numeroRecherche = 0;

async function charger() {
    const numero = ++numeroRecherche;
    const parametres = new URLSearchParams();
    for (const champ of ['recherche', 'cours', 'type', 'tri']) {
        const valeur = formFiltres[champ].value.trim();
        if (valeur) parametres.set(champ, valeur);
    }
    // Le bouton « Publier » propose directement le cours filtré
    document.getElementById('lien-publier').href = '/publier.html' + (formFiltres.cours.value ? '?cours=' + encodeURIComponent(formFiltres.cours.value) : '');

    try {
        const ressources = await api('/ressources?' + parametres);
        if (numero !== numeroRecherche || !ressources) return;
        message.textContent = ressources.length === 0 ? 'Aucune ressource trouvée.'
            : ressources.length === 1 ? '1 ressource' : `${ressources.length} ressources`;
        liste.innerHTML = ressources.map(carte).join('');
        liste.querySelectorAll('article').forEach(brancherCarte);
    } catch (erreur) {
        message.textContent = erreur.message;
    }
}

// Recherche : on attend 300 ms sans nouvelle touche ; listes : tout de suite
let minuteur;
formFiltres.recherche.addEventListener('input', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(charger, 300);
});
['cours', 'type', 'tri'].forEach(champ => formFiltres[champ].addEventListener('change', charger));
formFiltres.addEventListener('submit', event => {
    event.preventDefault();
    charger();
});

// Cours et types (venant de la base), puis première liste
api('/ressources/options')
    .then(({ cours, types }) => {
        cours.forEach(c => formFiltres.cours.add(new Option(c.nom, c.id)));
        types.forEach(t => formFiltres.type.add(new Option(t.libelle, t.valeur)));
        const coursDemande = new URLSearchParams(location.search).get('cours');
        if (coursDemande) formFiltres.cours.value = coursDemande;
    })
    .catch(() => { /* filtres sans listes */ })
    .finally(charger);
