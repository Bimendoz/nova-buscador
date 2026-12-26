// NOVA · lector del catálogo COMPLETO de IPPC en GitHub, sin tu PC (NOVA Developers).
// Pide su tarea al servidor (código del portal + versión vigente), lee TODO el catálogo como lo hace tu PC y se lo entrega.
// El código del portal nunca queda publicado en el repositorio. Aquí no hay secretos tuyos: solo el número de la tarea.
// 26-dic-2026: usa la versión vigente (antes leía con la de fábrica), sale por WARP y no entrega un catálogo vacío.
import fs from "node:fs";
const TV = (process.env.TV_URL || "").replace(/\/+$/, ""), ID = process.env.JOB_ID, T = process.env.JOB_T;
if (!TV || !ID || !T) { console.error("faltan TV_URL / JOB_ID / JOB_T"); process.exit(1); }
const q = `id=${encodeURIComponent(ID)}&t=${encodeURIComponent(T)}`;
const avance = (status, step) => fetch(`${TV}/ippc/avance?${q}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status, step }) }).catch(() => {});
const falla = async (msg) => { console.error(msg); await avance("error", msg.slice(0, 280)); process.exit(1); };

const job = await (await fetch(`${TV}/ippc/job?${q}`)).json().catch(() => ({}));
if (!job?.src) { console.error("el servidor no entregó el código del portal:", job?.error || ""); process.exit(1); }
fs.writeFileSync("ippc-portal.mjs", job.src); // efímero: vive solo mientras corre esta tarea
const { Portal, exportarCatalogo, ippcSetVersion } = await import("./ippc-portal.mjs");
if (job.version && typeof job.version === "object" && ippcSetVersion) ippcSetVersion(job.version);
const warp = process.env.WARP || "?";
console.log(`WARP: ${warp} · versión ${job.version?.apkVersion || "de fábrica"}`);

let ultimo = 0;
const P = new Portal({ hosts: job.hosts && job.hosts.length ? job.hosts : undefined, seeds: job.seeds || [],
  log: (...a) => { const s = a.join(" "); console.log(s); if (Date.now() - ultimo > 4000) { ultimo = Date.now(); avance("running", s.slice(0, 200)); } } });
await avance("running", `Leyendo el catálogo del portal desde GitHub (WARP ${warp})…`);
let catalog, report;
try { ({ catalog, report } = await exportarCatalogo(P, { log: (...a) => P.log(...a) })); }
catch (e) { await falla("No se pudo leer el portal desde GitHub: " + (e?.message || e) + (e?.portalCode ? " (" + e.portalCode + ")" : "") + ` · WARP ${warp}`); }

const c = catalog?.counts || {};
console.log(`Leído: ${c.live} canales · ${c.movies} películas · ${c.series} series`);
if (!c.movies && !c.series) await falla(`Llegaron 0 películas y 0 series (${c.live || 0} canales): no se entrega nada · WARP ${warp}`);

await avance("running", "Entregando el catálogo al servidor…");
const r = await fetch(`${TV}/ippc/catalogo?${q}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ catalog, report }) });
const d = await r.json().catch(() => ({}));
if (!r.ok || !d.ok) await falla(`El servidor no aceptó el catálogo (${r.status}): ` + JSON.stringify(d).slice(0, 200));
console.log("Listo:", JSON.stringify(d.counts));
