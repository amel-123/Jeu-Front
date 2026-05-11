// =============================================
// 1. DONNÉES DU JEU
// =============================================

// Les 3 types d'unités
var UNITES = {
  S: { nom: 'Soldat',   icone: '🪖', force: 2, deplacement: 1 },
  C: { nom: 'Cavalier', icone: '🏇', force: 1, deplacement: 2 },
  T: { nom: 'Tank',     icone: '🛡', force: 3, deplacement: 1 },
};

var CASES_VICTOIRE = 33; // nombre de cases pour gagner

// L'état du jeu (tout est stocké ici)
var jeu = {};

// =============================================
// 2. INITIALISATION DU JEU
// =============================================

function initialiserJeu() {

  // Crée 64 cases vides (grille 8x8)
  var grille = [];
  for (var r = 0; r < 8; r++) {
    for (var c = 0; c < 8; c++) {
      grille.push({
        ligne: r, colonne: c,
        proprietaire: null,  // null=neutre  'p1'=Alice  'p2'=Bob
        unites: [],
        type: 'neutre',      // 'neutre', 'bonus', 'piege'
      });
    }
  }

  // Place 4 bonus et 4 pièges au hasard (lignes 2 à 5 seulement)
  var cases = [];
  // Ajoute toutes les cases des lignes 2 à 5
  for (var r = 2; r < 6; r++) {
    for (var c = 0; c < 8; c++) {
      cases.push(r * 8 + c);   // r * 8 début de la ligne  et +c :pour avancer dans la colonne
    }
  }
  // Mélange simple : sort() avec un résultat aléatoire
  cases.sort(function() { return Math.random() - 0.5; });
  // Les 4 premières cases deviennent bonus
  for (var i = 0; i < 4; i++) {
    grille[cases[i]].type = 'bonus';
  }
  // Les 4 suivantes deviennent piège
  for (var i = 4; i < 8; i++) {
    grille[cases[i]].type = 'piege';
  }

  // Crée les 5 unités de chaque joueur
  function creerUnites(joueur) {
    return [
      { id:joueur+'-T1', type:'T', joueur:joueur, placee:false, eliminee:false, ligne:null, colonne:null, defend:false },
      { id:joueur+'-S1', type:'S', joueur:joueur, placee:false, eliminee:false, ligne:null, colonne:null, defend:false },
      { id:joueur+'-S2', type:'S', joueur:joueur, placee:false, eliminee:false, ligne:null, colonne:null, defend:false },
      { id:joueur+'-C1', type:'C', joueur:joueur, placee:false, eliminee:false, ligne:null, colonne:null, defend:false },
      { id:joueur+'-S3', type:'S', joueur:joueur, placee:false, eliminee:false, ligne:null, colonne:null, defend:false },
    ];   //cela retourne un tableau contenant plusieurs objets(unités).
  }

  // État complet du jeu
  jeu = {
    grille: grille,
    p1: { nom:'Alice', unites:creerUnites('p1'), score:0, de:null, bonusExtra:0 },
    p2: { nom:'Bob',   unites:creerUnites('p2'), score:0, de:null, bonusExtra:0 },
    phase: 'placement',        // placement → de → mouvement → action → fin
    joueur: 'p1',              // qui joue en ce moment
    tourPlacement: 'p1',       // qui place en ce moment
    idxPlacement: {p1:0, p2:0},// index de la prochaine unité à placer  (quelle unité doit être placée ensuite.)
    uniteSel: null,            // unité sélectionnée
    caseSel: null,             // case sélectionnée
    casesLit: [],              // cases surlignées en doré
    unitesBouge: [],           // ids des unités ayant bougé ce tour
    unitesAgi: [],             // ids des unités ayant agi ce tour
    tour: 1,
  };
}

// =============================================
// 3. CONSTRUCTION ET AFFICHAGE DE LA GRILLE
// =============================================

// Crée les 64 divs dans la page HTML
function construireGrille() {
  var g = document.getElementById('game-grid');
  g.innerHTML = '';
  for (var i = 0; i < 64; i++) {
    var div = document.createElement('div');
    div.className = 'cell';
    div.id = 'cell-' + i;
    div.onclick = (function(idx) {
      return function() { clicCase(idx); };
    })(i);
    g.appendChild(div);
  }
}

// Met à jour l'affichage visuel de toutes les cases
function afficherGrille() {
  for (var i = 0; i < 64; i++) {
    var c   = jeu.grille[i];
    var div = document.getElementById('cell-' + i);

    // Couleur de fond selon l'état de la case
    var cls = 'cell';
    if      (c.type === 'bonus')       cls += ' bonus';
    else if (c.type === 'piege')       cls += ' trap';
    else if (c.proprietaire === 'p1')  cls += ' p1-owned';
    else if (c.proprietaire === 'p2')  cls += ' p2-owned';
    if (jeu.caseSel === i)             cls += ' selected-cell';
    if (jeu.casesLit.indexOf(i) >= 0) cls += ' highlighted';
    div.className = cls;

    // Icône de l'unité sur la case
    var iconeUnite = '';
    if (c.unites.length > 0) {
      var u      = c.unites[0];
      var couleur = u.joueur === 'p1' ? '#3b82f6' : '#ef4444';
      iconeUnite  = '<div class="cell-unit" style="color:' + couleur + '">' + UNITES[u.type].icone + '</div>';
      if (c.unites.length > 1)
        iconeUnite += '<div class="cell-count">x' + c.unites.length + '</div>';
    }

    // Icône bonus/piège
    var iconeType = c.type === 'bonus' ? '🟩' : (c.type === 'piege' ? '🟪' : '');

    div.innerHTML =
      '<span class="cell-coord">' + c.ligne + ',' + c.colonne + '</span>' +
      iconeUnite +
      '<span class="cell-type-icon">' + iconeType + '</span>';
  }
}

// =============================================
// 4. AFFICHAGE DES PANNEAUX JOUEURS
// =============================================

function afficherJoueurs() {
  var joueurs = ['p1', 'p2'];

  for (var k = 0; k < joueurs.length; k++) {
    var pid = joueurs[k];
    var p   = jeu[pid];

    // Compte les unités en vie
        /*  On compte les unités vivantes :
          pour l’affichage,
          pour les règles du jeu,
          pour savoir si un joueur perd,
          et pour suivre l’état du combat.  */ 

    var enVie = 0;
    for (var i = 0; i < p.unites.length; i++)
      if (!p.unites[i].eliminee) enVie++;

    // Scores
    document.getElementById(pid + '-score').textContent       = p.score;
    document.getElementById(pid + '-units-count').textContent = enVie;  //Affiche combien d’unités sont encore vivantes.
    document.getElementById(pid + '-cases').textContent       = p.score; //Affiche le nombre de cases contrôlées.
    document.getElementById(pid + '-active').textContent      = (jeu.joueur === pid) ? 'Actif' : '';  //Affiche si le joueur joue actuellement.

    // Bordure dorée sur le panneau du joueur actif (cette partie montre visuellement quel joueur joue)
    var carte = document.getElementById('card-' + pid);
    if (jeu.joueur === pid) carte.classList.add('active'); // si c'est son tour on ajoute la classe CSS
    else                    carte.classList.remove('active'); // sinon on retire l'effet

    
    // Liste des unités dans le panneau
    var html = '';
    for (var i = 0; i < p.unites.length; i++) {
      var u   = p.unites[i];
      var cls = 'unit-item';
      if (jeu.uniteSel && jeu.uniteSel.id === u.id) cls += ' selected';
      if (u.eliminee)                               cls += ' eliminated';
      var pos = u.placee ? '(' + u.ligne + ',' + u.colonne + ')' : (u.eliminee ? 'X' : 'A placer');
      html += '<div class="' + cls + '" onclick="clicUnitePanneau(\'' + u.id + '\',\'' + pid + '\')">' +
                '<span>' + UNITES[u.type].icone + ' ' + u.type + '</span>' +
                '<span style="color:var(--text-dim)">' + pos + '</span>' +
              '</div>';
    }
    document.getElementById(pid + '-units-list').innerHTML = html;
  }

  // Barre de progression (La barre grandit selon le score)
  document.getElementById('bar-p1').style.width = (jeu.p1.score / 64 * 100) + '%';
  document.getElementById('bar-p2').style.width = (jeu.p2.score / 64 * 100) + '%';
}

// =============================================
// 5. AFFICHAGE DE LA PHASE ET DES BOUTONS
// =============================================

function afficherPhase() {
  var noms = {  //Objet contenant les noms lisibles des phases.
    placement:'Placement', de:'Lancer le de',
    mouvement:'Mouvement', action:'Action', fin:'Partie terminee'
  };
  document.getElementById('phase-display').textContent = noms[jeu.phase];

  var labels = {   // objet Contient les textes des boutons.
    placement:'Place unite', de:'Lancer le de',
    mouvement:'Deplacer', action:'Attaquer', fin:'---'
  };
  document.getElementById('btn-action').textContent   = labels[jeu.phase] ;
  document.getElementById('btn-action').disabled      = (jeu.phase === 'fin');
  document.getElementById('btn-end-move').disabled    = (jeu.phase !== 'mouvement'); //Le bouton fonctionne uniquement pendant mouvement
  document.getElementById('btn-defend').disabled      = (jeu.phase !== 'action');  //Le bouton fonctionne seulement pendant la phase action.
  document.getElementById('btn-capture').disabled     = (jeu.phase !== 'action');
  document.getElementById('btn-skip').disabled        = (jeu.phase !== 'mouvement' && jeu.phase !== 'action');
}

// =============================================
// 6. CLIC SUR UNE CASE
// =============================================

function clicCase(idx) {   // idx représente le numéro de la case cliquée.
  if (jeu.phase === 'placement') { placerUnite(idx);   return; } //return; arrête immédiatement la fonction.
  if (jeu.phase === 'mouvement') { clicMouvement(idx); return; }
  if (jeu.phase === 'action')    { clicAction(idx);    return; }
}
// ============================================
// 7. PLACEMENT
// ============================================

function placerUnite(idx) {
  var c = jeu.grille[idx], pid = jeu.tourPlacement, p = jeu[pid];

  var lignesValides = (pid === 'p1') ? [0,1] : [6,7]; 
  if (lignesValides.indexOf(c.ligne) < 0) {  //indexOf() :cherche la ligne dans le tableau  [0.1] ou [6.7] si present donne 1 sinon -1
    log('Placez dans votre zone de depart !', 'important'); return;
  }

  var unite = p.unites[jeu.idxPlacement[pid]];
  if (!unite) return;   // SI : aucune unité n’existe ALORS :arrêter.

  unite.placee = true;  //l’unité est maintenant placée.
  unite.ligne = c.ligne; //on stocke sa position.
  unite.colonne = c.colonne;  
  c.unites.push(unite);    //la case contient maintenant cette unité.
  c.proprietaire = pid;  
  log(p.nom + ' place ' + UNITES[unite.type].icone + ' en (' + c.ligne + ',' + c.colonne + ')', 'system');   //affiche :  quelle unité a été placée et où exp :Alice place 🪖 en (1,4)
  jeu.idxPlacement[pid]++;

  var suivant = (pid === 'p1') ? 'p2' : 'p1';
  var prochaine = jeu[suivant].unites[jeu.idxPlacement[suivant]];  //prochaine unité du joueur suivant.
  var maSuivante = jeu[pid].unites[jeu.idxPlacement[pid]]; //prochaine unité du joueur actuel.

  if (prochaine && !prochaine.placee)   { jeu.tourPlacement = suivant; jeu.joueur = suivant; }   //si le joueur suivant possède encore une unité à placer on lui donne le tour
  else if (!maSuivante)                 { log('Placement termine ! Lancez le de.', 'important'); jeu.phase = 'de'; jeu.joueur = 'p1'; }

  mettreAJourScore(); afficherGrille(); afficherJoueurs(); afficherPhase();
}

// ============================================
// 8. DÉ
// ============================================

function actionPrincipale() {
  if (jeu.phase === 'de')        lancerDe();
  if (jeu.phase === 'mouvement') deplacerViaBouton();
  if (jeu.phase === 'action')    attaquerViaBouton();
}

function de() { return Math.floor(Math.random() * 6) + 1; }

function lancerDe() {
  var p = jeu[jeu.joueur];
  p.de = de();
  log(p.nom + ' lance le de : ' + p.de, 'combat');

  if (jeu.joueur === 'p1') {
    jeu.joueur = 'p2';
  } else {
    var d1 = jeu.p1.de, d2 = jeu.p2.de;
    if (d1 === d2) {
      log('Egalite ! On relance.', 'important');
      jeu.p1.de = null; jeu.p2.de = null; jeu.joueur = 'p1';
    } else {
      jeu.joueur = (d1 > d2) ? 'p1' : 'p2';
      log(jeu[jeu.joueur].nom + ' commence ! (' + d1 + ' vs ' + d2 + ')', 'important');
      demarrerTour();
    }
  }
  afficherJoueurs(); afficherPhase();
}

function demarrerTour() {
  jeu.phase = 'mouvement'; jeu.unitesBouge = []; jeu.unitesAgi = [];
  deselectionner();
  log('Tour de ' + jeu[jeu.joueur].nom + ' - Deplacez vos unites (optionnel).', 'system');
}

// ============================================
// 9. MOUVEMENT
// ============================================

function clicMouvement(idx) {
  if (jeu.uniteSel && jeu.casesLit.indexOf(idx) >= 0) { deplacerUnite(idx); return; }

  var c = jeu.grille[idx], monUnite = null;
  for (var i = 0; i < c.unites.length; i++)
    if (c.unites[i].joueur === jeu.joueur && jeu.unitesBouge.indexOf(c.unites[i].id) < 0)
      { monUnite = c.unites[i]; break; }

  if (monUnite) {
    jeu.uniteSel = monUnite; jeu.caseSel = idx;
    jeu.casesLit = casesAccessibles(monUnite);
    log(UNITES[monUnite.type].icone + ' selectionne. Choisissez une destination.');
  } else { deselectionner(); }
  afficherGrille(); afficherPhase();
}

function casesAccessibles(unite) {
  var cases = [], max = UNITES[unite.type].deplacement;
  var dirs = [[0,1],[0,-1],[1,0],[-1,0]];
  for (var d = 0; d < dirs.length; d++) {
    for (var step = 1; step <= max; step++) {
      var nr = unite.ligne + dirs[d][0] * step;
      var nc = unite.colonne + dirs[d][1] * step;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) break;
      cases.push(nr * 8 + nc);
      var bloque = false;
      var cell = jeu.grille[nr * 8 + nc];
      for (var i = 0; i < cell.unites.length; i++)
        if (cell.unites[i].joueur !== unite.joueur) { bloque = true; break; }
      if (bloque) break;
    }
  }
  return cases;
}

function deplacerUnite(idx) {
  var unite = jeu.uniteSel, dest = jeu.grille[idx];
  var src = jeu.grille[unite.ligne * 8 + unite.colonne];
  var pid = jeu.joueur, ennemi = (pid === 'p1') ? 'p2' : 'p1';

  // Vérifie si la case est ennemie
  var aEnnemi = false, def = null;
  for (var i = 0; i < dest.unites.length; i++)
    if (dest.unites[i].joueur === ennemi) { aEnnemi = true; def = dest.unites[i]; break; }

  if (aEnnemi || dest.proprietaire === ennemi) {
    // Combat automatique
    log('Case ennemie ! Combat automatique !', 'important');
    var fAtk = UNITES[unite.type].force - (unite._piege || 0);
    var fDef = def ? UNITES[def.type].force + (def.defend ? 2 : 0) : 1;
    var tAtk = de() + fAtk, tDef = de() + fDef;
    log('Combat ! ' + UNITES[unite.type].icone + '('+fAtk+'->'+tAtk+') vs ' + (def ? UNITES[def.type].icone : '?') + '('+fDef+'->'+tDef+')', 'combat');
    if (tAtk > tDef) {
      if (def) { def.eliminee = true; retirerUnite(dest, def); }
      deplacerVers(unite, src, dest, pid);
      log(jeu[pid].nom + ' prend la case !', 'important');
    } else { log('Attaque repoussee !', 'combat'); }
    jeu.unitesBouge.push(unite.id); jeu.unitesAgi.push(unite.id);
  } else {
    // Déplacement libre
    log(UNITES[unite.type].icone + ' deplace en (' + dest.ligne + ',' + dest.colonne + ')', 'system');
    deplacerVers(unite, src, dest, pid);
    appliquerEffet(unite, dest);
    jeu.unitesBouge.push(unite.id);
  }

  deselectionner();
  mettreAJourScore(); afficherGrille(); afficherJoueurs(); verifierVictoire(); afficherPhase();
}

function deplacerVers(unite, src, dest, pid) {
  retirerUnite(src, unite);
  var allie = false;
  for (var i = 0; i < src.unites.length; i++)
    if (src.unites[i].joueur === pid) { allie = true; break; }
  if (!allie && src.proprietaire === pid) src.proprietaire = null;
  unite.ligne = dest.ligne; unite.colonne = dest.colonne;
  dest.unites.push(unite); dest.proprietaire = pid;
}

function retirerUnite(caseJeu, unite) {
  var nouv = [];
  for (var i = 0; i < caseJeu.unites.length; i++)
    if (caseJeu.unites[i].id !== unite.id) nouv.push(caseJeu.unites[i]);
  caseJeu.unites = nouv;
}

function appliquerEffet(unite, caseJeu) {
  if (caseJeu.type === 'bonus') {
    jeu[unite.joueur].bonusExtra += 2;
    log('Bonus ! ' + jeu[unite.joueur].nom + ' gagne +2 cases !', 'important');
  } else if (caseJeu.type === 'piege') {
    unite._piege = 1;
    log('Piege ! Force reduite de 1 pour ce tour.', 'combat');
  }
}

function finMouvement() {
  if (jeu.phase !== 'mouvement') return;
  var p = jeu[jeu.joueur];
  for (var i = 0; i < p.unites.length; i++)
    if (!p.unites[i].eliminee && p.unites[i].placee) jeu.unitesBouge.push(p.unites[i].id);
  deselectionner(); jeu.phase = 'action';
  log(p.nom + ' passe en phase action !', 'important');
  afficherGrille(); afficherJoueurs(); afficherPhase();
}

function deplacerViaBouton() {
  if (jeu.uniteSel && jeu.caseSel !== null && jeu.casesLit.indexOf(jeu.caseSel) >= 0)
    deplacerUnite(jeu.caseSel);
  else log('Selectionnez une unite puis une destination.', 'important');
}

// ============================================
// 10. ACTION
// ============================================

function clicAction(idx) {
  var c = jeu.grille[idx], pid = jeu.joueur, ennemi = (pid === 'p1') ? 'p2' : 'p1';

  if (!jeu.uniteSel) {
    var monUnite = null;
    for (var i = 0; i < c.unites.length; i++)
      if (c.unites[i].joueur === pid && jeu.unitesAgi.indexOf(c.unites[i].id) < 0)
        { monUnite = c.unites[i]; break; }
    if (monUnite) {
      jeu.uniteSel = monUnite; jeu.caseSel = idx;
      jeu.casesLit = casesAdjacentes(monUnite.ligne, monUnite.colonne);
      log('Unite selectionnee. Choisissez une case adjacente.');
    }
    afficherGrille(); return;
  }

  if (jeu.casesLit.indexOf(idx) < 0) { deselectionner(); afficherGrille(); return; }

  var aEnnemi = false;
  for (var i = 0; i < c.unites.length; i++)
    if (c.unites[i].joueur === ennemi) { aEnnemi = true; break; }

  if (aEnnemi || c.proprietaire === ennemi) attaquerCase(idx);
  else                                       capturerCase(idx);
  afficherGrille();
}

function casesAdjacentes(ligne, col) {
  var result = [];
  [[0,1],[0,-1],[1,0],[-1,0]].forEach(function(d) {
    var nr = ligne + d[0], nc = col + d[1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) result.push(nr * 8 + nc);
  });
  return result;
}

function attaquerCase(idx) {
  var atk = jeu.uniteSel, c = jeu.grille[idx];
  var pid = jeu.joueur, ennemi = (pid === 'p1') ? 'p2' : 'p1';

  var def = null;
  for (var i = 0; i < c.unites.length; i++)
    if (c.unites[i].joueur === ennemi) { def = c.unites[i]; break; }

  var fAtk = UNITES[atk.type].force - (atk._piege || 0);
  var fDef = def ? UNITES[def.type].force + (def.defend ? 2 : 0) : 1;
  var tAtk = de() + fAtk, tDef = de() + fDef;

  log('Combat ! ' + UNITES[atk.type].icone + '('+fAtk+'->'+tAtk+') vs ' + (def ? UNITES[def.type].icone : '?') + '('+fDef+'->'+tDef+')', 'combat');

  if (tAtk > tDef) {
    if (def) { def.eliminee = true; retirerUnite(c, def); }
    c.proprietaire = pid; atk._piege = 0;
    log(jeu[pid].nom + ' gagne ! Case capturee.', 'important');
  } else {
    log('Attaque repoussee ! ' + jeu[ennemi].nom + ' resiste.', 'combat');
  }

  jeu.unitesAgi.push(atk.id); atk.defend = false;
  deselectionner();
  mettreAJourScore(); afficherJoueurs(); verifierVictoire(); finTourSiTermine();
}

function capturerCase(idx) {
  var c = jeu.grille[idx], pid = jeu.joueur, ennemi = (pid === 'p1') ? 'p2' : 'p1';

  var aEnnemi = false;
  for (var i = 0; i < c.unites.length; i++)
    if (c.unites[i].joueur === ennemi) { aEnnemi = true; break; }
  if (aEnnemi || c.proprietaire === ennemi) { log('Case ennemie ! Utilisez Attaquer.', 'important'); return; }

  var uniteCapture = jeu.uniteSel;
  c.proprietaire = pid;
  log('Case (' + c.ligne + ',' + c.colonne + ') capturee par ' + jeu[pid].nom + ' !', 'system');
  appliquerEffet(uniteCapture, c);

  jeu.unitesAgi.push(uniteCapture.id);
  deselectionner();
  mettreAJourScore(); afficherJoueurs(); verifierVictoire(); finTourSiTermine();
}

function defendre() {
  if (jeu.phase !== 'action' || !jeu.uniteSel) { log('Selectionnez une unite.', 'important'); return; }
  jeu.uniteSel.defend = true;
  jeu.unitesAgi.push(jeu.uniteSel.id);
  log(UNITES[jeu.uniteSel.type].icone + ' se met en defense (+2).', 'system');
  deselectionner(); afficherJoueurs(); finTourSiTermine();
}

function capturer() {
  if (jeu.phase !== 'action' || jeu.caseSel === null) { log('Selectionnez une unite puis une case.', 'important'); return; }
  capturerCase(jeu.caseSel);
}

function attaquerViaBouton() {
  if (jeu.uniteSel && jeu.caseSel !== null) attaquerCase(jeu.caseSel);
  else log('Selectionnez une unite puis une case ennemie.', 'important');
}

function passerUnite() {
  if (!jeu.uniteSel) return;
  if (jeu.phase === 'mouvement') jeu.unitesBouge.push(jeu.uniteSel.id);
  if (jeu.phase === 'action')    jeu.unitesAgi.push(jeu.uniteSel.id);
  deselectionner();
  log('Unite passee.', 'system');
  afficherGrille();
  if (jeu.phase === 'action') finTourSiTermine();
  afficherPhase();
}

function finTourSiTermine() {
  if (jeu.phase !== 'action') return;
  var p = jeu[jeu.joueur], tousFait = true;
  for (var i = 0; i < p.unites.length; i++)
    if (!p.unites[i].eliminee && p.unites[i].placee && jeu.unitesAgi.indexOf(p.unites[i].id) < 0)
      { tousFait = false; break; }
  if (tousFait) {
    jeu.joueur = (jeu.joueur === 'p1') ? 'p2' : 'p1';
    jeu.tour++;
    log('--- Tour ' + jeu.tour + ' : tour de ' + jeu[jeu.joueur].nom + ' ---', 'important');
    demarrerTour();
    afficherGrille(); afficherJoueurs(); afficherPhase();
  }
}

// ============================================
// 11. CLIC PANNEAU
// ============================================

function clicUnitePanneau(uniteId, pid) {
  if (jeu.joueur !== pid) return;
  var unite = null;
  for (var i = 0; i < jeu[pid].unites.length; i++)
    if (jeu[pid].unites[i].id === uniteId) { unite = jeu[pid].unites[i]; break; }
  if (!unite || unite.eliminee || !unite.placee) return;

  if (jeu.phase === 'mouvement' && jeu.unitesBouge.indexOf(unite.id) < 0) {
    jeu.uniteSel = unite; jeu.caseSel = unite.ligne * 8 + unite.colonne;
    jeu.casesLit = casesAccessibles(unite);
    log(UNITES[unite.type].icone + ' selectionne depuis le panneau.');
    afficherGrille(); afficherJoueurs();
  } else if (jeu.phase === 'action' && jeu.unitesAgi.indexOf(unite.id) < 0) {
    jeu.uniteSel = unite; jeu.caseSel = unite.ligne * 8 + unite.colonne;
    jeu.casesLit = casesAdjacentes(unite.ligne, unite.colonne);
    log(UNITES[unite.type].icone + ' pret a agir.');
    afficherGrille(); afficherJoueurs();
  }
}

// ============================================
// 12. SCORE ET VICTOIRE
// ============================================

function mettreAJourScore() {
  var s1 = 0, s2 = 0;
  for (var i = 0; i < 64; i++) {
    if (jeu.grille[i].proprietaire === 'p1') s1++;
    if (jeu.grille[i].proprietaire === 'p2') s2++;
  }
  jeu.p1.score = s1 + jeu.p1.bonusExtra;
  jeu.p2.score = s2 + jeu.p2.bonusExtra;
}

function verifierVictoire() {
  if (jeu.p1.score >= CASES_VICTOIRE) { finPartie('p1', 'Alice controle ' + jeu.p1.score + ' cases !'); return; }
  if (jeu.p2.score >= CASES_VICTOIRE) { finPartie('p2', 'Bob controle '   + jeu.p2.score + ' cases !'); return; }
  var v1 = 0, v2 = 0;
  for (var i = 0; i < 5; i++) {
    if (!jeu.p1.unites[i].eliminee) v1++;
    if (!jeu.p2.unites[i].eliminee) v2++;
  }
  if (v1 === 0) { finPartie('p2', 'Toutes les unites d Alice sont eliminees !'); return; }
  if (v2 === 0) { finPartie('p1', 'Toutes les unites de Bob sont eliminees !'); }
}

function finPartie(gagnant, raison) {
  jeu.phase = 'fin';
  log('VICTOIRE DE ' + jeu[gagnant].nom.toUpperCase() + ' ! ' + raison, 'important');
  document.getElementById('victory-title').textContent = jeu[gagnant].nom + ' gagne !';
  document.getElementById('victory-text').textContent  = raison;
  document.getElementById('modal-victory').classList.remove('hidden');
  afficherPhase();
}

// ============================================
// 13. UTILITAIRES
// ============================================

function deselectionner() { jeu.uniteSel = null; jeu.caseSel = null; jeu.casesLit = []; }

function log(message, style) {
  var journal = document.getElementById('log');
  var ligne = document.createElement('div');
  ligne.className = 'log-entry' + (style ? ' ' + style : '');
  ligne.textContent = message;
  journal.appendChild(ligne);
  journal.scrollTop = journal.scrollHeight;
}

// ============================================
// 14. DÉMARRAGE ET RESET
// ============================================

function startGame() {
  document.getElementById('modal-start').classList.add('hidden');
  log('=== Nouvelle partie ===', 'system');
  log('Alice, placez vos unites sur les lignes 0 et 1.', 'important');
}

function resetGame() {
  document.getElementById('modal-victory').classList.add('hidden');
  document.getElementById('log').innerHTML = '';
  initialiserJeu(); construireGrille(); mettreAJourScore();
  afficherGrille(); afficherJoueurs(); afficherPhase();
  log('=== Nouvelle partie ===', 'system');
  log('Alice, placez vos unites sur les lignes 0 et 1.', 'important');
}

// ============================================
// LANCEMENT
// ============================================

initialiserJeu();
construireGrille();
afficherGrille();
afficherJoueurs();
afficherPhase();
