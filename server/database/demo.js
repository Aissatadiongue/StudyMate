// =============================================================
// StudyMate – étudiants fictifs pour la démonstration et les tests
// npm run db:demo : ajoute une dizaine d'étudiants (relançable sans créer
// de doublons) pour que la recherche d'étudiants ait du contenu.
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

module.exports = { creerEtudiantsDemo };

// Lancé directement (npm run db:demo) : création des étudiants fictifs
if (require.main === module) {
    require('dotenv').config({ quiet: true });
    const { pool } = require('../db');
    creerEtudiantsDemo(pool)
        .then(n => console.log(`${n} étudiant(s) fictif(s) ajouté(s) (${ETUDIANTS.length - n} déjà présent(s))`))
        .catch(err => {
            console.error('Échec :', err.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}
