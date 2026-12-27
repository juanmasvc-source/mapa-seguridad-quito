const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../docs/analisis.js");

// Un punto en La Mariscal y otro en Quitumbe (unos 15 km de distancia).
const MARISCAL = { lat: -0.203, lon: -78.49 };
const QUITUMBE = { lat: -0.3, lon: -78.555 };

function caso(f, h, punto, extra = {}) {
  return { f, h, lat: punto.lat, lon: punto.lon, sc: "SC", d: "D", pub: 1, ...extra };
}

const CASOS = [
  caso("2024-03-01", 2, MARISCAL, { sc: "MARISCAL 1" }),
  caso("2025-06-10", 20, MARISCAL, { sc: "MARISCAL 1", pub: 0 }),
  caso("2025-12-01", 14, QUITUMBE, { sc: "QUITUMBE 2" }),
  caso("2026-01-05", 23, QUITUMBE, { sc: "QUITUMBE 2" }),
  caso("2026-05-05", null, QUITUMBE, { sc: "QUITUMBE 2" }),
  caso("2026-07-07", 9, QUITUMBE, { sc: "QUITUMBE 3" }),
];

test("distancia entre La Mariscal y Quitumbe", () => {
  const km = A.distanciaKm(MARISCAL.lat, MARISCAL.lon, QUITUMBE.lat, QUITUMBE.lon);
  assert.ok(km > 12 && km < 14, `distancia ${km}`);
  assert.equal(A.distanciaKm(1, 1, 1, 1), 0);
});

test("filtrar por años incluye los extremos", () => {
  assert.equal(A.filtrar(CASOS, 2025, 2025).length, 2);
  assert.equal(A.filtrar(CASOS, 2024, 2026).length, 6);
});

test("franjas del día", () => {
  assert.deepEqual(A.franjas(CASOS), { madrugada: 1, manana: 1, tarde: 1, noche: 2, sinDato: 1 });
});

test("tendencia de 12 meses", () => {
  const t = A.tendencia(CASOS, "2026-11-30");
  // Últimos 12 meses: 2025-12-01 a 2026-11-30 → 4 casos. Anteriores: 2024-12-01 a 2025-11-30 → 1.
  assert.equal(t.ultimos12, 4);
  assert.equal(t.anteriores12, 1);
  assert.equal(t.cambioPct, 300);
  assert.equal(A.tendencia([], "2026-11-30").cambioPct, null);
});

test("sumar meses respeta el cambio de año", () => {
  assert.equal(A.sumarMeses("2026-01-15", -12), "2025-01-15");
  assert.equal(A.sumarMeses("2026-01-15", -1), "2025-12-15");
});

test("nivel por percentil", () => {
  assert.deepEqual(A.nivel(0, [0, 5, 10]), { percentil: 17, nivel: "bajo" });
  assert.equal(A.nivel(10, [0, 5, 10]).nivel, "alto");
  assert.equal(A.nivel(3, []).nivel, "sin datos");
});

test("ranking de subcircuitos", () => {
  const r = A.ranking(CASOS, "sc", 2);
  assert.deepEqual(r, [{ nombre: "QUITUMBE 2", total: 3 }, { nombre: "MARISCAL 1", total: 2 }]);
});

test("casos por año", () => {
  assert.deepEqual(A.porAnio(CASOS), [{ anio: 2024, total: 1 }, { anio: 2025, total: 2 }, { anio: 2026, total: 3 }]);
});

test("informe de una zona", () => {
  const inf = A.informeZona(CASOS, MARISCAL.lat, MARISCAL.lon, { desde: 2024, hasta: 2026, radioKm: 1, fechaFin: "2026-11-30" });
  assert.equal(inf.total, 2);
  assert.equal(inf.enLugarPublico, 1);
  assert.equal(inf.porAnio, 0.7);
  assert.equal(inf.subcircuitos[0].nombre, "MARISCAL 1");
  assert.equal(inf.nivel, "bajo");
});

test("comparar dos lugares", () => {
  const r = A.comparar(CASOS, MARISCAL, QUITUMBE, { desde: 2024, hasta: 2026, radioKm: 1, fechaFin: "2026-11-30" });
  assert.equal(r.a.total, 2);
  assert.equal(r.b.total, 4);
  assert.equal(r.menosCasos, "a");
});

test("celdas de referencia sin repetir", () => {
  const celdas = A.celdasReferencia(CASOS);
  assert.equal(celdas.length, 2);
});
