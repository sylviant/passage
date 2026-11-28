"use strict";


const LIBELLES = {
  absence: "Passage attendu absent",
  hors_fenetre: "Passage hors horaire",
  point_absent_itineraire: "Point non prévu",
  double_scan: "Double lecture",
  badge_inactif: "Badge désactivé",
};


const $ = (id) => document.getElementById(id);
const TAILLE_LOT = 5;
const K = {
  token: "passage.token",
  user: "passage.user",
  file: "passage.file",
  appareil: "passage.appareil",
  points: "passage.points",
};

// --- Stockage local (la file d'attente survit à la fermeture de la page) ---
function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? defaut : JSON.parse(v);
  } catch {
    return defaut;
  }
}
function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    message("Stockage local plein ou indisponible");
  }
}
function appareilId() {
  let id = lire(K.appareil, null);
  if (!id) {
    id = crypto.randomUUID();
    ecrire(K.appareil, id);
  }
  return id;
}
// Heure de l'appareil, avec un décalage simulé pour la démonstration.
const maintenant = () => new Date(Date.now() + Number($("decalage").value || 0) * 60000);

// --- Affichage ---
function message(texte) {
  $("message").textContent = texte;
}
function journal(texte) {
  const pre = $("journal-sync");
  pre.textContent = `${new Date().toLocaleTimeString("fr-FR")} ${texte}\n${pre.textContent}`;
}
function remplirTableau(tbody, lignes) {
  tbody.replaceChildren();
  for (const ligne of lignes) {
    const tr = document.createElement("tr");
    for (const valeur of ligne) {
      const td = document.createElement("td");
      td.textContent = valeur ?? "";
      tr.append(td);
    }
    tbody.append(tr);
  }
}
function remplirListe(select, elements) {
  select.replaceChildren();
  for (const [valeur, libelle] of elements) {
    const option = document.createElement("option");
    option.value = valeur;
    option.textContent = libelle;
    select.append(option);
  }
}
const heure = (iso) => new Date(iso).toLocaleString("fr-FR");

const VUES = ["login", "agent", "parent", "responsable"];
function montrer(nom) {
  for (const v of VUES) $("vue-" + v).hidden = v !== nom;
  $("deconnexion").hidden = nom === "login";
}
function majReseau() {
  $("reseau").textContent = navigator.onLine ? "En ligne" : "Hors ligne";
}
function majFile() {
  $("nb-file").textContent = String(lire(K.file, []).length);
}

// --- API ---
async function api(methode, chemin, corps) {
  const token = lire(K.token, null);
  const headers = {};
  if (corps) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(chemin, { method: methode, headers, body: corps ? JSON.stringify(corps) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const erreur = new Error(data?.message ?? data?.erreur ?? `HTTP ${res.status}`);
    erreur.status = res.status;
    throw erreur;
  }
  return data;
}

// --- Connexion ---
$("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const r = await api("POST", "/api/auth/login", {
      identifiant: $("identifiant").value,
      motDePasse: $("mot-de-passe").value,
    });
    ecrire(K.token, r.token);
    ecrire(K.user, r.utilisateur);
    $("mot-de-passe").value = "";
    message("");
    await demarrer();
  } catch (err) {
    message(err.message);
  }
});

$("deconnexion").addEventListener("click", async () => {
  try {
    await api("POST", "/api/auth/logout");
  } catch {
    // Hors ligne : le jeton local est quand même supprimé.
  }
  localStorage.removeItem(K.token);
  localStorage.removeItem(K.user);
  const enAttente = lire(K.file, []).length;
  message(enAttente ? `${enAttente} scan(s) en attente : reconnectez-vous pour les envoyer` : "");
  montrer("login");
});

async function demarrer() {
  const user = lire(K.user, null);
  if (!user || !lire(K.token, null)) return montrer("login");
  if (user.role === "agent") {
    montrer("agent");
    await chargerPoints();
    majFile();
    synchroniser();
  } else if (user.role === "parent") {
    montrer("parent");
    await chargerEnfants();
    await chargerPassagesParent();
  } else {
    montrer("responsable");
    await chargerPassagesResponsable();
  }
}

// --- Agent : scan hors ligne et synchronisation ---
async function chargerPoints() {
  let points;
  try {
    points = await api("GET", "/api/passages/points");
    ecrire(K.points, points);
  } catch {
    points = lire(K.points, []); // hors ligne : dernière liste connue
  }
  remplirListe($("point"), points.map((p) => [p.id, p.libelle]));
}

$("btn-scanner").addEventListener("click", () => {
  const lignes = $("codes").value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const codes = lignes.filter((l) => l.startsWith("v1."));
  const pointId = $("point").value;
  if (!pointId) return message("Aucun point de contrôle disponible");

  const file = lire(K.file, []);
  for (const code of codes) {
    file.push({ evenementLocalId: crypto.randomUUID(), code, pointId, heureLocale: maintenant().toISOString() });
  }
  ecrire(K.file, file);
  $("codes").value = "";
  const ignorees = lignes.length - codes.length;
  message(`${codes.length} scan(s) enregistré(s)` + (ignorees ? `, ${ignorees} ligne(s) ignorée(s)` : ""));
  majFile();
  if (navigator.onLine) synchroniser();
});


// --- Caméra : lecture du QR, le code part dans la même file que la saisie ---
let flux = null;
let boucle = null;
const dejaLus = new Map();

function mettreEnFile(codes) {
  const pointId = $("point").value;
  if (!pointId) return message("Aucun point de contrôle disponible");
  const file = lire(K.file, []);
  for (const code of codes) {
    file.push({ evenementLocalId: crypto.randomUUID(), code, pointId, heureLocale: maintenant().toISOString() });
  }
  ecrire(K.file, file);
  majFile();
  if (navigator.onLine) synchroniser();
}

async function demarrerCamera() {
  try {
    flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch {
    return message("Caméra indisponible ou refusée : utilisez la saisie des codes");
  }
  const video = $("video");
  const canvas = $("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  video.srcObject = flux;
  video.hidden = false;
  $("btn-camera-stop").hidden = false;
  await video.play();

  boucle = setInterval(() => {
    if (!video.videoWidth) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const r = jsQR(img.data, img.width, img.height);
    if (!r || !r.data.startsWith("v1.")) return;
    if (Date.now() - (dejaLus.get(r.data) ?? 0) < 5000) return; // évite de relire le même QR en boucle
    dejaLus.set(r.data, Date.now());
    mettreEnFile([r.data]);
    message("Badge lu");
  }, 250);
}

function arreterCamera() {
  clearInterval(boucle);
  if (flux) flux.getTracks().forEach((t) => t.stop());
  flux = null;
  $("video").hidden = true;
  $("btn-camera-stop").hidden = true;
}
$("btn-camera").addEventListener("click", demarrerCamera);
$("btn-camera-stop").addEventListener("click", arreterCamera);


function resume(resultats) {
  const compte = {};
  for (const r of resultats) {
    const cle = r.statut + (r.motif ? ` (${r.motif})` : "");
    compte[cle] = (compte[cle] ?? 0) + 1;
  }
  return Object.entries(compte).map(([cle, n]) => `${n} ${cle}`).join(", ");
}

let enCours = false;
async function synchroniser() {
  if (enCours || lire(K.user, null)?.role !== "agent" || !lire(K.token, null)) return;
  enCours = true;
  try {
    let premierLot = true;
    for (;;) {
      const lot = lire(K.file, []).slice(0, TAILLE_LOT);
      if (lot.length === 0) break;

      const rep = await api("POST", "/api/passages/sync", {
        appareilId: appareilId(),
        heureAppareilEnvoi: maintenant().toISOString(),
        evenements: lot,
      });
      journal(`lot de ${lot.length} : ${resume(rep.resultats)}`);

      const mode = $("mode-demo").value;
      if (premierLot && mode === "perte") {
        $("mode-demo").value = "aucun";
        journal("accusé perdu (simulation) : le lot reste en file et sera renvoyé");
        break;
      }
      // Seuls les événements acquittés par le serveur quittent la file.
      const traites = new Set(rep.resultats.map((r) => r.evenementLocalId));
      ecrire(K.file, lire(K.file, []).filter((e) => !traites.has(e.evenementLocalId)));
      majFile();
      if (premierLot && mode === "interrompre") {
        $("mode-demo").value = "aucun";
        journal("synchronisation interrompue (simulation)");
        break;
      }
      premierLot = false;
    }
  } catch (err) {
    if (err.status === 401) message("Session expirée : reconnectez-vous, les scans sont conservés");
    else journal(`envoi impossible (${err.message}) : reprise automatique au retour du réseau`);
  } finally {
    enCours = false;
    majFile();
  }
}
$("btn-sync").addEventListener("click", synchroniser);

// --- Parent : badge et passages ---
async function chargerEnfants() {
  const enfants = await api("GET", "/api/eleves");
  remplirListe($("enfant"), enfants.map((e) => [e.id, e.nom]));
}

let minuteur;
async function afficherBadge() {
  clearTimeout(minuteur);
  const id = $("enfant").value;
  if (!id) return;
  try {
    const r = await api("GET", `/api/badges/eleve/${encodeURIComponent(id)}/code`);
    $("qr").src = r.qr;
    $("code-texte").textContent = r.code;
    $("validite").textContent = `Valable jusqu'à ${new Date(r.expireLe).toLocaleTimeString("fr-FR")} (le code change toutes les 30 secondes)`;
    $("zone-badge").hidden = false;
    minuteur = setTimeout(afficherBadge, Math.max(1000, new Date(r.expireLe).getTime() - Date.now()));
  } catch (err) {
    $("zone-badge").hidden = true;
    message(err.message);
  }
}
$("btn-badge").addEventListener("click", afficherBadge);

async function chargerPassagesParent() {
  const [passages, anomalies] = await Promise.all([api("GET", "/api/passages"), api("GET", "/api/anomalies")]);
  remplirTableau($("passages-parent"), passages.map((p) => [p.eleve, p.point, heure(p.heure_corrigee)]));
  remplirTableau($("anomalies-parent"), anomalies.map((a) => [a.eleve, LIBELLES[a.type] ?? a.type, a.jour]));
}

async function chargerPassagesResponsable() {
  const [passages, anomalies, messages] = await Promise.all([
    api("GET", "/api/passages"),
    api("GET", "/api/anomalies"),
    api("GET", "/api/messages"),
  ]);
  remplirTableau(
    $("passages-resp"),
    passages.map((p) => [p.eleve, p.point, heure(p.heure_corrigee), p.statut, p.motif_refus, p.horloge_suspecte ? "décalée" : ""]),
  );
  remplirTableau($("anomalies-resp"), anomalies.map((a) => [a.eleve, LIBELLES[a.type] ?? a.type, a.jour, heure(a.cree_le)]));
  remplirTableau($("messages-resp"), messages.map((m) => [m.eleve, m.destinataire, m.texte, m.etat, m.motif_non_envoi]));
}

// --- Responsable ---
async function chargerPassagesResponsable() {
  const liste = await api("GET", "/api/passages");
  remplirTableau(
    $("passages-resp"),
    liste.map((p) => [p.eleve, p.point, heure(p.heure_corrigee), p.statut, p.motif_refus, p.horloge_suspecte ? "décalée" : ""]),
  );
}
$("btn-rafraichir").addEventListener("click", chargerPassagesResponsable);

// --- Démarrage ---
window.addEventListener("online", () => {
  majReseau();
  synchroniser();
});
window.addEventListener("offline", majReseau);
setInterval(synchroniser, 15000);

setInterval(() => {
  if (lire(K.user, null)?.role === "responsable") chargerPassagesResponsable().catch(() => undefined);
}, 10000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
majReseau();
demarrer().catch((err) => message(err.message));


$("btn-synth").addEventListener("click", async () => {
  try {
    const r = await api("GET", `/api/syntheses?classe=${encodeURIComponent($("synth-classe").value)}&jour=${encodeURIComponent($("synth-jour").value)}`);
    $("synth-texte").textContent = `${r.texte} (origine : ${r.origine}, chemin : ${r.chemin})`;
  } catch (err) {
    message(err.message);
  }
});

// --- Responsable : itinéraire d'une classe (du lundi au vendredi) ---
let brouillon = [];
async function chargerPointsItineraire() {
  const points = await api("GET", "/api/passages/points");
  remplirListe($("it-point"), points.map((p) => [p.id, p.libelle]));
}
function afficherBrouillon() {
  $("it-brouillon").textContent = brouillon.map((f, i) => `${i + 1}. ${f.libelle} ${f.heureDebut}-${f.heureFin}`).join("\n");
}
$("it-ajouter").addEventListener("click", () => {
  const select = $("it-point");
  brouillon.push({
    pointId: select.value,
    libelle: select.selectedOptions[0]?.textContent ?? "",
    heureDebut: $("it-debut").value,
    heureFin: $("it-fin").value,
    jours: [1, 2, 3, 4, 5],
  });
  afficherBrouillon();
});
$("it-enregistrer").addEventListener("click", async () => {
  try {
    const fenetres = brouillon.map(({ pointId, heureDebut, heureFin, jours }) => ({ pointId, heureDebut, heureFin, jours }));
    const r = await api("PUT", `/api/itineraires/classe/${encodeURIComponent($("it-classe").value)}`, { fenetres });
    message(`Itinéraire enregistré pour ${r.eleves} élève(s)`);
    brouillon = [];
    afficherBrouillon();
  } catch (err) {
    message(err.message);
  }
});