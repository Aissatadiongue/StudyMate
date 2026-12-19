// =============================================================
// /api/ressources – Ressources de cours (tâche 8, écran 3 de la maquette)
//
//   GET    /options             cours et types (formulaires et filtres)
//   GET    /                    liste (?cours=&type=&recherche=&tri=recent|populaire)
//   POST   /                    publier (fichier, ou lien si type = lien)
//   GET    /:id/telecharger     télécharger (+1 au compteur) : redirige vers le fichier
//   POST   /:id/like            aimer / ne plus aimer
//   GET    /:id/commentaires    lister les commentaires
//   POST   /:id/commentaires    commenter
//   DELETE /:id                 supprimer (auteur seulement)
//
// Toutes les routes demandent d'être connecté.
// =============================================================
const path = require('path');
const express = require('express');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');
const notifier = require('../notifications');
const { uploadRessource } = require('../middlewares/upload');
const { televerser, lienTemporaire, urlPublique, supprimer } = require('../supabase');

const router = express.Router();
router.use(connexionRequise);

const TYPES = {
    notes: 'Notes de cours',
    exercices: 'Exercices',
    resume: 'Résumé',
    exemples: 'Exemples',
    examen: 'Examen',
    lien: 'Lien'
};
const MAX_RESULTATS = 60;

function erreurClient(message, status = 400) {
    const erreur = new Error(message);
    erreur.status = status;
    return erreur;
}

function idValide(texte) {
    const id = Number(texte);
    if (!Number.isInteger(id) || id <= 0) throw erreurClient('Ressource introuvable', 404);
    return id;
}

function texte(valeur, min, max, nomChamp) {
    const propre = typeof valeur === 'string' ? valeur.trim() : '';
    if (propre.length < min) throw erreurClient(min === 1 ? `${nomChamp} : obligatoire` : `${nomChamp} : ${min} caractères minimum`);
    if (propre.length > max) throw erreurClient(`${nomChamp} : ${max} caractères maximum`);
    return propre;
}

// Le contenu du fichier correspond-il vraiment à son extension ?
// (on lit ses premiers octets : renommer un programme en .pdf ne suffit pas)
function contenuValide(fichier) {
    const debut = fichier.buffer.subarray(0, 8);
    const extension = path.extname(fichier.originalname).toLowerCase();
    const commencePar = octets => debut.subarray(0, octets.length).equals(Buffer.from(octets));
    switch (extension) {
        case '.pdf': return commencePar([0x25, 0x50, 0x44, 0x46]);                         // %PDF
        case '.zip': case '.docx': case '.pptx': return commencePar([0x50, 0x4b, 0x03, 0x04]);  // PK (archive zip)
        case '.doc': case '.ppt': return commencePar([0xd0, 0xcf, 0x11, 0xe0]);             // ancien format Office
        case '.txt': return !fichier.buffer.includes(0);                                   // texte : aucun octet nul
        default: return false;
    }
}

// Réception du fichier, avec un message clair s'il est trop lourd
function recevoirFichier(req, res, next) {
    uploadRessource.single('fichier')(req, res, erreur => {
        if (erreur?.code === 'LIMIT_FILE_SIZE') return next(erreurClient('Fichier trop lourd : 10 Mo maximum'));
        next(erreur);
    });
}

// Ligne de la base -> objet envoyé au navigateur
function versRessource(r, moi) {
    return {
        id: r.id,
        titre: r.titre,
        description: r.description,
        type: { valeur: r.type, libelle: TYPES[r.type] },
        format: r.format,
        taille: r.taille === null ? null : Number(r.taille),
        estLien: r.type === 'lien',
        cours: { id: r.cours_id, nom: r.cours_nom },
        auteur: {
            id: r.auteur_id,
            prenom: r.auteur_prenom,
            nom: r.auteur_nom,
            photo: r.auteur_photo ? urlPublique('photos', r.auteur_photo) : null
        },
        datePublication: r.date_publication,
        nbTelechargements: r.nb_telechargements,
        nbLikes: r.nb_likes,
        nbCommentaires: r.nb_commentaires,
        jaime: r.jaime,
        favori: r.favori,
        estAuteur: String(r.auteur_id) === String(moi)
    };
}

/* ---------- GET /options ---------- */
router.get('/options', async (req, res) => {
    const { rows } = await db.query('SELECT id, nom FROM cours ORDER BY nom');
    res.json({
        cours: rows,
        types: Object.entries(TYPES).map(([valeur, libelle]) => ({ valeur, libelle }))
    });
});

/* ---------- GET / : liste ---------- */
router.get('/', async (req, res) => {
    const moi = req.session.utilisateurId;
    const conditions = [];
    const valeurs = [moi];   // $1 = moi (pour savoir si j'ai aimé)

    const cours = Number(req.query.cours);
    if (Number.isInteger(cours) && cours > 0) {
        valeurs.push(cours);
        conditions.push(`r.cours_id = $${valeurs.length}`);
    }
    if (TYPES[req.query.type]) {
        valeurs.push(req.query.type);
        conditions.push(`r.type = $${valeurs.length}`);
    }
    const recherche = typeof req.query.recherche === 'string' ? req.query.recherche.trim().slice(0, 100) : '';
    if (recherche) {
        valeurs.push('%' + recherche.replace(/[\\%_]/g, c => '\\' + c) + '%');
        conditions.push(`(r.titre ILIKE $${valeurs.length} OR r.description ILIKE $${valeurs.length})`);
    }
    const ordre = req.query.tri === 'populaire' ? 'nb_likes DESC, r.nb_telechargements DESC, r.date_publication DESC' : 'r.date_publication DESC';

    const { rows } = await db.query(
        `SELECT r.id, r.titre, r.description, r.type, r.format, r.taille, r.nb_telechargements, r.date_publication,
                c.id AS cours_id, c.nom AS cours_nom,
                a.id AS auteur_id, a.prenom AS auteur_prenom, a.nom AS auteur_nom, a.photo AS auteur_photo,
                (SELECT count(*)::int FROM ressource_likes l WHERE l.ressource_id = r.id) AS nb_likes,
                (SELECT count(*)::int FROM ressource_commentaires m WHERE m.ressource_id = r.id) AS nb_commentaires,
                EXISTS (SELECT 1 FROM ressource_likes l WHERE l.ressource_id = r.id AND l.utilisateur_id = $1) AS jaime,
                EXISTS (SELECT 1 FROM favoris_ressources f WHERE f.ressource_id = r.id AND f.utilisateur_id = $1) AS favori
         FROM ressources r
         JOIN cours c ON c.id = r.cours_id
         JOIN utilisateurs a ON a.id = r.auteur_id
         ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
         ORDER BY ${ordre}
         LIMIT ${MAX_RESULTATS}`,
        valeurs
    );
    res.json(rows.map(r => versRessource(r, moi)));
});

/* ---------- POST / : publier ---------- */
router.post('/', recevoirFichier, async (req, res) => {
    const corps = req.body || {};
    const titre = texte(corps.titre, 3, 150, 'Titre');
    const description = texte(corps.description, 0, 1000, 'Description');
    const type = TYPES[corps.type] ? corps.type : null;
    if (!type) throw erreurClient('Type de ressource invalide');
    const coursId = Number(corps.coursId);
    if (!Number.isInteger(coursId) || coursId <= 0) throw erreurClient('Choisissez un cours');

    let fichier = null;
    let format = null;
    let taille = null;
    let lien = null;

    if (type === 'lien') {
        // Seulement des adresses web (pas de « javascript: » ni de fichier local)
        lien = texte(corps.lien, 1, 500, 'Lien');
        let url;
        try { url = new URL(lien); } catch { throw erreurClient('Lien invalide : il doit commencer par https://'); }
        if (!['http:', 'https:'].includes(url.protocol)) throw erreurClient('Lien invalide : il doit commencer par https://');
    } else {
        if (!req.file) throw erreurClient('Ajoutez un fichier');
        if (!contenuValide(req.file)) throw erreurClient('Le contenu du fichier ne correspond pas à son format');
        format = path.extname(req.file.originalname).slice(1).toUpperCase();
        taille = req.file.size;
        fichier = await televerser('ressources', req.file);
    }

    try {
        const { rows } = await db.query(
            `INSERT INTO ressources (titre, description, type, fichier, format, taille, lien, cours_id, auteur_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
            [titre, description, type, fichier, format, taille, lien, coursId, req.session.utilisateurId]
        );
        res.status(201).json({ id: rows[0].id, coursId });
    } catch (erreur) {
        // Enregistrement refusé : le fichier déjà envoyé ne doit pas rester dans le stockage
        if (fichier) supprimer('ressources', fichier).catch(() => {});
        if (erreur.code === '23503') throw erreurClient('Cours invalide');
        throw erreur;
    }
});

/* ---------- GET /:id/telecharger ---------- */
router.get('/:id/telecharger', async (req, res) => {
    const id = idValide(req.params.id);
    const { rows } = await db.query(
        'UPDATE ressources SET nb_telechargements = nb_telechargements + 1 WHERE id = $1 RETURNING fichier, lien',
        [id]
    );
    if (!rows[0]) throw erreurClient('Ressource introuvable', 404);
    // Fichier privé : lien temporaire valable 60 secondes ; lien externe : on y renvoie
    const adresse = rows[0].fichier ? await lienTemporaire('ressources', rows[0].fichier) : rows[0].lien;
    res.redirect(adresse);
});

/* ---------- POST /:id/like ---------- */
router.post('/:id/like', async (req, res) => {
    const id = idValide(req.params.id);
    const moi = req.session.utilisateurId;
    const retire = await db.query('DELETE FROM ressource_likes WHERE utilisateur_id = $1 AND ressource_id = $2', [moi, id]);
    if (retire.rowCount === 0) {
        try {
            await db.query('INSERT INTO ressource_likes (utilisateur_id, ressource_id) VALUES ($1, $2)', [moi, id]);
        } catch (erreur) {
            if (erreur.code === '23503') throw erreurClient('Ressource introuvable', 404);
            if (erreur.code !== '23505') throw erreur;   // double clic très rapide : déjà aimé
        }
    }
    const { rows } = await db.query('SELECT count(*)::int AS n FROM ressource_likes WHERE ressource_id = $1', [id]);
    res.json({ jaime: retire.rowCount === 0, nbLikes: rows[0].n });
});

/* ---------- GET /:id/commentaires ---------- */
router.get('/:id/commentaires', async (req, res) => {
    const id = idValide(req.params.id);
    const { rows } = await db.query(
        `SELECT m.id, m.contenu, m.date_creation, a.id AS auteur_id, a.prenom, a.nom, a.photo
         FROM ressource_commentaires m JOIN utilisateurs a ON a.id = m.auteur_id
         WHERE m.ressource_id = $1 ORDER BY m.date_creation`,
        [id]
    );
    res.json(rows.map(m => ({
        id: m.id,
        contenu: m.contenu,
        dateCreation: m.date_creation,
        auteur: { id: m.auteur_id, prenom: m.prenom, nom: m.nom, photo: m.photo ? urlPublique('photos', m.photo) : null }
    })));
});

/* ---------- POST /:id/commentaires ---------- */
router.post('/:id/commentaires', async (req, res) => {
    const id = idValide(req.params.id);
    const contenu = texte((req.body || {}).contenu, 1, 1000, 'Commentaire');
    try {
        const { rows } = await db.query(
            'INSERT INTO ressource_commentaires (contenu, ressource_id, auteur_id) VALUES ($1, $2, $3) RETURNING id',
            [contenu, id, req.session.utilisateurId]
        );
        await notifier.nouveauCommentaire(id, req.session.utilisateurId);
        res.status(201).json({ id: rows[0].id });
    } catch (erreur) {
        if (erreur.code === '23503') throw erreurClient('Ressource introuvable', 404);
        throw erreur;
    }
});

/* ---------- DELETE /:id : supprimer (auteur seulement) ---------- */
router.delete('/:id', async (req, res) => {
    const id = idValide(req.params.id);
    // La condition sur auteur_id garantit qu'on ne supprime que ses propres ressources
    const { rows } = await db.query(
        'DELETE FROM ressources WHERE id = $1 AND auteur_id = $2 RETURNING fichier',
        [id, req.session.utilisateurId]
    );
    if (!rows[0]) {
        const existe = await db.query('SELECT 1 FROM ressources WHERE id = $1', [id]);
        throw existe.rowCount ? erreurClient('Seul l\'auteur peut supprimer cette ressource', 403) : erreurClient('Ressource introuvable', 404);
    }
    if (rows[0].fichier) {
        supprimer('ressources', rows[0].fichier).catch(err => console.error('Suppression fichier :', err.message));
    }
    res.json({ supprime: true });
});

module.exports = router;
