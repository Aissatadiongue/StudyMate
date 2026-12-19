'use strict';

// =============================================================
// StudyMate – tableau de bord de la page Accueil (tâche 10)
// Données : GET /api/tableau-de-bord (server/routes/tableau-de-bord.js)
// =============================================================

const elements = {
  prenom: document.getElementById('prenom-utilisateur'),
  chargement: document.getElementById('chargement'),
  erreur: document.getElementById('erreur'),
  reessayer: document.getElementById('reessayer'),
  contenu: document.getElementById('contenu-tableau'),

  cours: document.getElementById('compteur-cours'),
  ressources: document.getElementById('compteur-ressources'),
  discussions: document.getElementById('compteur-discussions'),
  favoris: document.getElementById('compteur-favoris'),

  sansCours: document.getElementById('message-sans-cours'),
  listeRessources: document.getElementById('liste-ressources'),
  videRessources: document.getElementById('vide-ressources'),
  listeDiscussions: document.getElementById('liste-discussions'),
  videDiscussions: document.getElementById('vide-discussions'),

  rappelNotifications: document.getElementById('rappel-notifications'),
  notifications: document.getElementById('compteur-notifications')
};

document.addEventListener('DOMContentLoaded', chargerTableauDeBord);
elements.reessayer.addEventListener('click', chargerTableauDeBord);

async function chargerTableauDeBord() {
  afficherEtatChargement();

  try {
    if (typeof api !== 'function') {
      throw new Error('La fonction api() est introuvable. Vérifie le chargement de js/api.js.');
    }

    const reponse = await api('/tableau-de-bord');   // api() ajoute déjà « /api »

    // Accepte une réponse directe ou enveloppée dans { data: ... }.
    const donnees = reponse?.data ?? reponse?.tableauDeBord ?? reponse;

    afficherTableauDeBord(donnees);

    elements.chargement.hidden = true;
    elements.erreur.hidden = true;
    elements.reessayer.hidden = true;
    elements.contenu.hidden = false;
  } catch (erreur) {
    elements.chargement.hidden = true;
    elements.contenu.hidden = true;
    elements.erreur.textContent =
      erreur.message || 'Le tableau de bord n’a pas pu être chargé.';
    elements.erreur.hidden = false;
    elements.reessayer.hidden = false;
  }
}

function afficherTableauDeBord(donnees) {
  if (!donnees || typeof donnees !== 'object') {
    throw new Error('Les données reçues du serveur sont invalides.');
  }

  const utilisateur = donnees.utilisateur ?? {};
  const compteurs = donnees.compteurs ?? {};

  if (utilisateur.prenom) {
    elements.prenom.textContent = `, ${utilisateur.prenom}`;
  }

  elements.cours.textContent = formatNombre(compteurs.coursSuivis);
  elements.ressources.textContent = formatNombre(compteurs.ressources);
  elements.discussions.textContent = formatNombre(compteurs.discussions);
  elements.favoris.textContent = formatNombre(compteurs.favoris);

  const ressources = Array.isArray(donnees.ressourcesRecentes)
    ? donnees.ressourcesRecentes
    : [];

  const discussions = Array.isArray(donnees.discussionsRecentes)
    ? donnees.discussionsRecentes
    : [];

  afficherRessources(ressources);
  afficherDiscussions(discussions);

  const nombreCours = Number(compteurs.coursSuivis ?? 0);
  elements.sansCours.hidden =
    donnees.suitAuMoinsUnCours === true || nombreCours > 0;

  const notificationsNonLues = Number(donnees.notificationsNonLues ?? 0);
  elements.notifications.textContent = formatNombre(notificationsNonLues);
  elements.rappelNotifications.hidden = notificationsNonLues <= 0;
}

function afficherRessources(ressources) {
  elements.listeRessources.replaceChildren();

  for (const ressource of ressources.slice(0, 5)) {
    const item = document.createElement('li');
    item.className = 'element-liste';

    const lien = document.createElement('a');
    lien.textContent = ressource.titre || 'Ressource sans titre';
    lien.href = `/ressources.html?cours=${encodeURIComponent(ressource.coursId ?? '')}`;   // la page Ressources, sur le bon cours

    const details = document.createElement('span');
    details.className = 'details';
    details.textContent = ressource.nomCours || 'Ressource récente';

    item.append(lien, details);
    elements.listeRessources.appendChild(item);
  }

  elements.videRessources.hidden = ressources.length > 0;
}

function afficherDiscussions(discussions) {
  elements.listeDiscussions.replaceChildren();

  for (const discussion of discussions.slice(0, 5)) {
    const item = document.createElement('li');
    item.className = 'element-liste';

    const lien = document.createElement('a');
    lien.textContent = discussion.titre || 'Discussion sans titre';
    lien.href = `/discussion.html?id=${encodeURIComponent(discussion.id ?? '')}`;

    const nombreReponses = Number(discussion.nombreReponses ?? 0);
    const details = document.createElement('span');
    details.className = 'details';
    details.textContent =
      `${nombreReponses} réponse${nombreReponses === 1 ? '' : 's'}` +
      (discussion.resolue ? ' · Résolue' : '');

    item.append(lien, details);
    elements.listeDiscussions.appendChild(item);
  }

  elements.videDiscussions.hidden = discussions.length > 0;
}

function afficherEtatChargement() {
  elements.chargement.hidden = false;
  elements.erreur.hidden = true;
  elements.reessayer.hidden = true;
  elements.contenu.hidden = true;
}

function formatNombre(valeur) {
  const nombre = Number(valeur ?? 0);
  return Number.isFinite(nombre) && nombre >= 0 ? String(nombre) : '0';
}
