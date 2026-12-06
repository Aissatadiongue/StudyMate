// =============================================================
// StudyMate – données fictives pour la démonstration et les tests
// npm run db:demo : ajoute une dizaine d'étudiants, quelques discussions et ressources
// (relançable sans créer de doublons) pour que les pages aient du contenu.
// =============================================================
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const DEPARTEMENTS = {
    info: 'Informatique et mathématique',
    sciences: 'Sciences appliquées',
    eco: 'Sciences économiques et administratives'
};

// Étudiants fictifs (aucun ne peut se connecter : mot de passe aléatoire inconnu)
const ETUDIANTS = [
    { prenom: 'Aminata', nom: 'Sow', departement: 'info', programme: 'Informatique', annee: '2e année', niveau: 'Baccalauréat',
        interets: ['IA', 'Science des données'], competences: ['Python', 'SQL'], presentation: 'J\'aime l\'apprentissage automatique et je cherche un groupe de révision.' },
    { prenom: 'Lucas', nom: 'Gagnon', departement: 'info', programme: 'Informatique', annee: '3e année', niveau: 'Baccalauréat',
        interets: ['Développement Web', 'Jeux vidéo'], competences: ['JavaScript', 'HTML', 'CSS'], presentation: 'Développeur Web à temps partiel.' },
    { prenom: 'Mamadou', nom: 'Ba', departement: 'info', programme: 'Informatique', annee: '1re année', niveau: 'Maîtrise',
        interets: ['IA', 'Cybersécurité'], competences: ['Python', 'Linux'], presentation: 'Mémoire sur la détection d\'intrusions par IA.' },
    { prenom: 'Moussa', nom: 'Diallo', departement: 'info', programme: 'Informatique', annee: '2e année', niveau: 'Baccalauréat',
        interets: ['Bases de données', 'Développement Web'], competences: ['SQL', 'PHP'], presentation: null },
    { prenom: 'Ibrahima', nom: 'Fall', departement: 'info', programme: 'Informatique', annee: '1re année', niveau: 'Baccalauréat',
        interets: ['Développement mobile'], competences: ['Java'], presentation: 'Nouveau à l\'UQAC, j\'ai hâte de rencontrer du monde !' },
    { prenom: 'Chloé', nom: 'Tremblay', departement: 'info', programme: 'Mathématiques', annee: '3e année', niveau: 'Baccalauréat',
        interets: ['Statistiques', 'IA'], competences: ['R', 'Python'], presentation: null },
    { prenom: 'Fatou', nom: 'Ndiaye', departement: 'sciences', programme: 'Génie logiciel', annee: '2e année', niveau: 'Baccalauréat',
        interets: ['Robotique', 'IA'], competences: ['C++', 'Python'], presentation: 'Membre du club de robotique.' },
    { prenom: 'Émilie', nom: 'Bouchard', departement: 'sciences', programme: 'Génie électrique', annee: '3e année', niveau: 'Baccalauréat',
        interets: ['Électronique', 'Objets connectés'], competences: ['C', 'Arduino'], presentation: null },
    { prenom: 'Sarah', nom: 'Lavoie', departement: 'eco', programme: 'Administration', annee: '2e année', niveau: 'Baccalauréat',
        interets: ['Finance', 'Marketing'], competences: ['Excel'], presentation: null },
    { prenom: 'Awa', nom: 'Cissé', departement: 'eco', programme: 'Comptabilité', annee: '1re année', niveau: 'Certificat',
        interets: ['Fiscalité'], competences: ['Excel'], presentation: null }
];

// Mot de passe que personne ne connaît (ces comptes servent seulement à être vus)
async function motDePasseInconnu() {
    return bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
}

async function idDepartement(client, cle) {
    const { rows } = await client.query('SELECT id FROM departements WHERE nom = $1', [DEPARTEMENTS[cle]]);
    return rows[0]?.id ?? null;
}

async function remplacerEtiquettes(client, utilisateurId, interets, competences) {
    await client.query('DELETE FROM utilisateur_etiquettes WHERE utilisateur_id = $1', [utilisateurId]);
    for (const [type, liste] of [['interet', interets], ['competence', competences]]) {
        for (const libelle of liste) {
            await client.query(
                'INSERT INTO utilisateur_etiquettes (utilisateur_id, type, libelle) VALUES ($1, $2, $3)',
                [utilisateurId, type, libelle]
            );
        }
    }
}

/* npm run db:demo : ajoute les étudiants fictifs qui n'existent pas encore */
async function creerEtudiantsDemo(pool) {
    let ajoutes = 0;
    for (const e of ETUDIANTS) {
        const nomUtilisateur = (e.prenom + '.' + e.nom).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const { rows } = await pool.query('SELECT 1 FROM utilisateurs WHERE lower(nom_utilisateur) = $1', [nomUtilisateur]);
        if (rows[0]) continue;   // déjà là : on ne crée pas de doublon

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows: cree } = await client.query(
                `INSERT INTO utilisateurs (prenom, nom, nom_utilisateur, courriel, mot_de_passe, etablissement, niveau_etudes,
                                           departement_id, programme, annee, presentation, derniere_activite)
                 VALUES ($1, $2, $3, $4, $5, 'UQAC', $6, $7, $8, $9, $10, now() - (random() * interval '3 days'))
                 RETURNING id`,
                [e.prenom, e.nom, nomUtilisateur, nomUtilisateur + '@demo.studymate.local', await motDePasseInconnu(),
                    e.niveau, await idDepartement(client, e.departement), e.programme, e.annee, e.presentation]
            );
            await remplacerEtiquettes(client, cree[0].id, e.interets, e.competences);
            await client.query('COMMIT');
            ajoutes++;
        } catch (erreur) {
            await client.query('ROLLBACK');
            throw erreur;
        } finally {
            client.release();
        }
    }
    return ajoutes;
}

// Discussions fictives (écran 4 de la maquette) : [auteur, cours, catégorie, titre, message, résolue, réponses]
// Chaque réponse : [auteur, texte, acceptée]
const DISCUSSIONS = [
    ['aminata.sow', 'Programmation C++', 'question', 'Je n\'arrive pas à comprendre les boucles imbriquées',
        'Bonjour, je n\'arrive pas à comprendre comment fonctionnent les boucles imbriquées. Quelqu\'un peut m\'expliquer avec un exemple simple ? Merci !', true,
        [['lucas.gagnon', 'Une boucle imbriquée est une boucle placée à l\'intérieur d\'une autre. Pour chaque tour de la boucle extérieure, la boucle intérieure s\'exécute en entier.', true],
         ['mamadou.ba', 'Imagine une horloge : l\'aiguille des heures avance d\'un cran seulement quand celle des minutes a fait un tour complet.', false]]],
    ['moussa.diallo', 'Bases de données', 'question', 'Problème avec une requête SQL (jointure)',
        'Ma requête avec un JOIN me renvoie des lignes en double. J\'ai deux tables : etudiants et inscriptions. Une idée de ce qui cloche ?', false,
        [['aminata.sow', 'Vérifie la condition ON : si elle ne relie pas les bonnes colonnes, tu obtiens des combinaisons en trop.', false]]],
    ['fatou.ndiaye', null, 'groupe_etude', 'Groupe de révision pour l\'examen final',
        'On organise un groupe de révision à la bibliothèque jeudi à 14 h. Tout le monde est bienvenu !', false,
        [['ibrahima.fall', 'Je viens avec plaisir !', false], ['chloe.tremblay', 'Moi aussi, je peux aider en statistiques.', false]]],
    ['lucas.gagnon', 'Conception Web', 'conseil', 'Conseils pour réussir en conception Web',
        'Mes trois conseils : pratiquez un peu chaque jour, lisez la documentation MDN, et validez votre HTML avec le validateur du W3C.', false,
        [['moussa.diallo', 'Merci, MDN m\'a beaucoup aidé aussi.', false]]]
];

/* npm run db:demo : ajoute aussi les discussions fictives (une seule fois) */
async function creerDiscussionsDemo(pool) {
    const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM discussions d JOIN utilisateurs u ON u.id = d.auteur_id
         WHERE u.courriel LIKE '%@demo.studymate.local'`
    );
    if (rows[0].n > 0) return 0;   // déjà créées

    const idDe = async nomUtilisateur =>
        (await pool.query('SELECT id FROM utilisateurs WHERE lower(nom_utilisateur) = $1', [nomUtilisateur])).rows[0]?.id;
    let ajoutees = 0;
    for (const [i, [auteur, cours, categorie, titre, contenu, resolue, reponses]] of DISCUSSIONS.entries()) {
        const coursId = cours ? (await pool.query('SELECT id FROM cours WHERE nom = $1', [cours])).rows[0]?.id : null;
        const { rows: cree } = await pool.query(
            `INSERT INTO discussions (titre, contenu, categorie, cours_id, auteur_id, resolue, date_creation)
             VALUES ($1, $2, $3, $4, $5, $6, now() - ($7 || ' hours')::interval) RETURNING id`,
            [titre, contenu, categorie, coursId ?? null, await idDe(auteur), resolue, String(2 + i * 9)]
        );
        for (const [j, [auteurReponse, texte, acceptee]] of reponses.entries()) {
            await pool.query(
                `INSERT INTO reponses (contenu, discussion_id, auteur_id, acceptee, date_creation)
                 VALUES ($1, $2, $3, $4, now() - ($5 || ' minutes')::interval)`,
                [texte, cree[0].id, await idDe(auteurReponse), acceptee, String(90 - j * 20 + i * 5)]
            );
        }
        ajoutees++;
    }
    return ajoutees;
}

// Ressources fictives : les 3 exemples de la première version d'Aissata, avec un vrai
// petit fichier texte à télécharger, et un lien. [auteur, cours, type, titre, description, fichier ou lien]
const RESSOURCES = [
    ['lucas.gagnon', 'Conception Web', 'resume', 'Résumé HTML et CSS', 'Résumé des notions principales du cours.',
        { nom: 'resume-html-css.txt', texte: 'Résumé HTML et CSS\n\nHTML : la structure de la page (titres, paragraphes, liens, formulaires).\nCSS : la présentation (couleurs, marges, mise en page avec flexbox et grid).\n' }],
    ['mamadou.ba', 'Réseaux et sécurité', 'notes', 'Introduction aux réseaux', 'Notes concernant les réseaux informatiques.',
        { nom: 'introduction-reseaux.txt', texte: 'Introduction aux réseaux\n\nModèle OSI en 7 couches, TCP/IP, adresses IP et masques de sous-réseau.\n' }],
    ['moussa.diallo', 'Bases de données', 'exercices', 'Exercices SQL', 'Série d\'exercices sur les requêtes SQL.',
        { nom: 'exercices-sql.txt', texte: 'Exercices SQL\n\n1. Lister les étudiants inscrits à un cours.\n2. Compter les inscriptions par cours (GROUP BY).\n3. Écrire une jointure entre etudiants et inscriptions.\n' }],
    ['lucas.gagnon', 'Conception Web', 'lien', 'Documentation MDN', 'La référence pour HTML, CSS et JavaScript.',
        { lien: 'https://developer.mozilla.org/fr/' }]
];

/* npm run db:demo : ajoute aussi les ressources fictives (une seule fois).
   Les fichiers vont dans le bucket « ressources » de Supabase Storage. */
async function creerRessourcesDemo(pool) {
    const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM ressources r JOIN utilisateurs u ON u.id = r.auteur_id
         WHERE u.courriel LIKE '%@demo.studymate.local'`
    );
    if (rows[0].n > 0) return 0;   // déjà créées

    const { televerser } = require('../supabase');
    let ajoutees = 0;
    for (const [i, [auteur, cours, type, titre, description, contenu]] of RESSOURCES.entries()) {
        const auteurId = (await pool.query('SELECT id FROM utilisateurs WHERE lower(nom_utilisateur) = $1', [auteur])).rows[0]?.id;
        const coursId = (await pool.query('SELECT id FROM cours WHERE nom = $1', [cours])).rows[0]?.id;
        let fichier = null;
        let taille = null;
        if (contenu.texte) {
            const buffer = Buffer.from(contenu.texte, 'utf8');
            fichier = await televerser('ressources', { originalname: contenu.nom, buffer, mimetype: 'text/plain; charset=utf-8' });
            taille = buffer.length;
        }
        await pool.query(
            `INSERT INTO ressources (titre, description, type, fichier, format, taille, lien, cours_id, auteur_id, date_publication)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() - ($10 || ' hours')::interval)`,
            [titre, description, type, fichier, fichier ? 'TXT' : null, taille, contenu.lien || null, coursId, auteurId, String(5 + i * 14)]
        );
        ajoutees++;
    }
    return ajoutees;
}

module.exports = { creerEtudiantsDemo, creerDiscussionsDemo, creerRessourcesDemo };

// Lancé directement (npm run db:demo) : création des étudiants fictifs
if (require.main === module) {
    require('dotenv').config({ quiet: true });
    const { pool } = require('../db');
    creerEtudiantsDemo(pool)
        .then(n => console.log(`${n} étudiant(s) fictif(s) ajouté(s) (${ETUDIANTS.length - n} déjà présent(s))`))
        .then(() => creerDiscussionsDemo(pool))
        .then(n => console.log(n ? `${n} discussion(s) fictive(s) ajoutée(s)` : 'Discussions fictives déjà présentes'))
        .then(() => creerRessourcesDemo(pool))
        .then(n => console.log(n ? `${n} ressource(s) fictive(s) ajoutée(s)` : 'Ressources fictives déjà présentes'))
        .catch(err => {
            console.error('Échec :', err.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}
