"use strict";
/* Générateur de bulletins scolaires - trimestres (T1, T2, T3) et bulletin annuel (A) */
const KEY = "bulletins_v2";
const TR = ["T1", "T2", "T3"];
const TN = { T1: "1er Trimestre", T2: "2e Trimestre", T3: "3e Trimestre", A: "Bulletin annuel" };
const TABS = [["p", "Paramètres"], ["m", "Matières"], ["e", "Élèves"], ["n", "Notes"], ["b", "Bulletins"], ["x", "BAC"]];
const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => { if (v === "" || v == null) return null; const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
const f2 = n => n == null ? "" : (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
const rk = r => r == null ? "" : (r === 1 ? "1er" : r + "e");
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const mention = m => m == null ? "" : m >= 16 ? "Très Bien" : m >= 14 ? "Bien" : m >= 12 ? "Assez Bien" : m >= 10 ? "Passable" : m >= 8 ? "Insuffisant" : "Faible";
const appr = m => m == null ? "" : m >= 16 ? "Excellent" : m >= 14 ? "Très bien" : m >= 12 ? "Bien" : m >= 10 ? "Passable" : m >= 8 ? "Insuffisant" : "Faible";

/* ---------- Données ---------- */
function def() {
  return {
    s: { ministere: "MINISTÈRE DE L’ÉDUCATION NATIONALE", ecole: "Nom de l’école", annee: "2026-2027", classe: "", ville: "Bamako", titre: "Le Directeur", nom: "", pied: "Adresse / Tél. de l’école" },
    logo: null,
    subj: [["Mathématiques", 4], ["Français", 4], ["Anglais", 2], ["Histoire-Géographie", 2], ["SVT", 2], ["Physique-Chimie", 2], ["EPS", 1], ["ECM", 1]].map(([n, c]) => ({ id: uid(), n, c })),
    el: [], notes: { T1: {}, T2: {}, T3: {} }, obs: { T1: {}, T2: {}, T3: {}, A: {} }, bac: { grades: {}, coeffs: {} }
  };
}
function fix(x) { // accepte aussi les anciennes sauvegardes (sans trimestres)
  if (!x || !x.s || !x.subj || !x.el) return null;
  if (!x.notes || !("T1" in x.notes)) x.notes = { T1: x.notes || {} };
  if (!x.obs || !("T1" in x.obs)) x.obs = { T1: x.obs || {} };
  TR.forEach(t => x.notes[t] = x.notes[t] || {});
  TR.concat("A").forEach(t => x.obs[t] = x.obs[t] || {});
  x.logo = x.logo || null;
  x.bac = x.bac || { grades: {}, coeffs: {} };
  x.bac.grades = x.bac.grades || {};
  x.bac.coeffs = x.bac.coeffs || {};
  x.subj.forEach(s => { if (x.bac.coeffs[s.id] == null) x.bac.coeffs[s.id] = s.c; });
  return x;
}
let D = null;
try { D = fix(JSON.parse(localStorage.getItem(KEY) || localStorage.getItem("bul1"))); } catch (e) {}
D = D || def();
function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { alert("Mémoire du navigateur pleine : télécharge une sauvegarde."); } }

/* ---------- Calculs ---------- */
function finish(per) {
  const st = {}, mgs = [];
  D.subj.forEach(s => {
    const vals = [];
    D.el.forEach(e => { const m = per[e.id].rows[s.id].moy; if (m != null) vals.push(m); });
    D.el.forEach(e => {
      const r = per[e.id].rows[s.id], p = per[e.id];
      r.pts = r.moy != null ? r.moy * s.c : null;
      r.rang = r.moy != null ? 1 + vals.filter(v => v > r.moy).length : null;
      if (r.moy != null) { p.tot += r.pts; p.ct += s.c; }
    });
    st[s.id] = vals.length ? { avg: mean(vals), n: vals.length } : {};
  });
  D.el.forEach(e => { const p = per[e.id]; p.mg = p.ct > 0 ? p.tot / p.ct : null; if (p.mg != null) mgs.push(p.mg); });
  D.el.forEach(e => { const p = per[e.id]; p.rang = p.mg != null ? 1 + mgs.filter(v => v > p.mg).length : null; });
  return { per, st, cls: mgs.length ? { avg: mean(mgs), max: Math.max(...mgs), min: Math.min(...mgs) } : {} };
}
function calcT(t) {
  const per = {};
  D.el.forEach(e => {
    per[e.id] = { rows: {}, tot: 0, ct: 0 };
    D.subj.forEach(s => {
      const n = (D.notes[t][s.id] || {})[e.id] || [], cl = num(n[0]), co = num(n[1]);
      per[e.id].rows[s.id] = { cl, co, moy: cl != null && co != null ? (cl + co) / 3 : null };
    });
  });
  return finish(per);
}
function calcA() {
  const Cs = TR.map(calcT), per = {};
  D.el.forEach(e => {
    per[e.id] = { rows: {}, tot: 0, ct: 0 };
    D.subj.forEach(s => {
      const m = Cs.map(c => c.per[e.id].rows[s.id].moy), ok = m.filter(x => x != null);
      per[e.id].rows[s.id] = { m, moy: ok.length ? mean(ok) : null };
    });
  });
  const R = finish(per);
  D.el.forEach(e => { per[e.id].mgT = Cs.map(c => c.per[e.id].mg); per[e.id].rangT = Cs.map(c => c.per[e.id].rang); });
  return R;
}
const calc = P => P === "A" ? calcA() : calcT(P);

/* Contenu du tableau (aperçu et PDF) */
function table(e, C, P) {
  const p = C.per[e.id], N = D.el.length;
  const rg = (r, s) => r.rang ? rk(r.rang) + "/" + C.st[s.id].n : "";
  if (P === "A") {
    const rn = i => p.rangT[i] ? rk(p.rangT[i]) + "/" + N : "";
    return {
      head: ["Matière", "Coef", "Moy T1", "Moy T2", "Moy T3", "Moy annuelle", "Moy × Coef", "Rang", "Moy. classe", "Appréciation"],
      body: D.subj.map(s => { const r = p.rows[s.id]; return [s.n, s.c, ...r.m.map(f2), f2(r.moy), f2(r.pts), rg(r, s), f2(C.st[s.id].avg), appr(r.moy)]; }),
      foot: [["TOTAL", p.ct, "", "", "", "", f2(p.tot), "", "", ""],
        ["MOYENNE GÉNÉRALE", "", ...p.mgT.map(f2), f2(p.mg), "", "", "", ""],
        ["RANG", "", rn(0), rn(1), rn(2), p.rang ? rk(p.rang) + "/" + N : "", "", "", "", ""]]
    };
  }
  return {
    head: ["Matière", "Coef", "Note classe /20", "Compo /40", "Moy /20", "Moy × Coef", "Rang", "Moy. classe", "Appréciation"],
    body: D.subj.map(s => { const r = p.rows[s.id]; return [s.n, s.c, f2(r.cl), f2(r.co), f2(r.moy), f2(r.pts), rg(r, s), f2(C.st[s.id].avg), appr(r.moy)]; }),
    foot: [["TOTAL", p.ct, "", "", "", f2(p.tot), "", "", ""]]
  };
}
function summary(e, C) {
  const p = C.per[e.id];
  return [["Moyenne générale : ", p.mg == null ? "" : f2(p.mg) + " / 20"], ["Rang : ", p.rang ? rk(p.rang) + " / " + D.el.length : ""], ["Mention : ", mention(p.mg)]];
}
const clsLine = C => "Moyenne de la classe : " + f2(C.cls.avg) + "   |   Plus forte : " + f2(C.cls.max) + "   |   Plus faible : " + f2(C.cls.min);

/* ---------- Interface ---------- */
let tab = "p", selT = "T1", selS = null, selE = null, selP = "T1";
function draw() {
  $("nav").innerHTML = TABS.map(([k, l]) => `<button class="${k === tab ? "on" : ""}" data-k="${k}">${l}</button>`).join("");
  $("nav").querySelectorAll("button").forEach(b => b.onclick = () => { tab = b.dataset.k; draw(); });
  ({ p: vP, m: vM, e: vE, n: vN, b: vB, x: vBac })[tab]();
}

function vP() {
  const F = [["ministere", "En-tête (ministère, académie…)"], ["ecole", "Nom de l’école"], ["annee", "Année scolaire"], ["classe", "Classe (ex : 9e A)"], ["ville", "Ville (date et signature)"], ["titre", "Titre du signataire"], ["nom", "Nom du signataire"], ["pied", "Texte en bas de page"]];
  $("v").innerHTML = `<h2>Informations du bulletin</h2><div class="g">${F.map(([k, l]) => `<label>${l}<input data-k="${k}" value="${esc(D.s[k])}"></label>`).join("")}</div>
  <hr><h2>Logo de l’école</h2>
  ${D.logo ? `<p><img src="${D.logo.u}" alt="logo" style="max-height:80px"></p>` : `<p class="mu">Aucun logo.</p>`}
  <div class="row"><label>Choisir une image (PNG ou JPG)<input type="file" id="lg" accept="image/*"></label>${D.logo ? `<button class="x" id="lx">Retirer le logo</button>` : ""}</div>
  <hr><h2>Sauvegarde</h2>
  <div class="row"><button id="bk">Télécharger une sauvegarde</button><label>Restaurer une sauvegarde<input type="file" id="rs" accept=".json"></label></div>
  <p class="mu">Les données restent dans ce navigateur. Fais une sauvegarde de temps en temps.</p>`;
  $("v").querySelectorAll("[data-k]").forEach(i => i.oninput = () => { D.s[i.dataset.k] = i.value; save(); });
  $("lg").onchange = ev => { if (ev.target.files[0]) loadLogo(ev.target.files[0]); };
  if ($("lx")) $("lx").onclick = () => { D.logo = null; save(); vP(); };
  $("bk").onclick = () => give("sauvegarde-bulletins.json", new Blob([JSON.stringify(D)], { type: "application/json" }));
  $("rs").onchange = ev => {
    const fl = ev.target.files[0]; if (!fl) return;
    const r = new FileReader();
    r.onload = () => { try { const x = fix(JSON.parse(r.result)); if (!x) throw 0; D = x; save(); alert("Sauvegarde restaurée."); draw(); } catch (_) { alert("Fichier invalide."); } };
    r.readAsText(fl);
  };
}
function loadLogo(file) {
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 400 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      D.logo = { u: c.toDataURL("image/png"), w: c.width, h: c.height }; save(); vP();
    };
    im.src = r.result;
  };
  r.readAsDataURL(file);
}

function vM() {
  $("v").innerHTML = `<h2>Matières et coefficients</h2><div class="sc"><table><tr><th class="l">Matière</th><th>Coef</th><th></th></tr>
  ${D.subj.map(s => `<tr><td class="l"><input data-i="${s.id}" data-f="n" value="${esc(s.n)}" style="text-align:left"></td><td><input data-i="${s.id}" data-f="c" value="${s.c}" inputmode="decimal"></td><td><button class="x" data-d="${s.id}">Supprimer</button></td></tr>`).join("")}</table></div>
  <button id="ad" class="p">Ajouter une matière</button>`;
  $("v").querySelectorAll("input").forEach(i => i.oninput = () => { const s = D.subj.find(x => x.id === i.dataset.i); s[i.dataset.f] = i.dataset.f === "c" ? (num(i.value) || 0) : i.value; save(); });
  $("v").querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    if (!confirm("Supprimer cette matière et toutes ses notes ?")) return;
    D.subj = D.subj.filter(x => x.id !== b.dataset.d); TR.forEach(t => delete D.notes[t][b.dataset.d]); save(); vM();
  });
  $("ad").onclick = () => { D.subj.push({ id: uid(), n: "Nouvelle matière", c: 1 }); save(); vM(); };
}

function vE() {
  $("v").innerHTML = `<h2>Élèves (${D.el.length})</h2>
  <label>Ajouter plusieurs élèves : un par ligne (Nom Prénom ; matricule facultatif après un point-virgule)<textarea id="bulk" rows="4" placeholder="Traoré Aminata;M001&#10;Diarra Moussa"></textarea></label>
  <button id="ab" class="p">Ajouter</button>
  <div class="sc"><table><tr><th>N°</th><th class="l">Nom et prénom</th><th>Matricule</th><th></th></tr>
  ${D.el.map((e, i) => `<tr><td>${i + 1}</td><td class="l"><input data-i="${e.id}" data-f="n" value="${esc(e.n)}" style="text-align:left"></td><td><input data-i="${e.id}" data-f="m" value="${esc(e.m)}"></td><td><button class="x" data-d="${e.id}">Supprimer</button></td></tr>`).join("")}</table></div>`;
  $("ab").onclick = () => {
    $("bulk").value.split("\n").map(l => l.trim()).filter(Boolean).forEach(l => { const [n, m] = l.split(";"); D.el.push({ id: uid(), n: n.trim(), m: (m || "").trim() }); });
    save(); vE();
  };
  $("v").querySelectorAll("table input").forEach(i => i.oninput = () => { D.el.find(x => x.id === i.dataset.i)[i.dataset.f] = i.value; save(); });
  $("v").querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    if (!confirm("Supprimer cet élève ?")) return;
    D.el = D.el.filter(x => x.id !== b.dataset.d); save(); vE();
  });
}

function vN() {
  if (!D.subj.length || !D.el.length) { $("v").innerHTML = "<p>Ajoute d’abord des matières et des élèves.</p>"; return; }
  if (!D.subj.some(s => s.id === selS)) selS = D.subj[0].id;
  const s = D.subj.find(x => x.id === selS), N = D.notes[selT]; N[s.id] = N[s.id] || {};
  $("v").innerHTML = `<h2>Saisie des notes</h2>
  <div class="row"><label>Trimestre<select id="st">${TR.map(t => `<option value="${t}"${t === selT ? " selected" : ""}>${TN[t]}</option>`).join("")}</select></label>
  <label>Matière<select id="ss">${D.subj.map(x => `<option value="${x.id}"${x.id === selS ? " selected" : ""}>${esc(x.n)} (coef ${x.c})</option>`).join("")}</select></label></div>
  <p class="mu">Note de classe sur 20, composition sur 40. Moyenne = (classe + compo) ÷ 3. Laisse vide si l’élève est absent. Entrée = case suivante.</p>
  <div class="sc"><table><tr><th>N°</th><th class="l">Élève</th><th>Classe /20</th><th>Compo /40</th><th>Moyenne /20</th></tr>
  ${D.el.map((e, i) => { const n = N[s.id][e.id] || []; return `<tr data-e="${e.id}"><td>${i + 1}</td><td class="l">${esc(e.n)}</td><td><input value="${esc(n[0] ?? "")}" inputmode="decimal"></td><td><input value="${esc(n[1] ?? "")}" inputmode="decimal"></td><td class="m"></td></tr>`; }).join("")}</table></div>`;
  $("st").onchange = ev => { selT = ev.target.value; vN(); };
  $("ss").onchange = ev => { selS = ev.target.value; vN(); };
  const rows = [...$("v").querySelectorAll("tr[data-e]")];
  const upd = tr => {
    const n = N[s.id][tr.dataset.e] || [], a = num(n[0]), b = num(n[1]), ins = tr.querySelectorAll("input");
    ins[0].classList.toggle("bad", a != null && (a < 0 || a > 20));
    ins[1].classList.toggle("bad", b != null && (b < 0 || b > 40));
    tr.querySelector(".m").textContent = a != null && b != null ? f2((a + b) / 3) : "";
  };
  rows.forEach((tr, ri) => {
    upd(tr);
    tr.querySelectorAll("input").forEach((inp, ci) => {
      inp.oninput = () => { const a = N[s.id][tr.dataset.e] = N[s.id][tr.dataset.e] || ["", ""]; a[ci] = inp.value; save(); upd(tr); };
      inp.onkeydown = ev => {
        if (ev.key !== "Enter") return; ev.preventDefault();
        const nx = ci === 0 ? tr.querySelectorAll("input")[1] : rows[ri + 1] && rows[ri + 1].querySelectorAll("input")[0];
        if (nx) nx.focus();
      };
    });
  });
}

const tr = (r, t) => "<tr>" + r.map((c, i) => `<${t}${i ? "" : ' class="l"'}>${esc(c)}</${t}>`).join("") + "</tr>";
function vB() {
  if (!D.el.length || !D.subj.length) { $("v").innerHTML = "<p>Ajoute d’abord des matières et des élèves.</p>"; return; }
  if (!D.el.some(x => x.id === selE)) selE = D.el[0].id;
  const C = calc(selP), e = D.el.find(x => x.id === selE), b = table(e, C, selP), S = D.s, N = D.el.length, idx = D.el.indexOf(e);
  const title = selP === "A" ? "BULLETIN ANNUEL" : "BULLETIN DE NOTES - " + TN[selP].toUpperCase();
  $("v").innerHTML = `<div class="row"><label>Période<select id="sp">${["T1", "T2", "T3", "A"].map(t => `<option value="${t}"${t === selP ? " selected" : ""}>${TN[t]}</option>`).join("")}</select></label>
  <button id="pv">&laquo;</button><label style="flex:3">Élève<select id="se">${D.el.map(x => `<option value="${x.id}"${x.id === selE ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label><button id="nx">&raquo;</button></div>
  <div class="row"><button class="p" id="e1">Télécharger le PDF de cet élève</button><button id="ea">Télécharger le PDF de toute la classe (1 fichier)</button></div>
  <hr>
  <div class="hd">${D.logo ? `<img src="${D.logo.u}" alt="">` : ""}<div><div class="mu">${esc(S.ministere)}</div><b style="font-size:16px">${esc(S.ecole)}</b><br><b>${esc(title)}</b><br><span class="mu">Année scolaire ${esc(S.annee)}</span></div></div>
  <p><b>Élève :</b> ${esc(e.n)} &nbsp; <b>Matricule :</b> ${esc(e.m)} &nbsp; <b>Classe :</b> ${esc(S.classe)} &nbsp; <b>Effectif :</b> ${N}</p>
  <div class="sc"><table><thead>${tr(b.head, "th")}</thead>${b.body.map(r => tr(r, "td")).join("")}<tfoot>${b.foot.map(r => tr(r, "th")).join("")}</tfoot></table></div>
  <div class="sum">${summary(e, C).map(([l, v]) => `<span>${l}${esc(v)}</span>`).join("")}</div>
  <p class="mu">${clsLine(C)}</p>
  <label>Observation / décision du conseil (facultatif)<textarea id="ob" rows="2">${esc(D.obs[selP][e.id] || "")}</textarea></label>
  <p class="mu">${esc(S.ville)}, le ${new Date().toLocaleDateString("fr-FR")} — ${esc(S.titre)} ${esc(S.nom)}</p>`;
  $("sp").onchange = ev => { selP = ev.target.value; vB(); };
  $("se").onchange = ev => { selE = ev.target.value; vB(); };
  $("pv").onclick = () => { selE = D.el[(idx - 1 + N) % N].id; vB(); };
  $("nx").onclick = () => { selE = D.el[(idx + 1) % N].id; vB(); };
  $("ob").oninput = ev => { D.obs[selP][e.id] = ev.target.value; save(); };
  $("e1").onclick = () => { const d = newDoc(); page(d, e, C, selP); give("Bulletin " + selP + " - " + e.n + ".pdf", d.output("arraybuffer")); };
  $("ea").onclick = () => { const d = newDoc(); D.el.forEach((x, i) => { if (i) d.addPage(); page(d, x, C, selP); }); give("Bulletins " + selP + " - " + (S.classe || "classe") + ".pdf", d.output("arraybuffer")); };
}

function vBac() {
  if (!D.el.length || !D.subj.length) {
    $("v").innerHTML = "<p>Ajoute d’abord des matières et des élèves pour saisir les résultats du BAC.</p>";
    return;
  }
  if (!D.el.some(x => x.id === selE)) selE = D.el[0].id;
  const e = D.el.find(x => x.id === selE);
  D.bac.grades = D.bac.grades || {};
  D.bac.coeffs = D.bac.coeffs || {};
  const rows = D.subj.map(s => {
    const c = D.bac.coeffs[s.id] == null ? s.c : D.bac.coeffs[s.id];
    const n = (D.bac.grades[s.id] || {})[e.id] ?? "";
    return { s, c, n };
  });
  const totalCoef = rows.reduce((a, r) => a + (num(r.c) > 0 ? num(r.c) : 0), 0);
  const totalPoints = rows.reduce((a, r) => a + (num(r.n) != null && num(r.c) > 0 ? num(r.n) * num(r.c) : 0), 0);
  const filled = rows.filter(r => num(r.n) != null && num(r.c) > 0);
  const coefSaisi = filled.reduce((a, r) => a + num(r.c), 0);
  const pointsSaisis = filled.reduce((a, r) => a + num(r.n) * num(r.c), 0);
  const avg = coefSaisi > 0 ? pointsSaisis / coefSaisi : null;
  const annual = calcA().per[e.id]?.mg ?? null;
  const bacMeans = D.el.map(x => {
    let p = 0, c = 0;
    D.subj.forEach(s => {
      const n = num((D.bac.grades[s.id] || {})[x.id]);
      const k = num(D.bac.coeffs[s.id] == null ? s.c : D.bac.coeffs[s.id]);
      if (n != null && k > 0) { p += n * k; c += k; }
    });
    return c > 0 ? p / c : null;
  }).filter(x => x != null);
  const classBac = bacMeans.length ? mean(bacMeans) : null;
  $("v").innerHTML = `<h2>Résultats du Baccalauréat</h2>
    <p class="mu">Ce module est indépendant des notes de classe : une seule note du BAC sur 20 par matière. Les coefficients du BAC sont réglables séparément des coefficients utilisés pour les bulletins scolaires.</p>
    <div class="row"><label>Élève<select id="be">${D.el.map(x => `<option value="${x.id}"${x.id === selE ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label></div>
    <div class="row"><button class="p" id="bacPdf">Télécharger le relevé BAC de cet élève (PDF)</button><button id="bacPdfAll">Télécharger les relevés BAC de la classe (PDF)</button></div>
    <div class="sc"><table><thead><tr><th class="l">Matière</th><th>Note BAC /20</th><th>Coefficient BAC</th><th>Points</th></tr></thead>
    <tbody>${rows.map(r => `<tr data-s="${r.s.id}"><td class="l">${esc(r.s.n)}</td><td><input class="bn" inputmode="decimal" value="${esc(r.n)}" placeholder="—"></td><td><input class="bc" inputmode="decimal" value="${esc(r.c)}"></td><td class="bp">${num(r.n) != null && num(r.c) > 0 ? f2(num(r.n) * num(r.c)) : "—"}</td></tr>`).join("")}</tbody></table></div>
    <div class="sum"><span>Moyenne d'admission au BAC : <strong id="bavg">${avg == null ? "—" : f2(avg) + " / 20"}</strong></span>
    <span>Moyenne annuelle en classe : <strong>${annual == null ? "—" : f2(annual) + " / 20"}</strong></span></div>
    <p class="mu">Moyenne BAC de la classe (élèves ayant au moins une note saisie) : ${classBac == null ? "—" : f2(classBac) + " / 20"} · Coefficients comptabilisés pour cet élève : ${f2(coefSaisi)} · Total des points : ${f2(pointsSaisis)}</p>
    <p class="mu">La moyenne BAC est calculée ainsi : somme(note BAC × coefficient BAC) ÷ somme des coefficients des matières notées.</p>`;
  $("be").onchange = ev => { selE = ev.target.value; vBac(); };
  $("bacPdf").onclick = () => exportBacPdf(false);
  $("bacPdfAll").onclick = () => exportBacPdf(true);
  $("v").querySelectorAll("tr[data-s]").forEach(tr => {
    const sid = tr.dataset.s, note = tr.querySelector(".bn"), coef = tr.querySelector(".bc");
    const update = () => {
      const n = num(note.value), c = num(coef.value);
      note.classList.toggle("bad", n != null && (n < 0 || n > 20));
      coef.classList.toggle("bad", c != null && c < 0);
      D.bac.grades[sid] = D.bac.grades[sid] || {};
      D.bac.grades[sid][e.id] = note.value;
      D.bac.coeffs[sid] = c == null ? 0 : c;
      save();
      tr.querySelector(".bp").textContent = n != null && c > 0 ? f2(n * c) : "—";
      const valid = D.subj.map(x => ({ n: num((D.bac.grades[x.id] || {})[e.id]), c: num(D.bac.coeffs[x.id]) }))
        .filter(x => x.n != null && x.c > 0);
      const sumC = valid.reduce((a, x) => a + x.c, 0);
      const sumP = valid.reduce((a, x) => a + x.n * x.c, 0);
      $("bavg").textContent = sumC > 0 ? f2(sumP / sumC) + " / 20" : "—";
    };
    note.oninput = update;
    coef.oninput = update;
  });
}

/* ---------- Relevé BAC PDF ---------- */
function bacResult(e) {
  let points = 0, coef = 0;
  const body = D.subj.map(s => {
    const n = num((D.bac.grades[s.id] || {})[e.id]);
    const k = num(D.bac.coeffs[s.id] == null ? s.c : D.bac.coeffs[s.id]);
    const valid = n != null && n >= 0 && n <= 20 && k > 0;
    if (valid) { points += n * k; coef += k; }
    return [s.n, valid ? f2(n) : "—", k != null ? f2(k) : "—", valid ? f2(n * k) : "—"];
  });
  const avg = coef > 0 ? points / coef : null;
  const annual = calcA().per[e.id]?.mg ?? null;
  return { body, avg, annual, points, coef };
}
function pageBac(d, e, index) {
  const S = D.s, R = bacResult(e), W = 210;
  const T = (t, x, y, o) => d.text(String(t || ""), x, y, o);
  const F = (w, z) => { d.setFont("helvetica", w); d.setFontSize(z); };
  d.setTextColor(0);
  if (D.logo) { const k = Math.min(36 / D.logo.w, 24 / D.logo.h); d.addImage(D.logo.u, "PNG", 12, 8, D.logo.w * k, D.logo.h * k); }
  F("normal", 9); T(S.ministere, W / 2, 12, { align: "center" });
  F("bold", 15); T(S.ecole, W / 2, 19, { align: "center" });
  F("bold", 14); T("RELEVÉ DES NOTES DU BACCALAURÉAT", W / 2, 28, { align: "center" });
  F("normal", 10); T("Session : " + (S.annee || ""), W / 2, 35, { align: "center" });
  d.setDrawColor(120); d.rect(12, 40, 186, 18);
  F("bold", 10); T("Candidat(e) :", 15, 47); T("Matricule :", 120, 47);
  T("Classe :", 15, 54); T("N° :", 120, 54);
  F("normal", 10); T(e.n, 42, 47); T(e.m || "—", 140, 47); T(S.classe || "—", 31, 54); T(String(index + 1), 130, 54);
  d.autoTable({
    startY: 64,
    head: [["Matière", "Note BAC /20", "Coefficient", "Points obtenus"]],
    body: R.body,
    foot: [["TOTAL", "", f2(R.coef), f2(R.points)]],
    theme: "grid", margin: { left: 12, right: 12 },
    styles: { fontSize: 10, cellPadding: 2.8, halign: "center", lineColor: [120, 120, 120], lineWidth: .2, textColor: 20 },
    headStyles: { fillColor: [55, 55, 55], textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [230, 230, 230], textColor: 0, fontStyle: "bold" },
    columnStyles: { 0: { halign: "left", cellWidth: 76 } }
  });
  let y = d.lastAutoTable.finalY + 10;
  d.setDrawColor(100); d.rect(12, y, 186, 28);
  F("bold", 12); T("MOYENNE GÉNÉRALE AU BAC :", 16, y + 9);
  F("bold", 16); T(R.avg == null ? "Non calculée" : f2(R.avg) + " / 20", 194, y + 19, { align: "right" });
  y += 36;
  F("normal", 10); T("Moyenne annuelle en classe :", 15, y);
  F("bold", 10); T(R.annual == null ? "—" : f2(R.annual) + " / 20", 75, y);
  F("normal", 9); T("Calcul : somme des (notes BAC × coefficients) ÷ somme des coefficients des matières notées.", 15, y + 9);
  T((S.ville ? S.ville + ", " : "") + "le " + new Date().toLocaleDateString("fr-FR"), 198, 255, { align: "right" });
  F("bold", 10); T(S.titre || "Le Directeur", 198, 263, { align: "right" });
  F("normal", 9); T("(Signature et cachet)", 198, 269, { align: "right" });
  F("bold", 10); T(S.nom || "", 198, 279, { align: "right" });
  d.setDrawColor(150); d.line(12, 285, 198, 285); F("normal", 8.5); d.setTextColor(90); T(S.pied, W / 2, 290, { align: "center" });
}
function exportBacPdf(all) {
  const list = all ? D.el : [D.el.find(x => x.id === selE)].filter(Boolean);
  if (!list.length) { alert("Aucun élève à exporter."); return; }
  const d = newDoc();
  list.forEach((e, i) => { if (i) d.addPage(); pageBac(d, e, D.el.indexOf(e)); });
  const name = all ? "Releves_BAC_" + (D.s.classe || "classe") + ".pdf" : "Releve_BAC_" + list[0].n + ".pdf";
  give(name.replace(/[\\/:*?"<>|]/g, "_"), d.output("arraybuffer"));
}

/* ---------- PDF ---------- */
function newDoc() { return new window.jspdf.jsPDF({ unit: "mm", format: "a4" }); }
function page(d, e, C, P) {
  const S = D.s, b = table(e, C, P), W = 210, N = D.el.length;
  const T = (t, x, y, o) => d.text(t || "", x, y, o), F = (w, z) => { d.setFont("helvetica", w); d.setFontSize(z); };
  d.setTextColor(0);
  if (D.logo) { const k = Math.min(36 / D.logo.w, 24 / D.logo.h); d.addImage(D.logo.u, "PNG", 12, 8, D.logo.w * k, D.logo.h * k); }
  F("normal", 9); T(S.ministere, W / 2, 12, { align: "center" });
  F("bold", 15); T(S.ecole, W / 2, 19, { align: "center" });
  F("bold", 13); T(P === "A" ? "BULLETIN ANNUEL" : "BULLETIN DE NOTES - " + TN[P].toUpperCase(), W / 2, 27, { align: "center" });
  F("normal", 10); T("Année scolaire " + S.annee, W / 2, 33, { align: "center" });
  d.setDrawColor(120); d.rect(12, 37, 186, 17);
  F("bold", 10); T("Élève : ", 15, 44); T("Matricule : ", 120, 44); T("Classe : ", 15, 50); T("Effectif : ", 120, 50);
  F("normal", 10); T(e.n, 29, 44); T(e.m, 140, 44); T(S.classe, 31, 50); T(String(N), 138, 50);
  d.autoTable({
    startY: 58, head: [b.head], body: b.body, foot: b.foot, theme: "grid", margin: { left: 12, right: 12 },
    styles: { fontSize: 8.5, cellPadding: 1.8, halign: "center", lineColor: [120, 120, 120], lineWidth: .2, textColor: 20 },
    headStyles: { fillColor: [60, 60, 60], textColor: 255, fontSize: 8 }, footStyles: { fillColor: [230, 230, 230], textColor: 0, fontStyle: "bold" },
    columnStyles: { 0: { halign: "left", cellWidth: 36 } }
  });
  let y = d.lastAutoTable.finalY + 6;
  d.rect(12, y, 186, 20);
  const sm = summary(e, C);
  F("bold", 11); T(sm[0].join(""), 15, y + 7); T(sm[1].join(""), 110, y + 7); T(sm[2].join(""), 15, y + 14);
  F("normal", 9); T(clsLine(C), 15, y + 19);
  y += 26; F("bold", 10); T("Observation :", 12, y); F("normal", 10);
  T(d.splitTextToSize(D.obs[P][e.id] || "", 120), 12, y + 5);
  T((S.ville ? S.ville + ", " : "") + "le " + new Date().toLocaleDateString("fr-FR"), 198, y, { align: "right" });
  F("bold", 10); T(S.titre, 198, y + 6, { align: "right" });
  F("normal", 10); T("(Signature et cachet)", 198, y + 11, { align: "right" });
  F("bold", 10); T(S.nom, 198, y + 32, { align: "right" });
  d.setDrawColor(150); d.line(12, 285, 198, 285); F("normal", 8.5); d.setTextColor(90); T(S.pied, W / 2, 290, { align: "center" });
}
function give(name, data) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: "application/pdf" });
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
function theme() { return document.documentElement.dataset.theme === "dark" ? "dark" : "light"; }
function showTheme() { $("th").textContent = theme() === "dark" ? "Mode clair" : "Mode sombre"; }
$("th").onclick = () => {
  const t = theme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("theme_v2", t); } catch (e) {}
  showTheme();
};
showTheme();
draw();
