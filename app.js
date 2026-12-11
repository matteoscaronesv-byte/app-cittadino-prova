/* App Cittadino – Comitato Territoriale Lavagnola & limitrofi
   App separata dal Portale e dal Gestionale. Unico collegamento: l'invio dei moduli all'archivio
   (app web Apps Script, azione "submit", stesso formato del Portale), da cui il Gestionale li riceve. */
"use strict";
{
const API = window.PORTALE_API || "";
const PORT = !!window.PORTALE_MODE;
/* 1.4: due app dallo stesso codice. SPER è fissato alla costruzione (cittadini/build.py):
   - App Cittadino (per tutti): SPER = false, il codice delle criticità e della modalità evento viene tolto dal file;
   - App Cittadino Sperimentale: SPER = true, stesse funzioni più la segnalazione delle criticità durante gli eventi. */
const SPER = false;                       // stessa app servita da Apps Script come Portale (layer 4 di Figma)
const GSR = () => !!(window.google && google.script && google.script.run);
const HS = "https:" + "/" + "/";
const LOGO = window.APP_LOGO || "logo.png";
const CFG = window.APP_CITTADINO || {};
const VERSIONE = "1.6";
const LS = "ctcitpr_";             // memorie separate: le due app possono stare sullo stesso indirizzo GitHub
const EMAIL = "quartierelavagnolacomitato@gmail.com";
const ZONE = ["Lavagnola", "Valle Lavanestro (Montemoro, Maschio)", "Valle Letimbro (San Bernardo in Valle, Santuario, Cimavalle)",
  "Alta Valle Letimbro (San Bartolomeo del Bosco, Naso di Gatto)", "Cantagalletto e loc. Ciatti – Via Mageni", "Marmorassi",
  "Via Repusseno", "Via San Nazario", "Via alla Strà", "Cadibona", "Fuori dal territorio del Comitato"];
const MAX_FOTO = 8, MAX_TOT = 15 * 1024 * 1024;

/* ---------------- utilità ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(LS + k); } catch (e) { } },
};
const oggi = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const token = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return "A" + Array.from(a, b => b.toString(16).padStart(2, "0")).join(""); };
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); }

const P = {
  back: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  list: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  avvisi: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  meteo: '<path d="M20 16.2A4.5 4.5 0 0 0 17.5 8h-1.8A7 7 0 1 0 4 14.9"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  segnala: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  proposta: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  rifiuti: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  adesione: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  volontari: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  emergenza: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  foto: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  loc: '<path d="M2 12h3"/><path d="M19 12h3"/><path d="M12 2v3"/><path d="M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  tel: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  share: '<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M8 11H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2"/>',
  install: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 7v7"/><path d="m9 11 3 3 3-3"/><path d="M10 18h4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

/* ---------------- stato pubblico dell'archivio (dalla 2.3): informativa in vigore, mai dati di pratiche ---------------- */
let STATO = ls.get("stato", null);
function caricaStato() {
  if (navigator.onLine === false) return;
  const p = GSR() ? new Promise((ok, ko) => google.script.run.withSuccessHandler(ok).withFailureHandler(ko).statoPortale()) : API ? fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "stato" }) }).then(r => r.json()) : null;
  if (!p) return;
  return p.then(r => { if (r && r.ok) { const prima = JSON.stringify((STATO || {}).evento || null);
    STATO = { informativa_versione: r.informativa_versione || 0, informativa: r.informativa || "", evento: SPER ? (r.evento || null) : null, ic_versione: r.informativa_criticita_versione || 0, ic_testo: r.informativa_criticita || "", ic_bozza: !!r.informativa_criticita_bozza, t: Date.now() };
    ls.set("stato", STATO); } }).catch(() => { });
}
function informativaCompleta() {
  const t = STATO && STATO.informativa;
  modale(`<h2>Informativa sul trattamento dei dati</h2>${t ? `<div class="inf-t">${esc(t)}</div><p class="hint">Versione ${esc(STATO.informativa_versione)}</p>` : `<p>${esc(INFO("gestire le segnalazioni, le proposte e le altre richieste inviate con questa app"))}</p>`}<button type="button" class="btn p" id="inf-ok">Chiudi</button>`);
  $("#inf-ok").onclick = chiudiModale;
}

/* ---------------- moduli: stessi campi (id e valori) del Portale, così il Gestionale li mostra come sempre ---------------- */
const INFO = (scopo) => `I dati sono raccolti dal Comitato per ${scopo} e, se necessario, per trasmetterli al Comune di Savona o all'ente competente. Sono trattati solo dagli incaricati del Comitato, non sono diffusi né usati per altri scopi (art. 18 del Regolamento comunale dei Comitati Territoriali; Regolamento UE 2016/679). Si possono chiedere in ogni momento accesso, rettifica o cancellazione scrivendo a ${EMAIL}.`;
const CHI = (ente) => [
  { id: "nome", t: "text", label: "Nome e cognome", req: true, auto: "name" },
  ...(ente ? [{ id: "ente", t: "text", label: "Associazione o ente", hint: "Se proponi a nome di un'organizzazione" }] : []),
  { id: "email", t: "email", label: "E-mail", req: true, auto: "email" },
  { id: "telefono", t: "tel", label: "Telefono", hint: "Facoltativo: utile per essere ricontattato", auto: "tel" }];
const CONSENSO = (scopo, extra = []) => [
  { t: "info", text: INFO(scopo) },
  { id: "consenso_dati", t: "check1", text: "Ho letto l'informativa e acconsento al trattamento dei miei dati", req: true },
  ...extra,
  { id: "firma", t: "sign", label: "Firma con il dito (facoltativa)" }];

const FORMS = {
  segnalazione: { tit: "Segnala un problema", nome: "Segnalazione problema", ic: "segnala", col: "c-blu", sub: "Strade, luci, verde, decoro", filtro112: true,
    steps: [
      { tab: "Dove", h: "Dove si trova il problema?", s: "Scegli la zona e indica il luogo: aiuta il Comitato e gli uffici a intervenire.", fields: [
        { id: "zona", t: "radio", label: "Zona del quartiere", req: true, opts: ZONE },
        { id: "luogo", t: "area", rows: 2, label: "Indirizzo o luogo preciso", req: true, hint: "Via e civico, piazza, nome del giardino, numero del palo della luce…" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa (facoltativo)" }] },
      { tab: "Cosa", h: "Di che cosa si tratta?", fields: [
        { id: "tema", t: "check", label: "Tema", req: true, other: true, opts: ["Illuminazione pubblica", "Strade, marciapiedi e segnaletica", "Verde pubblico", "Decoro e pulizia", "Rifiuti e contenitori", "Arredo urbano", "Veicoli abbandonati", "Acque, fognature, frane", "Sicurezza"] },
        { id: "descrizione", t: "area", rows: 5, label: "Descrivi il problema", req: true },
        { id: "da_quando", t: "text", label: "Da quando si presenta" },
        { id: "gravita", t: "radio", label: "Gravità", opts: ["Bassa", "Media", "Alta: rischio per persone o cose"] },
        { id: "gia_segnalato", t: "radio", label: "Già segnalato ad altri?", opts: ["No", "Sì"] },
        { id: "gia_dettagli", t: "text", label: "Se sì: a chi, data e n. pratica", showIf: ["gia_segnalato", "Sì"] },
        { t: "photos", label: "Foto e allegati" },
        { t: "note", text: "Per i guasti dell'illuminazione puoi chiamare anche il numero verde 800.060.266. Piccoli guasti: anche app Municipium del Comune." }] },
      { tab: "I tuoi dati", h: "I tuoi dati", s: "Servono per inviarti la ricevuta e le risposte del Comitato. Non vengono pubblicati.", fields: [
        ...CHI(false), { t: "summary" }, ...CONSENSO("gestire la segnalazione")] }] },
  proposte: { tit: "Fai una proposta", nome: "Proposta", ic: "proposta", col: "c-ver", sub: "Idee per migliorare il quartiere",
    steps: [
      { tab: "Chi", h: "La tua idea per il quartiere", s: "Le proposte vengono discusse dal Direttivo e, se serve, nei Tavoli tematici.", fields: CHI(true) },
      { tab: "Dove", h: "Dove?", fields: [
        { id: "zona", t: "radio", label: "Zona interessata", req: true, opts: [...ZONE, "Tutto il territorio del Comitato"] },
        { id: "luogo", t: "area", rows: 2, label: "Luogo preciso" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa (facoltativo)" }] },
      { tab: "Proposta", h: "La proposta", fields: [
        { id: "titolo", t: "text", label: "Titolo (sintetizza l'argomento)", req: true },
        { id: "ambito", t: "check", label: "Ambito", other: true, opts: ["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità", "Cultura ed eventi"] },
        { id: "descrizione", t: "area", rows: 6, label: "Descrizione dettagliata", req: true },
        { id: "benefici", t: "area", rows: 2, label: "Benefici per il quartiere", hint: "Chi ne trarrebbe vantaggio e perché" },
        { id: "realizzazione", t: "area", rows: 3, label: "Come si potrebbe realizzare", hint: "Facoltativo: chi può occuparsene, risorse, tempi, esempi" },
        { t: "photos", label: "Foto e allegati (facoltativi)" }] },
      { tab: "Invio", h: "Partecipazione e consenso", fields: [
        { id: "partecipa", t: "radio", label: "Vuoi partecipare allo sviluppo della proposta?", req: true, opts: ["Sì", "No"] },
        { id: "come", t: "check", label: "Se sì, come", showIf: ["partecipa", "Sì"], opts: ["Partecipando al Tavolo tematico", "Iscrivendomi all'Albo dei Volontari", "Desidero solo essere informato sull'esito"] },
        { id: "competenze", t: "text", label: "Competenze che metto a disposizione", showIf: ["partecipa", "Sì"] },
        { t: "summary" }, ...CONSENSO("valutare la proposta e ricontattare chi la presenta")] }] },
  rifiuti: { tit: "Rifiuti e igiene urbana", nome: "Rifiuti e igiene urbana", ic: "rifiuti", col: "c-ara", sub: "Raccolta, cassonetti, abbandoni",
    steps: [
      { tab: "Dove", h: "Raccolta, cassonetti e pulizia", s: "Il Comitato raccoglie segnalazioni e domande e le porta a SEA-S e al Comune.", fields: [
        { id: "zona", t: "radio", label: "Zona", req: true, opts: ZONE },
        { id: "luogo", t: "area", rows: 2, label: "Via, civico o punto di raccolta" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa (facoltativo)" }] },
      { tab: "Cosa", h: "Di che cosa si tratta?", fields: [
        { id: "tipo", t: "check", label: "Tipo", req: true, opts: ["Segnalazione", "Suggerimento", "Domanda", "Richiesta di modifica"] },
        { id: "argomento", t: "check", label: "Argomento", req: true, other: true, opts: ["Calendario e orari di raccolta", "Posizione o numero dei contenitori", "Contenitori pieni o danneggiati", "Abbandono di rifiuti", "Ingombranti e sfalci", "Raccolta porta a porta", "Centro di raccolta", "Pulizia e spazzamento strade", "Informazione ai cittadini"] },
        { id: "descrizione", t: "area", rows: 5, label: "Descrizione", req: true },
        { id: "soluzione", t: "area", rows: 2, label: "Proposta di soluzione", hint: "Facoltativo" },
        { t: "photos", label: "Foto (facoltative)" }] },
      { tab: "I tuoi dati", h: "I tuoi dati", fields: [...CHI(false), { t: "summary" }, ...CONSENSO("presentare la segnalazione a SEA-S e al Comune")] }] },
  adesione: { tit: "Aderisci al Comitato", nome: "Dichiarazione di adesione", ic: "adesione", col: "c-vio", sub: "Dichiarazione di adesione",
    steps: [
      { tab: "Dati", h: "Dichiarazione di adesione", s: "Possono aderire dai 16 anni compiuti i residenti nel quartiere e chi vi lavora, studia o fa parte di un'associazione con sede nel territorio (art. 6 del Regolamento). Il Comitato trasmette la dichiarazione al Comune di Savona, che verifica i requisiti.", fields: [
        { id: "cognome", t: "text", label: "Cognome", req: true, auto: "family-name" }, { id: "nome", t: "text", label: "Nome", req: true, auto: "given-name" },
        { id: "luogo_nascita", t: "text", label: "Nato/a a", req: true }, { id: "nascita", t: "date", label: "Il", req: true, minAge: 16 },
        { id: "comune_residenza", t: "text", label: "Residente in (Comune)", req: true }, { id: "indirizzo", t: "text", label: "Via e numero civico", req: true, auto: "street-address" },
        { id: "email", t: "email", label: "E-mail", req: true, auto: "email" }, { id: "telefono", t: "tel", label: "Telefono", req: true, auto: "tel" },
        { id: "doc_tipo", t: "radio", label: "Documento di identità", req: true, opts: ["Carta d'identità", "Patente", "Passaporto", "Altro"] },
        { id: "doc_numero", t: "text", label: "Numero del documento", req: true }] },
      { tab: "Richiesta", h: "Richiesta e dichiarazioni", s: "Consapevole delle sanzioni penali previste in caso di dichiarazioni mendaci (art. 76 del D.P.R. 445/2000), il/la sottoscritto/a:", fields: [
        { id: "chiede_adesione", t: "check1", req: true, text: "chiede di poter aderire al Comitato Territoriale Lavagnola – Santuario – Montemoro (Marmorassi)" },
        { id: "candidatura", t: "check1", text: "offre la propria candidatura ad essere eletto/a quale membro del Consiglio Direttivo del Comitato" },
        { id: "dic_eta", t: "check1", req: true, text: "dichiara di avere più di sedici anni di età" },
        { id: "motivo", t: "check", label: "Aderisco in quanto (motivo di iscrizione)", req: true, other: true, opts: ["Residenza", "Lavoro", "Studio", "Associazionismo"] },
        { id: "motivo_indirizzo", t: "text", label: "Indirizzo di residenza, lavoro, studio o sede dell'associazione nel quartiere", req: true },
        { id: "dic_unico", t: "check1", req: true, text: "dichiara di non essere iscritto/a in nessun altro Comitato Territoriale del Comune di Savona" },
        { id: "dic_445", t: "check1", req: true, text: "dichiara di essere consapevole delle sanzioni penali previste dall'art. 76 del D.P.R. 445/2000" }] },
      { tab: "Firma", h: "Informativa e firma", fields: [
        { t: "info", text: "Il/la dichiarante è informato/a, ai sensi del D.Lgs. 196/2003, come modificato dal D.Lgs. 101/2018, e del Regolamento UE 2016/679, che i dati personali raccolti saranno trattati e potranno essere comunicati ai soggetti previsti per legge, anche con strumenti informatici, esclusivamente nell'ambito del procedimento per il quale la presente dichiarazione viene resa, e che su di essi è possibile esercitare il diritto di accesso. La dichiarazione è trasmessa al Comune di Savona per la verifica dei requisiti (artt. 6, 9 e 18 del Regolamento comunale)." },
        { id: "consenso_dati", t: "check1", req: true, text: "Ho letto l'informativa sul trattamento dei dati personali" },
        { id: "firma", t: "sign", label: "Firma del/della dichiarante" },
        { t: "photos", label: "Copia del documento di identità (facoltativa: potrà esserti chiesta dal Comune)" },
        { t: "summary" }] }] },
  albo: { tit: "Albo dei Volontari", nome: "Iscrizione all'Albo dei Volontari", ic: "volontari", col: "c-ros", sub: "Dai una mano al quartiere",
    steps: [
      { tab: "Dati", h: "Dai una mano al quartiere", s: "L'Albo è aperto a tutti, iscritti o no al Comitato. Gli iscritti entrano nel gruppo in cui il Direttivo comunica le iniziative. L'iscrizione è gratuita e non obbliga a partecipare.", fields: [
        { id: "nome", t: "text", label: "Nome", req: true, auto: "given-name" }, { id: "cognome", t: "text", label: "Cognome", req: true, auto: "family-name" },
        { id: "nascita", t: "date", label: "Data di nascita", req: true },
        { id: "cellulare", t: "tel", label: "Cellulare", req: true, auto: "tel" }, { id: "email", t: "email", label: "E-mail", req: true, auto: "email" }] },
      { tab: "Disponibilità", h: "Quartiere e disponibilità", fields: [
        { id: "zona", t: "radio", label: "Zona di riferimento", req: true, opts: ZONE },
        { id: "legame", t: "check", label: "Rapporto con il quartiere", opts: ["Residente", "Lavoro o studio", "Altro legame", "Nessuno in particolare", "Sono già aderente al Comitato"] },
        { id: "attivita", t: "check", label: "In cosa vorresti aiutare?", req: true, other: true, opts: ["Verde e beni comuni", "Eventi e socialità", "Comunicazione e volantinaggio", "Punto di ascolto", "Scuole e giovani", "Vicinanza agli anziani"] },
        { id: "giorni", t: "check", label: "Giorni", opts: ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"] },
        { id: "fasce", t: "check", label: "Fasce orarie", opts: ["Mattina", "Pomeriggio", "Sera"] },
        { id: "frequenza", t: "radio", label: "Frequenza indicativa", opts: ["Saltuaria", "Una volta al mese", "Più volte al mese"] },
        { id: "competenze", t: "area", rows: 2, label: "Competenze o abilitazioni utili", hint: "Mestieri, professioni, patentini, primo soccorso, lingue, uso dei social…" },
        { id: "limitazioni", t: "text", label: "Limitazioni da segnalare per la sicurezza", hint: "Facoltativo" }] },
      { tab: "Firma", h: "Dichiarazioni e consenso", fields: [
        { t: "note", text: "Per i minorenni: sotto i 14 anni si partecipa solo accompagnati da un genitore o da chi ne fa le veci." },
        { id: "gen_nome", t: "text", label: "Genitore o tutore: nome e cognome (solo per i minorenni)" },
        { id: "gen_recapito", t: "text", label: "Recapito del genitore" },
        { id: "gen_consenso", t: "check1", text: "Il genitore autorizza l'iscrizione; il minore partecipa alle attività pratiche solo con un adulto di riferimento" },
        { id: "dic_regolamento", t: "check1", req: true, text: "Dichiaro di aver letto gli artt. 14 e 15 del Regolamento interno del Comitato" },
        { id: "dic_gratuito", t: "check1", req: true, text: "Dichiaro che l'attività è volontaria e gratuita e non costituisce rapporto di lavoro" },
        { id: "dic_sicurezza", t: "check1", req: true, text: "Dichiaro di seguire le indicazioni del referente e usare i dispositivi di protezione forniti" },
        { id: "dic_responsabilita", t: "check1", req: true, text: "Dichiaro di sapere che rispondo personalmente dei danni causati per colpa o dolo" },
        { t: "summary" },
        ...CONSENSO("gestire l'Albo dei Volontari e organizzare le attività", [
          { id: "consenso_assicurazione", t: "check1", text: "Acconsento alla comunicazione dei miei dati al Comune per la copertura assicurativa" },
          { id: "consenso_gruppo", t: "check1", text: "Acconsento all'inserimento nel gruppo di messaggistica dei volontari" },
          { id: "consenso_immagini", t: "check1", text: "Acconsento alla pubblicazione di foto in cui sono riconoscibile (facoltativo)" }])] }] },
};
const ORDINE = ["segnalazione", "proposte", "rifiuti", "adesione", "albo"];
const allFields = (F) => F.steps.flatMap(s => s.fields);

/* ---------------- stato del modulo in corso (bozza unica per modulo, sul telefono) ---------------- */
let st = null;           // { tipo, step, values, sigs, atts, token, t0 }
function bozza(tipo) {
  const b = ls.get("bozza_" + tipo);
  if (b && b.token) return b;
  const prof = ls.get("profilo", {}) || {};
  const v = {};
  if (prof.ricorda) ["nome", "email", "telefono"].forEach(k => { if (prof[k]) v[k] = prof[k]; });
  if (prof.ricorda && tipo !== "segnalazione" && tipo !== "proposte" && tipo !== "rifiuti") { delete v.nome; if (tipo === "albo" && prof.telefono) v.cellulare = prof.telefono; }
  return { tipo, step: 0, values: v, sigs: {}, atts: [], token: token(), t0: Date.now() };
}
function salvaBozza() { if (st) { try { ls.set("bozza_" + st.tipo, st); } catch (e) { st.atts = []; ls.set("bozza_" + st.tipo, st); } } }

/* ---------------- interfaccia comune ---------------- */
const app = $("#app");
function topbar(titolo, back, azione) {
  return `<header class="top">${back ? `<a class="ib" href="${back}" aria-label="Indietro">${ic("back")}</a>` : `<span class="ib"></span>`}<h1>${esc(titolo)}</h1>${azione || '<span class="ib"></span>'}</header>`;
}
function nav(on) {
  const it = [["home", "Home", "#home"], ["list", "Inviate", "#inviate"], ["meteo", "Allerta", "#allerta"], ["avvisi", "Avvisi", "#avvisi"], ["user", "Profilo", "#profilo"]];
  const nuovi = avvisiNuovi();
  return `<nav class="nav" aria-label="Menu">${it.map(([i, l, h]) => `<a href="${h}" class="${h === on ? "on" : ""}" ${h === on ? 'aria-current="page"' : ""}><span class="nav-i">${ic(i)}${h === "#avvisi" && nuovi && on !== "#avvisi" ? `<span class="dot" aria-label="${nuovi} nuovi"></span>` : ""}</span>${l}</a>`).join("")}</nav>`;
}
function modale(html) {
  chiudiModale();
  const o = document.createElement("div"); o.className = "ov"; o.id = "ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
  o.innerHTML = `<div class="d">${html}</div>`; document.body.append(o);
  const f = o.querySelector("button,a"); if (f) f.focus();
  return o;
}
function chiudiModale() { const o = $("#ov"); if (o) o.remove(); }

/* ---------------- installazione (PWA) ---------------- */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; const b = $("#inst-btn"); if (b) b.hidden = false; });
const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function boxInstalla() {
  if (standalone()) return "";
  const ios = isIOS();
  return `<section class="inst" aria-label="Installa l'app">
    <div class="hd"><span class="ic">${ic("install")}</span><div><b>Aggiungi l'app alla schermata Home</b><div class="hint">Gratis, senza App Store né Play Store. Si apre come un'app normale.</div></div></div>
    <div class="seg" role="group" aria-label="Il tuo telefono"><button type="button" data-os="ios" aria-pressed="${ios}">iPhone · Safari</button><button type="button" data-os="and" aria-pressed="${!ios}">Android · Chrome</button></div>
    <ol class="steps" id="st-ios" ${ios ? "" : "hidden"}><li>Apri questa pagina con Safari (da iOS 16.4 va bene anche Chrome).</li><li>Tocca il pulsante Condividi ${ic("share")}: il quadrato con la freccia in su.</li><li>Scorri e scegli «Aggiungi alla schermata Home», poi tocca «Aggiungi».</li><li>L'icona «Cittadino Prototipo» compare sulla schermata Home: d'ora in poi apri l'app da lì.</li></ol>
    <ol class="steps" id="st-and" ${ios ? "hidden" : ""}><li>Apri questa pagina con Chrome.</li><li>Tocca «Installa l'app» qui sotto, oppure il menu con i tre puntini in alto a destra.</li><li>Scegli «Aggiungi a schermata Home» e poi «Installa».</li><li>L'icona «Cittadino Prototipo» compare tra le app: d'ora in poi apri l'app da lì.</li></ol>
    <button type="button" class="btn s" id="inst-btn" ${deferredPrompt && !ios ? "" : "hidden"}>${ic("install")} Installa l'app</button>
    <div class="hint">${ic("info")} Il riquadro non compare più quando apri l'app dall'icona. L'app non contiene dati personali di altri: puoi eliminarla in qualsiasi momento.</div></section>`;
}
function legaInstalla(root) {
  $$(".seg button", root).forEach(b => b.onclick = () => {
    $$(".seg button", root).forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    $("#st-ios", root).hidden = b.dataset.os !== "ios"; $("#st-and", root).hidden = b.dataset.os !== "and";
    const ib = $("#inst-btn", root); if (ib) ib.hidden = !(b.dataset.os === "and" && deferredPrompt);
  });
  const ib = $("#inst-btn", root);
  if (ib) ib.onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); try { await deferredPrompt.userChoice; } catch (e) { } deferredPrompt = null; ib.hidden = true; };
}

/* ---------------- schermate ---------------- */
function scrBenvenuto() {
  app.innerHTML = `<main class="scr"><div class="hero"><div class="lg"><img src="${LOGO}" alt="Logo Comitato Territoriale – App Cittadino"></div></div>
    <div class="cnt"><div><h2 class="h2" style="font-size:28px;line-height:36px">Il tuo quartiere,<br>a portata di mano</h2>
    <p class="sub" style="font-size:15px;line-height:23px">Segnala problemi, proponi idee, iscriviti come volontario e invia i moduli al Comitato.</p>
    <p class="hint" style="color:var(--primary);font-weight:500;margin:6px 0 0">Lavagnola · Santuario · Montemoro · Cantagalletto · Marmorassi e zone collinari</p></div>
    ${boxInstalla()}</div>
    <div class="foot" style="flex-direction:column"><button type="button" class="btn p" id="go">Inizia</button></div></main>`;
  legaInstalla(app);
  $("#go").onclick = () => { ls.set("visto", 1); go("#home"); };
}

const MAPPA_SPORTELLO = HS + "maps.app.goo.gl/EpW9PSHaKxaRVvhXA";
/* chiusure dello sportello: date annullate in config.js + avvisi «Sportello» del Direttivo con la data di chiusura */
function chiusureSportello() {
  const m = new Map((CFG.sportelloAnnullati || []).map(d => [String(d), null]));
  ((ls.get("avvisi", null) || {}).avvisi || []).forEach(a => { if (a.chiuso) m.set(String(a.chiuso), a); });
  return m;
}
/* prossimi sportelli (secondo e ultimo martedì, 17-18). Con conChiusi le date chiuse restano nell'elenco con chiuso: true.
   2.4.7: se l'avviso del Direttivo sposta lo sportello, la nuova data entra nell'elenco (recupero: data originale, ora: orario) */
const oraFine = (ora) => { const m = String(ora || "").match(/(\d{1,2})(?:[.:](\d{2}))?\s*$/); return m ? [+m[1], +(m[2] || 0)] : [18, 0]; };
function prossimiSportelli(n = 2, conChiusi = false) {
  const ch = chiusureSportello();
  const out = [], now = new Date(), isoD = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  for (let m = 0; m < 14 && out.length < n + 4; m++) {
    const y = now.getFullYear(), mm = now.getMonth() + m, first = new Date(y, mm, 1), mese = first.getMonth();
    const tue = []; for (let d = new Date(first); d.getMonth() === mese; d.setDate(d.getDate() + 1)) if (d.getDay() === 2) tue.push(new Date(d));
    [tue[1], tue[tue.length - 1]].forEach(d => {
      const fine = new Date(d); fine.setHours(18, 0, 0, 0);
      const iso = isoD(d), chiuso = ch.has(iso), av = ch.get(iso) || null;
      if (fine > now && (conChiusi || !chiuso) && !out.some(x => x.iso === iso)) out.push({ d, iso, chiuso, avviso: av, spostatoA: chiuso && av && av.spostato ? av.spostato : "" });
    });
  }
  ch.forEach((av, iso) => { if (!av || !av.spostato) return;
    const d = new Date(av.spostato + "T12:00"), [h, mi] = oraFine(av.ora), fine = new Date(d); fine.setHours(h, mi, 0, 0);
    if (fine > now && !out.some(x => x.iso === av.spostato && !x.chiuso)) out.push({ d: new Date(av.spostato + "T00:00"), iso: av.spostato, chiuso: false, avviso: av, recupero: iso, ora: av.ora || "" }); });
  return out.sort((x, y) => x.d - y.d).slice(0, n);
}
const fmtG = (d, o) => d.toLocaleDateString("it-IT", o);

function sportelloHtml() {
  const tutti = prossimiSportelli(4, true), s0 = tutti[0];
  if (!s0) return "";
  const aperti = tutti.filter(x => !x.chiuso), lungo = (d) => fmtG(d, { weekday: "long", day: "numeric", month: "long" }), Mai = (t) => t.replace(/^./, c => c.toUpperCase());
  const lungoIso = (iso) => lungo(new Date(iso + "T12:00")), orario = (x) => "ore " + (x.ora || "17–18");
  const tile = `<div class="tile"><small>${esc(fmtG(s0.d, { weekday: "short" }).toUpperCase().replace(".", ""))}</small><b>${s0.d.getDate()}</b><small>${esc(fmtG(s0.d, { month: "short" }).toUpperCase().replace(".", ""))}</small></div>`;
  const dove = `<a href="${MAPPA_SPORTELLO}" target="_blank" rel="noopener">Come arrivare →</a>`;
  if (s0.chiuso) {
    const nx = aperti[0], av = s0.avviso, sp = s0.spostatoA;
    return `<section class="spo chiuso" id="spo-box" aria-label="Sportello del Comitato: ${sp ? "spostato" : "chiuso"}"><div class="k">SPORTELLO DEL COMITATO · ${sp ? "SPOSTATO" : "CHIUSO"}</div>
      <div class="row">${tile}<div><b style="font-size:18px;display:block">${esc(Mai(lungo(s0.d)))}: sportello ${sp ? "spostato" : "chiuso"}</b><span style="font-size:13px;line-height:18px;display:block">${esc(av && av.testo ? av.testo : sp ? "Lo sportello di questa data si tiene in un altro giorno." : "In questa data lo sportello non si tiene.")}</span></div></div>
      ${sp ? `<div class="pill">Nuova data: ${esc(lungoIso(sp))}, ${esc("ore " + (av.ora || "17–18"))}</div>` : nx ? `<div class="pill">Prossimo sportello aperto: ${esc(lungo(nx.d))}, ${esc(orario(nx))}</div>` : ""}
      <div class="ft"><span>${av ? `<a href="#avvisi">Avviso del Comitato</a>` : "Comunicazione del Comitato"}</span>${dove}</div></section>`;
  }
  const s1 = tutti[1];
  return `<section class="spo" id="spo-box" aria-label="Sportello del Comitato"><div class="k">SPORTELLO DEL COMITATO · ${s0.recupero ? "NUOVA DATA" : "PROSSIMO APPUNTAMENTO"}</div>
      <div class="row">${tile}<div><b style="font-size:18px;display:block">${esc(Mai(lungo(s0.d)))}</b><span style="font-size:13px;line-height:18px;display:block">${esc(orario(s0))} · Ex 1ª Circoscrizione, accanto al campo «Scaletti» di Lavagnola</span></div></div>
      <div class="pill">${s0.recupero ? "Al posto di " + esc(lungoIso(s0.recupero)) : "Il secondo e l'ultimo martedì di ogni mese"}</div>
      <div class="ft"><span>${s1 ? "Poi: " + esc(lungo(s1.d)) + (s1.chiuso ? (s1.spostatoA ? " (spostato)" : " (chiuso)") : "") : ""}</span>${dove}</div></section>`;
}
/* il banner si ridisegna quando arrivano gli avvisi (una chiusura appena pubblicata) */
function aggiornaSportello() { const b = $("#spo-box"); if (!b) return; const h = sportelloHtml(); if (h && b.outerHTML !== h) b.outerHTML = h; }
function scrPortale() {
  app.innerHTML = `<main class="scr phome"><div class="cnt">
    <header class="ph-top"><div class="ph-t"><h1>Moduli online<span class="pc-only"> per i cittadini</span></h1><p class="sub"><span class="tel-only">Scrivi al Comitato Lavagnola &amp; limitrofi</span><span class="pc-only">Comitato Territoriale Lavagnola · Santuario · Montemoro · Cantagalletto · Marmorassi e zone collinari</span></p></div>
      <img class="ph-logo" src="${LOGO}" alt="Logo del Comitato Territoriale Lavagnola e limitrofi"><div class="ph-ora pc-only" aria-live="off"><b id="ph-ora"></b><span id="ph-data"></span></div></header>
    <p class="ph-dt tel-only" id="ph-dt"></p>
    <div class="ph-body"><section class="ph-mod" aria-label="Moduli"><div class="lbl">Cosa vuoi comunicare al Comitato?</div>
      <p class="sub pc-only" style="margin:0">Ogni modulo riceve un numero di registrazione e una ricevuta via e-mail; il Comitato risponde di norma entro 15 giorni.</p>
      <div class="grid">${ORDINE.map(k => { const F = FORMS[k]; return `<a class="mc ${F.col}" href="#modulo/${k}"><span class="ic">${ic(F.ic)}</span><span><b>${esc(F.tit)}</b><small>${esc(F.sub)}</small></span></a>`; }).join("")}</div></section>
    <aside class="ph-side">${sportelloHtml()}${bannerAvvisiHtml()}${bannerAppHtml()}<p class="hint">Puoi compilare i moduli anche con l'aiuto di un componente del Direttivo allo sportello. Per domande: <a href="mailto:${EMAIL}">${EMAIL}</a> · <a href="#profilo">Informativa sui dati</a></p></aside></div>
  </div></main>`;
  orologioPortale();
  avvisiScarica(false).then(() => { aggiornaSportello(); const b = $("#ph-avv"); if (b) b.outerHTML = bannerAvvisiHtml(); });
}
/* Portale (2.4.9): ora e data, banner degli avvisi (apre il portale avvisi) e banner dell'App Cittadino con il QR */
let orologioT = 0;
function orologioPortale() {
  const tick = () => { const o = $("#ph-ora"), d = $("#ph-data"), t = $("#ph-dt"); if (!o && !t) { clearInterval(orologioT); orologioT = 0; return; }
    const n = new Date(), ora = n.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }), g = n.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (o) o.textContent = ora; if (d) d.textContent = g.charAt(0).toUpperCase() + g.slice(1);
    if (t) { const gt = n.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }); t.textContent = gt.charAt(0).toUpperCase() + gt.slice(1) + " · " + ora; } };
  tick(); if (!orologioT) orologioT = setInterval(tick, 20000);
}
function bannerAvvisiHtml() {
  const L = ((avvisiCache().avvisi) || []).slice().sort((a, b) => (b.evidenza ? 1 : 0) - (a.evidenza ? 1 : 0) || String(b.dal || "").localeCompare(String(a.dal || "")));
  const url = window.AVVISI_URL || "avvisi-comitato.html";
  return `<section class="pban" id="ph-avv" aria-label="Avvisi del Comitato"><div class="pban-k"><b>AVVISI DEL COMITATO</b>${L.length ? `<span>${L.length} in corso</span>` : ""}</div>
    ${L.length ? `<ul>${L.slice(0, 3).map(a => `<li><i style="background:${(AVV_COL[a.tipo] || AVV_COL.Altro)[0]}"></i>${esc(a.titolo)}</li>`).join("")}</ul>` : `<p>Nessun avviso in corso.</p>`}
    <a class="pban-b" href="${esc(url)}" target="_blank" rel="noopener">Apri gli avvisi →</a></section>`;
}
function bannerAppHtml() {
  const app = window.APP_URL_PUB || "https://matteoscaronesv-byte.github.io/app-cittadino/", qr = window.APP_QR || "";
  return `<section class="pban papp" aria-label="App Cittadino">${qr ? `<div class="pqr pc-only"><img src="${qr}" alt="Codice QR per scaricare l'App Cittadino"><img class="pqr-l" src="${LOGO}" alt=""></div>` : ""}
    <div class="papp-t"><div class="papp-m"><img src="${LOGO}" alt=""><b>App Cittadino</b></div>
    <p><span class="pc-only">Moduli, avvisi e allerta meteo sul telefono. Inquadra il codice con la fotocamera.</span><span class="tel-only">Moduli, avvisi e allerta meteo sempre a portata di mano.</span></p>
    <a class="pban-b tel-only" href="${esc(app)}" target="_blank" rel="noopener">Scarica l'app</a><small class="pc-only">Gratuita · iPhone e Android</small></div></section>`;
}
function scrHome() {
  const prof = ls.get("profilo", {}) || {};
  const nome = prof.ricorda && prof.nome ? String(prof.nome).split(" ")[0] : "";
  app.innerHTML = `<main class="scr"><div class="cnt">
    <div class="hello"><img src="${LOGO}" alt=""><div style="flex:1"><h2>Ciao${nome ? " " + esc(nome) : ""}! 👋</h2><div class="sub" style="margin:2px 0 0">Comitato Lavagnola &amp; limitrofi</div></div></div>
    <a class="strip lv-nd" id="strip" href="#allerta">${ic("meteo")}<span style="flex:1"><b>ALLERTA METEO · ZONA B</b><span>Lettura in corso…</span></span>${ic("next")}</a>
    ${standalone() ? "" : `<div id="inst-home">${boxInstalla()}</div>`}
    <section class="sec"><div class="lbl">Cosa vuoi fare?</div><div class="grid">
      ${ORDINE.map(k => { const F = FORMS[k]; return `<a class="mc ${F.col}" href="#modulo/${k}"><span class="ic">${ic(F.ic)}</span><span><b>${esc(F.tit)}</b><small>${esc(F.sub)}</small></span></a>`; }).join("")}
      <a class="mc c-red" href="#allerta"><span class="ic">${ic("meteo")}</span><span><b>Allerta meteo</b><small>Livelli ARPAL, Letimbro e pioggia</small></span></a>
    </div></section>
    ${sportelloHtml()}
    <p class="hint" style="text-align:center">App Cittadino${SPER ? " Sperimentale" : ""} ${VERSIONE} · <a href="#profilo">Informativa e contatti</a></p>
  </div>${nav("#home")}</main>`;
  const ih = $("#inst-home"); if (ih) legaInstalla(ih);
  striscia();
  avvisiScarica(false).then(() => { aggiornaSportello(); const n = avvisiNuovi(), a = $('.nav a[href="#avvisi"] .nav-i'); if (n && a && !a.querySelector(".dot")) a.insertAdjacentHTML("beforeend", `<span class="dot" aria-label="${n} nuovi"></span>`); });
}

/* ---------------- moduli ---------------- */
function vis(f, v) { if (!f.showIf) return true; const x = v[f.showIf[0]]; return Array.isArray(x) ? x.includes(f.showIf[1]) : x === f.showIf[1]; }
function campo(f) {
  const v = st.values, id = f.id;
  if (!vis(f, v)) return "";
  const lab = (t) => `${esc(t)}${f.req ? ' <span class="req" aria-hidden="true">*</span>' : ""}`;
  const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : "";
  switch (f.t) {
    case "text": case "email": case "tel": case "date":
      return `<div class="f corto" data-f="${id}"><label for="f_${id}">${lab(f.label)}</label><input class="in" id="f_${id}" name="${id}" type="${f.t}" ${f.auto ? `autocomplete="${f.auto}"` : ""} ${f.t === "date" ? `max="${oggi()}"` : ""} value="${esc(v[id] || "")}">${hint}</div>`;
    case "area":
      return `<div class="f" data-f="${id}"><label for="f_${id}">${lab(f.label)}</label><textarea class="in" id="f_${id}" name="${id}" rows="${f.rows || 4}">${esc(v[id] || "")}</textarea>${hint}</div>`;
    case "radio":
      return `<div class="f" data-f="${id}" role="group" aria-label="${esc(f.label)}"><div class="lb">${lab(f.label)}</div><div class="chips">${f.opts.map(o => `<button type="button" class="chip" data-r="${id}" data-v="${esc(o)}" aria-pressed="${v[id] === o}">${esc(o)}</button>`).join("")}</div>${hint}</div>`;
    case "check": {
      const c = v[id] || { sel: [], other: "" };
      return `<div class="f" data-f="${id}" role="group" aria-label="${esc(f.label)}"><div class="lb">${lab(f.label)}</div><div class="chips">${f.opts.map(o => `<button type="button" class="chip" data-c="${id}" data-v="${esc(o)}" aria-pressed="${(c.sel || []).includes(o)}">${esc(o)}</button>`).join("")}</div>
        ${f.other ? `<input class="in" data-o="${id}" placeholder="Altro (specifica)" value="${esc(c.other || "")}" aria-label="${esc(f.label)}: altro">` : ""}${hint}</div>`;
    }
    case "check1":
      return `<div class="f" data-f="${id}"><label class="ck"><input type="checkbox" name="${id}" ${v[id] ? "checked" : ""}><span>${esc(f.text)}${f.req ? ' <span class="req">*</span>' : ""}</span></label></div>`;
    case "info": return `<div class="note">${ic("info")}<span>${esc(f.text)} <a href="#" class="inf-link">Leggi l'informativa completa</a></span></div>`;
    case "note": return `<div class="note">${ic("info")}<span>${esc(f.text)}</span></div>`;
    case "geo": {
      const pp = puntiGeo(v[id]);
      return `<div class="f" data-f="${id}"><div class="lb">${esc(f.label)}</div>
        <button type="button" class="pos" id="geo-me">${ic("loc")}<span id="geo-txt">${pp.length ? "Aggiungi la mia posizione" : "Usa la mia posizione"}</span></button>
        <div class="map" id="geo-map" ${window.L ? "" : "hidden"}></div>
        <div id="geo-list">${geoLista(pp)}</div>
        <div class="hint">Tocca la mappa per indicare il punto. Se il problema riguarda più luoghi tocca di nuovo per aggiungere altri punti (fino a ${GEO_MAX}); tieni premuto e trascina un segnaposto per spostarlo.</div></div>`;
    }
    case "photos":
      return `<div class="f"><div class="lb">${esc(f.label)}</div><div class="ph" id="ph">${st.atts.map((a, i) => `<div class="t" style="background-image:url('${a.kind === "image" ? a.data : ""}')" title="${esc(a.name)}">${a.kind === "image" ? "" : `<span style="font-size:11px;padding:6px;display:block;color:#fff">${esc(a.name)}</span>`}<button type="button" data-delatt="${i}" aria-label="Togli ${esc(a.name)}">×</button></div>`).join("")}
        ${st.atts.length < MAX_FOTO ? `<label class="add">${ic("plus")}Scatta / scegli<input type="file" id="ph-in" accept="image/*,application/pdf" multiple></label>` : ""}</div><div class="hint">Fino a ${MAX_FOTO} file, 15 MB in tutto. Le foto vengono ridotte in automatico.</div></div>`;
    case "sign":
      return `<div class="f"><div class="lb">${esc(f.label)}</div><div class="sig"><canvas id="sig" aria-label="Riquadro per la firma"></canvas><button type="button" id="sig-del">Cancella</button></div><div class="hint">Firma con il dito.</div></div>`;
    case "summary": {
      const F = FORMS[st.tipo], righe = [];
      allFields(F).forEach(x => {
        if (!x.id || !["zona", "luogo", "tema", "argomento", "titolo", "descrizione", "attivita", "motivo"].includes(x.id)) return;
        let val = v[x.id]; if (!val) return;
        if (typeof val === "object") val = [...(val.sel || []), val.other].filter(Boolean).join(", ");
        if (val) righe.push([x.label || x.id, String(val).slice(0, 90)]);
      });
      if (st.atts.length) righe.push(["Allegati", st.atts.length + (st.atts.length === 1 ? " file" : " file")]);
      { const n = puntiGeo(v.posizione).length; if (n) righe.push(["Posizione", n === 1 ? "1 punto sulla mappa" : n + " punti sulla mappa"]); }
      return righe.length ? `<dl class="sum" aria-label="Riepilogo"><b>Riepilogo</b>${righe.map(([a, b]) => `<div><dt>${esc(a.replace(/\s*\(.*\)$/, ""))}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>` : "";
    }
  }
  return "";
}

function scrModulo(tipo, passo) {
  const F = FORMS[tipo]; if (!F) { go("#home"); return; }
  if (!st || st.tipo !== tipo) st = bozza(tipo);
  if (passo != null) st.step = Math.max(0, Math.min(F.steps.length - 1, passo));
  const S = F.steps[st.step], n = F.steps.length;
  /* Portale su PC (2.4.9, Figma C-PORT 03): a sinistra la scheda del modulo con i passi, a destra il modulo in due colonne.
     Sul telefono la colonna di sinistra non si vede e il modulo resta quello dell'app. */
  const lato = PORT ? `<aside class="pm-side pc-only-b" aria-label="Il modulo"><div class="pm-card ${F.col}"><span class="ic">${ic(F.ic)}</span><b>${esc(F.tit)}</b><small>${esc(F.sub)}</small></div>
      ${n > 1 ? `<ol class="pm-steps">${F.steps.map((x, i) => `<li class="${i < st.step ? "ok" : i === st.step ? "on" : ""}"${i === st.step ? ' aria-current="step"' : ""}><i>${i < st.step ? "✓" : i + 1}</i><span>${esc(x.tab)}<small>${esc(x.h)}</small></span></li>`).join("")}</ol>` : ""}
      <p class="pm-nota">La bozza resta salvata in questo browser finché non invii. Ricevi un numero di registrazione e una ricevuta via e-mail; il Comitato risponde di norma entro 15 giorni.</p>
      <a class="pm-home" href="#home">← Torna ai moduli</a></aside>` : "";
  app.innerHTML = `<main class="scr${PORT ? " pmod" : ""}">${topbar(F.tit, st.step ? `#modulo/${tipo}/${st.step - 1}` : "#home", `<a class="ib" href="#profilo" aria-label="Informativa">${ic("info")}</a>`)}
    <div class="pm-wrap">${lato}<div class="pm-main">
    <form class="cnt" id="frm" novalidate>
      ${n > 1 ? `<div class="step" aria-label="Passo ${st.step + 1} di ${n}"><div class="bars">${F.steps.map((_, i) => `<i class="${i <= st.step ? "on" : ""}"></i>`).join("")}</div><div class="steplbl">${F.steps.map((x, i) => i === st.step ? `<b>${i + 1}  ${esc(x.tab)}</b>` : `<span>${i + 1}  ${esc(x.tab)}</span>`).join("")}</div></div>` : ""}
      <div><h2 class="h2">${esc(S.h)}</h2>${S.s ? `<p class="sub">${esc(S.s)}</p>` : ""}</div>
      ${S.fields.map(campo).join("")}
      <input type="text" name="website" id="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-5000px" aria-hidden="true">
      <div id="errs" class="note d" hidden role="alert"></div>
    </form>
    <div class="foot">${st.step ? `<a class="btn s" href="#modulo/${tipo}/${st.step - 1}">Indietro</a>` : ""}<button type="button" class="btn p" id="avanti">${st.step < n - 1 ? "Avanti" : "Invia al Comitato"}</button></div></div></div></main>`;
  legaModulo(F);
  window.scrollTo(0, 0);
  if (F.filtro112 && st.step === 0 && !st.filtro) chiediFiltro112();
}

function chiediFiltro112() {
  modale(`<h2>Prima di iniziare</h2><p><b>È in corso una situazione di pericolo per persone?</b></p>
    <button type="button" class="btn p" id="f-no">No, continua</button><button type="button" class="btn d" id="f-si">Sì, c'è pericolo</button>`);
  $("#f-no").onclick = () => { st.filtro = "No"; salvaBozza(); chiudiModale(); };
  $("#f-si").onclick = () => {
    modale(`<h2 style="color:var(--danger)">Chiama subito il 112</h2><p>Questo modulo non è un servizio di soccorso: viene letto dal Comitato nei giorni successivi.</p>
      <a class="btn d" href="tel:112">${ic("tel")} Chiama il 112</a><button type="button" class="btn s" id="f-back">Torna indietro</button>`);
    $("#f-back").onclick = () => { chiudiModale(); go("#home"); };
  };
}

function legaModulo(F) {
  const frm = $("#frm"), v = st.values;
  frm.addEventListener("input", e => {
    const t = e.target;
    if (t.dataset.o) { const c = v[t.dataset.o] || { sel: [], other: "" }; v[t.dataset.o] = { sel: c.sel || [], other: t.value }; }
    else if (t.type === "checkbox" && t.name) v[t.name] = t.checked;
    else if (t.name && t.name !== "website") v[t.name] = t.value;
    const fw = t.closest(".f"); if (fw) { fw.classList.remove("err"); const em = $(".em", fw); if (em) em.remove(); }
    salvaBozza();
  });
  frm.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.r) { const id = b.dataset.r; v[id] = v[id] === b.dataset.v ? "" : b.dataset.v; salvaBozza(); ridisegna(); }
    else if (b.dataset.c) { const id = b.dataset.c, c = v[id] || { sel: [], other: "" }, s = new Set(c.sel || []); s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); v[id] = { sel: [...s], other: c.other || "" }; salvaBozza(); b.setAttribute("aria-pressed", s.has(b.dataset.v)); const fw = b.closest(".f"); fw.classList.remove("err"); const em = $(".em", fw); if (em) em.remove(); }
    else if (b.dataset.delatt != null) { st.atts.splice(+b.dataset.delatt, 1); salvaBozza(); ridisegna(); }
  });
  $$(".inf-link", frm).forEach(a => a.onclick = (e) => { e.preventDefault(); informativaCompleta(); });
  const ph = $("#ph-in"); if (ph) ph.onchange = async () => { await aggiungiFile(ph.files); ridisegna(); };
  geo(); firma();
  $("#avanti").onclick = () => {
    const miss = mancanti(F.steps[st.step].fields);
    if (miss.length) { segnala(miss); return; }
    if (st.step < F.steps.length - 1) { st.step++; salvaBozza(); go(`#modulo/${st.tipo}/${st.step}`); }
    else invia(F);
  };
}
function ridisegna() { const y = window.scrollY; scrModulo(st.tipo, st.step); window.scrollTo(0, y); }

function mancanti(fields) {
  const v = st.values, out = [];
  fields.forEach(f => {
    if (!f.id || !vis(f, v)) return;
    const x = v[f.id];
    let vuoto = f.t === "check" ? !(x && ((x.sel || []).length || (x.other || "").trim())) : f.t === "check1" ? !x : !(x && String(x).trim());
    if (f.req && vuoto) { out.push([f, "Campo obbligatorio"]); return; }
    if (!vuoto && f.t === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(x).trim())) out.push([f, "Indirizzo e-mail non valido"]);
    if (!vuoto && f.t === "tel" && !/^[+\d][\d\s./-]{5,}$/.test(String(x).trim())) out.push([f, "Numero di telefono non valido"]);
    if (!vuoto && f.minAge) { const d = new Date(x), lim = new Date(); lim.setFullYear(lim.getFullYear() - f.minAge); if (!(d <= lim)) out.push([f, `Servono almeno ${f.minAge} anni compiuti`]); }
  });
  return out;
}
function segnala(miss) {
  const errs = $("#errs");
  miss.forEach(([f, m]) => { const w = $(`.f[data-f="${f.id}"]`); if (w) { w.classList.add("err"); if (!$(".em", w)) w.insertAdjacentHTML("beforeend", `<div class="em">${esc(m)}</div>`); } });
  errs.hidden = false;
  errs.innerHTML = `${ic("info")}<span><b>${miss.length === 1 ? "Manca una voce" : `Mancano ${miss.length} voci`} per continuare:</b> ${miss.map(([f]) => esc(f.label || f.text || "")).join(" · ")}</span>`;
  const w = $(`.f[data-f="${miss[0][0].id}"]`); if (w) { w.scrollIntoView({ behavior: "smooth", block: "center" }); const i = $("input,textarea,button", w); if (i) i.focus({ preventScroll: true }); }
}

/* foto: lato lungo max 1600 px, JPEG ~0,8, ≤ 1 MB */
function riduci(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url); let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length * 0.75 > 1048576 && q > 0.45) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } res(d); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); };
    im.src = url;
  });
}
const peso = () => st.atts.reduce((s, a) => s + (a.kind === "image" ? a.data.length : (a.b64 || "").length) * 0.75, 0);
async function aggiungiFile(files) {
  for (const file of Array.from(files || [])) {
    if (st.atts.length >= MAX_FOTO) { toast(`Massimo ${MAX_FOTO} file.`); break; }
    const base = file.name.replace(/\.[^.]+$/, "");
    try {
      const tipoF = String(file.type || "").toLowerCase(), immagine = tipoF.indexOf("image/") === 0;   /* niente doppia barra nelle espressioni: Apps Script taglierebbe la riga */
      if (immagine && !/heic|heif/.test(tipoF)) st.atts.push({ kind: "image", name: base + ".jpg", mime: "image/jpeg", title: base, desc: "", data: await riduci(file) });
      else if (tipoF === "application/pdf" || immagine) {
        const b64 = await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.onerror = j; fr.readAsDataURL(file); });
        st.atts.push({ kind: "file", name: file.name, mime: file.type || "application/pdf", title: base, desc: "", b64 });
      } else toast("Tipo di file non ammesso: puoi allegare foto o PDF.");
    } catch (e) { toast("Impossibile leggere " + file.name); }
    if (peso() > MAX_TOT) { st.atts.pop(); toast("Allegati oltre 15 MB in tutto: l'ultimo file non è stato aggiunto."); break; }
  }
  salvaBozza();
}

/* posizione: uno o più punti (2.7.1), con tocco sulla mappa o posizione del telefono (tessere Esri).
   Valore: { lat, lng } (primo punto) e, se i punti sono 2 o più, punti: [{ lat, lng }, …]. */
const GEO_MAX = 10;
const pinIcon = (n) => L.divIcon({ className: "gpin-w", html: `<span class="gpin"><b>${n || ""}</b></span>`, iconSize: [40, 50], iconAnchor: [20, 48] });
function puntiGeo(v) {
  if (!v || typeof v !== "object") return [];
  const l = Array.isArray(v.punti) && v.punti.length ? v.punti : [v];
  return l.filter(p => p && isFinite(p.lat) && isFinite(p.lng) && p.lat !== "" && p.lng !== "").slice(0, GEO_MAX).map(p => ({ lat: +p.lat, lng: +p.lng }));
}
function geoLista(pp) {
  if (!pp.length) return "";
  return `<ol class="gl" aria-label="Punti indicati">${pp.map((p, i) => `<li><span class="gk">${i + 1}</span><span>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</span><button type="button" class="gx" data-gdel="${i}" aria-label="Togli il punto ${i + 1}">Togli</button></li>`).join("")}</ol>`;
}
function geo() {
  const box = $("#geo-map"), btn = $("#geo-me"); if (!btn) return;
  let map = null, layer = null;
  const lista = () => puntiGeo(st.values.posizione);
  const salva = (l) => { if (l.length) st.values.posizione = l.length > 1 ? { lat: l[0].lat, lng: l[0].lng, punti: l } : l[0]; else delete st.values.posizione; salvaBozza(); };
  const disegna = (adatta) => {
    const gl = $("#geo-list"), gt = $("#geo-txt"); if (!gl || !gt || !btn.isConnected) return;   // la pagina è già cambiata
    const l = lista();
    gl.innerHTML = geoLista(l);
    gt.textContent = l.length ? (l.length >= GEO_MAX ? "Hai indicato " + GEO_MAX + " punti (massimo)" : "Aggiungi la mia posizione") : "Usa la mia posizione";
    $$("#geo-list [data-gdel]").forEach(b => b.onclick = () => { const x = lista(); x.splice(+b.dataset.gdel, 1); salva(x); disegna(); });
    if (!map) return;
    layer.clearLayers();
    l.forEach((p, i) => { const m = L.marker([p.lat, p.lng], { icon: pinIcon(l.length > 1 ? i + 1 : ""), draggable: true, keyboard: false }).addTo(layer);
      m.on("dragend", () => { const ll = m.getLatLng(), x = lista(); x[i] = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }; salva(x); disegna(); }); });
    if (adatta && l.length > 1) map.fitBounds(L.latLngBounds(l.map(p => [p.lat, p.lng])).pad(0.3), { maxZoom: 17 });
  };
  const aggiungi = (p, z) => {
    const l = lista(); if (l.length >= GEO_MAX) { toast("Puoi indicare al massimo " + GEO_MAX + " punti."); return; }
    l.push({ lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6) }); salva(l); disegna();
    const f = btn.closest(".f"); if (f) f.classList.remove("err");
    if (map && z) map.setView([p.lat, p.lng], z);
  };
  if (box && window.L) {
    const l = lista();
    map = L.map(box, { zoomControl: true, attributionControl: true }).setView(l.length ? [l[0].lat, l[0].lng] : [44.333, 8.44], l.length ? 17 : 13);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, attribution: "Mappa © Esri" }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on("click", e => aggiungi(e.latlng));
    disegna(true);
    setTimeout(() => { map.invalidateSize(); disegna(true); }, 200);
  } else disegna();
  btn.onclick = () => {
    if (!("geolocation" in navigator)) { toast("Posizione non disponibile su questo telefono."); return; }
    if (lista().length >= GEO_MAX) { toast("Puoi indicare al massimo " + GEO_MAX + " punti."); return; }
    $("#geo-txt").textContent = "Ricerca della posizione…";
    navigator.geolocation.getCurrentPosition(pos => aggiungi({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 18),
      () => { $("#geo-txt").textContent = "Posizione non disponibile: tocca la mappa"; }, { enableHighAccuracy: true, timeout: 15000 });
  };
}

/* firma con il dito */
function firma() {
  const cv = $("#sig"); if (!cv) return;
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#101623";
  if (st.sigs.firma) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, r.width, r.height); im.src = st.sigs.firma; }
  let on = false, dirty = false;
  const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.onpointerdown = e => { on = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); };
  cv.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); dirty = true; };
  const fine = () => { if (!on) return; on = false; if (dirty) { st.sigs.firma = cv.toDataURL("image/png"); salvaBozza(); } };
  cv.onpointerup = fine; cv.onpointercancel = fine;
  $("#sig-del").onclick = () => { g.clearRect(0, 0, cv.width, cv.height); st.sigs.firma = ""; salvaBozza(); };
}

/* invio all'archivio: stessa azione e stesso formato del Portale */
let inviando = false;
async function invia(F) {
  if (inviando) return;
  if (!API && !GSR()) { nonInviata("Indirizzo dell'archivio non configurato."); return; }
  if (navigator.onLine === false) { nonInviata("Il telefono non è connesso a internet."); return; }
  const values = { ...st.values, data_firma: oggi() };
  if (st.tipo === "segnalazione") values.pericolo = "No";                   // risposta alla domanda «pericolo per persone?» data all'apertura
  Object.keys(values).forEach(k => { const f = allFields(F).find(x => x.id === k); if (f && !vis(f, values)) delete values[k]; });
  const payload = {
    type: st.tipo, token: st.token, values, canale: PORT ? "portale" : "app", informativa_versione: (STATO && STATO.informativa_versione) || 0, elapsed: Date.now() - (st.t0 || Date.now()), website: ($("#website") || {}).value || "",
    sigs: st.sigs.firma ? { firma: st.sigs.firma } : {},
    atts: st.atts.map(a => ({ kind: a.kind, name: a.name, mime: a.mime, title: a.title, desc: a.desc, b64: a.kind === "image" ? a.data.split(",")[1] : a.b64 })),
  };
  if (payload.elapsed < 4500) await new Promise(r => setTimeout(r, 4500 - payload.elapsed));
  payload.elapsed = Date.now() - st.t0;
  inviando = true; const b = $("#avanti"); if (b) { b.disabled = true; b.textContent = "Invio in corso…"; }
  try {
    let r;
    if (GSR()) r = await new Promise((ok, ko) => google.script.run.withSuccessHandler(ok).withFailureHandler(e => ko(new Error((e && e.message) || "Archivio non raggiungibile."))).inviaModulo(payload));
    else { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 90000);
      r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "submit", payload }), signal: ctl.signal }).then(x => x.json()).finally(() => clearTimeout(to)); }
    if (!r || !r.ok || !r.id) throw new Error((r && r.error) || "L'archivio non ha restituito il numero.");
    const ogg = String(values.titolo || values.descrizione || values.cognome || F.nome).slice(0, 80);
    const elenco = (ls.get("inviate", []) || []).filter(x => x.id !== r.id);
    elenco.unshift({ id: r.id, tipo: st.tipo, nome: F.nome, ogg, data: new Date().toISOString(), email: values.email || "" });
    ls.set("inviate", elenco.slice(0, 200));
    const prof = ls.get("profilo", {}) || {};
    if (prof.ricorda) { ["nome", "email", "telefono"].forEach(k => { if (values[k] && !(st.tipo === "adesione" && k === "nome")) prof[k] = values[k]; }); ls.set("profilo", prof); }
    ls.del("bozza_" + st.tipo);
    const fatto = { id: r.id, email: values.email || "", tipo: st.tipo }; st = null;
    ls.set("ultimo", fatto); go("#ok");
  } catch (e) {
    nonInviata(e && e.name === "AbortError" ? "L'archivio non ha risposto in tempo." : String((e && e.message) || e));
  } finally { inviando = false; const b2 = $("#avanti"); if (b2) { b2.disabled = false; b2.textContent = "Invia al Comitato"; } }
}
function nonInviata(motivo) {
  modale(`<h2 style="color:var(--warning)">Non inviata</h2><p>Il Comitato <b>non ha ricevuto</b> il modulo: nessun numero è stato assegnato. ${esc(motivo || "")}</p>
    <p>I dati restano salvati su questo telefono. Riprova quando c'è la connessione.</p>
    <p style="color:var(--danger)"><b>Se ci sono persone in pericolo chiama il 112</b> (funziona anche senza internet).</p>
    <button type="button" class="btn p" id="rp">Riprova l'invio</button><button type="button" class="btn s" id="cl">Chiudi</button>`);
  $("#rp").onclick = () => { chiudiModale(); const F = st && FORMS[st.tipo]; if (F) invia(F); };
  $("#cl").onclick = chiudiModale;
}

function scrOk() {
  const u = ls.get("ultimo"); if (!u) { go("#home"); return; }
  app.innerHTML = `<main class="scr"><div class="cnt ok" style="padding-top:48px">
    <div class="ring"><div>${ic("check")}</div></div>
    <div><h2 class="h2">Modulo inviato!</h2><p class="sub">Il Comitato lo esaminerà e ti risponderà, di norma entro 15 giorni.</p></div>
    <div class="code"><span class="hint">Numero di registrazione</span><b id="cod">${esc(u.id)}</b><button type="button" class="copy" id="cp">${ic("copy")} Copia numero</button></div>
    <div class="note s" style="text-align:left">${ic("check")}<span>${u.email ? `Ricevuta inviata a <b>${esc(u.email)}</b> (controlla anche lo spam). ` : ""}${PORT ? "Indica questo numero in ogni comunicazione con il Comitato." : "Il numero è salvato anche in «Inviate» su questo telefono."}</span></div>
  </div><div class="foot" style="flex-direction:column">${PORT ? `<a class="btn p" href="#home">Torna ai moduli</a>` : `<a class="btn p" href="#inviate">Le mie segnalazioni</a><a class="btn s" href="#home">Torna alla home</a>`}</div></main>`;
  $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(u.id); $("#cp").textContent = "Copiato ✓"; } catch (e) { toast("Seleziona il numero e copialo"); } };
}

function scrInviate() {
  const l = ls.get("inviate", []) || [];
  app.innerHTML = `<main class="scr"><div class="cnt">
    <div><h2 class="h2" style="font-size:24px">Le mie segnalazioni</h2><p class="sub">Numeri dei moduli inviati da questo telefono. Gli aggiornamenti del Comitato arrivano via e-mail.</p></div>
    ${l.length ? l.map(x => { const F = FORMS[x.tipo] || (x.tipo === "criticita" ? { ic: "emergenza", col: "c-red" } : {}); return `<div class="li"><span class="ic ${F.col || ""}" style="color:inherit">${ic(F.ic || "list")}</span><div style="flex:1"><small>${esc(x.id)}</small><b>${esc(x.ogg || x.nome)}</b><em>${esc(x.nome)}</em> <span class="hint">· ${esc(new Date(x.data).toLocaleDateString("it-IT"))}</span></div></div>`; }).join("")
      : `<div class="note">${ic("info")}<span>Non hai ancora inviato moduli da questo telefono.</span></div>`}
    <div class="note">${ic("info")}<span>Questo elenco resta solo su questo telefono: il Comitato non lo legge e l'app non scarica dati dall'archivio.</span></div>
  </div>${nav("#inviate")}</main>`;
}

function scrProfilo() {
  const p = ls.get("profilo", {}) || {};
  app.innerHTML = `<main class="scr"><div class="cnt">
    <div><h2 class="h2" style="font-size:24px">Profilo</h2><p class="sub">Impostazioni salvate solo su questo telefono.</p></div>
    <section class="card"><div class="kick">I miei dati</div>
      <label class="rowl" style="border:0;padding:0"><span><b>Compila i moduli più in fretta</b><small>Ricorda nome, e-mail e telefono su questo telefono</small></span><span class="sw"><input type="checkbox" id="ric" ${p.ricorda ? "checked" : ""} aria-label="Ricorda i miei dati"><i></i></span></label>
      <div id="dati" ${p.ricorda ? "" : "hidden"} style="display:grid;gap:10px">
        <div class="f"><label for="p_nome">Nome e cognome</label><input class="in" id="p_nome" autocomplete="name" value="${esc(p.nome || "")}"></div>
        <div class="f"><label for="p_email">E-mail</label><input class="in" id="p_email" type="email" autocomplete="email" value="${esc(p.email || "")}"></div>
        <div class="f"><label for="p_tel">Telefono</label><input class="in" id="p_tel" type="tel" autocomplete="tel" value="${esc(p.telefono || "")}"></div></div></section>
    <section class="card"><div class="kick">Informativa sui dati personali</div><p style="margin:0;font-size:13.5px;line-height:1.5">${esc(INFO("gestire le segnalazioni, le proposte e le altre richieste inviate con questa app"))}</p>
      <button type="button" class="btn s" id="inf-full">Leggi l'informativa completa${STATO && STATO.informativa_versione ? " (versione " + esc(STATO.informativa_versione) + ")" : ""}</button>
      <p class="hint" style="margin:0">L'app invia i moduli all'archivio riservato del Comitato e non legge né conserva dati di altre persone.</p></section>
    <section class="card"><div class="kick">Comitato</div>
      <a class="rowl" href="mailto:${EMAIL}"><span><b>Scrivi al Comitato</b><small>${EMAIL}</small></span>${ic("next")}</a>
      <a class="rowl" href="tel:112"><span><b>Emergenze</b><small>Pericolo per persone o cose: 112</small></span>${ic("tel")}</a></section>
    ${standalone() ? "" : boxInstalla()}
    <button type="button" class="btn s" id="cancella">Cancella i dati salvati su questo telefono</button>
    <p class="hint" style="text-align:center">Comitato Lavagnola &amp; limitrofi · App Cittadino Prototipo ${VERSIONE}</p>
  </div>${nav("#profilo")}</main>`;
  legaInstalla(app);
  $("#inf-full").onclick = informativaCompleta;
  const salva = () => { const q = { ricorda: $("#ric").checked, nome: $("#p_nome").value.trim(), email: $("#p_email").value.trim(), telefono: $("#p_tel").value.trim() }; if (!q.ricorda) { q.nome = q.email = q.telefono = ""; } ls.set("profilo", q); $("#dati").hidden = !q.ricorda; };
  $("#ric").onchange = salva; ["#p_nome", "#p_email", "#p_tel"].forEach(s => $(s).oninput = salva);
  $("#cancella").onclick = () => {
    modale(`<h2>Cancellare i dati?</h2><p>Si cancellano da questo telefono le bozze, i tuoi dati salvati e l'elenco dei moduli inviati. I moduli già inviati restano al Comitato.</p><button type="button" class="btn d" id="si">Cancella</button><button type="button" class="btn s" id="no">Annulla</button>`);
    $("#si").onclick = () => { Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)); chiudiModale(); toast("Dati cancellati."); scrProfilo(); };
    $("#no").onclick = chiudiModale;
  };
}


/* ---------------- avvisi del Comitato: li pubblica il Direttivo, si leggono dall'archivio (…/exec?avvisi=1) ---------------- */
const AVV_COL = { Comitato: ["#2563eb", "#e6eefc", "avvisi"], Assemblea: ["#2563eb", "#e6eefc", "adesione"], Sportello: ["#4b5563", "#f1f2f4", "info"], Lavori: ["#6d4ed8", "#eeeafd", "segnala"], "Viabilità": ["#b45309", "#fdf1e3", "loc"], Altro: ["#4b5563", "#f1f2f4", "avvisi"] };
function avvisiCache() { return ls.get("avvisi", null) || { avvisi: [], t: 0 }; }
function avvisiNuovi() { const v = new Set(ls.get("avvisiVisti", []) || []); return (avvisiCache().avvisi || []).filter(a => !v.has(a.id)).length; }
async function avvisiScarica(forza) {
  const c = avvisiCache();
  if (!forza && Date.now() - (c.t || 0) < 10 * 60000) return c;
  if (GSR()) {                                     // Portale: stessa lettura pubblica, tramite google.script.run
    try { const r = await new Promise((ok, ko) => google.script.run.withSuccessHandler(ok).withFailureHandler(ko).avvisiPortale());
      if (r && r.ok) { const n = { avvisi: r.avvisi || [], t: Date.now(), agg: r.aggiornato || "" }; ls.set("avvisi", n); return n; } } catch (e) { }
    return c;
  }
  if (!API) return c;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(API + (API.includes("?") ? "&" : "?") + "avvisi=1&t=" + Date.now(), { cache: "no-store", signal: ctl.signal }).then(x => x.json());
    if (r && r.ok) { const n = { avvisi: r.avvisi || [], t: Date.now(), agg: r.aggiornato || "" }; ls.set("avvisi", n); return n; }
  } catch (e) { } finally { clearTimeout(to); }
  return c;
}
function avvisoCard(a) {
  const [col, bg, ico] = AVV_COL[a.tipo] || AVV_COL.Altro;
  const quando = a.dal ? " · dal " + new Date(a.dal + "T12:00").toLocaleDateString("it-IT", { day: "numeric", month: "long" }) : "";
  // nella lista: al massimo 3 righe e niente foto; «Leggi tutto» apre la comunicazione completa con le foto
  const nf = (a.foto || []).length;
  return `<article class="avv${a.evidenza ? " ev" : ""}"><span class="ic" style="background:${bg};color:${col}">${ic(ico)}</span><div>
    <small style="color:${col}">${esc(String(a.tipo || "Comitato").toUpperCase())}${esc(quando)}${a.evidenza ? " · IN EVIDENZA" : ""}</small>
    <b>${esc(a.titolo)}</b>${a.testo ? `<p class="lungo">${esc(a.testo)}</p>` : ""}<button type="button" class="leggi" data-avv="${esc(a.id)}" data-nf="${nf}" hidden>Leggi tutto</button>${a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">Approfondisci →</a>` : ""}</div></article>`;
}
/* foto degli avvisi (2.4.3): l'archivio le dà solo per gli avvisi pubblicati (…/exec?foto=ID); restano in memoria
   e, dove il browser lo permette, nella cache del telefono per vederle anche senza rete */
const fotoMem = new Map();
async function fotoAvviso(id) {
  if (fotoMem.has(id)) return fotoMem.get(id);
  const chiave = "/__avviso_foto/" + encodeURIComponent(id);
  const p = (async () => {
    try { const c = await caches.open("avvisi-foto"), r = await c.match(chiave); if (r) return await r.text(); } catch (e) { }
    let r = null;
    try {
      if (GSR()) r = await new Promise((ok, ko) => google.script.run.withSuccessHandler(ok).withFailureHandler(ko).avvisoFotoPortale(id));
      else if (API) r = await fetch(API + (API.includes("?") ? "&" : "?") + "foto=" + encodeURIComponent(id), { cache: "no-store" }).then(x => x.json());
    } catch (e) { }
    const d = r && r.ok && /^data:image\/(jpeg|png);base64,/.test(r.data || "") ? r.data : "";
    if (d) { try { const c = await caches.open("avvisi-foto"); await c.put(chiave, new Response(d)); } catch (e) { } } else fotoMem.delete(id);
    return d;
  })();
  fotoMem.set(id, p); return p;
}
/* avviso completo (2.4.5): testo fino a 10.000 caratteri; nella lista si vedono le prime 5 righe */
function apriAvviso(id) {
  const a = ((avvisiCache().avvisi) || []).find(x => String(x.id) === String(id)); if (!a) return;
  const [col] = AVV_COL[a.tipo] || AVV_COL.Altro;
  const quando = a.dal ? " · dal " + new Date(a.dal + "T12:00").toLocaleDateString("it-IT", { day: "numeric", month: "long" }) : "";
  const o = modale(`<div class="avv-full"><small style="color:${col}">${esc(String(a.tipo || "Comitato").toUpperCase())}${esc(quando)}</small><h2>${esc(a.titolo)}</h2>
    ${(a.foto || []).length ? `<div class="avvf-l">${a.foto.map((f, i) => `<button type="button" class="avvf" data-foto="${esc(f)}" aria-label="Apri la foto ${i + 1} dell'avviso"><img alt="" hidden></button>`).join("")}</div>` : ""}
    <div class="avv-full-t">${esc(a.testo)}</div>${a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">Approfondisci →</a>` : ""}</div>
    <button type="button" class="btn p" id="avv-full-ok">Chiudi</button>`);
  o.classList.add("full"); o.querySelector("#avv-full-ok").onclick = chiudiModale; o.onclick = (e) => { if (e.target === o) chiudiModale(); };
  o.querySelectorAll(".avvf[data-foto]").forEach(b => { const im = b.querySelector("img"); fotoAvviso(b.dataset.foto).then(d => { if (d) { im.src = d; im.hidden = false; b.classList.add("ok"); } else b.classList.add("ko"); });
    b.onclick = () => { if (im.src) b.classList.toggle("grande"); }; });
}
function caricaFotoAvvisi(box) {
  // «Leggi tutto» solo se il testo supera le 3 righe o se l'avviso ha foto (le foto si vedono solo aprendo la comunicazione)
  box.querySelectorAll(".avv .leggi").forEach(b => { const p = b.previousElementSibling, nf = +b.dataset.nf || 0;
    const oltre = !!(p && p.classList.contains("lungo") && p.scrollHeight > p.clientHeight + 2);
    b.hidden = !oltre && !nf; b.textContent = (oltre ? "Leggi tutto" : "Apri la comunicazione") + (nf ? ` · ${nf} foto` : "");
    b.onclick = () => apriAvviso(b.dataset.avv); });
  box.querySelectorAll(".avvf[data-foto]").forEach(b => {
    const id = b.dataset.foto, im = b.querySelector("img");
    fotoAvviso(id).then(d => { if (d) { im.src = d; im.hidden = false; b.classList.add("ok"); } else b.classList.add("ko"); });
    b.onclick = () => { if (!im.src) return; const o = modale(`<img class="avvf-big" src="${im.src}" alt="Foto dell'avviso"><button type="button" class="btn p" id="avvf-ok">Chiudi</button>`); o.querySelector("#avvf-ok").onclick = chiudiModale; o.onclick = (e) => { if (e.target === o) chiudiModale(); }; };
  });
  // la cache delle foto tiene solo quelle degli avvisi ancora pubblicati
  try { const vive = new Set(((avvisiCache().avvisi) || []).flatMap(a => a.foto || []).map(f => "/__avviso_foto/" + encodeURIComponent(f)));
    caches.open("avvisi-foto").then(c => c.keys().then(ks => ks.forEach(k => { const u = new URL(k.url).pathname; if (!vive.has(u)) c.delete(k); }))).catch(() => { }); } catch (e) { }
}
function scrAvvisi() {
  app.innerHTML = `<main class="scr"><div class="cnt">
    <div class="hello"><div style="flex:1"><h2>Avvisi</h2><div class="sub" style="margin:2px 0 0">Avvisi pubblicati dal Direttivo del Comitato e allerta meteo per la zona B.</div></div>
      <button type="button" class="ib" id="avv-agg" aria-label="Aggiorna">${ic("refresh")}</button></div>
    <div id="avv-al"></div><div id="avv-l" class="avvl"><p class="hint">Caricamento…</p></div>
    <p class="hint" id="avv-n">Gli avvisi si aggiornano quando apri questa pagina (serve la connessione); senza rete vedi gli ultimi scaricati.</p>
  </div>${nav("#avvisi")}</main>`;
  const disegna = (c, rete) => {
    const L = (c.avvisi || []).slice().sort((x, y) => (y.evidenza ? 1 : 0) - (x.evidenza ? 1 : 0) || String(y.dal || "").localeCompare(String(x.dal || "")));
    const sp = prossimiSportelli(1)[0];
    const spo = sp ? `<article class="avv"><span class="ic" style="background:#f1f2f4;color:#4b5563">${ic("info")}</span><div><small style="color:#4b5563">SPORTELLO · CALENDARIO</small><b>Prossimo sportello: ${esc(fmtG(sp.d, { weekday: "long", day: "numeric", month: "long" }))}</b><p>${esc("Ore " + (sp.ora || "17–18"))}, Ex 1ª Circoscrizione. ${sp.recupero ? esc("Data spostata: al posto di " + fmtG(new Date(sp.recupero + "T12:00"), { weekday: "long", day: "numeric", month: "long" }) + ".") : "Il secondo e l'ultimo martedì di ogni mese."}</p></div></article>` : "";
    $("#avv-l").innerHTML = (L.length ? L.map(avvisoCard).join("") : `<p class="hint">${rete === false ? "Nessun avviso scaricato: controlla la connessione." : "In questo momento il Comitato non ha avvisi."}</p>`) + spo;
    caricaFotoAvvisi($("#avv-l"));
    if (c.t) $("#avv-n").textContent = "Aggiornati il " + new Date(c.t).toLocaleString("it-IT", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) + ". Gli avvisi li pubblica il Direttivo; l'allerta arriva da AllertaLiguria.";
    ls.set("avvisiVisti", (c.avvisi || []).map(a => a.id));
  };
  disegna(avvisiCache());
  const carica = async (forza) => { const prima = avvisiCache().t; const c = await avvisiScarica(forza); if ($("#avv-l")) disegna(c, c.t !== prima || !forza ? undefined : false); };
  $("#avv-agg").onclick = () => carica(true);
  carica(true);
  // allerta in corso (dati AllertaLiguria già usati dalla striscia della Home)
  allertaDati().then(d => { const lv = (d.zone.B || {}).livello, b = $("#avv-al"); if (!b || !lv || lv === "verde") return;
    b.innerHTML = `<a class="avv al" href="#allerta"><span class="ic" style="background:#fdf1e3;color:#ea580c">${ic("meteo")}</span><div><small style="color:#ea580c">ALLERTA METEO · ZONA B</small><b>${esc(riassunto(d.zone.B).titolo)}</b><p>${esc([riassunto(d.zone.B).periodo, d.emissione ? "messaggio del " + emIt(d.emissione) : ""].filter(Boolean).join(" · "))}. Livelli, Letimbro e pioggia nella sezione Allerta. Fa fede AllertaLiguria.</p></div></a>`; }).catch(() => { });
}
/* ---------------- allerta: ARPAL (zona B), Letimbro a Santuario, pioggia OMIRL ----------------
   2.8.1: l'allerta si legge prima dall'archivio del Comitato (?meteo=1: lettura unica ogni 5 minuti, ultimo dato buono se la
   pagina regionale non risponde); se l'archivio non risponde si legge la pagina regionale con il vecchio collegamento.
   Oggi e domani vengono dalle tabelle ora per ora del messaggio regionale. Ogni richiesta ha un tempo massimo; i dati
   del torrente e dei pluviometri più vecchi di 60 minuti sono segnalati come fermi. Tutto si aggiorna da solo ogni 10 minuti. */
const AL = { proxy: CFG.allertaProxy || "", fiumi: CFG.fiumiApi || "https://fiumi-liguria.matteo156.workers.dev/api", fonte: "https://allertaliguria.regione.liguria.it/" };
const ZN = { A: ["Ponente", "Imperiese e ponente savonese"], B: ["Savona-Genova", "Savonese e riviera centro (Savona, Varazze, Genova)"], C: ["Levante", "Levante e Spezzino"], D: ["Val Bormida", "Entroterra di ponente e Val Bormida"], E: ["Entroterra levante", "Entroterra di levante"] };
const LIV = { V: "verde", G: "giallo", A: "arancione", R: "rosso" }, PESO = { none: 0, verde: 1, giallo: 2, arancione: 3, rosso: 4 }, AGG = { verde: "verde", giallo: "gialla", arancione: "arancione", rosso: "rossa" };
const FERMO_MIN = 60, AGG_MIN = 10;
let cacheAl = null, cacheAlT = 0, cacheAlErr = null;
const hm = (d) => { try { return new Date(d).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
const durata = (ms) => { const m = Math.round(ms / 60000); return m < 90 ? m + " min" : Math.round(m / 60) + " h"; };
function fT(url, ms, opt) { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 15000); return fetch(url, Object.assign({ cache: "no-store", signal: ctl.signal }, opt || {})).finally(() => clearTimeout(to)); }
function oreDa(s) { return String(s || "").split("").slice(0, 24).map(c => LIV[c] || null); }
/* riassunto dall'archivio → stessa forma usata dalla pagina */
function normMeteo(j) {
  const d = { zone: {}, msg: null, docs: j.docs || {}, emissione: j.emissione || "", letto: j.letto || null, vecchio: !!j.vecchio, via: "archivio" };
  Object.keys(j.zone || {}).forEach(z => { const o = j.zone[z] || {}; const giorni = (o.giorni || []).map(g => ({ data: g.data, ore: oreDa(g.ore), max: LIV[g.max] || null }));
    d.zone[z] = { livello: LIV[o.livello] || null, testo: o.testo || "", fenomeni: o.fenomeni || [], giorni, ore: giorni[0] ? giorni[0].ore : null }; });
  const m = j.messaggio || {}; d.msg = [m.titolo, (m.righe || []).filter(r => !/^Messaggio del/i.test(r))[0]].filter(Boolean).join(" · ") || null;
  return d;
}
async function meteoArchivio() {
  if (GSR()) return new Promise((ok, ko) => google.script.run.withSuccessHandler(ok).withFailureHandler(ko).meteoPortale());
  if (!API) throw new Error("archivio");
  return fT(API + (API.includes("?") ? "&" : "?") + "meteo=1&t=" + Date.now(), 20000).then(r => r.json());
}
/* lettura diretta della pagina regionale (riserva) */
async function meteoDiretto() {
  if (!AL.proxy) throw new Error("proxy");
  const html = await fT(AL.proxy + (AL.proxy.includes("?") ? "&" : "?") + "t=" + Date.now(), 20000).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
  if (html.indexOf("al-accordion-zone-elem-") === -1) throw new Error("contenuto");
  const doc = new DOMParser().parseFromString(html, "text/html"), d = { zone: {}, msg: null, docs: {}, emissione: "", letto: new Date().toISOString(), vecchio: false, via: "diretta" };
  const m = html.match(/img\/mappe\/([VGAR])_([VGAR])_([VGAR])_([VGAR])_([VGAR])\.png/);
  if (m) ["A", "B", "C", "D", "E"].forEach((z, i) => d.zone[z] = { livello: LIV[m[i + 1]] });
  let re = /img\/mappe\/AREA_([A-E])_([VGAR])\.png/g, x; while ((x = re.exec(html))) { d.zone[x[1]] = d.zone[x[1]] || {}; if (!d.zone[x[1]].livello) d.zone[x[1]].livello = LIV[x[2]]; }
  const tab = (id) => { const pan = doc.getElementById(id); if (!pan) return null; const ore = new Array(24).fill(null); let n = 0;
    pan.querySelectorAll("table.tableCrit tbody tr").forEach(tr => { const c = tr.querySelectorAll("td"); for (let i = 1; i < c.length && i <= 24; i++) { const k = (c[i].className.match(/allerta(VERDE|GIALLA|ARANCIONE|ROSSA)/) || [])[1]; if (!k) continue; n++; const l = { VERDE: "verde", GIALLA: "giallo", ARANCIONE: "arancione", ROSSA: "rosso" }[k]; if (!ore[i - 1] || PESO[l] > PESO[ore[i - 1]]) ore[i - 1] = l; } });
    return n ? ore : null; };
  ["A", "B", "C", "D", "E"].forEach(z => {
    d.zone[z] = d.zone[z] || {}; d.zone[z].giorni = [];
    [["IdroDayOne", "NivoDayOne"], ["IdroDayTwo", "NivoDayTwo"]].forEach(([a, b]) => {
      const oi = tab("panel" + a + "-" + z), on = tab("panel" + b + "-" + z); if (!oi && !on) return;
      const ore = (oi || new Array(24).fill(null)).map((l, h) => on && on[h] && PESO[on[h]] > PESO[l || "none"] ? on[h] : l);
      const t = doc.querySelector('a[href="#panel' + a + "-" + z + '"]'), max = ore.reduce((mx, l) => l && PESO[l] > PESO[mx || "none"] ? l : mx, null);
      d.zone[z].giorni.push({ data: t ? t.textContent.trim() : "", ore, max });
    });
    d.zone[z].ore = d.zone[z].giorni[0] ? d.zone[z].giorni[0].ore : null;
    const mk = "<!-- Rischi meteo zona " + z + " -->", fen = []; let da = 0, i;
    while ((i = html.indexOf(mk, da)) !== -1) { const s = html.indexOf("<!-- Rischi meteo zona", i + mk.length), b = html.substring(i, s === -1 ? i + 3000 : s); const r2 = /spunta\.png"[^>]*alt="([^"]+)"/g; let y; while ((y = r2.exec(b))) if (!fen.includes(y[1])) fen.push(y[1]); da = i + mk.length; }
    d.zone[z].fenomeni = fen;
  });
  const bar = doc.querySelector('[class*="al-msgbar-"]'); if (bar) { const h1 = bar.querySelector("h1"), h2 = [...bar.querySelectorAll("h2")].map(h => h.textContent.replace(/\s+/g, " ").trim());
    d.msg = [h1 && h1.textContent.replace(/\s+/g, " ").trim(), h2.filter(r => !/^Messaggio del/i.test(r))[0]].filter(Boolean).join(" · ");
    const mm = h2.join(" ").match(/(\d{2}\/\d{2}\/\d{4})\s+ore\s+(\d{1,2}:\d{2})/); if (mm) d.emissione = mm[1] + " " + mm[2]; }
  const pa = html.match(/docs\/protciv_\d+\.pdf/), pv = html.match(/docs\/vigilanza_\d+\.pdf/); if (pa) d.docs.allerta = AL.fonte + pa[0]; if (pv) d.docs.vigilanza = AL.fonte + pv[0];
  return d;
}
async function allertaDati(forza) {
  if (!forza && cacheAl && Date.now() - cacheAlT < AGG_MIN * 60000) return cacheAl;
  let d = null, err = null;
  try { const j = await meteoArchivio(); if (j && j.zone && Object.values(j.zone).some(z => z && z.livello)) d = normMeteo(j); else err = new Error((j && j.errore) || "archivio"); } catch (e) { err = e; }
  if (!d || d.vecchio) { try { d = await meteoDiretto(); } catch (e) { if (!d) { cacheAlErr = e; throw err || e; } } }
  cacheAl = d; cacheAlT = Date.now(); cacheAlErr = null; return d;
}
/* data «10/12/2026» → oggi / domani / il 12/12 */
function quandoDa(data) {
  const m = String(data || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return "";
  const g = new Date(+m[3], +m[2] - 1, +m[1]), t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((g - t) / 864e5); return n === 0 ? "oggi" : n === 1 ? "domani" : n < 0 ? "" : "il " + m[1].padStart(2, "0") + "/" + m[2].padStart(2, "0");
}
/* allerta di una zona: livello, quando e fascia oraria */
function riassunto(info) {
  info = info || {}; const lv = info.livello || null;
  if (!lv) return { lv: "none", titolo: "Livello non disponibile", periodo: "" };
  if (lv === "verde") return { lv, titolo: "Nessuna allerta", periodo: "" };
  for (const g of info.giorni || []) {
    if (!g.max || PESO[g.max] <= PESO.verde) continue;
    const q = quandoDa(g.data); if (q === "") continue;
    const ix = g.ore.map((l, h) => l && PESO[l] > PESO.verde ? h : -1).filter(h => h >= 0), da = ix[0], a = ix[ix.length - 1];
    const fascia = da === 0 && a === 23 ? "tutto il giorno" : "dalle " + String(da).padStart(2, "0") + ":00 alle " + String(a).padStart(2, "0") + ":59";
    return { lv: g.max, quando: q, titolo: "Allerta " + AGG[g.max] + " " + q, periodo: fascia };
  }
  return { lv, titolo: "Allerta " + AGG[lv], periodo: "" };
}
const emIt = (s) => { const m = String(s || "").match(/(\d{2})\/(\d{2})\/\d{4}\s+(\d{1,2}:\d{2})/); return m ? m[1] + "/" + m[2] + " ore " + m[3] : ""; };
async function fiumeDati() {
  const [a, h] = await Promise.all([fT(AL.fiumi + "/latest?b=centa", 15000).then(r => r.json()), fT(AL.fiumi + "/history?b=centa&c=1&hours=168", 15000).then(r => r.json())]);
  const st2 = (a.stations || []).find(s => s.id === "SANTU") || null;
  const hist = (((h.s || {}).SANTU) || []).filter(p => p[1] != null).map(p => [new Date(p[0]), p[1]]);
  return { st: st2, hist, t: Date.now() };
}
async function pioggiaDati() { const j = await fT(AL.fiumi + "/rain?b=centa&hours=1", 15000).then(r => r.json()); const g = j.gauges || j || []; return ["SANTU", "LAVAG", "INASV", "CCADB"].map(id => g.find(x => x.id === id)).filter(Boolean); }
const nf = (v, d = 2) => v == null ? "–" : v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
const eta = (ts) => ts ? Date.now() - Date.parse(ts) : Infinity;
/* riga del Letimbro: livello, posizione rispetto alle soglie idrometriche, ora del dato o «dato fermo» */
function rigaFiume(s) {
  if (!s || s.level == null) return { t: "Letimbro: dato non disponibile", fermo: true };
  const e = eta(s.ts);
  if (e > FERMO_MIN * 60000) return { t: "Letimbro: dato fermo da " + durata(e) + " (ultimo alle " + hm(s.ts) + ")", fermo: true };
  const pos = s.level >= s.liv2 ? "sopra la 2ª soglia" : s.level >= s.liv1 ? "sopra la 1ª soglia" : "sotto la 1ª soglia";
  return { t: "Letimbro a Santuario " + nf(s.level) + " m · " + pos + " · ore " + hm(s.ts), fermo: false };
}

/* striscia della Home: sempre presente */
async function striscia() {
  const s = $("#strip"); if (!s) return;
  let d = null; try { d = await allertaDati(); } catch (e) { }
  let f = null; try { f = (await fT(AL.fiumi + "/latest?b=centa", 15000).then(r => r.json())).stations.find(x => x.id === "SANTU"); } catch (e) { }
  if (!$("#strip")) return;
  const rf = rigaFiume(f), info = d && d.zone.B;
  let cls, h, sub;
  if (!d || !info || !info.livello) {
    cls = "lv-nd"; h = "ALLERTA: DATO NON DISPONIBILE";
    sub = (cacheAlT ? "Ultima lettura riuscita alle " + hm(cacheAlT) + " · " : "") + "tocca per aprire la pagina Allerta";
  } else {
    const r = riassunto(info);
    cls = "lv-" + r.lv + (r.quando && r.quando !== "oggi" ? " poi" : "");
    h = (r.lv === "verde" ? "NESSUNA ALLERTA" : r.titolo.toUpperCase()) + " · ZONA B";
    const fen = (info.fenomeni || [])[0];
    sub = r.lv === "verde" ? (d.emissione ? "Messaggio del " + emIt(d.emissione) + " · fa fede AllertaLiguria" : "Fa fede AllertaLiguria")
      : [fen, r.periodo, d.emissione ? "messaggio delle " + (d.emissione.split(" ")[1] || "") : ""].filter(Boolean).join(" · ");
    if (d.vecchio) { cls += " vecchio"; sub = "Dato regionale non aggiornato (letto alle " + hm(d.letto) + ") · " + sub; }
  }
  s.className = "strip " + cls;
  s.innerHTML = `${ic("meteo")}<span style="flex:1"><b>${esc(h)}</b><span>${esc(sub)}</span><span class="fi${rf.fermo ? " fermo" : ""}">${esc(rf.t)}</span></span>${ic("next")}`;
  s.hidden = false;
}

let zonaSel = "B", giornoSel = -1, oreFiume = 48, chiavePioggia = "h1";
function scrAllerta() {
  app.innerHTML = `<main class="scr"><div class="cnt" style="gap:16px">
    <div class="hello"><img src="${LOGO}" alt=""><div style="flex:1"><h2>Allerta meteo</h2><div class="sub" style="margin:2px 0 0">Zona B · Savona e riviera centro · si aggiorna ogni ${AGG_MIN} minuti</div></div><button type="button" class="ib" id="agg" aria-label="Aggiorna">${ic("refresh")}</button></div>
    <div class="note d">${ic("tel")}<span><b>Pericolo immediato? Chiama il 112.</b> Questa pagina riassume dati pubblici e non è un servizio di allerta: fanno fede AllertaLiguria e la Protezione Civile.</span></div>
    <section class="card" id="c-al"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="kick">Protezione Civile · ARPAL Liguria</span><span class="hint" id="al-ts">caricamento…</span></div><div id="al-b"></div></section>
    <section class="card" id="c-fi"><span class="kick">Torrente Letimbro</span><b style="font-size:18px">Letimbro a Santuario di Savona</b><div id="fi-b"><span class="hint">Caricamento dati…</span></div></section>
    <section class="card" id="c-pi"><span class="kick">Pluviometri OMIRL</span><b style="font-size:18px">Pioggia nel quartiere</b><div id="pi-b"><span class="hint">Caricamento dati…</span></div></section>
    <section class="card"><span class="kick">Canali ufficiali</span><b style="font-size:16px;line-height:22px">Per allerte, ordinanze e strade chiuse fanno fede questi canali</b>
      <a class="rowl" href="${AL.fonte}" target="_blank" rel="noopener"><span><b>AllertaLiguria</b><small>allertaliguria.regione.liguria.it · zona B</small></span>${ic("next")}</a>
      <div class="rowl"><span><b>Protezione civile Comune di Savona</b><small>Canale Telegram ufficiale: cerca «Protezione Civile Savona» su Telegram</small></span></div>
      <a class="rowl" href="${HS}www.comune.savona.it" target="_blank" rel="noopener"><span><b>Comune di Savona</b><small>Albo pretorio, ordinanze e pannelli Infocity</small></span>${ic("next")}</a>
      <a class="rowl" href="${HS}www.it-alert.gov.it" target="_blank" rel="noopener"><span><b>IT-alert</b><small>Avvisi di emergenza sul telefono</small></span>${ic("next")}</a>
      <p class="hint" style="margin:0">Il Comitato non dà indicazioni sulla percorribilità delle strade né sulla sicurezza dei luoghi.</p></section>
    <a class="btn s" href="tel:112">${ic("tel")} Chiama il 112</a>
  </div>${nav("#allerta")}</main>`;
  $("#agg").onclick = () => { fiume = null; pioggia = null; caricaAllerta(true); };
  caricaAllerta();
}
async function caricaAllerta(forza) {
  const b = $("#al-b");
  try {
    const d = await allertaDati(forza); if (!$("#al-b")) return;
    const z = zonaSel, info = d.zone[z] || {}, r = riassunto(info), lv = r.lv;
    const ts = $("#al-ts"); ts.textContent = (d.vecchio ? "dato non aggiornato · letto alle " + hm(d.letto) : "letto alle " + hm(d.letto || cacheAlT)); ts.classList.toggle("vecchio", !!d.vecchio);
    const gg = info.giorni || [];
    if (giornoSel < 0 || giornoSel >= gg.length) { const i = gg.findIndex(g => g.max && PESO[g.max] > PESO.verde && quandoDa(g.data) !== ""); giornoSel = i >= 0 ? i : 0; }
    const g = gg[giornoSel], now = new Date().getHours(), oggiSel = g && quandoDa(g.data) === "oggi";
    const lab = (x) => { const q = quandoDa(x.data), dm = String(x.data || "").slice(0, 5); return (q === "oggi" ? "Oggi" : q === "domani" ? "Domani" : "Giorno") + (dm ? " · " + dm : ""); };
    b.innerHTML = `<div style="display:grid;gap:12px">
      <a class="alb lv-${lv}" href="${(d.docs.allerta && lv !== "verde") ? d.docs.allerta : AL.fonte}" target="_blank" rel="noopener"><div style="flex:1"><div class="z">ZONA ${z} · ${esc(ZN[z][0].toUpperCase())}</div><div class="l">${esc(lv === "verde" ? "Nessuna allerta" : lv === "none" ? "Livello non disponibile" : "Allerta " + AGG[lv])}</div><div class="m">${esc([r.quando ? ((info.fenomeni || [])[0] ? info.fenomeni[0] + " · " : "") + r.quando + " " + r.periodo : d.msg, ZN[z][1]].filter(Boolean).join(" · "))}</div></div>${lv !== "none" ? `<span class="bd">${AGG[lv] || ""}</span>` : ""}</a>
      ${d.emissione ? `<b class="al-em">Messaggio del ${esc(d.emissione.replace(" ", " ore "))} · Regione Liguria</b>` : ""}
      ${d.vecchio ? `<div class="note w">${ic("info")}<span>Il sito regionale non ha risposto all'ultima lettura: il riepilogo è quello letto alle ${esc(hm(d.letto))}. <a href="${AL.fonte}" target="_blank" rel="noopener">Controlla AllertaLiguria</a>.</span></div>` : ""}
      ${(info.fenomeni || []).length ? `<div><div class="kick" style="margin-bottom:8px">Fenomeni previsti</div><div class="chips">${info.fenomeni.map(f => `<span class="chip" style="cursor:default">${esc(f)}</span>`).join("")}</div></div>` : ""}
      ${g ? `<div style="background:var(--bg);border-radius:12px;padding:12px;display:grid;gap:8px">
        ${gg.length > 1 ? `<div class="tabs" role="group" aria-label="Giorno">${gg.map((x, i) => `<button type="button" class="chip" data-g="${i}" aria-pressed="${i === giornoSel}">${esc(lab(x))}</button>`).join("")}</div>` : ""}
        <b style="font-size:12px">Criticità idrologica ${esc(lab(g).toLowerCase())} — zona ${z}</b><div class="ore">${g.ore.map((l, i) => `<i class="${l ? "lv-" + l : ""}${oggiSel && i === now ? " adesso" : ""}"></i>`).join("")}</div><div class="scala"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>` : ""}
      <div><div class="kick" style="margin-bottom:8px">Tutta la Liguria</div><div class="zone">${["A", "B", "C", "D", "E"].map(k => `<button type="button" data-z="${k}" aria-current="${k === z}"><span class="pt lv-${(d.zone[k] || {}).livello || "none"}"></span><b>${k}</b><small>${esc(ZN[k][0])}</small></button>`).join("")}</div></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;font-weight:600"><a href="${AL.fonte}" target="_blank" rel="noopener">Sito ufficiale AllertaLiguria</a>${d.docs.allerta ? `<a href="${d.docs.allerta}" target="_blank" rel="noopener">Messaggio di allerta (PDF)</a>` : ""}${d.docs.vigilanza ? `<a href="${d.docs.vigilanza}" target="_blank" rel="noopener">Bollettino di vigilanza (PDF)</a>` : ""}</div>
      <p class="hint" style="margin:0">Riepilogo non ufficiale: fa fede il sito regionale.</p></div>`;
    $$("[data-z]", b).forEach(x => x.onclick = () => { zonaSel = x.dataset.z; giornoSel = -1; caricaAllerta(); });
    $$("[data-g]", b).forEach(x => x.onclick = () => { giornoSel = +x.dataset.g; caricaAllerta(); });
  } catch (e) {
    if (!b) return; $("#al-ts").textContent = "dati non disponibili";
    b.innerHTML = `<div class="note w">${ic("info")}<span>Non riesco a leggere l'allerta in questo momento${cacheAlT ? " (ultima lettura riuscita alle " + esc(hm(cacheAlT)) + ")" : ""}. <a href="${AL.fonte}" target="_blank" rel="noopener">Apri il sito ufficiale AllertaLiguria</a>.</span></div>`;
  }
  caricaFiume(); caricaPioggia();
}
let fiume = null;
async function caricaFiume() {
  const b = $("#fi-b"); if (!b) return;
  try { fiume = fiume || await fiumeDati(); } catch (e) { b.innerHTML = `<span class="hint">Dati non disponibili al momento.</span>`; return; }
  if (!$("#fi-b")) return;
  const s = fiume.st; if (!s) { b.innerHTML = `<span class="hint">Stazione non trovata.</span>`; return; }
  const o = s.liv1, r = s.liv2, lv = s.level, dd = s.dh1, e = eta(s.ts), fermo = e > FERMO_MIN * 60000;
  const stato = fermo ? [`Dato fermo da ${durata(e)}: il sensore non trasmette`, "var(--muted)"] : lv >= r ? [`Sopra la 2ª soglia idrometrica (${nf(r)} m)`, "#4C338C"] : lv >= o ? [`Sopra la 1ª soglia idrometrica: mancano ${nf(r - lv)} m alla 2ª`, "#4C338C"] : [`Sotto la 1ª soglia idrometrica: mancano ${nf(o - lv)} m`, "var(--success)"];
  b.innerHTML = `<div style="display:grid;gap:8px"><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><span class="lvl${fermo ? " fermo" : ""}">${nf(lv)} m</span><span class="hint">${dd == null || fermo ? "" : (dd > 0 ? "↑ " : dd < 0 ? "↓ " : "") + nf(Math.abs(dd)) + " m nell'ultima ora"}</span></div>
    <b style="color:${stato[1]};font-size:14px">${esc(stato[0])} · dato delle ${esc(hm(s.ts))}</b><span class="hint" id="fi-pk"></span>
    <div class="tabs w" role="group" aria-label="Periodo">${[[6, "6 ore"], [24, "24 ore"], [48, "48 ore"], [168, "7 giorni"]].map(([h, l]) => `<button type="button" class="chip" data-h="${h}" aria-pressed="${h === oreFiume}">${l}</button>`).join("")}</div>
    <div class="chart" id="fi-ch"></div><span class="hint">Livello in metri sullo zero idrometrico; le soglie idrometriche sono quelle della stazione OMIRL e non sono i colori dell'allerta. Dati OMIRL – Regione Liguria, non validati. Ultimo dato: ${esc(new Date(s.ts).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}.</span></div>`;
  $$("[data-h]", b).forEach(x => x.onclick = () => { oreFiume = +x.dataset.h; caricaFiume(); });
  grafico();
}
function grafico() {
  const el = $("#fi-ch"); if (!el || !fiume) return;
  const s = fiume.st, hist = fiume.hist, end = hist.length ? hist[hist.length - 1][0].getTime() : Date.now(), start = end - oreFiume * 36e5;
  const pts = hist.filter(p => p[0].getTime() >= start); if (pts.length < 2) { el.innerHTML = ""; return; }
  const pk = pts.reduce((a, b2) => b2[1] > a[1] ? b2 : a); $("#fi-pk").textContent = "Colmo nel periodo: " + nf(pk[1]) + " m, " + pk[0].toLocaleString("it-IT", { weekday: "short", hour: "2-digit", minute: "2-digit" }) + ".";
  const W = 360, H = 190, L0 = 34, R0 = 6, T0 = 10, B0 = 22, o = s.liv1, r = s.liv2, vals = pts.map(p => p[1]);
  let mn = Math.min(...vals), mx = Math.max(...vals); mx = Math.max(mx, o + 0.2); mn = Math.min(mn, 0) - 0.1; if (r <= mx + 0.8) mx = Math.max(mx, r + 0.2);
  const x = t => L0 + (t - start) / (end - start) * (W - L0 - R0), y = v => T0 + (mx - v) / (mx - mn) * (H - T0 - B0);
  const p10 = Math.pow(10, Math.floor(Math.log10((mx - mn) / 4))), f = (mx - mn) / 4 / p10, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p10;
  let g = "";
  for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) g += `<line x1="${L0}" x2="${W - R0}" y1="${y(v)}" y2="${y(v)}" stroke="#E5E7EB"/><text x="${L0 - 5}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="#6B7280">${nf(Math.abs(v) < 1e-9 ? 0 : v, step < 0.1 ? 2 : 1)}</text>`;
  const nt = oreFiume <= 48 ? 4 : 7;
  for (let i = 0; i <= nt; i++) { const t = start + (end - start) * i / nt, d = new Date(t); g += `<text x="${x(t)}" y="${H - 6}" font-size="10" text-anchor="${i === 0 ? "start" : i === nt ? "end" : "middle"}" fill="#6B7280">${oreFiume > 48 ? d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric" }) : d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</text>`; }
  const th = (v, c, l) => v > mx ? "" : `<line x1="${L0}" x2="${W - R0}" y1="${y(v)}" y2="${y(v)}" stroke="${c}" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W - R0 - 2}" y="${y(v) - 4}" font-size="10" text-anchor="end" fill="${c}">${l} ${nf(v)} m</text>`;
  g += th(o, "#5A6B7A", "1ª soglia") + th(r, "#4C338C", "2ª soglia");
  const line = pts.map((p, i) => (i ? "L" : "M") + x(p[0].getTime()).toFixed(1) + " " + y(p[1]).toFixed(1)).join(" ");
  const last = pts[pts.length - 1];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Livello del Letimbro a Santuario, ultime ${oreFiume} ore">${g}<path d="${line} L${x(last[0].getTime()).toFixed(1)} ${H - B0} L${x(pts[0][0].getTime()).toFixed(1)} ${H - B0} Z" fill="#CFE3EA" opacity=".7"/><path d="${line}" fill="none" stroke="#1B6E8C" stroke-width="2"/><circle cx="${x(last[0].getTime())}" cy="${y(last[1])}" r="4" fill="#1B6E8C"/></svg>`;
}
let pioggia = null;
async function caricaPioggia() {
  const b = $("#pi-b"); if (!b) return;
  try { pioggia = pioggia || await pioggiaDati(); } catch (e) { b.innerHTML = `<span class="hint">Dati non disponibili al momento.</span>`; return; }
  if (!$("#pi-b")) return;
  if (!pioggia.length) { b.innerHTML = `<span class="hint">Dati non disponibili al momento.</span>`; return; }
  const K = [["d15", "15 min", "negli ultimi 15 minuti"], ["h1", "1 ora", "nell'ultima ora"], ["h3", "3 ore", "nelle ultime 3 ore"], ["h6", "6 ore", "nelle ultime 6 ore"], ["h12", "12 ore", "nelle ultime 12 ore"], ["h24", "24 ore", "nelle ultime 24 ore"], ["h36", "36 ore", "nelle ultime 36 ore"]];
  const k = chiavePioggia, lab = K.find(x => x[0] === k)[2], vals = pioggia.map(s => s[k] || 0), max = Math.max(...vals), top = pioggia[vals.indexOf(max)], scale = Math.max(max, k === "d15" ? 2 : k === "h1" ? 5 : 10);
  const ts = pioggia.reduce((a, s) => s.ts > a ? s.ts : a, "");
  b.innerHTML = `<div style="display:grid;gap:10px"><b style="font-size:14px">${max > 0 ? `Massimo ${lab}: ${nf(max, 1)} mm a ${esc(top.name)}.` : `Nessuna pioggia registrata ${lab}.`}</b>
    <div class="tabs r" role="group" aria-label="Periodo">${K.map(([kk, l]) => `<button type="button" class="chip" data-k="${kk}" aria-pressed="${kk === k}">${l}</button>`).join("")}</div>
    ${pioggia.map(s => `<div class="prow"><div class="t"><span><b style="font-size:14px">${esc(s.name)}</b><span class="hint" style="display:block">${esc(s.quota)} m s.l.m.</span></span><b>${nf(s[k], 1)} mm</b></div><div class="bar"><i style="width:${((s[k] || 0) / scale * 100).toFixed(1)}%"></i></div></div>`).join("")}
    ${eta(ts) > FERMO_MIN * 60000 ? `<div class="note w">${ic("info")}<span>Dati della pioggia fermi da ${esc(durata(eta(ts)))}: i pluviometri non trasmettono.</span></div>` : ""}
    <span class="hint">Pioggia cumulata in millimetri${ts ? ", ultimo dato " + esc(new Date(ts).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) : ""}. Dati OMIRL – Regione Liguria, non validati.</span></div>`;
  $$("[data-k]", b).forEach(x => x.onclick = () => { chiavePioggia = x.dataset.k; caricaPioggia(); });
}

/* aggiornamento automatico dell'allerta ogni 10 minuti, con l'app aperta in Home, Allerta o Avvisi */
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  const h = location.hash.replace("#", "").split("/")[0] || "home";
  if (h === "home" && $("#strip")) { cacheAl = null; striscia(); }
  else if (h === "allerta" && $("#al-b")) { fiume = null; pioggia = null; caricaAllerta(true); }
}, AGG_MIN * 60000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && cacheAlT && Date.now() - cacheAlT > AGG_MIN * 60000 && $("#strip")) striscia(); });

/* La segnalazione delle criticità esiste solo nell'App Cittadino Sperimentale. */

/* ---------------- percorsi ---------------- */
let HASH = "";
function go(h) { h = String(h || "").replace(/^#/, ""); if (PORT) { HASH = h; route(); window.scrollTo(0, 0); } else location.hash = "#" + h; }
/* ---------------- QR (codifica byte, correzione M), sul telefono: nessun dato esce dall'app ----------------
   Riduzione dell'algoritmo pubblico di Project Nayuki (licenza MIT). */
const QR = (() => {
  const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
  const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCw = (v) => Math.floor(raw(v) / 8) - ECC[v] * BLK[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
  const divisor = (d) => { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 0x02); } return r; };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); } return r; };
  const align = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, out = [6]; for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p); return out; };
  function make(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let v = 1; for (; v <= 40; v++) { const cc = v < 10 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCw(v) * 8) break; }
    if (v > 40) throw new Error("Testo troppo lungo per il QR");
    const bits = []; const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    const cap = dataCw(v) * 8; put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
    const dat = []; for (let i = 0; i < bits.length; i += 8) dat.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0));
    const nb = BLK[v], ec = ECC[v], rw = Math.floor(raw(v) / 8), ns = nb - rw % nb, sl = Math.floor(rw / nb), dv = divisor(ec), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = dat.slice(k, k + sl - ec + (i < ns ? 0 : 1)); k += d.length; const e = remainder(d, dv); if (i < ns) d.push(0); blocks.push(d.concat(e)); }
    const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sl - ec || j >= ns) all.push(b[i]); });
    const S = v * 4 + 17, m = [...Array(S)].map(() => new Array(S).fill(false)), fn = [...Array(S)].map(() => new Array(S).fill(false));
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < S; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < S && yy >= 0 && yy < S) set(xx, yy, d !== 2 && d !== 4); } };
    finder(3, 3); finder(S - 4, 3); finder(3, S - 4);
    const ap = align(v), na = ap.length;
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    const fmt = (mask) => { const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412;   // livello M = 00
      for (let i = 0; i <= 5; i++) set(8, i, ((b >>> i) & 1) === 1); set(8, 7, ((b >>> 6) & 1) === 1); set(8, 8, ((b >>> 7) & 1) === 1); set(7, 8, ((b >>> 8) & 1) === 1);
      for (let i = 9; i < 15; i++) set(14 - i, 8, ((b >>> i) & 1) === 1);
      for (let i = 0; i < 8; i++) set(S - 1 - i, 8, ((b >>> i) & 1) === 1); for (let i = 8; i < 15; i++) set(8, S - 15 + i, ((b >>> i) & 1) === 1); set(8, S - 8, true); };
    fmt(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const bt = ((b >>> i) & 1) === 1, a = S - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bt); set(c, a, bt); } }
    let i = 0;
    for (let right = S - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (let vert = 0; vert < S; vert++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? S - 1 - vert : vert;
        if (!fn[y][x] && i < all.length * 8) { m[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
    const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const applica = (k) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!fn[y][x] && MASK[k](x, y) === 0) m[y][x] = !m[y][x]; };
    const penalita = () => { let p = 0;
      const linee = (get) => { for (let a = 0; a < S; a++) { let run = 1; for (let b = 1; b <= S; b++) { if (b < S && get(a, b) === get(a, b - 1)) run++; else { if (run >= 5) p += run - 2; run = 1; } }
        for (let b = 0; b + 10 < S + 4; b++) { const seq = [1, 0, 1, 1, 1, 0, 1].map(Boolean); const w = (k) => k < 0 || k >= S ? false : get(a, k);
          let ok = true; for (let k = 0; k < 7; k++) if (w(b + k) !== seq[k]) { ok = false; break; }
          if (ok && ((!w(b - 1) && !w(b - 2) && !w(b - 3) && !w(b - 4)) || (!w(b + 7) && !w(b + 8) && !w(b + 9) && !w(b + 10)))) p += 40; } } };
      linee((a, b) => m[a][b]); linee((a, b) => m[b][a]);
      for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
      let dk = 0; m.forEach(r => r.forEach(c => { if (c) dk++; })); p += (Math.ceil(Math.abs(dk * 20 - S * S * 10) / (S * S)) - 1) * 10; return p; };
    let best = 0, min = Infinity;
    for (let k = 0; k < 8; k++) { applica(k); fmt(k); const p = penalita(); if (p < min) { min = p; best = k; } applica(k); }
    applica(best); fmt(best);
    return m;
  }
  function svg(text, px = 6) {
    const m = make(text), S = m.length, q = 4, n = S + q * 2; let d = "";
    m.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${x + q} ${y + q}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${n} ${n}" width="${n * px}" height="${n * px}" shape-rendering="crispEdges" role="img" aria-label="Codice QR"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#101623"/></svg>`;
  }
  return { make, svg };
})();

/* ================= APP CITTADINO – PROTOTIPO 1.6 (Figma «Gestionale Comitato», layer «Proposte») =================
   Inserito solo nella costruzione «App Cittadino Prototipo» (cittadini/build.py): l'App Cittadino per tutti non lo contiene.
   Schermate ridisegnate sul progetto Figma: sezione 10 (H1 Home, H2 Partecipa, H3 Avvisi, H4 Profilo, menu a 5 voci),
   sezione 1 (P1–P5 tessere), sezione 5 (A2–A7 attivazione), sezione 8 (E2–E4, F2–F3 cancellazione),
   sezione 2 (V1–V6 consultazioni). Moduli, pagina Allerta e informativa restano quelli dell'App Cittadino.
   Tessere: vere, collegate all'archivio 2.9.0 (tessera_attiva / tessera_stato / tessera_cancella).
   Consultazioni: SOLO DIMOSTRATIVE, nessun voto viene inviato all'archivio. */
Object.assign(P, {
  tessera: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  partecipa: '<path d="m9 12 2 2 4-4"/><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/>',
  giornale: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 5L2 7"/>',
  scudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  regola: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  lucchetto: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  urna: '<path d="m9 12 2 2 4-4"/><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/>',
  invia: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  mappa: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
});
const LOGO_B = "logo-bianco.png";

/* ---------- fascia «PROTOTIPO» ---------- */
(function () {
  const f = document.createElement("div"); f.className = "proto-f"; f.setAttribute("role", "note");
  f.innerHTML = `<b>PROTOTIPO</b><span>versione di prova · non ufficiale</span>`;
  document.body.prepend(f); document.body.classList.add("proto");
})();

/* ---------- pezzi comuni (stile Figma) ---------- */
function protoNav(on) {
  const it = [["home", "Home", "#home"], ["list", "Richieste", "#richieste"], ["partecipa", "Partecipa", "#partecipa"], ["giornale", "Avvisi", "#avvisi"], ["tessera", "Tessere", "#tessere"]];
  const nuovi = avvisiNuovi();
  return `<nav class="nav pn" aria-label="Menu">${it.map(([i, l, h]) => `<a href="${h}" class="${h === on ? "on" : ""}" ${h === on ? 'aria-current="page"' : ""}><span class="nav-i">${ic(i)}${h === "#avvisi" && nuovi && on !== "#avvisi" ? `<span class="dot" aria-label="${nuovi} nuovi"></span>` : ""}</span>${l}</a>`).join("")}</nav>`;
}
/* pagina: g = fondo grigio (#F6F7F9) come le voci del menu, altrimenti bianco come i passaggi */
const pagina = (corpo, navOn, g) => { app.innerHTML = `<main class="scr ps${g ? " g" : ""}"><div class="pc">${corpo}</div>${navOn === false ? "" : protoNav(navOn)}</main>`; window.scrollTo(0, 0); };
const titolo = (t, s) => `<div class="pzh"><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ""}</div>`;
const testata = (t, s, back) => `<div class="pzt"><a class="pbk" href="${back}" aria-label="Indietro">${ic("back")}</a><div><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ""}</div></div>`;
const sez = (t) => `<h2 class="psz">${esc(t)}</h2>`;
const nota = (t, tono) => `<div class="pno${tono ? " " + tono : ""}">${t}</div>`;
/* righe: { h: href | b: id pulsante, i: icona, bg/col: colori dell'icona, t, s, rosso, chev } */
function righe(L) {
  return `<div class="prc">${L.map(r => {
    const tag = r.h ? `a href="${r.h}"` : `button type="button" id="${r.b}"`, fine = r.h ? "a" : "button";
    return `<${tag} class="prr"><span class="pri" style="${r.sw ? "background:none;" : r.bg ? "background:" + r.bg + ";" : ""}${r.col ? "color:" + r.col : ""}">${r.sw ? `<i style="background:${r.sw}"></i>` : ic(r.i)}</span><span class="prt"><b${r.rosso ? ' class="ro"' : ""}>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ""}</span>${r.pill || ""}${r.chev === false ? "" : ic("next", "prch")}</${fine}>`;
  }).join("")}</div>`;
}
const pill = (t, tono) => `<span class="ppl ${tono || ""}">${esc(t)}</span>`;
const dati = (L) => `<div class="pdt">${L.filter(r => r[1] !== "" && r[1] != null).map(([k, v, raw]) => `<div><span>${esc(k)}</span>${raw ? v : `<b>${esc(v)}</b>`}</div>`).join("")}</div>`;
const ricevuta = (L) => `<div class="prv">${L.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`;
const pFatto = (t, s, grigio) => `<div class="pok"><span class="pokc${grigio ? " gr" : ""}"><i>${ic("check")}</i></span><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ""}</div>`;
const dIt = (d) => { const s = String(d || ""); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] + "/" + m[1] : s.slice(0, 10); };
const pOra = () => new Date().toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " ·");
const profilo = () => ls.get("profilo", {}) || {};

/* ---------- tessere sul telefono ---------- */
function telefonoId() { let d = ls.get("telefono", ""); if (!d) { const a = new Uint8Array(16); crypto.getRandomValues(a); d = "T" + Array.from(a, b => b.toString(16).padStart(2, "0")).join(""); ls.set("telefono", d); } return d; }
const tessere = () => ls.get("tessere", []) || [];
const salvaTessere = (l) => ls.set("tessere", l);
const attiva = (t) => t && (t.stato === "Attiva" || t.stato === "Cancellazione richiesta");
const tesAderente = () => tessere().find(t => t.tipo === "aderente" && attiva(t));
async function pubblica(azione, dati) {
  if (!API) throw new Error("Indirizzo dell'archivio mancante in config.js.");
  let r;
  try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ action: azione, telefono: telefonoId() }, dati)) }).then(x => x.json()); }
  catch (e) { const x = new Error("Connessione non disponibile: riprova quando sei in rete."); x.rete = true; throw x; }
  if (!r || !r.ok) throw new Error((r && r.error) || "L'archivio non ha accettato la richiesta.");
  return r;
}
async function aggiornaTessere() {
  const l = tessere(); let cambio = false;
  for (const t of l) { try { const r = await pubblica("tessera_stato", { codice: t.codice }); if (r.tessera.stato !== t.stato || r.tessera.qr !== t.qr) { Object.assign(t, r.tessera); cambio = true; } } catch (e) { } }
  if (cambio) salvaTessere(l);
  return cambio;
}
const TT = { aderente: { k: "ADERENTE", c: "ade", tit: "Tessera aderente", sw: "#8B1E1E", sub: "Assemblee, sportello e consultazioni", grande: "TESSERA ADERENTE" },
             volontario: { k: "VOLONTARIO", c: "vol", tit: "Tessera volontario", sw: "#0B4D2E", sub: "Attività dell'Albo dei Volontari", grande: "TESSERA VOLONTARIO" } };
const tt = (t) => TT[t.tipo] || TT.aderente;
/* tessera «mini» 343×215 (Figma: Tessera/Aderente – mini, Tessera/Volontario – mini) */
function carta(t, extra) {
  const T = tt(t), chiusa = !attiva(t);
  const riga = t.tipo === "volontario" ? "Albo dei Volontari · nell'Albo dal " + dIt(t.dal) : (t.zona ? "Zona " + t.zona + " · " : "") + "aderente dal " + dIt(t.dal);
  return `<div class="tc ${T.c}${chiusa ? " chiusa" : ""}${extra ? " " + extra : ""}"><i class="tc-l"></i><i class="tc-g"></i>
    <img class="tc-logo" src="${LOGO_B}" alt=""><span class="tc-k1">COMITATO TERRITORIALE</span><span class="tc-k2">Lavagnola &amp; limitrofi · Savona</span>
    <span class="tc-tipo">${T.k}</span><b class="tc-cod">${esc(t.codice)}</b><span class="tc-n">${esc(t.nome)}</span><span class="tc-s">${esc(riga)}</span>
    ${chiusa ? `<span class="tc-st">${esc(t.stato)}</span>` : ""}</div>`;
}
/* tessera grande con QR (Figma: Tessera/Aderente – dettaglio con QR) */
function cartaQr(t) {
  const T = tt(t);
  return `<div class="tq ${T.c}"><i class="tc-l"></i><i class="tc-g"></i><i class="tq-n nl"></i><i class="tq-n nr"></i>
    <div class="tq-h"><img src="${LOGO_B}" alt=""><span><b>COMITATO TERRITORIALE</b><small>Lavagnola – Santuario – Montemoro<br>Cantagalletto – Marmorassi · Savona</small></span></div>
    <h2>${T.grande}</h2>
    <div class="tq-r"><div><small>NOME</small><b>${esc(t.nome)}</b></div><div class="dx"><small>ZONA</small><b>${esc(t.zona || "—")}</b></div></div>
    <div class="tq-r"><div><small>CODICE</small><b>${esc(t.codice)}</b></div></div>
    <div class="tq-r"><div><small>${t.tipo === "volontario" ? "NELL'ALBO DAL" : "ADERENTE DAL"}</small><b>${esc(dIt(t.dal))}</b></div><div class="dx"><small>STATO</small><b>${esc(t.stato)}</b></div></div>
    <p>${t.tipo === "volontario" ? "Mostra il QR al referente dell'attività." : "Mostra il QR allo sportello, in assemblea e al ritiro delle schede."} Il codice non contiene dati personali.</p>
    <div class="tq-qr">${t.qr ? QR.svg(t.qr, 4) : ""}</div></div>`;
}

/* ================= H1 · Home ================= */
function protoHome() {
  const p = profilo(), nome = p.ricorda && p.nome ? String(p.nome).trim().split(/\s+/)[0] : "";
  const ini = p.ricorda && p.nome ? String(p.nome).trim().split(/\s+/).map(x => x[0]).slice(0, 2).join("").toUpperCase() : "";
  const c = CONS.find(x => x.aperta), ade = tesAderente(), votato = c && votati()[c.id];
  const sp = prossimiSportelli(1)[0];
  const az = [["#modulo/segnalazione", "segnala", "Segnala un problema", "a1"], ["#modulo/proposte", "proposta", "Fai una proposta", "a2"], ["#modulo/rifiuti", "rifiuti", "Rifiuti e igiene", "a3"], ["#richieste", "list", "Tutte le richieste", "a4"]];
  const av = (avvisiCache().avvisi || []).slice().sort((x, y) => (y.evidenza ? 1 : 0) - (x.evidenza ? 1 : 0) || String(y.dal || "").localeCompare(String(x.dal || "")))[0];
  pagina(`<div class="phh"><div><h1>Ciao${nome ? " " + esc(nome) : ""}!</h1><p>Comitato Lavagnola &amp; limitrofi</p></div>
      <a class="pbe" href="#avvisi" aria-label="Avvisi">${ic("bell")}${avvisiNuovi() ? '<i class="dot"></i>' : ""}</a><a class="pav" href="#profilo" aria-label="Profilo">${ini ? esc(ini) : ic("user")}</a></div>
    <div class="pal-w"><a class="strip lv-nd" id="strip" href="#avvisi">${ic("meteo")}<span style="flex:1"><b>ALLERTA METEO · ZONA B</b><span>Lettura in corso…</span></span>${ic("next")}</a></div>
    ${c && ade ? `<div class="pcons"><small>CONSULTAZIONE APERTA · SOLO ADERENTI</small><b>${esc(c.breve)}</b><span>Si vota fino al ${esc(c.fino)} con la tessera aderente</span>
      <a href="#${votato ? "voto-ok/" + c.id : "consultazione/" + c.id}">${votato ? "Hai votato" : "Vota ora"}</a></div>` : ""}
    ${sez("Cosa vuoi fare?")}
    <div class="paz">${az.map(([h, i, t, k]) => `<a class="${k}" href="${h}"><span>${ic(i)}</span><b>${esc(t)}</b></a>`).join("")}</div>
    ${sp ? `<a class="pspo" href="${MAPPA_SPORTELLO}" target="_blank" rel="noopener"><small>SPORTELLO DEL COMITATO · ${sp.recupero ? "NUOVA DATA" : "PROSSIMO APPUNTAMENTO"}</small>
      <b>${esc(fmtG(sp.d, { weekday: "long", day: "numeric", month: "long" }).replace(/^./, x => x.toUpperCase()))} · ${esc("ore " + (sp.ora || "17–18"))}</b><span>Ex 1ª Circoscrizione, Lavagnola · Come arrivare →</span></a>` : ""}
    ${sez("Ultimi avvisi")}
    ${righe([...(av ? [{ b: "h-av", i: "giornale", t: av.titolo, s: [av.tipo, av.dal ? "dal " + dIt(av.dal) : ""].filter(Boolean).join(" · ") }] : []),
      { h: "#avvisi", i: "giornale", bg: "#F2F2F7", col: "#101623", t: "Tutti gli avvisi", s: "Allerta meteo e avvisi del Comitato" }])}
    <p class="pver">App Cittadino <b>Prototipo</b> ${VERSIONE}</p>`, "#home", true);
  const b = $("#h-av"); if (b) b.onclick = () => apriAvviso(av.id);
  striscia();
  avvisiScarica(false).then(() => { if (location.hash.replace("#", "") === "home" || !location.hash) { const n = avvisiNuovi(), a = $('.nav a[href="#avvisi"] .nav-i'); if (n && a && !a.querySelector(".dot")) a.insertAdjacentHTML("beforeend", `<span class="dot"></span>`); } });
}

/* ================= Richieste ================= */
function protoRichieste() {
  const l = ls.get("inviate", []) || [];
  const nuove = ["segnalazione", "proposte", "rifiuti"].filter(k => FORMS[k]).map(k => ({ h: "#modulo/" + k, i: FORMS[k].ic, t: FORMS[k].tit, s: FORMS[k].sub }));
  pagina(`${titolo("Richieste", "Segnalazioni, proposte e rifiuti inviati al Comitato")}
    ${sez("Nuova richiesta")}${righe(nuove)}
    ${sez("Le mie richieste")}
    ${l.length ? righe(l.slice(0, 30).map(x => { const F = FORMS[x.tipo] || {}; return { i: F.ic || "list", t: x.ogg || x.nome || F.tit || "Richiesta", s: x.id + (x.t ? " · " + new Date(x.t).toLocaleDateString("it-IT") : ""), chev: false, b: "r-" + x.id }; }))
      : `<div class="pvu"><span>${ic("list")}</span><b>Nessuna richiesta</b><p>Le richieste inviate da questo telefono compaiono qui con il loro numero.</p></div>`}
    ${nota("Gli aggiornamenti del Comitato arrivano via e-mail. Questo elenco resta solo su questo telefono.")}`, "#richieste", true);
}

/* ================= H3 · Avvisi (con l'allerta) ================= */
function protoAvvisi() {
  pagina(`${titolo("Avvisi", "Allerta meteo e avvisi del Comitato")}
    <div class="pal-w lungo"><a class="strip lv-nd" id="strip" href="#allerta">${ic("meteo")}<span style="flex:1"><b>ALLERTA METEO · ZONA B</b><span>Lettura in corso…</span></span>${ic("next")}</a></div>
    ${righe([{ h: "#allerta", i: "meteo", bg: "#FFF7D9", col: "#B45309", t: "Allerta meteo e livelli", s: "ARPAL, Letimbro a Santuario, pioggia" }])}
    ${sez("Dal Comitato")}<div id="pav">${listaAvvisi(avvisiCache())}</div>
    ${nota("Gli avvisi restano disponibili anche senza rete. Con allerta arancione o rossa la voce Avvisi del menu mostra un pallino colorato.")}`, "#avvisi", true);
  legaAvvisi(); striscia();
  avvisiScarica(true).then(c => { const b = $("#pav"); if (b) { b.innerHTML = listaAvvisi(c); legaAvvisi(); } ls.set("avvisiVisti", (c.avvisi || []).map(a => a.id)); });
  ls.set("avvisiVisti", (avvisiCache().avvisi || []).map(a => a.id));
}
function listaAvvisi(c) {
  const L = (c.avvisi || []).slice().sort((x, y) => (y.evidenza ? 1 : 0) - (x.evidenza ? 1 : 0) || String(y.dal || "").localeCompare(String(x.dal || "")));
  const sp = prossimiSportelli(1)[0];
  const r = L.map(a => ({ b: "av-" + a.id, i: (AVV_COL[a.tipo] || AVV_COL.Altro)[2], t: a.titolo, s: [a.tipo || "Comitato", a.dal ? "dal " + dIt(a.dal) : ""].join(" · ") + (a.evidenza ? " · in evidenza" : "") }));
  if (sp) r.push({ h: MAPPA_SPORTELLO, i: "cal", t: "Sportello del " + fmtG(sp.d, { day: "2-digit", month: "2-digit" }), s: "Sportello · ore " + (sp.ora || "17–18") + " · Ex 1ª Circoscrizione" });
  return r.length ? righe(r) : `<div class="pvu"><span>${ic("giornale")}</span><b>Nessun avviso</b><p>In questo momento il Comitato non ha avvisi pubblicati.</p></div>`;
}
function legaAvvisi() { $$('#pav button[id^="av-"]').forEach(b => b.onclick = () => apriAvviso(b.id.slice(3))); }

/* ================= H4 · Profilo (dall'avatar) ================= */
function protoProfilo(sub) {
  const p = profilo();
  if (sub === "dati") {
    pagina(`${testata("I miei dati", "Solo su questo telefono", "#profilo")}
      <label class="psw"><span><b>Compila i moduli più in fretta</b><small>Ricorda nome, e-mail e telefono su questo telefono</small></span><span class="sw"><input type="checkbox" id="ric" ${p.ricorda ? "checked" : ""}><i></i></span></label>
      <div id="dati" class="pfm" ${p.ricorda ? "" : "hidden"}>
        <label>Nome e cognome<input class="pin" id="p_nome" autocomplete="name" value="${esc(p.nome || "")}"></label>
        <label>E-mail<input class="pin" id="p_email" type="email" autocomplete="email" value="${esc(p.email || "")}"></label>
        <label>Telefono<input class="pin" id="p_tel" type="tel" autocomplete="tel" value="${esc(p.telefono || "")}"></label></div>
      ${nota("Servono anche per controllare i dati quando attivi una tessera: al Comitato non vengono inviati.")}
      <button type="button" class="pbt po" id="canc">Cancella tutti i dati salvati su questo telefono</button>`, "", true);
    const salva = () => { const q = { ricorda: $("#ric").checked, nome: $("#p_nome").value.trim(), email: $("#p_email").value.trim(), telefono: $("#p_tel").value.trim() }; if (!q.ricorda) q.nome = q.email = q.telefono = ""; ls.set("profilo", q); $("#dati").hidden = !q.ricorda; };
    $("#ric").onchange = salva; ["#p_nome", "#p_email", "#p_tel"].forEach(s => $(s).oninput = salva);
    $("#canc").onclick = () => { const o = modale(`<h2>Cancellare i dati?</h2><p class="sub">Vengono tolti da questo telefono profilo, bozze, richieste inviate e tessere. Le tessere si possono riattivare solo con un nuovo codice del Comitato.</p><button type="button" class="pbt pd" id="cs">Cancella</button><button type="button" class="pbt ps" id="cn">Annulla</button>`);
      o.querySelector("#cn").onclick = chiudiModale; o.querySelector("#cs").onclick = () => { Object.keys(localStorage).filter(k => k.indexOf(LS) === 0).forEach(k => localStorage.removeItem(k)); chiudiModale(); location.hash = "#home"; }; };
    return;
  }
  if (sub === "aiuto") {
    const sp = prossimiSportelli(2);
    pagina(`${testata("Aiuto e contatti", "Comitato Lavagnola & limitrofi", "#profilo")}
      ${righe([{ h: MAPPA_SPORTELLO, i: "cal", t: "Sportello del Comitato", s: sp.length ? sp.map(x => fmtG(x.d, { weekday: "short", day: "numeric", month: "short" })).join(" · ") + " · ore 17–18" : "Secondo e ultimo martedì, ore 17–18" },
        { h: "mailto:" + EMAIL, i: "mail", t: "Scrivi al Comitato", s: EMAIL }, { h: "tel:112", i: "tel", bg: "#FEF2F2", col: "#C0262D", t: "Emergenze: 112", s: "Pericolo per persone o cose" }])}`, "", true);
    return;
  }
  if (sub === "installa") { pagina(`${testata("Installa l'app", "Aggiungi l'icona alla schermata Home", "#profilo")}${boxInstalla() || nota("L'app è già installata su questo telefono.")}`, "", true); legaInstalla(app); return; }
  if (sub === "notifiche") { pagina(`${testata("Notifiche", "Allerta, avvisi e consultazioni", "#profilo")}${nota("<b>Prototipo.</b> Le notifiche sul telefono arriveranno nella versione definitiva. Per ora il pallino sulla voce Avvisi del menu segnala gli avvisi nuovi.")}`, "", true); return; }
  pagina(`${testata("Profilo", (p.ricorda && p.nome ? p.nome + " · " : "") + "solo su questo telefono", "#home")}
    ${righe([{ h: "#profilo/dati", i: "user", t: "I miei dati", s: "Nome, e-mail e telefono per compilare i moduli" }, { h: "#profilo/notifiche", i: "bell", t: "Notifiche", s: "Allerta, avvisi e consultazioni" }])}
    ${sez("Informazioni")}
    ${righe([{ b: "pr-inf", i: "scudo", t: "Privacy e informativa", s: "Come il Comitato tratta i tuoi dati" }, { h: "#profilo/aiuto", i: "info", t: "Aiuto e contatti", s: "Sportello, e-mail e numeri utili" }, { h: "#profilo/installa", i: "regola", t: "Installa l'app", s: "Aggiungi l'icona alla schermata Home" }])}
    ${nota("Le tessere non sono più qui: hanno una voce propria nel menu («Tessere»). App Cittadino Prototipo " + VERSIONE + ".")}`, "", true);
  $("#pr-inf").onclick = informativaCompleta;
}

/* ================= P1 · Le mie tessere / A2 vuoto ================= */
function scrTessere() {
  const l = tessere();
  if (!l.length) {
    pagina(`${testata("Le mie tessere", "Tessere", "#home")}
      <div class="pvu tr"><span class="rs">${ic("adesione")}</span><b>Non hai ancora una tessera</b><p>La tessera del Comitato vive in questa app e funziona anche senza rete.</p></div>
      <a class="pbt pb" href="#tessera-aggiungi">Scrivi il codice</a>
      ${sez("Dove trovo il codice di attivazione?")}
      ${righe([{ i: "doc", bg: "#F6F7F9", col: "#101623", t: "Sulla ricevuta di adesione", s: "Consegnata allo sportello o arrivata via e-mail", chev: false, b: "x1" }, { i: "volontari", bg: "#F6F7F9", col: "#101623", t: "Volontari dell'Albo", s: "Codice di attivazione nella conferma di iscrizione all'Albo", chev: false, b: "x2" }])}`, "#tessere");
    return;
  }
  const ord = l.map((t, i) => [t, i]).sort((a, b) => (a[0].tipo === "aderente") - (b[0].tipo === "aderente"));   // l'aderente davanti
  pagina(`${testata("Le mie tessere", "Tessere", "#home")}
    <div class="tstack">${ord.map(([t, i]) => `<a href="#tessera/${i}" aria-label="${esc(tt(t).tit)}">${carta(t)}</a>`).join("")}</div>
    ${righe(l.map((t, i) => ({ h: "#tessera/" + i, sw: tt(t).sw, t: tt(t).tit, s: attiva(t) ? (t.stato === "Attiva" ? tt(t).sub : "Cancellazione richiesta") : t.stato })))}
    <a class="pbt po" href="#tessera-aggiungi">Aggiungi una tessera</a>
    ${nota("Le tessere non scadono: valgono finché resti iscritta/o. Funzionano anche senza rete.")}`, "#tessere");
  aggiornaTessere().then(c => { if (c && location.hash === "#tessere") scrTessere(); });
}

/* ================= P2 / P3 · Tessera ================= */
function scrTessera(i) {
  const l = tessere(), t = l[+i]; if (!t) { location.hash = "#tessere"; return; }
  const T = tt(t), vol = t.tipo === "volontario", ok = attiva(t);
  const stato = t.stato === "Attiva" ? pill("Attiva", "v") : t.stato === "Cancellazione richiesta" ? pill("Cancellazione richiesta", "a") : pill(t.stato, "r");
  pagina(`${testata(T.tit, "Comitato Lavagnola & limitrofi", "#tessere")}
    ${carta(t)}
    ${ok ? `<div class="pzq"><p>${vol ? "Mostra questo codice al referente dell'attività" : "Mostra questo codice allo sportello, in assemblea e al ritiro delle schede"}</p>
      <div class="pzq-c">${t.qr ? QR.svg(t.qr, 4) : ""}</div><b>${esc(t.codice)}</b><a class="pbt ps" href="#tessera-qr/${i}">Schermo intero</a></div>`
      : `<div class="prev"><b>Tessera ${esc(String(t.stato).toLowerCase())}</b><p>${t.stato === "Revocata" ? "Il Direttivo ha revocato la tessera. Il QR non è più valido." : "La tessera non è più valida e il QR non funziona più."}</p><small>Se pensi sia un errore, scrivi al Comitato.</small></div>`}
    ${sez("Dati della tessera")}
    ${dati([["Intestataria/o", t.nome], ["Tipo", vol ? "Albo dei Volontari" : "Aderente al Comitato"], ["Zona", t.zona], [vol ? "Nell'Albo dal" : "Aderente dal", dIt(t.dal)], ["Stato", stato, true], ["Validità", ok ? (vol ? "Finché resti nell'Albo" : "Finché resti iscritta/o") : "Tessera non più valida"]])}
    ${t.stato === "Cancellazione richiesta" ? nota("Hai chiesto la cancellazione: il Segretario la registra e ti scrive. Fino ad allora la tessera resta valida.", "am") : nota(vol ? "Non dà diritto di voto. I minorenni partecipano alle attività con un adulto di riferimento." : "Con questa tessera partecipi e voti in assemblea e nelle consultazioni degli aderenti.")}
    ${sez("Azioni")}
    ${t.stato === "Attiva" ? righe([vol ? { h: "#modulo/albo", i: "volontari", bg: "#F6F7F9", col: "#101623", t: "Cambia le mie disponibilità", s: "Ambiti, giorni e zona" } : null,
        { h: "#lascia/" + i, i: "close", bg: "#FEF2F2", col: "#C0262D", rosso: true, t: vol ? "Cancella l'iscrizione all'Albo" : "Cancella la mia adesione", s: vol ? "In ogni momento, con effetto immediato" : "Recesso dal Comitato, in ogni momento" }].filter(Boolean))
      : righe([{ b: "t-tog", i: "close", bg: "#F6F7F9", col: "#101623", t: "Togli la tessera da questo telefono", s: "Resta nell'archivio del Comitato" }])}`, "#tessere", true);
  const tg = $("#t-tog"); if (tg) tg.onclick = () => { salvaTessere(l.filter((_, j) => j !== +i)); location.hash = "#tessere"; };
  if (navigator.onLine) pubblica("tessera_stato", { codice: t.codice }).then(r => { if (r.tessera.stato !== t.stato) { Object.assign(t, r.tessera); salvaTessere(l); if (location.hash === "#tessera/" + i) scrTessera(i); } }).catch(() => { });
}
/* P4 / P5 · QR a schermo intero */
function scrTesseraQr(i) {
  const t = tessere()[+i]; if (!t || !attiva(t)) { location.hash = "#tessere"; return; }
  app.innerHTML = `<main class="scr pqf"><div class="pc"><a class="pqf-x" href="#tessera/${i}">Chiudi</a>${cartaQr(t)}<p class="pqf-l">${ic("info")} Luminosità al massimo finché resti qui</p></div></main>`;
  window.scrollTo(0, 0);
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(() => { }); } catch (e) { }
}

/* ================= A3–A7 · Attiva la tessera ================= */
let ATT = null;   // { codice, tessera, errore }
function scrTesseraAggiungi() {
  pagina(`${testata("Attiva la tessera", "Passo 1 di 3 · codice", tessere().length ? "#tessere" : "#tessere")}
    <label class="pcl">Codice di attivazione<input class="pcode" id="att" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="14" value="${esc(ATT && ATT.codice || "")}"></label>
    <p class="perr" id="att-e" ${ATT && ATT.errore ? "" : "hidden"}>${esc(ATT && ATT.errore || "")}</p>
    <p class="phint">Lo trovi sulla ricevuta: 12 lettere e numeri. Non è il codice della tessera (LAV-… o VOL-…), che invece si mostra a schermo.</p>
    <button type="button" class="pbt pb" id="att-ok" disabled>Continua</button>
    ${ATT && ATT.errore ? `<a class="pbt ps" href="#profilo/aiuto">Chiedi aiuto allo sportello</a>${nota("Dopo troppi tentativi sbagliati l'attivazione si blocca per qualche minuto.", "am")}` : ""}`, false);
  const inp = $("#att"), b = $("#att-ok");
  const fmt = () => { const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12); inp.value = v.replace(/(.{4})(?=.)/g, "$1-"); b.disabled = v.length !== 12; inp.classList.toggle("ko", !!(ATT && ATT.errore)); };
  inp.oninput = () => { if (ATT) ATT.errore = ""; $("#att-e").hidden = true; inp.classList.remove("ko"); fmt(); };
  fmt(); inp.focus();
  b.onclick = () => { ATT = { codice: inp.value, tessera: null, errore: "" }; scrControllo(); };
}
async function scrControllo() {
  const step = (s, t) => `<div class="pst ${s}"><i>${s === "ok" ? "✓" : s === "on" ? "…" : ""}</i><span>${esc(t)}</span></div>`;
  const disegna = (a, b) => pagina(`${testata("Attiva la tessera", "Passo 2 di 3 · controllo", "#tessera-aggiungi")}
    <div class="pchk"><span class="spin2"></span><h1>Sto controllando il codice…</h1><p>Ci vogliono pochi secondi.</p></div>
    <div class="pstl">${step(a, "Codice di attivazione valido")}${step(b, "Confronto con i tuoi dati salvati")}${step("", "Salvataggio della tessera sul telefono")}</div>
    ${nota("Il codice di attivazione viene controllato dall'archivio del Comitato: i dati del tuo profilo restano su questo telefono.")}`, false);
  disegna("on", "");
  try {
    const r = await pubblica("tessera_attiva", { attivazione: ATT.codice.replace(/-/g, "") });
    ATT.tessera = r.tessera; disegna("ok", "on");
    setTimeout(scrConfermaDati, 900);
  } catch (e) { ATT.errore = e.message; location.hash === "#tessera-aggiungi" ? scrTesseraAggiungi() : (location.hash = "#tessera-aggiungi"); }
}
function scrConfermaDati() {
  const t = ATT && ATT.tessera; if (!t) { location.hash = "#tessera-aggiungi"; return; }
  const p = profilo(), norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const coincide = p.nome && norm(p.nome) === norm(t.nome);
  pagina(`${testata("Attiva la tessera", "Passo 3 di 3 · conferma", "#tessera-aggiungi")}
    <label class="pcl">Tessera trovata<span class="pcode si">${esc(t.codice)}</span></label>
    ${sez("Controllo con i tuoi dati")}
    ${righe([{ i: "user", t: "Nome e cognome", s: t.nome, chev: false, b: "c1", pill: coincide ? pill("coincide", "v") : pill(p.nome ? "diverso" : "da controllare", "a") },
      { i: "loc", t: "Zona", s: t.zona || "—", chev: false, b: "c2", pill: pill("dalla tessera", "g") },
      { i: "tessera", t: tt(t).tit, s: (t.tipo === "volontario" ? "Nell'Albo dal " : "Aderente dal ") + dIt(t.dal), chev: false, b: "c3" }])}
    ${nota("La tessera è collegata solo a questo telefono. I tuoi dati restano qui: al Comitato non arrivano.", "vd")}
    <button type="button" class="pbt pb" id="c-si">Salva la tessera</button>
    <button type="button" class="pbt ps" id="c-no">Non sono io / annulla</button>`, false);
  $("#c-si").onclick = () => { const l = tessere().filter(x => x.codice !== t.codice); l.push(t); salvaTessere(l); scrPronta(l.length - 1); };
  $("#c-no").onclick = () => { const o = modale(`<h2>Non è la tua tessera?</h2><p class="sub">La tessera non viene salvata su questo telefono. Il codice di attivazione però è già stato usato: avvisa il Comitato, che ti darà un nuovo codice.</p><a class="pbt pb" href="mailto:${EMAIL}?subject=Tessera%20${encodeURIComponent(t.codice)}">Scrivi al Comitato</a><button type="button" class="pbt ps" id="nn">Chiudi</button>`);
    o.querySelector("#nn").onclick = () => { chiudiModale(); ATT = null; location.hash = "#tessere"; }; };
}
function scrPronta(i) {
  const t = tessere()[i]; ATT = null;
  pagina(`${pFatto("La tua tessera è pronta", "La trovi nella voce Tessere del menu.")}${carta(t)}<a class="pbt pb" href="#tessera/${i}">Vedi la tessera</a>`, "#tessere");
}

/* ================= E2–E4 / F2–F3 · Cancellazione ================= */
function scrLascia(i) {
  const t = tessere()[+i]; if (!t || t.stato !== "Attiva") { location.hash = "#tessere"; return; }
  const vol = t.tipo === "volontario";
  const voci = vol ? [["x", "Non ricevi più gli inviti alle attività di volontariato"], ["x", "La tessera " + t.codice + " viene disattivata subito"], ["v", "La tessera aderente, se ce l'hai, resta attiva"], ["v", "Puoi chiedere l'attestato delle attività svolte"], ["v", "Puoi iscriverti di nuovo quando vuoi"]]
    : [["x", "Non voti più in assemblea e nelle consultazioni degli aderenti"], ["x", "Esci dall'elenco degli aderenti: la tessera " + t.codice + " viene disattivata"], ["v", "La tessera volontario, se ce l'hai, resta attiva"], ["v", "Le segnalazioni e le proposte che hai inviato restano"], ["v", "Puoi aderire di nuovo quando vuoi"]];
  const MOT = ["Cambio zona", "Poco tempo", "Non mi interessa più", "Altro"];
  pagina(`${testata(vol ? "Lasciare l'Albo" : "Lasciare il Comitato", vol ? "Albo dei Volontari" : "Cancellazione dell'adesione", "#tessera/" + i)}
    <div class="plh"><span>${ic(vol ? "volontari" : "adesione")}</span><h1>${vol ? "Vuoi cancellarti dall'Albo?" : "Vuoi cancellare la tua adesione?"}</h1><p>Puoi farlo in ogni momento. Ecco cosa cambia:</p></div>
    <div class="pcs">${voci.map(([k, v]) => `<div><i class="${k}">${k === "x" ? "✕" : "✓"}</i><span>${esc(v)}</span></div>`).join("")}</div>
    <div><p class="pcl" style="margin:0 0 8px">Vuoi dirci perché? (facoltativo)</p><div class="pch">${MOT.map(m => `<button type="button" aria-pressed="false">${m}</button>`).join("")}</div></div>
    <label class="pck"><input type="checkbox" id="lt"><i>✓</i><span>Ho letto cosa succede e voglio ${vol ? "lasciare l'Albo" : "lasciare il Comitato"}</span></label>
    <button type="button" class="pbt pd" id="l-ok" disabled>${vol ? "Cancella l'iscrizione all'Albo" : "Continua"}</button>
    <a class="pbt ps" href="#tessera/${i}">${vol ? "Annulla" : "Annulla, resto aderente"}</a>`, false);
  let mot = "";
  $$(".pch button").forEach(b => b.onclick = () => { const on = b.getAttribute("aria-pressed") !== "true"; $$(".pch button").forEach(x => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", on ? "true" : "false"); mot = on ? b.textContent : ""; });
  $("#lt").onchange = () => { $("#l-ok").disabled = !$("#lt").checked; };
  const invia = async (btn) => {
    btn.disabled = true; btn.textContent = "Invio in corso…";
    try { const r = await pubblica("tessera_cancella", { codice: t.codice, motivo: mot }); const l = tessere(); Object.assign(l[+i], r.tessera); salvaTessere(l); ls.set("ultimaRicevuta", { i: +i, ric: r.ricevuta, t: pOra() }); chiudiModale(); location.hash = "#lasciato/" + i; }
    catch (e) { chiudiModale(); toast(e.rete ? "Senza rete: la richiesta non è partita. Riprova quando sei connessa/o." : e.message); const b = $("#l-ok"); if (b) { b.disabled = false; b.textContent = vol ? "Cancella l'iscrizione all'Albo" : "Continua"; } }
  };
  $("#l-ok").onclick = () => {
    if (vol) { invia($("#l-ok")); return; }
    const o = modale(`<div class="pfg"><i class="pfg-m"></i><h2>Confermi la cancellazione?</h2>${ricevuta([["Adesione", "Comitato Lavagnola & limitrofi"], ["Tessera", t.codice], ["Aderente dal", dIt(t.dal)]])}
      <p>La richiesta arriva al Segretario, che ti toglie dall'elenco degli aderenti e ne informa il Comune.</p>
      <button type="button" class="pbt pd" id="e-si">Sì, cancella la mia adesione</button><button type="button" class="pbt ps" id="e-no">Annulla</button></div>`);
    o.classList.add("pfoglio"); o.querySelector("#e-no").onclick = chiudiModale; o.querySelector("#e-si").onclick = (e) => invia(e.target);
  };
}
function scrLasciato(i) {
  const t = tessere()[+i], r = ls.get("ultimaRicevuta", {}) || {}; if (!t) { location.hash = "#tessere"; return; }
  if (t.tipo === "volontario")
    pagina(`${pFatto("Non sei più nell'Albo dei Volontari", "Grazie per l'aiuto che hai dato al quartiere.", true)}
      ${ricevuta([["Cancellata il", r.t || pOra()], ["Ricevuta", r.ric || "—"], ["Tessera", t.codice + " · disattivata"]])}
      <a class="pbt po" href="mailto:${EMAIL}?subject=Attestato%20attivit%C3%A0%20volontario%20${encodeURIComponent(t.codice)}">Chiedi l'attestato delle attività</a>
      <a class="pbt pb" href="#tessere">Vai alle mie tessere</a>`, "#tessere");
  else
    pagina(`${pFatto("Richiesta di cancellazione inviata", "Ti arriverà una conferma via e-mail quando il Segretario l'avrà registrata.", true)}
      ${ricevuta([["Numero", r.ric || "—"], ["Inviata il", r.t || pOra()], ["Tessera", t.codice], ["Stato", "In registrazione"]])}
      ${nota("Hai cambiato idea? Puoi aderire di nuovo in ogni momento con la dichiarazione di adesione.")}
      <a class="pbt pb" href="#tessere">Vai alle mie tessere</a>`, "#tessere");
}

/* ================= H2 · Partecipa  e  V1–V6 · consultazioni (DIMOSTRATIVE) ================= */
const CONS = [
  { id: "C1", breve: "Area cani nei giardini del Santuario: sei favorevole?", tit: "Vuoi che il Comitato chieda al Comune un'area cani recintata nei giardini del Santuario?", corto: "Area cani al Santuario", fino: "20/12", chiude: "Chiude il 20 dicembre, ore 20", aperta: true,
    desc: "Proposta emersa nell'assemblea di novembre. Una scheda per aderente.", opz: ["Sì", "No", "Scheda bianca"] },
  { id: "C2", tit: "Orari dello sportello del sabato", fino: "12/12", aperta: false, voti: 168, perc: 38, ris: [["Sì", 104], ["No", 52], ["Scheda bianca", 12]], chiusa: "Chiusa il 12 dicembre 2026, ore 20" },
];
const votati = () => ls.get("votati", {}) || {};
const demo = () => nota("<b>Dimostrazione.</b> Le consultazioni del prototipo sono di esempio: il voto resta su questo telefono e non viene inviato al Comitato.", "vi");
function scrPartecipa() {
  const ade = tesAderente(), vol = tessere().find(t => t.tipo === "volontario" && attiva(t)), c = CONS.find(x => x.aperta);
  const ia = ade ? tessere().indexOf(ade) : -1, iv = vol ? tessere().indexOf(vol) : -1;
  pagina(`${titolo("Partecipa", "Consultazioni, adesione al Comitato e volontariato")}
    ${sez("Consultazioni")}
    ${righe([{ h: "#consultazioni", i: "urna", t: c ? c.corto : "Nessuna consultazione aperta", s: c ? (votati()[c.id] ? "Hai votato · risultati dal " + c.fino : "Aperta · si vota fino al " + c.fino) : "" },
      { h: "#consultazioni", i: "list", bg: "#F2F2F7", col: "#101623", t: "Consultazioni concluse", s: CONS.filter(x => !x.aperta).length + " risultati pubblicati" }])}
    ${nota("Per votare serve la tessera aderente attiva. Il voto è segreto: il Comitato sa chi ha ritirato la scheda, non cosa ha votato.")}
    ${sez("Fai parte del Comitato")}
    ${righe([ade ? { h: "#tessera/" + ia, i: "adesione", t: "Sei aderente", s: "Tessera " + ade.codice + " · dal " + dIt(ade.dal) } : { h: "#modulo/adesione", i: "adesione", t: "Aderisci al Comitato", s: "Dichiarazione di adesione: poi ricevi la tessera" },
      vol ? { h: "#tessera/" + iv, i: "volontari", t: "Sei nell'Albo dei Volontari", s: "Tessera " + vol.codice } : { h: "#modulo/albo", i: "volontari", t: "Albo dei Volontari", s: "Dai una mano al quartiere: verde, pulizia, eventi" },
      { h: "#avvisi", i: "cal", t: "Assemblee e incontri", s: "Date e luoghi negli avvisi del Comitato" }])}`, "#partecipa", true);
}
function passi(n) { return `<div class="pps">${["1. Ritira", "2. Vota", "3. Conferma"].map((t, k) => `<div class="${k < n ? "on" : ""}"><i></i><span>${t}</span></div>`).join("")}</div>`; }
function scrConsultazioni() {
  const ade = tesAderente(), v = votati();
  pagina(`<div class="pzh"><small class="pki">SOLO PER GLI ADERENTI</small><h1>Consultazioni</h1></div>
    ${ade ? `<div class="pts"><i></i><span>Tessera aderente ${esc(ade.codice)} attiva</span></div>` : `<div class="pts no"><i></i><span>Nessuna tessera aderente su questo telefono</span></div>`}
    ${demo()}
    ${sez("In corso")}
    ${CONS.filter(c => c.aperta).map(c => `<div class="pcc"><div class="pcc-p">${v[c.id] ? pill("Hai già votato", "vi") : pill("Aperta", "v")}${pill(c.chiude, "g")}</div><b>${esc(c.tit)}</b><p>${esc(c.desc)}</p>
      ${v[c.id] ? `<a class="pbt po" href="#voto-ok/${c.id}">Vedi la ricevuta</a>` : ade ? `<a class="pbt pb" href="#consultazione/${c.id}">Ritira la scheda</a>` : `<a class="pbt ps" href="#tessere">Aggiungi la tessera aderente</a>`}</div>`).join("")}
    ${sez("Concluse")}
    ${righe(CONS.filter(c => !c.aperta).map(c => ({ h: "#risultati/" + c.id, i: "check", bg: "#F6F7F9", col: "#101623", t: c.tit, s: "Chiusa il " + c.fino + " · " + c.voti + " voti", pill: `<span class="prl">Risultati</span>` })))}`, "#partecipa");
}
function scrConsultazione(id) {
  const c = CONS.find(x => x.id === id); if (!c || !c.aperta) { location.hash = "#consultazioni"; return; }
  if (votati()[id]) { location.hash = "#voto-ok/" + id; return; }
  const ade = tesAderente();
  pagina(`${testata("Consultazione", c.chiude, "#consultazioni")}${passi(1)}
    <div class="pqs"><small>QUESITO</small><b>${esc(c.tit)}</b></div>
    ${sez("Come funziona il voto segreto")}
    ${righe([{ i: "adesione", bg: "#FDF0EF", col: "#8B1E1E", t: "1 · Ritiri la scheda", s: "Mostri la tessera: il Comitato segna che hai ritirato la scheda, una sola volta.", chev: false, b: "s1" },
      { i: "lucchetto", bg: "#F5F3FF", col: "#6D28D9", t: "2 · Ricevi un gettone anonimo", s: "Il Comitato lo convalida senza poterlo leggere.", chev: false, b: "s2" },
      { i: "invia", bg: "#ECFDF3", col: "#0F6B3A", t: "3 · Voti con il gettone", s: "Il voto arriva nell'urna senza nome. Nessuno può collegarlo a te.", chev: false, b: "s3" }])}
    ${demo()}
    ${ade ? `<a class="pbt pb" href="#scheda/${id}">Ritira la scheda con la tessera</a>` : `<a class="pbt ps" href="#tessere">Serve la tessera aderente</a>`}
    <p class="phint" style="text-align:center">Non usi l'app? Puoi votare allo sportello con la tessera.</p>`, "#partecipa");
}
function scrScheda(id) {
  const c = CONS.find(x => x.id === id); if (!c || !c.aperta || !tesAderente()) { location.hash = "#consultazioni"; return; }
  if (votati()[id]) { location.hash = "#voto-ok/" + id; return; }
  pagina(`${testata("Scheda di voto", "Scheda anonima · gettone convalidato", "#consultazione/" + id)}${passi(2)}
    <div class="psh"><div class="psh-h"><small>SCHEDA N. ••••</small>${pill("Anonima", "vi")}</div><b>${esc(c.tit)}</b>
      ${c.opz.map(o => `<button type="button" class="pop" aria-pressed="false" data-v="${esc(o)}"><i></i><span>${esc(o)}</span></button>`).join("")}</div>
    ${nota("Prima di confermare puoi cambiare scelta. Dopo la conferma il voto non si può più modificare.", "am")}
    <button type="button" class="pbt pb" id="v-ok" disabled>Conferma il voto</button>`, "#partecipa");
  let scelta = "";
  $$(".pop").forEach(b => b.onclick = () => { scelta = b.dataset.v; $$(".pop").forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false")); $("#v-ok").disabled = false; });
  $("#v-ok").onclick = () => {
    const o = modale(`<div class="pfg"><i class="pfg-m"></i><h2>Conferma il tuo voto</h2><span class="pfid">${ic("lucchetto")}</span><p style="text-align:center">Nella versione definitiva qui si usa lo sblocco del telefono (Face ID, impronta o PIN).</p>
      <div class="pchoice"><span>La tua scelta</span><b>${esc(scelta)}</b></div>
      <button type="button" class="pbt pb" id="vs">Conferma</button><button type="button" class="pbt ps" id="vn">Annulla</button></div>`);
    o.classList.add("pfoglio"); o.querySelector("#vn").onclick = chiudiModale;
    o.querySelector("#vs").onclick = () => { const a = new Uint8Array(4); crypto.getRandomValues(a); const cod = Array.from(a, b => b.toString(16).padStart(2, "0")).join("").toUpperCase().replace(/(.{4})/, "$1-");
      const v = votati(); v[id] = { t: pOra(), cod }; ls.set("votati", v); chiudiModale(); location.hash = "#voto-ok/" + id; };
  };
}
function scrVotoOk(id) {
  const c = CONS.find(x => x.id === id), v = votati()[id]; if (!c || !v) { location.hash = "#consultazioni"; return; }
  pagina(`${passi(3)}${pFatto("Voto consegnato", "Grazie per aver partecipato.")}
    ${ricevuta([["Consultazione", c.corto], ["Confermato il", v.t.split(" · ")[0]], ["Codice ricevuta", v.cod], ["Risultati", "dal " + c.fino + " ore 20:00"]])}
    ${nota("Il voto entra nell'urna mescolato agli altri e senza orario. Con il codice ricevuta controlli che sia stato contato: non dice cosa hai votato.", "vd")}
    ${demo()}
    <a class="pbt po" href="#consultazioni">Torna alle consultazioni</a>`, "#partecipa");
}
function scrRisultati(id) {
  const c = CONS.find(x => x.id === id); if (!c || c.aperta) { location.hash = "#consultazioni"; return; }
  const tot = c.ris.reduce((a, r) => a + r[1], 0);
  pagina(`${testata("Risultati", c.chiusa, "#consultazioni")}<div class="pqs"><b>${esc(c.tit)}</b></div>
    <div class="pnum"><div><b>${c.voti}</b><small>voti validi</small></div><div><b>${c.perc}%</b><small>degli aderenti</small></div><div><b>0</b><small>contestazioni</small></div></div>
    <div class="pbar">${c.ris.map(([k, n], j) => { const pc = Math.round(n * 100 / tot); return `<div><p><span>${esc(k)}</span><b>${pc}% · ${n}</b></p><i><em style="width:${pc}%;background:${["#6D28D9", "#9CA3AF", "#E5E7EB"][j]}"></em></i></div>`; }).join("")}</div>
    ${nota("Schede ritirate " + c.voti + " = voti nell'urna " + c.voti + ". Il conteggio torna.", "vd")}
    <p class="phint">Esito consultivo: il Direttivo lo usa come indicazione degli aderenti.</p>${demo()}`, "#partecipa");
}

/* la barra in fondo delle schermate dell'App Cittadino (moduli, allerta…) diventa quella nuova */
const navMap = { "#inviate": "#richieste", "#allerta": "#avvisi", "#profilo": "", "#home": "#home" };
function protoNavFix() {
  const n = $(".nav:not(.pn)"); if (!n) return;
  const on = n.querySelector("a.on"), h = on ? on.getAttribute("href") : "";
  const w = document.createElement("div"); w.innerHTML = protoNav(h in navMap ? navMap[h] : h); n.replaceWith(w.firstElementChild);
}
new MutationObserver(() => protoNavFix()).observe(app, { childList: true, subtree: true });

function protoRoute(a, b) {
  const R = { home: protoHome, "": protoHome, richieste: protoRichieste, inviate: protoRichieste, partecipa: scrPartecipa, consultazioni: scrConsultazioni,
    consultazione: () => scrConsultazione(b), scheda: () => scrScheda(b), "voto-ok": () => scrVotoOk(b), risultati: () => scrRisultati(b),
    avvisi: protoAvvisi, profilo: () => protoProfilo(b), tessere: scrTessere, "tessera-aggiungi": scrTesseraAggiungi, tessera: () => scrTessera(b),
    "tessera-qr": () => scrTesseraQr(b), lascia: () => scrLascia(b), lasciato: () => scrLasciato(b) };
  if (!R[a]) return false;
  R[a](); return true;
}
/* ================= fine PROTOTIPO ================= */

function route() {
  chiudiModale();
  const h = PORT ? HASH : location.hash.replace(/^#/, "");
  const q = PORT ? null : new URLSearchParams(location.search).get("modulo");
  if (!h && q && FORMS[q]) { location.replace("#modulo/" + q); return; }
  app.classList.toggle("larga", PORT && (!h || h === "home"));
  app.classList.toggle("modpc", PORT && /^modulo\//.test(h || ""));
  if (PORT && (!h || ["home", "inviate", "allerta", "benvenuto"].includes(h))) { scrPortale(); return; }
  if (PORT && h === "profilo") { scrPortale(); informativaCompleta(); return; }
  { const [pa, pb] = (h || "").split("/"); if (h || ls.get("visto") || standalone()) { if (protoRoute(pa || "home", pb)) return; } }
  if (!h) { if (!ls.get("visto") && !standalone()) scrBenvenuto(); else scrHome(); return; }
  const [a, b, c] = h.split("/");
  if (a === "home") scrHome();
  else if (a === "benvenuto") scrBenvenuto();
  else if (a === "modulo") scrModulo(b, c != null ? +c : null);
  else if (a === "ok") scrOk();
  else if (a === "inviate") scrInviate();
  else if (a === "allerta") scrAllerta();
  else if (a === "avvisi") scrAvvisi();
  else if (a === "profilo") scrProfilo();
  else scrHome();
}
if (PORT) {
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute("href"); if (h === "#" || a.classList.contains("inf-link")) return; e.preventDefault(); if (h === "#profilo") { informativaCompleta(); return; } go(h); });
  document.body.classList.add("port");
  const avvio = (m) => { HASH = m && FORMS[m] ? "modulo/" + m : ""; route(); };
  try { if (window.google && google.script && google.script.url) google.script.url.getLocation(l => avvio((l.parameter || {}).modulo)); else avvio(new URLSearchParams(location.search).get("modulo")); } catch (e) { avvio(""); }
} else { window.addEventListener("hashchange", route); route(); }
caricaStato();
if (!PORT && "serviceWorker" in navigator && location.protocol === "https:") window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { }));
}
