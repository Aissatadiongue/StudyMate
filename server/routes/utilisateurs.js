// =============================================================
// /api/utilisateurs – Profils et recherche d'étudiants (tâche 7)
//
//   GET  /            rechercher (?nom=&departement=&programme=&niveau=) ; « nom » cherche
//                     aussi dans les intérêts et les compétences (« IA », « Python »…)
//   GET  /:id         profil d'un étudiant + intérêts et compétences ("moi" = le sien)
//   PUT  /moi         modifier son profil
//   PATCH /moi        modifier seulement quelques champs (page Paramètres, tâche 12)
//   POST /moi/photo   changer sa photo de profil
//
// Toutes les routes demandent d'être connecté.
// =============================================================
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');
const { uploadPhoto } = require('../middlewares/upload');
const { televerser, urlPublique, supprimer } = require('../supabase');

const router = express.Router();
router.use(connexionRequise);

const EN_LIGNE_MINUTES = 5;      // actif depuis moins de 5 min = « En ligne »
const MAX_RESULTATS = 50;
const MAX_ETIQUETTES = 15;       // intérêts ou compétences, chacun

// Colonnes communes à la recherche et au profil (jamais le mot de passe)
const COLONNES = `u.id, u.prenom, u.nom, u.nom_utilisateur, u.courriel, u.etablissement, u.niveau_etudes,
    u.programme, u.specialite, u.annee, u.presentation, u.photo, u.date_inscription,
    d.id AS departement_id, d.nom AS departement_nom,
    (u.derniere_activite > now() - interval '${EN_LIGNE_MINUTES} minutes') AS en_ligne`;

// Ligne de la base -> objet envoyé au navigateur
function versProfil(ligne, estMoi) {
    return {
        id: ligne.id,
        prenom: ligne.prenom,
        nom: ligne.nom,
        nomUtilisateur: ligne.nom_utilisateur,
        courriel: estMoi ? ligne.courriel : undefined,   // le courriel n'est visible que par soi-même
        etablissement: ligne.etablissement,
        niveauEtudes: ligne.niveau_etudes,
        departement: ligne.departement_id ? { id: ligne.departement_id, nom: ligne.departement_nom } : null,
        programme: ligne.programme,
        specialite: ligne.specialite,
        annee: ligne.annee,
        presentation: ligne.presentation,
        photo: ligne.photo ? urlPublique('photos', ligne.photo) : null,
        enLigne: Boolean(ligne.en_ligne),
        dateInscription: ligne.date_inscription,
        estMoi
    };
}

// Texte reçu : sans espaces autour, null si vide, refusé s'il est trop long
function texteOptionnel(valeur, longueurMax, nomChamp) {
    if (valeur === undefined || valeur === null) return null;
    if (typeof valeur !== 'string') throw erreurClient(`${nomChamp} invalide`);
    const propre = valeur.trim();
    if (propre.length > longueurMax) throw erreurClient(`${nomChamp} : ${longueurMax} caractères maximum`);
    return propre || null;
}

function erreurClient(message) {
    const erreur = new Error(message);
    erreur.status = 400;
    return erreur;
}

// Liste d'étiquettes (intérêts ou compétences) : sans doublons, ni vides, ni trop longues
function etiquettes(liste, nomChamp) {
    if (liste === undefined || liste === null) return [];
    if (!Array.isArray(liste)) throw erreurClient(`${nomChamp} invalide`);
    const propres = [...new Set(liste.filter(e => typeof e === 'string').map(e => e.trim()).filter(Boolean))];
    if (propres.length > MAX_ETIQUETTES) throw erreurClient(`${nomChamp} : ${MAX_ETIQUETTES} maximum`);
    if (propres.some(e => e.length > 30)) throw erreurClient(`${nomChamp} : 30 caractères maximum par élément`);
    return propres;
}

// Réception de la photo, avec un message clair si elle est trop lourde
function recevoirPhoto(req, res, next) {
    uploadPhoto.single('photo')(req, res, erreur => {
        if (erreur?.code === 'LIMIT_FILE_SIZE') return next(erreurClient('Photo trop lourde : 2 Mo maximum'));
        next(erreur);
    });
}

// Le contenu du fichier est-il vraiment une image ? (on lit ses premiers octets :
// une extension .jpg ne prouve rien, n'importe quel fichier peut être renommé)
function estUneImage(buffer) {
    const debut = buffer.subarray(0, 12);
    const jpeg = debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff;
    const png = debut.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const webp = debut.subarray(0, 4).toString('ascii') === 'RIFF' && debut.subarray(8, 12).toString('ascii') === 'WEBP';
    return jpeg || png || webp;
}

/* ---------- GET / : rechercher des étudiants ---------- */
router.get('/', async (req, res) => {
    const conditions = [];
    const valeurs = [];
    // Ajoute une condition avec sa valeur en paramètre ($1, $2…) : jamais collée dans le SQL
    const ajouter = (sql, valeur) => {
        valeurs.push(valeur);
        conditions.push(sql.replace('?', '$' + valeurs.length));
    };
    // % et _ ont un sens spécial dans ILIKE : on les neutralise
    const motif = texte => '%' + texte.replace(/[\\%_]/g, c => '\\' + c) + '%';

    const nom = typeof req.query.nom === 'string' ? req.query.nom.trim().slice(0, 100) : '';
    if (nom) {
        // Recherche au DÉBUT des mots : « ia » trouve l'intérêt « IA » mais pas « Diallo ».
        // Cherche dans « Kader Diop », « Diop Kader », le nom d'utilisateur, les intérêts et compétences.
        const echappe = nom.replace(/[\\%_]/g, c => '\\' + c);
        valeurs.push(echappe + '%', '% ' + echappe + '%');
        const debut = '$' + (valeurs.length - 1);   // le texte commence par la recherche
        const mot = '$' + valeurs.length;           // un mot du texte commence par la recherche
        conditions.push(`(u.prenom || ' ' || u.nom ILIKE ${debut} OR u.nom || ' ' || u.prenom ILIKE ${debut}
            OR u.prenom || ' ' || u.nom ILIKE ${mot} OR u.nom_utilisateur ILIKE ${debut}
            OR EXISTS (SELECT 1 FROM utilisateur_etiquettes e WHERE e.utilisateur_id = u.id
                       AND (e.libelle ILIKE ${debut} OR e.libelle ILIKE ${mot})))`);
    }
    const departement = Number(req.query.departement);
    if (Number.isInteger(departement) && departement > 0) {
        ajouter('u.departement_id = ?', departement);
    }
    const programme = typeof req.query.programme === 'string' ? req.query.programme.trim().slice(0, 100) : '';
    if (programme) {
        ajouter('u.programme ILIKE ?', motif(programme));
    }
    const niveau = typeof req.query.niveau === 'string' ? req.query.niveau.trim().slice(0, 50) : '';
    if (niveau) {
        ajouter('u.niveau_etudes = ?', niveau);
    }

    const { rows } = await db.query(
        `SELECT ${COLONNES}
         FROM utilisateurs u LEFT JOIN departements d ON d.id = u.departement_id
         ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
         ORDER BY en_ligne DESC, u.prenom, u.nom
         LIMIT ${MAX_RESULTATS}`,
        valeurs
    );

    // Intérêts de chaque étudiant trouvé (affichés sur les cartes), en une seule requête
    const { rows: tags } = await db.query(
        `SELECT utilisateur_id, libelle FROM utilisateur_etiquettes
         WHERE type = 'interet' AND utilisateur_id = ANY($1) ORDER BY libelle`,
        [rows.map(ligne => ligne.id)]
    );
    res.json(rows.map(ligne => ({
        ...versProfil(ligne, ligne.id === String(req.session.utilisateurId)),
        interets: tags.filter(t => t.utilisateur_id === ligne.id).map(t => t.libelle)
    })));
});

/* ---------- GET /:id : un profil ("moi" = le sien) ---------- */
router.get('/:id', async (req, res) => {
    const id = req.params.id === 'moi' ? Number(req.session.utilisateurId) : Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(404).json({ erreur: 'Profil introuvable' });
    }

    const { rows } = await db.query(
        `SELECT ${COLONNES} FROM utilisateurs u LEFT JOIN departements d ON d.id = u.departement_id WHERE u.id = $1`,
        [id]
    );
    if (!rows[0]) {
        return res.status(404).json({ erreur: 'Profil introuvable' });
    }

    const { rows: tags } = await db.query(
        'SELECT type, libelle FROM utilisateur_etiquettes WHERE utilisateur_id = $1 ORDER BY libelle',
        [id]
    );
    const profil = versProfil(rows[0], id === Number(req.session.utilisateurId));
    profil.interets = tags.filter(t => t.type === 'interet').map(t => t.libelle);
    profil.competences = tags.filter(t => t.type === 'competence').map(t => t.libelle);
    res.json(profil);
});

/* ---------- PUT /moi : modifier son profil ---------- */
// L'identifiant vient de la session, jamais de la requête :
// impossible de modifier le profil de quelqu'un d'autre.
router.put('/moi', async (req, res) => {
    const corps = req.body || {};
    const moi = req.session.utilisateurId;

    const prenom = texteOptionnel(corps.prenom, 50, 'Prénom');
    const nom = texteOptionnel(corps.nom, 50, 'Nom');
    const etablissement = texteOptionnel(corps.etablissement, 100, 'Établissement');
    const niveauEtudes = texteOptionnel(corps.niveauEtudes, 50, 'Niveau d\'études');
    if (!prenom || !nom) {
        throw erreurClient('Le prénom et le nom sont obligatoires');
    }
    const programme = texteOptionnel(corps.programme, 100, 'Programme');
    const specialite = texteOptionnel(corps.specialite, 100, 'Spécialité');
    const annee = texteOptionnel(corps.annee, 30, 'Année');
    const presentation = texteOptionnel(corps.presentation, 1000, 'Présentation');
    const departementId = corps.departementId ? Number(corps.departementId) : null;
    if (departementId !== null && (!Number.isInteger(departementId) || departementId <= 0)) {
        throw erreurClient('Département invalide');
    }
    const interets = etiquettes(corps.interets, 'Domaines d\'intérêt');
    const competences = etiquettes(corps.competences, 'Compétences');

    // Transaction : le profil et ses étiquettes changent ensemble, ou pas du tout
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(
            `UPDATE utilisateurs SET prenom = $1, nom = $2, etablissement = $3, niveau_etudes = $4,
                 departement_id = $5, programme = $6, specialite = $7, annee = $8, presentation = $9
             WHERE id = $10`,
            [prenom, nom, etablissement, niveauEtudes, departementId, programme, specialite, annee, presentation, moi]
        );
        await client.query('DELETE FROM utilisateur_etiquettes WHERE utilisateur_id = $1', [moi]);
        for (const [type, liste] of [['interet', interets], ['competence', competences]]) {
            for (const libelle of liste) {
                await client.query(
                    'INSERT INTO utilisateur_etiquettes (utilisateur_id, type, libelle) VALUES ($1, $2, $3)',
                    [moi, type, libelle]
                );
            }
        }
        await client.query('COMMIT');
    } catch (erreur) {
        await client.query('ROLLBACK');
        if (erreur.code === '23503') throw erreurClient('Département invalide');
        throw erreur;
    } finally {
        client.release();
    }

    res.json({ enregistre: true });
});

/* ---------- PATCH /moi : modifier seulement les champs envoyés ---------- */
// Utilisé par la page Paramètres : les autres champs (intérêts, compétences…) ne bougent pas.
const CHAMPS_MODIFIABLES = {
    prenom: { colonne: 'prenom', max: 50, libelle: 'Prénom', obligatoire: true },
    nom: { colonne: 'nom', max: 50, libelle: 'Nom', obligatoire: true },
    programme: { colonne: 'programme', max: 100, libelle: 'Programme' },
    niveauEtudes: { colonne: 'niveau_etudes', max: 50, libelle: 'Niveau d\'études' },
    presentation: { colonne: 'presentation', max: 1000, libelle: 'Présentation' }
};

router.patch('/moi', async (req, res) => {
    const corps = req.body || {};
    const colonnes = [];
    const valeurs = [];
    for (const [cle, champ] of Object.entries(CHAMPS_MODIFIABLES)) {
        if (!(cle in corps)) continue;
        const valeur = texteOptionnel(corps[cle], champ.max, champ.libelle);
        if (champ.obligatoire && !valeur) throw erreurClient(`${champ.libelle} obligatoire`);
        valeurs.push(valeur);
        // Noms de colonnes fixes (tableau ci-dessus), jamais venant de la requête
        colonnes.push(`${champ.colonne} = $${valeurs.length}`);
    }
    if (!colonnes.length) throw erreurClient('Aucune modification');
    valeurs.push(req.session.utilisateurId);
    await db.query(`UPDATE utilisateurs SET ${colonnes.join(', ')} WHERE id = $${valeurs.length}`, valeurs);
    res.json({ enregistre: true });
});

/* ---------- POST /moi/photo : changer sa photo ---------- */
router.post('/moi/photo', recevoirPhoto, async (req, res) => {
    if (!req.file) {
        throw erreurClient('Aucune photo reçue');
    }
    if (!estUneImage(req.file.buffer)) {
        throw erreurClient('Ce fichier n\'est pas une image JPG, PNG ou WebP');
    }

    const moi = req.session.utilisateurId;
    const { rows } = await db.query('SELECT photo FROM utilisateurs WHERE id = $1', [moi]);
    const anciennePhoto = rows[0]?.photo;

    const chemin = await televerser('photos', req.file);
    await db.query('UPDATE utilisateurs SET photo = $1 WHERE id = $2', [chemin, moi]);

    // L'ancienne photo ne sert plus : on la supprime du stockage
    if (anciennePhoto) {
        supprimer('photos', anciennePhoto).catch(err => console.error('Suppression ancienne photo :', err.message));
    }
    res.json({ photo: urlPublique('photos', chemin) });
});

module.exports = router;
