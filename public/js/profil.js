// =============================================================
// StudyMate – page Profil (tâche 7)
//   profil.html          mon profil (avec le bouton « Modifier le profil »)
//   profil.html?id=12    le profil d'un autre étudiant
// =============================================================

const idProfil = new URLSearchParams(location.search).get('id') || 'moi';
let profil = null;   // dernier profil chargé

const $ = id => document.getElementById(id);

// Photo si elle existe, sinon les initiales
function remplirAvatar(element, personne) {
    if (personne.photo) {
        element.style.backgroundImage = `url("${encodeURI(personne.photo)}")`;
        element.textContent = '';
    } else {
        element.style.backgroundImage = '';
        element.textContent = (personne.prenom[0] + personne.nom[0]).toUpperCase();
    }
}

// Liste d'étiquettes en badges ; « Non renseigné » si vide
function afficherEtiquettes(element, liste) {
    element.innerHTML = liste.length
        ? liste.map(e => `<span class="badge">${echapper(e)}</span>`).join('')
        : '<span class="text-sm text-slate-400">Non renseigné</span>';
}

/* ---------- Affichage ---------- */
function afficherProfil() {
    const p = profil;
    document.title = `${p.prenom} ${p.nom} – StudyMate`;
    remplirAvatar($('avatar'), p);
    $('nom-complet').textContent = `${p.prenom} ${p.nom}`;
    $('badge-en-ligne').classList.toggle('hidden', !p.enLigne);
    $('badge-en-ligne').classList.toggle('inline-flex', p.enLigne);
    // « Baccalauréat · 2e année · Informatique · UQAC » (seulement ce qui est renseigné)
    $('sous-titre').textContent = [p.niveauEtudes, p.annee, p.programme, p.etablissement].filter(Boolean).join(' · ');
    $('btn-modifier').classList.toggle('hidden', !p.estMoi);

    const infos = [
        ['Établissement', p.etablissement],
        ['Niveau d\'études', p.niveauEtudes],
        ['Département', p.departement?.nom],
        ['Programme', p.programme],
        ['Spécialité', p.specialite],
        ['Année', p.annee],
        ['Nom d\'utilisateur', '@' + p.nomUtilisateur]
    ];
    if (p.estMoi) infos.push(['Courriel', p.courriel]);   // le serveur ne l'envoie que pour soi
    $('infos').innerHTML = infos
        .map(([titre, valeur]) => `<dt class="text-slate-500">${titre}</dt><dd>${valeur ? echapper(valeur) : '<span class="text-slate-400">—</span>'}</dd>`)
        .join('');

    afficherEtiquettes($('interets'), p.interets);
    afficherEtiquettes($('competences'), p.competences);
    $('presentation').textContent = p.presentation || 'Pas encore de présentation.';

    $('chargement').classList.add('hidden');
    $('profil').classList.remove('hidden');
}

async function chargerProfil() {
    try {
        profil = await api('/utilisateurs/' + encodeURIComponent(idProfil));
        if (profil) afficherProfil();
    } catch (erreur) {
        $('chargement').classList.add('hidden');
        $('erreur-profil').textContent = erreur.message;
        $('erreur-profil').classList.remove('hidden');
    }
}

/* ---------- Modification (son propre profil) ---------- */
const form = $('form-profil');

function erreurEdition(message) {
    $('erreur-edition').textContent = message;
    $('erreur-edition').classList.toggle('hidden', !message);
}

// « IA, Python , ,Web » -> ["IA", "Python", "Web"]
const versListe = texte => texte.split(',').map(e => e.trim()).filter(Boolean);

async function ouvrirEdition() {
    const p = profil;
    form.prenom.value = p.prenom;
    form.nom.value = p.nom;
    form.etablissement.value = p.etablissement;
    form.niveauEtudes.value = p.niveauEtudes;
    form.programme.value = p.programme || '';
    form.specialite.value = p.specialite || '';
    form.annee.value = p.annee || '';
    form.interets.value = p.interets.join(', ');
    form.competences.value = p.competences.join(', ');
    form.presentation.value = p.presentation || '';
    remplirAvatar($('apercu-photo'), p);

    // Départements chargés une seule fois
    if (form.departementId.options.length === 1) {
        const departements = await api('/auth/departements');
        departements.forEach(d => form.departementId.add(new Option(d.nom, d.id)));
    }
    form.departementId.value = p.departement?.id || '';

    erreurEdition('');
    $('edition').classList.remove('hidden');
    $('edition').scrollIntoView({ behavior: 'smooth' });
}

$('btn-modifier').addEventListener('click', ouvrirEdition);
$('btn-annuler').addEventListener('click', () => $('edition').classList.add('hidden'));

form.addEventListener('submit', async event => {
    event.preventDefault();
    erreurEdition('');
    if (!form.checkValidity()) {
        erreurEdition('Prénom, nom, établissement et niveau d\'études sont obligatoires.');
        return;
    }
    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = true;
    try {
        await api('/utilisateurs/moi', {
            method: 'PUT',
            body: {
                prenom: form.prenom.value,
                nom: form.nom.value,
                etablissement: form.etablissement.value,
                niveauEtudes: form.niveauEtudes.value,
                departementId: form.departementId.value || null,
                programme: form.programme.value,
                specialite: form.specialite.value,
                annee: form.annee.value,
                presentation: form.presentation.value,
                interets: versListe(form.interets.value),
                competences: versListe(form.competences.value)
            }
        });
        $('edition').classList.add('hidden');
        await chargerProfil();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (erreur) {
        erreurEdition(erreur.message);
    } finally {
        bouton.disabled = false;
    }
});

// Photo : envoyée dès qu'elle est choisie
$('photo').addEventListener('change', async () => {
    const fichier = $('photo').files[0];
    if (!fichier) return;
    erreurEdition('');
    if (fichier.size > 2 * 1024 * 1024) {
        erreurEdition('Photo trop lourde : 2 Mo maximum.');
        $('photo').value = '';
        return;
    }
    const donnees = new FormData();
    donnees.append('photo', fichier);
    try {
        const { photo } = await api('/utilisateurs/moi/photo', { method: 'POST', body: donnees });
        profil.photo = photo;
        remplirAvatar($('apercu-photo'), profil);
        remplirAvatar($('avatar'), profil);
    } catch (erreur) {
        erreurEdition(erreur.message);
    } finally {
        $('photo').value = '';
    }
});

chargerProfil();
