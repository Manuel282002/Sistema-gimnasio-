const $ = s => document.querySelector(s);
const app = $("#app");

const esc = v => String(v ?? "").replace(/[&<>"']/g, m => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[m]));

const dd = n => {
  const x = new Date();
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

let TODAY = dd(0);
const S = { socios: [], ents: [], ruts: [], pagos: [], mems: [] };
let V = "inicio";
let P = null;
let logged = false;
let currentUser = null;
let AS = {};

const ESP = ["Musculación", "Crossfit", "Funcional y cardio", "Yoga y pilates", "Spinning", "Rehabilitación", "Boxeo"];
const MED = ["Efectivo", "Transferencia", "Tarjeta débito", "Tarjeta crédito", "Nequi", "PSE"];

let TOK = "";
const DONE = {};
const IDHINT = '<p class="hint" style="grid-column:1/-1;margin:0">El ID se genera automáticamente en MySQL (AUTO_INCREMENT) al guardar.</p>';

function setButtonBusy(busy, label = "Guardar") {
  const b = document.querySelector("#form .btn:not(.s)");
  if (!b) return;
  if (busy) {
    b.dataset.orig = b.textContent;
    b.disabled = true;
    b.textContent = "Guardando…";
  } else {
    b.disabled = false;
    b.textContent = b.dataset.orig || label;
  }
}

function applyState(st) {
  if (!st) return;
  if (st.today) TODAY = st.today;
  S.socios = st.socios || [];
  S.ents = st.ents || [];
  S.ruts = st.ruts || [];
  S.pagos = st.pagos || [];
  S.mems = st.mems || [];
}

async function api(endpoint, method = "GET", body = null) {
  const opts = {
    method,
    headers: { "Accept": "application/json" },
    credentials: "same-origin"
  };
  if (body !== null) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`api/${endpoint}`, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Respuesta inválida del servidor (HTTP ${res.status}).`);
  }
  if (!res.ok || !data.ok) {
    if (res.status === 401 && V !== "login") {
      logged = false;
      currentUser = null;
      go("login");
    }
    const err = new Error(data.error || `Error HTTP ${res.status}`);
    err.status = res.status;
    err.errors = data.errors || null;
    throw err;
  }
  if (data.state) applyState(data.state);
  return data;
}

const dup = (lbl, view) => {
  if (DONE[TOK]) {
    toast(`${lbl} ya estaba registrado · ID ${DONE[TOK]}`);
    go(view);
    return true;
  }
  return false;
};

const socOpts = () => S.socios.map(x => ({ v: x.id, l: `${x.nombre} · ${x.doc} (ID ${x.id})` }));
const go = (v, p = null) => { V = v; P = p; render(); scrollTo(0, 0); };
const g = id => ($("#" + id) ? $("#" + id).value.trim() : "");
const money = n => "$" + Number(n).toLocaleString("es-CO");
const find = (k, id) => S[k].find(x => x.id === +id);
const nombreSoc = id => { const s = find("socios", id); return s ? s.nombre : "—"; };
const moroso = id => S.pagos.some(p => p.soc === id && p.est === "Pendiente" && p.fec < TODAY);

function toast(t, isErr = false) {
  const e = document.createElement("div");
  e.className = isErr ? "tt err" : "tt";
  e.textContent = t;
  $("#toast").appendChild(e);
  setTimeout(() => e.remove(), 3500);
}

function confirmBox(msg, ok) {
  const m = document.createElement("div");
  m.className = "mod";
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true"><h2>Confirmar acción</h2><p>${esc(msg)}</p><div class="bar" style="margin:0"><button class="btn s" id="mc">Cancelar</button><button class="btn d" id="mo">Sí, eliminar</button></div></div>`;
  document.body.appendChild(m);
  $("#mc").onclick = () => m.remove();
  $("#mo").onclick = () => { m.remove(); ok(); };
}

const OPT = {};
const selOpts = (ops, sel, ph) =>
  (ph ? `<option value="">${esc(ph)}</option>` : "") +
  ops.map(x => `<option value="${esc(x.v)}"${String(x.v) === String(sel ?? "") ? " selected" : ""}>${esc(x.l)}</option>`).join("");

window.fSel = id => {
  const { ops, ph } = OPT[id];
  const q = $("#" + id + "_q").value.toLowerCase().trim();
  const el = $("#" + id);
  const cur = el.value;
  const r = ops.filter(x => !q || x.l.toLowerCase().includes(q));
  el.innerHTML = r.length ? selOpts(r, cur, ph) : `<option value="">Sin resultados</option>`;
  if (q && r.length === 1) {
    el.value = r[0].v;
    el.dispatchEvent(new Event("change"));
  }
};

function F(id, l, o = {}) {
  const t = o.t || "text";
  let c;
  if (t === "select") {
    const ops = (o.opts || []).map(x => (typeof x === "string" ? { v: x, l: x } : x));
    OPT[id] = { ops, ph: o.ph };
    c = (o.filter
      ? `<input type="search" class="fl" id="${id}_q" placeholder="Filtrar por nombre, documento o ID" aria-label="Filtrar la lista" oninput="fSel('${id}')" autocomplete="off" style="margin-bottom:6px">`
      : "") + `<select id="${id}">${selOpts(ops, o.v, o.ph)}</select>`;
  } else if (t === "area") {
    c = `<textarea id="${id}" rows="3">${esc(o.v || "")}</textarea>`;
  } else {
    c = `<input id="${id}" type="${t === "num" ? "text" : t}"${t === "num" ? ' inputmode="numeric" autocomplete="off"' : ""} value="${esc(o.v ?? "")}"${o.ro ? " readonly" : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}>`;
  }
  return `<div class="f${o.w ? " w2" : ""}" id="f_${id}"><label for="${id}">${esc(l)}</label>${c}<small class="e" id="e_${id}"></small>${o.h ? `<span class="hint">${esc(o.h)}</span>` : ""}</div>`;
}

function check(errs, pre = "No se guardó: ") {
  document.querySelectorAll(".f.bad").forEach(e => e.classList.remove("bad"));
  const b = $("#ban");
  b && b.remove();
  const k = Object.keys(errs);
  if (!k.length) return true;
  k.forEach(i => {
    const f = $("#f_" + i);
    if (f) {
      f.classList.add("bad", "t");
      f.classList.remove("good");
      $("#e_" + i).textContent = errs[i];
    }
  });
  const d = document.createElement("div");
  d.id = "ban";
  d.className = "ban";
  d.setAttribute("role", "alert");
  d.textContent = pre + errs[k[0]] + (k.length > 1 ? ` (y ${k.length - 1} campo${k.length > 2 ? "s" : ""} más por corregir)` : "");
  $("#form")?.prepend(d);
  $("#f_" + k[0])?.scrollIntoView({ block: "center" });
  return false;
}

const LET = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ";
const reNom = new RegExp(`^[${LET}]+(?:[ '\\-][${LET}]+)*$`);
const NOMV = v => !v ? "El nombre es obligatorio." : v.length < 3 ? "El nombre debe tener al menos 3 caracteres." : v.length > 60 ? "El nombre no puede superar 60 caracteres." : !reNom.test(v) ? "El nombre solo admite letras y espacios (sin números ni símbolos)." : "";
const TELV = v => !v ? "El teléfono es obligatorio." : !/^\d+$/.test(v) ? "El teléfono solo admite números." : /^\d{10}$/.test(v) ? "" : "El teléfono debe tener exactamente 10 dígitos numéricos (RN-03).";
const SOCV = v => !v ? "Selecciona un socio de la lista." : find("socios", v) ? "" : "El socio no existe.";
const DATEV = (v, l) => !v ? `La fecha de ${l} es obligatoria.` : (v < dd(-365) || v > dd(365)) ? `La fecha de ${l} debe estar dentro del año anterior o siguiente a hoy.` : "";

const RULES = {
  login: { usr: v => v ? "" : "Ingresa tu usuario.", pwd: v => v ? "" : "Ingresa tu contraseña." },
  "socio-f": {
    nombre: NOMV,
    doc: v => P ? "" : !v ? "El documento es obligatorio." : !/^\d+$/.test(v) ? "El documento solo admite números, sin puntos ni espacios." : !/^\d{6,10}$/.test(v) ? "El documento debe tener entre 6 y 10 dígitos." : S.socios.some(x => x.doc === v) ? "El documento ya está registrado (RN-02)." : "",
    tel: TELV,
    edad: v => !v ? "La edad es obligatoria." : !/^\d+$/.test(v) ? "La edad debe ser un número entero." : (+v < 14 || +v > 80) ? "La edad debe estar entre 14 y 80 años (RN-01)." : ""
  },
  "ent-f": { nombre: NOMV, esp: v => v ? "" : "Selecciona una especialidad de la lista.", tel: TELV },
  "rut-f": {
    nombre: v => !v ? "El nombre es obligatorio." : (v.length < 3 || v.length > 50) ? "El nombre debe tener entre 3 y 50 caracteres." : !new RegExp(`[${LET}]`).test(v) ? "El nombre debe contener letras." : "",
    dur: v => !v ? "La duración es obligatoria." : !/^\d+$/.test(v) ? "La duración debe ser un número entero de semanas." : (+v < 1 || +v > 52) ? "La duración debe estar entre 1 y 52 semanas." : "",
    desc: v => !v ? "La descripción es obligatoria." : v.length < 10 ? "La descripción debe tener al menos 10 caracteres." : v.length > 200 ? "La descripción no puede superar 200 caracteres." : ""
  },
  "pago-f": {
    soc: v => P ? "" : SOCV(v),
    val: v => !v ? "El valor es obligatorio." : !/^\d+$/.test(v) ? "Ingresa solo números, sin puntos ni símbolos." : (+v < 10000 || +v > 1000000) ? "El valor debe estar entre $10.000 y $1.000.000 COP." : "",
    fec: v => DATEV(v, "vencimiento"),
    est: () => "",
    med: v => g("est") === "Pagado" && !v ? "Selecciona el medio de pago (obligatorio si el estado es Pagado)." : ""
  },
  "mem-f": {
    soc: SOCV,
    ini: v => DATEV(v, "inicio"),
    ven: v => !v ? "La fecha de vencimiento es obligatoria." : (g("ini") && v <= g("ini")) ? "Fecha de vencimiento inválida: debe ser posterior a la de inicio (RN-05)." : "",
    est: v => v === "Activa" && g("ven") && g("ven") < TODAY ? "Una membresía Activa no puede tener fecha de vencimiento pasada." : ""
  }
};

const DEPS = { ini: ["ven"], ven: ["est"], est: ["med"] };
const runRules = view => {
  const r = RULES[view] || {}, e = {};
  Object.keys(r).forEach(k => {
    if (!$("#" + k)) return;
    const m = r[k](g(k));
    if (m) e[k] = m;
  });
  return e;
};
const clearBan = () => { if (!document.querySelector(".f.bad")) { const b = $("#ban"); b && b.remove(); } };

function validateField(k) {
  const r = (RULES[V] || {})[k], f = $("#f_" + k);
  if (!r || !f) return;
  const m = r(g(k));
  f.classList.toggle("bad", !!m);
  f.classList.toggle("good", !m && g(k) !== "" && f.classList.contains("t"));
  $("#e_" + k).textContent = m;
  (DEPS[k] || []).forEach(d => {
    const df = $("#f_" + d);
    if (df && RULES[V][d] && (df.classList.contains("t") || df.classList.contains("bad"))) validateField(d);
  });
  clearBan();
}

function bindRules() {
  const r = RULES[V];
  if (!r) return;
  Object.keys(r).forEach(k => {
    const el = $("#" + k), f = $("#f_" + k);
    if (!el || !f) return;
    el.addEventListener("input", () => { f.classList.remove("bad", "good"); $("#e_" + k).textContent = ""; clearBan(); });
    const v = () => { f.classList.add("t"); validateField(k); };
    el.addEventListener("blur", v);
    el.addEventListener("change", v);
  });
  if (V === "login") ["usr", "pwd"].forEach(i => $("#" + i).addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); }));
}

const tag = t => `<span class="tag ${{ Pagado: "t-ok", Activa: "t-ok", Pendiente: "t-wa", Vencida: "t-er", Cancelada: "t-mu", Moroso: "t-er" }[t] || "t-mu"}">${esc(t)}</span>`;

function tbl(h, rows, empty, click) {
  if (!rows.length) return `<div class="card empty">${esc(empty)}</div>`;
  return `<div class="tw card" style="padding:0"><table><thead><tr>${h.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr${click ? ` class="cl" tabindex="0" onclick="${click(r)}"` : ""}>${r.c.map((x, i) => `<td data-label="${h[i] === "Acciones" ? "" : esc(h[i] || "")}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

const CR = { Socios: "socios", Entrenadores: "ents", Rutinas: "ruts", Asignaciones: "asig", Pagos: "pagos", Membresías: "mems" };
const SUBL = { "socio-f": () => P ? "Actualizar" : "Registrar", "socio-d": () => "Detalle", "ent-f": () => "Registrar", "rut-f": () => P ? "Modificar" : "Crear", "pago-f": () => P ? "Editar" : "Registrar", "mem-f": () => "Registrar" };

function head(c, t, btn) {
  const [sec, rf] = c.split(" · ");
  const badge = rf && /^RF/.test(rf) ? `<span class="rf">${esc(rf)}</span>` : "";
  let cr = "";
  if (sec !== "Inicio") {
    const sub = SUBL[V];
    const p = [`<a href="#" onclick="go('dash');return false">Inicio</a>`];
    if (sub) p.push(`<a href="#" onclick="go('${CR[sec]}');return false">${esc(sec)}</a>`, `<span aria-current="page">${esc(sub())}</span>`);
    else p.push(`<span aria-current="page">${esc(sec)}</span>`);
    cr = `<nav class="crumb" aria-label="Ruta de navegación">${p.join('<span class="sep" aria-hidden="true">›</span>')}</nav>`;
  }
  return cr + `<div class="bar"><h1>${esc(t)}${badge}</h1>${btn || ""}</div>`;
}

const NAV = [
  ["dash", "Dashboard"], ["g1", "Personas"], ["socios", "Socios"], ["ents", "Entrenadores"],
  ["g2", "Entrenamiento"], ["ruts", "Rutinas"], ["asig", "Asignaciones"],
  ["g3", "Finanzas"], ["pagos", "Pagos"], ["mems", "Membresías"],
  ["g4", "Reportes"], ["activas", "Membresías activas"], ["morosos", "Socios morosos"],
  ["g5", "Ayuda"], ["mapa", "Mapa de navegación"]
];
const grp = { socios: ["socio-f", "socio-d"], ents: ["ent-f"], ruts: ["rut-f"], pagos: ["pago-f"], mems: ["mem-f"] };
const IC = {
  dash: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  socios: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6 6 0 0 1 3.5 6"/>',
  pagos: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19"/>',
  mems: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 17a3.8 3.8 0 0 1 7 0M15 9h3M15 13h3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
};
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
window.toggleMenu = () => document.body.classList.toggle("mopen");

function shell(body) {
  const act = v => V === v || (grp[v] || []).includes(V);
  const isG = k => k[0] === "g" && k.length === 2;
  const items = NAV.map(([k, l]) => isG(k) ? `<div class="grp">${esc(l)}</div>` : `<button class="${act(k) ? "on" : ""}" onclick="go('${k}')">${esc(l)}</button>`).join("");
  const out = `<button onclick="doLogout()" style="margin-top:auto">Cerrar sesión</button>`;
  const cur = (NAV.find(([k]) => !isG(k) && act(k)) || [0, "GymSoft"])[1];
  const bn = [["dash", "Inicio"], ["socios", "Socios"], ["pagos", "Pagos"], ["mems", "Membresías"]].map(([k, l]) => `<button class="${act(k) ? "on" : ""}" onclick="go('${k}')">${ico(k)}<span>${esc(l)}</span></button>`).join("");
  return `<div class="shell"><header class="mtop"><button class="ib" onclick="toggleMenu()" aria-label="Abrir menú">${ico("menu")}</button><b>${esc(cur)}</b><div class="logo">Gym<i>Soft</i></div></header><nav class="sb" aria-label="Principal"><div class="logo">Gym<i>Soft</i></div>${items}${out}</nav><main>${body}</main><div class="scrim" onclick="toggleMenu()"></div><nav class="drawer" aria-label="Menú"><div class="logo">Gym<i>Soft</i></div>${items}${out}</nav><nav class="bnav" aria-label="Navegación móvil">${bn}<button onclick="toggleMenu()">${ico("menu")}<span>Menú</span></button></nav></div>`;
}

function render() {
  document.body.classList.remove("mopen");
  TOK = Math.random().toString(36).slice(2);
  if (!logged && V !== "inicio" && V !== "login") V = "login";
  const fn = VIEWS[V] || VIEWS.inicio;
  const h = fn();
  app.innerHTML = ["inicio", "login"].includes(V) ? h : shell(h);
  bindRules();
}

function socTable() {
  const q = (window.Q || "").toLowerCase().trim();
  if (!S.socios.length) return `<div class="card empty">No existen socios registrados</div>`;
  const r = S.socios.filter(x => !q || (x.id + " " + x.nombre + " " + x.doc).toLowerCase().includes(q));
  const act = x => `<div class="acts"><button class="btn s sm" aria-label="Ver detalle de ${esc(x.nombre)}" onclick="event.stopPropagation();go('socio-d',${x.id})">Ver</button><button class="btn s sm" aria-label="Editar a ${esc(x.nombre)}" onclick="event.stopPropagation();go('socio-f',${x.id})">Editar</button><button class="btn d sm" aria-label="Eliminar a ${esc(x.nombre)}" onclick="event.stopPropagation();delSocio(${x.id})">Eliminar</button></div>`;
  return tbl(
    ["ID", "Nombre", "Documento", "Teléfono", "Edad", "Entrenador", "Rutina", "Estado", "Acciones"],
    r.map(x => ({
      id: x.id,
      c: [
        x.id,
        esc(x.nombre),
        esc(x.doc),
        esc(x.tel),
        x.edad,
        esc(x.ent ? (find("ents", x.ent)?.nombre || "Sin asignar") : "Sin asignar"),
        esc(x.rut ? (find("ruts", x.rut)?.nombre || "Sin asignar") : "Sin asignar"),
        tag(x.estado) + (moroso(x.id) ? " " + tag("Moroso") : ""),
        act(x)
      ]
    })),
    "Ningún socio coincide con la búsqueda.",
    z => `go('socio-d',${z.id})`
  );
}

const VIEWS = {
  inicio: () => `<div class="land"><div><h1>Gym<i>Soft</i></h1><p>Gestión de socios, entrenadores, rutinas, pagos y membresías de tu gimnasio, en un solo lugar.</p><button class="btn" onclick="go('login')">Ingresar al sistema</button><p style="margin-top:22px;font-size:13px">Chrome · Firefox · Edge · Safari</p></div></div>`,
  login: () => `<div class="land"><div class="card lg"><h1 style="font-size:24px">Iniciar sesión</h1><p style="color:var(--mu);margin:4px 0 14px">Acceso exclusivo para el Administrador (HU-00 · RF-00 · RNF-03).</p><div id="form" class="form" style="grid-template-columns:1fr">${F("usr", "Usuario", { ph: "admin" })}${F("pwd", "Contraseña", { t: "password", ph: "admin123" })}<button class="btn" onclick="doLogin()">Ingresar</button></div><p class="hint" style="margin-top:12px">Credenciales iniciales en BD: admin / admin123. <a href="#" onclick="go('inicio');return false">Volver al inicio</a></p></div></div>`,
  dash: () => {
    const m = S.socios.filter(s => moroso(s.id)).length;
    const a = S.mems.filter(x => x.est === "Activa").length;
    const p = S.pagos.filter(x => x.est === "Pendiente").length;
    return head("Inicio", "Dashboard") +
      `<div class="grid"><button class="kpi" onclick="go('socios')"><b>${S.socios.length}</b><span>Socios registrados</span></button><button class="kpi" onclick="go('activas')"><b>${a}</b><span>Membresías activas</span></button><button class="kpi w" onclick="go('morosos')"><b>${m}</b><span>Socios morosos</span></button><button class="kpi" onclick="go('pagos')"><b>${p}</b><span>Pagos pendientes</span></button><button class="kpi" onclick="go('ents')"><b>${S.ents.length}</b><span>Entrenadores</span></button><button class="kpi" onclick="go('ruts')"><b>${S.ruts.length}</b><span>Rutinas en catálogo</span></button></div>
      <h2 style="margin:22px 0 10px">Acciones rápidas</h2><div class="bar" style="justify-content:flex-start"><button class="btn" onclick="go('socio-f')">Registrar socio</button><button class="btn s" onclick="go('pago-f')">Registrar pago</button><button class="btn s" onclick="go('mem-f')">Registrar membresía</button><button class="btn s" onclick="go('asig')">Asignar entrenador o rutina</button><button class="btn s" onclick="go('morosos')">Generar reporte de morosos</button></div>`;
  },
  socios: () => head("Socios · RF-04", "Consulta de socios", `<button class="btn" onclick="go('socio-f')">Registrar socio</button>`) + `<div class="srch"><input id="q" placeholder="Buscar por ID, nombre o documento" value="${esc(window.Q || "")}" oninput="window.Q=this.value;$('#res').innerHTML=socTable()" autocomplete="off"></div><div id="res">${socTable()}</div>`,
  "socio-f": () => {
    const s = P ? find("socios", P) : null;
    return head("Socios · " + (s ? "RF-02" : "RF-01"), s ? "Actualizar socio" : "Registrar socio") +
      `<div class="card" id="form"><div class="form">${s ? F("sid", "ID del socio", { t: "num", v: s.id, ro: true, h: "El ID no se puede modificar." }) : ""}${F("nombre", "Nombre completo", { v: s?.nombre, h: "Solo letras y espacios." })}${F("doc", "Documento de identidad", { t: "num", v: s?.doc, ro: !!s, h: s ? "El documento no se puede modificar (RN-02)." : "Entre 6 y 10 dígitos, sin puntos. Debe ser único (RN-02)." })}${F("tel", "Teléfono celular", { t: "num", v: s?.tel, h: "10 dígitos numéricos (RN-03)." })}${F("edad", "Edad", { t: "num", v: s?.edad, h: "Entre 14 y 80 años (RN-01)." })}${F("estado", "Estado", { t: "select", opts: ["Pagado", "Pendiente"], v: s ? s.estado : "Pendiente", h: "Indica si el socio pagó o tiene el pago pendiente." })}${s ? "" : IDHINT}</div><div class="bar" style="margin:16px 0 0"><button class="btn s" onclick="go('socios')">Cancelar</button><button class="btn" onclick="saveSocio(${P || 0})">${s ? "Actualizar" : "Guardar"}</button></div></div>`;
  },
  "socio-d": () => {
    const s = find("socios", P);
    if (!s) return head("Socios", "Socio no encontrado") + `<div class="card empty">El socio solicitado no existe. <button class="btn s sm" onclick="go('socios')">Volver</button></div>`;
    const ps = S.pagos.filter(x => x.soc === s.id);
    const ms = S.mems.filter(x => x.soc === s.id);
    return head("Socios · Detalle", `Socio #${s.id} · ${s.nombre}`, `<div><button class="btn s" onclick="go('socio-f',${s.id})">Editar</button> <button class="btn d" onclick="delSocio(${s.id})">Eliminar</button></div>`) +
      `<div class="two"><div class="card"><h2>Datos personales</h2><dl class="dl"><dt>Documento</dt><dd>${esc(s.doc)}</dd><dt>Teléfono</dt><dd>${esc(s.tel)}</dd><dt>Edad</dt><dd>${s.edad} años</dd><dt>Estado</dt><dd>${tag(s.estado)}${moroso(s.id) ? " " + tag("Moroso") : ""}</dd></dl></div><div class="card"><h2>Plan asignado</h2><dl class="dl"><dt>Entrenador</dt><dd>${esc(s.ent ? (find("ents", s.ent)?.nombre || "Sin asignar") : "Sin asignar")}</dd><dt>Rutina</dt><dd>${esc(s.rut ? (find("ruts", s.rut)?.nombre || "Sin asignar") : "Sin asignar")}</dd></dl><button class="btn s sm" style="margin-top:12px" onclick="go('asig',${s.id})">Asignar</button></div></div><h2 style="margin:18px 0 8px">Membresías</h2>${tbl(["ID", "Tipo", "Inicio", "Vencimiento", "Estado"], ms.map(m => ({ c: [m.id, esc(m.tipo), esc(m.ini), esc(m.ven), tag(m.est)] })), "Sin membresías registradas.")}<h2 style="margin:18px 0 8px">Pagos</h2>${tbl(["ID", "Fecha", "Valor", "Estado"], ps.map(p => ({ c: [p.id, esc(p.fec), money(p.val), tag(p.est)] })), "Sin pagos registrados.")}`;
  },
  ents: () => head("Entrenadores · RF-06", "Entrenadores", `<button class="btn" onclick="go('ent-f')">Registrar entrenador</button>`) +
    (S.ents.length ? tbl(["ID", "Nombre", "Especialidad", "Teléfono", "Socios a cargo"], S.ents.map(e => ({ c: [e.id, esc(e.nombre), esc(e.esp), esc(e.tel), S.socios.filter(s => s.ent === e.id).length] })), "") : `<div class="card empty">No existen entrenadores registrados</div>`),
  "ent-f": () => head("Entrenadores · RF-05", "Registrar entrenador") +
    `<div class="card" id="form"><div class="form">${F("nombre", "Nombre completo", { h: "Solo letras y espacios." })}${F("esp", "Especialidad", { t: "select", opts: ESP, ph: "Seleccione una especialidad…" })}${F("tel", "Teléfono celular", { t: "num", h: "10 dígitos numéricos (RN-03)." })}${IDHINT}</div><div class="bar" style="margin:16px 0 0"><button class="btn s" onclick="go('ents')">Cancelar</button><button class="btn" onclick="saveEnt()">Guardar</button></div></div>`,
  ruts: () => head("Rutinas · RF-11", "Catálogo de rutinas", `<button class="btn" onclick="go('rut-f')">Crear rutina</button>`) +
    (S.ruts.length ? tbl(["ID", "Nombre", "Descripción", "Duración", "Nivel", "Acciones"], S.ruts.map(r => ({ c: [r.id, esc(r.nombre), esc(r.desc.length > 38 ? r.desc.slice(0, 38) + "…" : r.desc), r.dur + " semanas", esc(r.niv), `<button class="btn s sm" onclick="go('rut-f',${r.id})">Modificar</button>`] })), "") : `<div class="card empty">No existen rutinas registradas</div>`),
  "rut-f": () => {
    const r = P ? find("ruts", P) : null;
    return head("Rutinas · " + (r ? "RF-09" : "RF-08"), r ? "Modificar rutina" : "Crear rutina") +
      `<div class="card" id="form"><div class="form">${r ? F("rid", "ID de la rutina", { t: "num", v: r.id, ro: true, h: "El ID no se puede modificar." }) : ""}${F("nombre", "Nombre", { v: r?.nombre })}${F("dur", "Duración (semanas)", { t: "num", v: r?.dur, h: "Entre 1 y 52 semanas." })}${F("niv", "Nivel", { t: "select", opts: ["Básico", "Intermedio", "Avanzado"], v: r?.niv })}${F("desc", "Descripción", { t: "area", w: 1, v: r?.desc, h: "Entre 10 y 200 caracteres." })}${r ? "" : IDHINT}</div><div class="bar" style="margin:16px 0 0"><button class="btn s" onclick="go('ruts')">Cancelar</button><button class="btn" onclick="saveRut(${P || 0})">${r ? "Guardar cambios" : "Crear"}</button></div></div>`;
  },
  asig: () => {
    AS = { q: "", sel: P ? +P : null, tab: "ent", esp: "", niv: "", rq: "" };
    return head("Asignaciones · RF-07 y RF-10", "Asignaciones") + `<p class="hint" style="margin:-6px 0 14px">Busca un socio, elígelo y asígnale un entrenador o una rutina con un solo clic. No necesitas digitar ningún ID.</p><div class="two"><div class="card"><h2>1. Elige un socio</h2><div class="srch" style="margin-top:10px"><input id="aq" type="search" placeholder="Buscar por nombre, cédula o ID" aria-label="Buscar socio" autocomplete="off" oninput="AS.q=this.value;$('#as_l').innerHTML=asgLeft()"></div><div id="as_l" class="plist">${asgLeft()}</div></div><div class="card" id="as_r">${asgRight()}</div></div>`;
  },
  pagos: () => head("Pagos · RF-13", "Historial de pagos", `<button class="btn" onclick="go('pago-f')">Registrar pago</button>`) +
    (S.pagos.length ? tbl(["ID pago", "ID socio", "Socio", "Fecha", "Valor", "Medio", "Estado", "Acciones"], S.pagos.map(p => ({ id: p.soc, c: [p.id, p.soc, esc(nombreSoc(p.soc)), esc(p.fec), money(p.val), esc(p.med || "—"), tag(p.est), `<button class="btn s sm" onclick="event.stopPropagation();go('pago-f',${p.id})">Editar</button>`] })), "", r => `go('socio-d',${r.id})`) : `<div class="card empty">No existen pagos registrados</div>`),
  "pago-f": () => {
    const p = P ? find("pagos", P) : null;
    return head("Pagos · RF-12", p ? "Editar pago" : "Registrar pago") +
      `<div class="card" id="form"><div class="form">${p ? F("pid", "ID de cobro", { t: "num", v: p.id, ro: true, h: "El ID no se puede modificar." }) : ""}${p ? F("soc", "Socio", { v: `${p.soc} · ${nombreSoc(p.soc)}`, ro: true, h: "El socio no se puede cambiar." }) : F("soc", "Socio", { t: "select", opts: socOpts(), ph: "Seleccione un socio…", filter: true })}${F("val", "Valor (COP)", { t: "num", ph: "90000", v: p?.val, h: "Entre $10.000 y $1.000.000, solo números." })}${F("fec", "Fecha de vencimiento", { t: "date", v: p ? p.fec : TODAY })}${F("est", "Estado", { t: "select", opts: ["Pagado", "Pendiente"], v: p?.est })}${F("med", "Medio de pago", { t: "select", opts: MED, ph: "Seleccione…", v: p?.med, h: "Obligatorio si el estado es Pagado." })}${p ? "" : IDHINT}</div><div class="bar" style="margin:16px 0 0"><button class="btn s" onclick="go('pagos')">Cancelar</button><button class="btn" onclick="savePago(${P || 0})">${p ? "Actualizar" : "Guardar"}</button></div></div>`;
  },
  mems: () => head("Membresías · RF-14", "Membresías", `<button class="btn" onclick="go('mem-f')">Registrar membresía</button>`) +
    tbl(["ID", "ID socio", "Socio", "Tipo", "Inicio", "Vencimiento", "Estado"], S.mems.map(m => ({ id: m.soc, c: [m.id, m.soc, esc(nombreSoc(m.soc)), esc(m.tipo), esc(m.ini), esc(m.ven), tag(m.est)] })), "No existen membresías registradas", r => `go('socio-d',${r.id})`),
  "mem-f": () => head("Membresías · RF-14", "Registrar membresía") +
    `<div class="card" id="form"><div class="form">${F("soc", "Socio", { t: "select", opts: socOpts(), ph: "Seleccione un socio…", filter: true })}${F("tipo", "Tipo", { t: "select", opts: ["Mensual", "Trimestral", "Semestral", "Anual"] })}${F("ini", "Fecha de inicio", { t: "date", v: TODAY })}${F("ven", "Fecha de vencimiento", { t: "date", v: dd(30), h: "Debe ser posterior a la fecha de inicio (RN-05)." })}${F("est", "Estado", { t: "select", opts: ["Activa", "Vencida", "Cancelada"] })}${IDHINT}</div><div class="bar" style="margin:16px 0 0"><button class="btn s" onclick="go('mems')">Cancelar</button><button class="btn" onclick="saveMem()">Guardar</button></div></div>`,
  activas: () => {
    const a = S.mems.filter(m => m.est === "Activa");
    return head("Reportes · RF-15", "Membresías activas") + tbl(["ID", "ID socio", "Socio", "Tipo", "Inicio", "Vencimiento", "Estado"], a.map(m => ({ id: m.soc, c: [m.id, m.soc, esc(nombreSoc(m.soc)), esc(m.tipo), esc(m.ini), esc(m.ven), tag(m.est)] })), "No existen membresías activas", r => `go('socio-d',${r.id})`);
  },
  morosos: () => {
    const ids = [...new Set(S.pagos.filter(p => p.est === "Pendiente" && p.fec < TODAY).map(p => p.soc))];
    return head("Reportes · RF-16", "Socios morosos") + `<p class="hint">Socio con al menos un pago pendiente cuya fecha ya venció (RN-04). Cada socio aparece una sola vez.</p>` +
      tbl(["ID socio", "Nombre", "Pagos vencidos", "Estado"], ids.map(i => ({ id: i, c: [i, esc(nombreSoc(i)), S.pagos.filter(p => p.soc === i && p.est === "Pendiente" && p.fec < TODAY).length, tag("Moroso")] })), "No existen socios morosos", r => `go('socio-d',${r.id})`);
  },
  mapa: () => {
    const L = (v, t, rf) => `<li><a href="#" onclick="go('${v}');return false">${esc(t)}</a> <span class="hint">${esc(rf || "")}</span></li>`;
    return head("Ayuda", "Mapa de navegación") + `<div class="card"><ul class="tree r"><li><b>Inicio</b> (público)<ul class="tree"><li>Login de Administrador <span class="hint">HU-00, RF-00</span><ul class="tree"><li><b>Dashboard</b><ul class="tree">${L("socios", "Socios · consulta y búsqueda", "RF-04")}<ul class="tree">${L("socio-f", "Registrar / actualizar", "RF-01, RF-02")}<li>Detalle del socio · eliminar con confirmación <span class="hint">RF-03</span></li></ul>${L("ents", "Entrenadores", "RF-05, RF-06")}${L("ruts", "Rutinas", "RF-08, RF-09, RF-11")}${L("asig", "Asignaciones", "RF-07, RF-10")}${L("pagos", "Pagos", "RF-12, RF-13")}${L("mems", "Membresías", "RF-14")}${L("activas", "Reporte: membresías activas", "RF-15")}${L("morosos", "Reporte: socios morosos", "RF-16")}</ul></li></ul></li></ul></li></ul><p class="hint" style="margin-top:12px">Transversales: confirmaciones de éxito en cada guardado en MySQL (RF-17) y errores de validación con campo resaltado (RF-18).</p></div>`;
  }
};

function handleFormError(err, fallbackTitle = "Error al guardar: ") {
  setButtonBusy(false);
  if (err.errors && typeof err.errors === "object" && Object.keys(err.errors).length) {
    check(err.errors, fallbackTitle);
  } else {
    toast(err.message || "Error inesperado.", true);
  }
}

window.doLogin = async () => {
  const e = runRules("login");
  if (!check(e, "Error de autenticación: ")) return;
  setButtonBusy(true, "Ingresar");
  try {
    const res = await api("auth.php", "POST", { usr: g("usr"), pwd: g("pwd") });
    logged = true;
    currentUser = res.user;
    toast("Sesión iniciada");
    go("dash");
  } catch (err) {
    handleFormError(err, "Error de autenticación: ");
  }
};

window.doLogout = async () => {
  try {
    await api("auth.php", "DELETE");
  } catch {
    // ignore network error on logout
  }
  logged = false;
  currentUser = null;
  toast("Sesión cerrada");
  go("inicio");
};

window.saveSocio = async id => {
  if (V !== "socio-f") return;
  if (!id && dup("El socio", "socios")) return;
  if (!check(runRules("socio-f"))) return;
  setButtonBusy(true);
  try {
    const payload = { nombre: g("nombre"), doc: g("doc"), tel: g("tel"), edad: g("edad"), estado: g("estado") };
    if (id) {
      await api("socios.php", "PUT", { id, ...payload });
      toast("Socio actualizado exitosamente");
    } else {
      const res = await api("socios.php", "POST", payload);
      DONE[TOK] = res.id;
      toast("Socio registrado exitosamente · ID " + res.id);
    }
    go("socios");
  } catch (err) {
    handleFormError(err);
  }
};

window.delSocio = id => confirmBox(`¿Eliminar al socio #${id} (${nombreSoc(id)}) y su información? Esta acción no se puede deshacer.`, async () => {
  try {
    await api(`socios.php?id=${id}`, "DELETE");
    toast("Socio eliminado exitosamente");
    go("socios");
  } catch (err) {
    toast(err.message || "No se pudo eliminar el socio.", true);
  }
});

window.saveEnt = async () => {
  if (V !== "ent-f") return;
  if (dup("El entrenador", "ents")) return;
  if (!check(runRules("ent-f"))) return;
  setButtonBusy(true);
  try {
    const res = await api("entrenadores.php", "POST", { nombre: g("nombre"), esp: g("esp"), tel: g("tel") });
    DONE[TOK] = res.id;
    toast("Entrenador registrado exitosamente · ID " + res.id);
    go("ents");
  } catch (err) {
    handleFormError(err);
  }
};

window.saveRut = async id => {
  if (V !== "rut-f") return;
  if (!id && dup("La rutina", "ruts")) return;
  if (!check(runRules("rut-f"))) return;
  setButtonBusy(true);
  try {
    const o = { nombre: g("nombre"), desc: g("desc"), dur: g("dur"), niv: g("niv") };
    if (id) {
      await api("rutinas.php", "PUT", { id, ...o });
      toast("Rutina actualizada exitosamente");
    } else {
      const res = await api("rutinas.php", "POST", o);
      DONE[TOK] = res.id;
      toast("Rutina creada exitosamente · ID " + res.id);
    }
    go("ruts");
  } catch (err) {
    handleFormError(err);
  }
};

const asgLeft = () => {
  const q = (AS.q || "").toLowerCase().trim();
  const r = S.socios.filter(x => !q || (x.id + " " + x.nombre + " " + x.doc).toLowerCase().includes(q));
  return r.length
    ? r.map(x => `<button class="pk${AS.sel === x.id ? " sel" : ""}" aria-pressed="${AS.sel === x.id}" onclick="asgSel(${x.id})"><span><b>${esc(x.nombre)}</b><small>Doc. ${esc(x.doc)} · ID ${x.id}</small><small>Entrenador: ${esc(x.ent ? (find("ents", x.ent)?.nombre || "sin asignar") : "sin asignar")} · Rutina: ${esc(x.rut ? (find("ruts", x.rut)?.nombre || "sin asignar") : "sin asignar")}</small></span></button>`).join("")
    : `<div class="empty">Ningún socio coincide con la búsqueda.</div>`;
};

const asgRL = () => {
  const s = find("socios", AS.sel), ok = `<span class="tag t-ok">Asignado</span>`;
  if (AS.tab === "ent") {
    const r = S.ents.filter(e => !AS.esp || e.esp === AS.esp);
    return r.length
      ? r.map(e => {
          const on = s.ent === e.id;
          return `<div class="pk${on ? " sel" : ""}"><span><b>${esc(e.nombre)}</b><small>${esc(e.esp)} · ${S.socios.filter(x => x.ent === e.id).length} socios a cargo</small></span>${on ? `<span class="acts">${ok}<button class="btn s sm" onclick="asgDo('ent',null)">Quitar</button></span>` : `<button class="btn sm" onclick="asgDo('ent',${e.id})">Asignar</button>`}</div>`;
        }).join("")
      : `<div class="empty">No hay entrenadores con esa especialidad.</div>`;
  }
  const q = (AS.rq || "").toLowerCase().trim();
  const r = S.ruts.filter(x => (!AS.niv || x.niv === AS.niv) && (!q || (x.nombre + " " + x.desc).toLowerCase().includes(q)));
  return r.length
    ? r.map(x => {
        const on = s.rut === x.id;
        return `<div class="pk${on ? " sel" : ""}"><span><b>${esc(x.nombre)}</b><small>${esc(x.niv)} · ${x.dur} semanas</small></span>${on ? `<span class="acts">${ok}<button class="btn s sm" onclick="asgDo('rut',null)">Quitar</button></span>` : `<button class="btn sm" onclick="asgDo('rut',${x.id})">Asignar</button>`}</div>`;
      }).join("")
    : `<div class="empty">Ninguna rutina coincide con los filtros.</div>`;
};

const asgRight = () => {
  const s = find("socios", AS.sel);
  if (!s) return `<h2>2. Asigna entrenador o rutina</h2><div class="empty">Selecciona un socio de la lista para ver las opciones de asignación.</div>`;
  const tb = (k, l) => `<button class="chip${AS.tab === k ? " on" : ""}" aria-pressed="${AS.tab === k}" onclick="asgTab('${k}')">${esc(l)}</button>`;
  const upd = `$('#as_rl').innerHTML=asgRL()`;
  const flt = AS.tab === "ent"
    ? `<div class="f"><label for="as_esp">Filtrar por especialidad</label><select id="as_esp" onchange="AS.esp=this.value;${upd}"><option value="">Todas las especialidades</option>${ESP.map(e => `<option${e === AS.esp ? " selected" : ""}>${esc(e)}</option>`).join("")}</select></div>`
    : `<div class="form"><div class="f"><label for="as_niv">Nivel</label><select id="as_niv" onchange="AS.niv=this.value;${upd}"><option value="">Todos</option>${["Básico", "Intermedio", "Avanzado"].map(n => `<option${n === AS.niv ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div><div class="f"><label for="as_rq">Buscar rutina</label><input id="as_rq" type="search" value="${esc(AS.rq || "")}" placeholder="Nombre o descripción" autocomplete="off" oninput="AS.rq=this.value;${upd}"></div></div>`;
  return `<h2>2. Asigna a ${esc(s.nombre)}</h2><p class="hint">Doc. ${esc(s.doc)} · pulsa «Asignar» para confirmar en MySQL al instante.</p><div class="chips">${tb("ent", "Entrenador")}${tb("rut", "Rutina")}</div>${flt}<div id="as_rl" style="margin-top:12px">${asgRL()}</div><button class="btn s sm" style="margin-top:8px" onclick="go('socio-d',${s.id})">Ver detalle del socio</button>`;
};

const asgRefresh = () => { $("#as_l").innerHTML = asgLeft(); $("#as_r").innerHTML = asgRight(); };
window.asgSel = id => { AS.sel = id; asgRefresh(); if (innerWidth <= 760) $("#as_r").scrollIntoView({ behavior: "smooth", block: "start" }); };
window.asgTab = k => { AS.tab = k; $("#as_r").innerHTML = asgRight(); };

window.asgDo = async (t, id) => {
  const s = find("socios", AS.sel), ent = t === "ent";
  if (!s) return;
  if (s[t] === id) {
    toast(id ? "Esa asignación ya estaba aplicada" : "No había nada que quitar");
    return;
  }
  try {
    await api("socios.php", "PUT", { action: "asignar", id: s.id, tipo: t, targetId: id });
    toast(id
      ? `${ent ? "Entrenador asignado" : "Rutina asignada"} exitosamente: ${find(ent ? "ents" : "ruts", id)?.nombre || ""} → ${s.nombre}`
      : `Se quitó ${ent ? "el entrenador" : "la rutina"} de ${s.nombre}`);
    asgRefresh();
  } catch (err) {
    toast(err.message || "Error al asignar.", true);
  }
};

window.savePago = async eid => {
  if (V !== "pago-f") return;
  if (!eid && dup("El pago", "pagos")) return;
  if (!check(runRules("pago-f"))) return;
  setButtonBusy(true);
  try {
    const payload = { val: g("val"), fec: g("fec"), est: g("est"), med: g("med") };
    if (eid) {
      await api("pagos.php", "PUT", { id: eid, ...payload });
      toast("Pago actualizado exitosamente");
    } else {
      const res = await api("pagos.php", "POST", { soc: g("soc"), ...payload });
      DONE[TOK] = res.id;
      toast("Pago registrado exitosamente · ID " + res.id);
    }
    go("pagos");
  } catch (err) {
    handleFormError(err);
  }
};

window.saveMem = async () => {
  if (V !== "mem-f") return;
  if (dup("La membresía", "mems")) return;
  if (!check(runRules("mem-f"))) return;
  setButtonBusy(true);
  try {
    const res = await api("membresias.php", "POST", {
      soc: g("soc"), tipo: g("tipo"), ini: g("ini"), ven: g("ven"), est: g("est")
    });
    DONE[TOK] = res.id;
    toast("Membresía registrada exitosamente · ID " + res.id);
    go("mems");
  } catch (err) {
    handleFormError(err);
  }
};

(async function bootstrap() {
  try {
    const res = await api("auth.php", "GET");
    if (res.authenticated) {
      logged = true;
      currentUser = res.user;
      V = "dash";
    }
  } catch (err) {
    toast("No se pudo verificar la sesión con el servidor.", true);
  }
  render();
})();
