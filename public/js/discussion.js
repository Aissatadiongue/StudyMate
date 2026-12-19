// =============================================================
// StudyMate – page d'une discussion : question, réponses, « J'aime »,
// « Suivre » et réponse acceptée (tâche 9). Adresse : discussion.html?id=12
// =============================================================

const idDiscussion = new URLSearchParams(location.search).get('id');
const $ = id => document.getElementById(id);
let discussion = null;

function afficherErreurPage(message) {
    $('chargement').classList.add('hidden');
    $('erreur-page').textContent = message;
    $('erreur-page').classList.remove('hidden');
}

// « Baccalauréat · 2e année » pour présenter un auteur
const infoAuteur = a => [a.niveauEtudes, a.annee].filter(Boolean).join(' · ');

function afficherLike() {
    $('nb-likes').textContent = discussion.nbLikes;
    $('btn-like').setAttribute('aria-pressed', discussion.jaime);
    $('btn-like').classList.toggle('text-primaire', discussion.jaime);
}

function afficherSuivi() {
    $('texte-suivre').textContent = discussion.suivie ? 'Suivie' : 'Suivre';
    $('btn-suivre').setAttribute('aria-pressed', discussion.suivie);
    $('btn-suivre').classList.toggle('text-primaire', discussion.suivie);
    $('btn-suivre').classList.toggle('border-primaire', discussion.suivie);
}

function carteReponse(r) {
    // L'auteur de la discussion accepte la réponse d'un autre étudiant (pas la sienne)
    const peutAccepter = discussion.estAuteur && !r.acceptee && !r.estMoi;
    return `
        <li class="carte ${r.acceptee ? 'border-emerald-300 bg-emerald-50/40' : ''}">
            <div class="flex flex-wrap items-center gap-3">
                ${avatar(r.auteur, 'h-9 w-9 text-xs')}
                <p class="text-sm">
                    <a href="/profil.html?id=${encodeURIComponent(r.auteur.id)}" class="font-semibold hover:text-primaire">${echapper(r.auteur.prenom)} ${echapper(r.auteur.nom)}</a>
                    <span class="text-slate-500">${echapper([infoAuteur(r.auteur), ilYa(r.dateCreation)].filter(Boolean).join(' · '))}</span>
                </p>
                ${r.acceptee ? '<span class="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">✓ Réponse acceptée</span>' : ''}
                ${peutAccepter ? `<button type="button" class="btn-accepter ml-auto rounded-md border border-emerald-300 px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-50" data-id="${encodeURIComponent(r.id)}">Accepter cette réponse</button>` : ''}
            </div>
            <p class="mt-2 text-sm whitespace-pre-line text-slate-700">${echapper(r.contenu)}</p>
        </li>`;
}

function afficher() {
    const d = discussion;
    document.title = `${d.titre} – StudyMate`;
    $('titre').textContent = d.titre;
    $('badges').innerHTML = [
        d.cours ? `<span class="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">${echapper(d.cours.nom)}</span>` : '',
        `<span class="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700">${echapper(d.categorie.libelle)}</span>`,
        d.resolue ? '<span class="rounded-md bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700">✓ Résolue</span>' : '',
        `<span class="text-slate-500">${echapper(ilYa(d.dateCreation))}</span>`
    ].join('');

    $('avatar-auteur').innerHTML = avatar(d.auteur);
    $('nom-auteur').textContent = `${d.auteur.prenom} ${d.auteur.nom}`;
    $('nom-auteur').href = '/profil.html?id=' + encodeURIComponent(d.auteur.id);
    $('info-auteur').textContent = infoAuteur(d.auteur) ? ' · ' + infoAuteur(d.auteur) : '';
    $('contenu').textContent = d.contenu;   // textContent : le texte n'est jamais lu comme du HTML
    afficherLike();
    afficherSuivi();

    $('nb-reponses').textContent = d.reponses.length;
    $('reponses').innerHTML = d.reponses.length
        ? d.reponses.map(carteReponse).join('')
        : '<li class="text-sm text-slate-500">Pas encore de réponse. Soyez le premier à aider !</li>';

    $('reponses').querySelectorAll('.btn-accepter').forEach(bouton => {
        bouton.addEventListener('click', async () => {
            bouton.disabled = true;
            try {
                await api(`/discussions/${encodeURIComponent(d.id)}/reponses/${bouton.dataset.id}/acceptee`, { method: 'PUT' });
                await charger();
            } catch (erreur) {
                bouton.disabled = false;
                alert(erreur.message);
            }
        });
    });

    $('chargement').classList.add('hidden');
    $('discussion').classList.remove('hidden');
}

async function charger() {
    if (!idDiscussion) return afficherErreurPage('Discussion introuvable');
    try {
        discussion = await api('/discussions/' + encodeURIComponent(idDiscussion));
        if (discussion) afficher();
    } catch (erreur) {
        afficherErreurPage(erreur.message);
    }
}

/* ---------- J'aime ---------- */
$('btn-like').addEventListener('click', async () => {
    try {
        const { jaime, nbLikes } = await api(`/discussions/${encodeURIComponent(discussion.id)}/like`, { method: 'POST' });
        Object.assign(discussion, { jaime, nbLikes });
        afficherLike();
    } catch (erreur) {
        alert(erreur.message);
    }
});

/* ---------- Suivre ---------- */
$('btn-suivre').addEventListener('click', async () => {
    try {
        const { suivie } = await api(`/discussions/${encodeURIComponent(discussion.id)}/suivre`, { method: 'POST' });
        discussion.suivie = suivie;
        afficherSuivi();
    } catch (erreur) {
        alert(erreur.message);
    }
});

/* ---------- Répondre ---------- */
const form = $('form-reponse');

function erreurReponse(message) {
    $('erreur-reponse').textContent = message;
    $('erreur-reponse').classList.toggle('hidden', !message);
}

form.addEventListener('submit', async event => {
    event.preventDefault();
    erreurReponse('');
    if (!form.checkValidity()) {
        erreurReponse('Écrivez votre réponse avant de la publier.');
        form.contenu.focus();
        return;
    }
    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = true;
    try {
        await api(`/discussions/${encodeURIComponent(discussion.id)}/reponses`, {
            method: 'POST',
            body: { contenu: form.contenu.value }
        });
        form.reset();
        await charger();
        $('reponses').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (erreur) {
        erreurReponse(erreur.message);
    } finally {
        bouton.disabled = false;
    }
});

charger();
