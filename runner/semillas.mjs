// NOVA · crea semillas (sesiones anónimas de dispositivo) de IPPC en GitHub, sin tu PC (Nova Developers).
// Pide su tarea al puente (código del portal + versión vigente), crea N sesiones como lo hace la app, prueba cada una
// con una búsqueda y se la entrega al puente. Aquí no hay secretos tuyos: solo el número de la tarea.
import fs from "node:fs";
const TV = (process.env.TV_URL || "").replace(/\/+$/, ""), ID = process.env.JOB_ID, T = process.env.JOB_T;
const N = Math.max(1, Math.min(30, parseInt(process.env.N || "12", 10) || 12)), PRESUPUESTO = 8 * 60e3, T0 = Date.now();
if (!TV || !ID || !T) { console.error("faltan TV_URL / JOB_ID / JOB_T"); process.exit(1); }
const q = `id=${encodeURIComponent(ID)}&t=${encodeURIComponent(T)}`;
const fin = (o) => fetch(`${TV}/ippc/sem-fin?${q}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }).catch(() => {});
const job = await (await fetch(`${TV}/ippc/job-sem?${q}`)).json().catch(() => ({}));
if (!job?.src) { console.error("el puente no entregó el código del portal:", job?.error || ""); process.exit(1); }
fs.writeFileSync("ippc-portal.mjs", job.src); // efímero: vive solo mientras corre esta tarea
const { Portal, ippcSetVersion } = await import("./ippc-portal.mjs");
if (job.version && typeof job.version === "object") ippcSetVersion(job.version);
console.log(`WARP: ${process.env.WARP || "?"} · se piden ${N} semillas`);
let bien = 0, mal = 0, ultimo = "";
for (let i = 1; i <= N && Date.now() - T0 < PRESUPUESTO; i++) {
  const P = new Portal({ seeds: [], hosts: job.hosts && job.hosts.length ? job.hosts : undefined });
  try {
    const s = await Promise.race([P.ensureSession(), new Promise((_, r) => setTimeout(() => r(new Error("IPPC no respondió en 40 s")), 40000))]);
    if (!s || s.usesSeed || !s.userToken) throw new Error("IPPC no dio sesión desde este internet");
    if (!(await P.search("a"))) throw new Error("la sesión no respondió a una búsqueda");
    const r = await fetch(`${TV}/ippc/semilla?${q}`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ sn: s.sn, userId: s.userId, userToken: s.userToken, mintedAt: Date.now(), origen: "github" }) });
    const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error("el puente no la recibió: " + (j.error || r.status));
    bien++; console.log(`  ✔ ${i}/${N} entregada (el servidor tiene ${j.total})`);
  } catch (e) { mal++; ultimo = String(e?.message || e).slice(0, 200) + (e?.portalCode ? " (" + e.portalCode + ")" : ""); console.log(`  ✘ ${i}/${N}: ${ultimo}`);
    if (mal >= 4 && !bien) break; } // IPPC bloquea esta salida: no gastar minutos
}
await fin({ bien, mal, ultimo, warp: process.env.WARP || "" });
console.log(`Listo: ${bien} semillas nuevas, ${mal} fallidas.`);
process.exit(0); // el resultado ya quedó en el servidor (/ippc/estado); terminar «bien» evita un correo de GitHub por cada intento
