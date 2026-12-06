// =============================================================
// /api/auth – Inscription, connexion, déconnexion (tâche 5)
//
//   GET  /departements   liste des départements (formulaire d'inscription)
//   POST /inscription    créer un compte : prénom, nom, nom d'utilisateur et mot de passe
//                        suffisent (mot de passe haché avec bcryptjs)
//   POST /connexion      courriel OU nom d'utilisateur + mot de passe
//   POST /deconnexion    détruire la session
//   GET  /moi            utilisateur connecté (pour l'en-tête)
// =============================================================
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const connexionRequise = require('../middlewares/auth');
const { urlPublique } = require('../supabase');

const router = express.Router();

const COUT_BCRYPT = 12;                       // nombre de tours du hachage : plus haut = plus lent à attaquer
const MOIS = 30 * 24 * 60 * 60 * 1000;        // « Se souvenir de moi »
const COURRIEL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOM_UTILISATEUR_VALIDE = /^[a-zA-Z0-9._-]{3,30}$/;

// Colonnes renvoyées au navigateur : jamais le mot de passe
const CHAMPS_PUBLICS = 'id, nom, prenom, nom_utilisateur, courriel, photo';

/* ---------- Limite des tentatives de connexion ----------
   5 échecs en 15 minutes pour une même adresse IP : on bloque jusqu'à la fin
   des 15 minutes. Protège contre les robots qui essaient des milliers de mots
   de passe. Gardé en mémoire : remis à zéro si le serveur redémarre. */
const ESSAIS_MAX = 5;
const FENETRE = 15 * 60 * 1000;
const echecs = new Map(); // ip -> { nombre, debut }

function estBloque(ip) {
    const entree = echecs.get(ip);
    if (!entree) return false;
    if (Date.now() - entree.debut > FENETRE) {   // fenêtre écoulée : on oublie
        echecs.delete(ip);
        return false;
    }
    return entree.nombre >= ESSAIS_MAX;
}

function noterEchec(ip) {
    const entree = echecs.get(ip);
    if (!entree || Date.now() - entree.debut > FENETRE) {
        echecs.set(ip, { nombre: 1, debut: Date.now() });
    } else {
        entree.nombre++;
    }
}

// Texte reçu du formulaire, sans espaces autour ; '' si absent ou pas du texte
function texte(valeur) {
    return typeof valeur === 'string' ? valeur.trim() : '';
}

// Crée une NOUVELLE session pour l'utilisateur (empêche de réutiliser un
// identifiant de session obtenu avant la connexion : « fixation de session »)
function ouvrirSession(req, utilisateurId, seSouvenir) {
    return new Promise((resoudre, rejeter) => {
        req.session.regenerate(erreur => {
            if (erreur) return rejeter(erreur);
            req.session.utilisateurId = utilisateurId;
            if (seSouvenir) {
                req.session.cookie.maxAge = MOIS;
            }
            req.session.save(erreur2 => (erreur2 ? rejeter(erreur2) : resoudre()));
        });
    });
}

/* ---------- GET /departements ---------- */
router.get('/departements', async (req, res) => {
    const { rows } = await db.query('SELECT id, nom FROM departements ORDER BY nom');
    res.json(rows);
});

/* ---------- POST /inscription ---------- */
router.post('/inscription', async (req, res) => {
    const corps = req.body || {};   // aucune donnée JSON envoyée : req.body est vide
    const prenom = texte(corps.prenom);
    const nom = texte(corps.nom);
    const nomUtilisateur = texte(corps.nomUtilisateur);
    const courriel = texte(corps.courriel).toLowerCase();
    const motDePasse = typeof corps.motDePasse === 'string' ? corps.motDePasse : '';
    const etablissement = texte(corps.etablissement);
    const niveauEtudes = texte(corps.niveauEtudes);
    const departementId = corps.departementId ? Number(corps.departementId) : null;

    // Vérifications côté serveur : celles de la page peuvent être contournées.
    // Courriel, établissement, niveau et département sont facultatifs (complétés dans le profil).
    if (!prenom || !nom) {
        return res.status(400).json({ erreur: 'Le prénom et le nom sont obligatoires' });
    }
    if (prenom.length > 50 || nom.length > 50 || etablissement.length > 100 || niveauEtudes.length > 50) {
        return res.status(400).json({ erreur: 'Un des champs est trop long' });
    }
    if (!NOM_UTILISATEUR_VALIDE.test(nomUtilisateur)) {
        return res.status(400).json({ erreur: 'Nom d\'utilisateur : 3 à 30 caractères (lettres, chiffres, . _ -)' });
    }
    if (courriel && (!COURRIEL_VALIDE.test(courriel) || courriel.length > 254)) {
        return res.status(400).json({ erreur: 'Adresse courriel invalide' });
    }
    if (motDePasse.length < 4 || motDePasse.length > 72) {   // bcrypt ne lit que 72 octets
        return res.status(400).json({ erreur: 'Le mot de passe doit contenir entre 4 et 72 caractères' });
    }
    if (departementId !== null && !Number.isInteger(departementId)) {
        return res.status(400).json({ erreur: 'Département invalide' });
    }

    const hash = await bcrypt.hash(motDePasse, COUT_BCRYPT);

    let utilisateur;
    try {
        const { rows } = await db.query(
            `INSERT INTO utilisateurs (prenom, nom, nom_utilisateur, courriel, mot_de_passe,
                                       etablissement, niveau_etudes, departement_id, derniere_activite)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
             RETURNING ${CHAMPS_PUBLICS}`,
            [prenom, nom, nomUtilisateur, courriel || null, hash, etablissement || null, niveauEtudes || null, departementId]
        );
        utilisateur = rows[0];
    } catch (erreur) {
        // 23505 : valeur déjà prise (index unique) ; 23503 : département inexistant
        if (erreur.code === '23505') {
            const message = erreur.constraint === 'uq_utilisateurs_courriel'
                ? 'Cette adresse courriel est déjà utilisée'
                : 'Ce nom d\'utilisateur est déjà pris';
            return res.status(409).json({ erreur: message });
        }
        if (erreur.code === '23503') {
            return res.status(400).json({ erreur: 'Département invalide' });
        }
        throw erreur;
    }

    await ouvrirSession(req, utilisateur.id, false);
    res.status(201).json(utilisateur);
});

/* ---------- POST /connexion ---------- */
router.post('/connexion', async (req, res) => {
    if (estBloque(req.ip)) {
        return res.status(429).json({ erreur: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    }

    const corps = req.body || {};

    const identifiant = texte(corps.identifiant);   // courriel ou nom d'utilisateur
    const motDePasse = typeof corps.motDePasse === 'string' ? corps.motDePasse : '';
    if (!identifiant || !motDePasse) {
        return res.status(400).json({ erreur: 'Identifiant et mot de passe requis' });
    }

    const { rows } = await db.query(
        `SELECT id, mot_de_passe FROM utilisateurs
         WHERE lower(courriel) = lower($1) OR lower(nom_utilisateur) = lower($1)`,
        [identifiant]
    );
    const utilisateur = rows[0];

    // Même message que le compte existe ou non : on ne révèle pas quels comptes existent
    const valide = utilisateur?.mot_de_passe && await bcrypt.compare(motDePasse, utilisateur.mot_de_passe);
    if (!valide) {
        noterEchec(req.ip);
        return res.status(401).json({ erreur: 'Identifiant ou mot de passe incorrect' });
    }

    echecs.delete(req.ip);
    await db.query('UPDATE utilisateurs SET derniere_activite = now() WHERE id = $1', [utilisateur.id]);
    await ouvrirSession(req, utilisateur.id, corps.seSouvenir === true);

    const { rows: profil } = await db.query(`SELECT ${CHAMPS_PUBLICS} FROM utilisateurs WHERE id = $1`, [utilisateur.id]);
    res.json(profil[0]);
});

/* ---------- POST /deconnexion ---------- */
router.post('/deconnexion', (req, res, next) => {
    req.session.destroy(erreur => {
        if (erreur) return next(erreur);
        res.clearCookie('connect.sid');
        res.json({ deconnecte: true });
    });
});

/* ---------- GET /moi ---------- */
router.get('/moi', connexionRequise, async (req, res) => {
    const { rows } = await db.query(`SELECT ${CHAMPS_PUBLICS} FROM utilisateurs WHERE id = $1`, [req.session.utilisateurId]);
    if (!rows[0]) {
        // compte supprimé entre-temps : la session ne vaut plus rien
        req.session.destroy(() => res.status(401).json({ erreur: 'Vous devez être connecté' }));
        return;
    }
    const moi = rows[0];
    moi.photo = moi.photo ? urlPublique('photos', moi.photo) : null;   // chemin du stockage -> adresse de l'image
    res.json(moi);
});

module.exports = router;
