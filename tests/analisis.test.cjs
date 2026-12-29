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

test("filtrar por franja horaria", () => {
  assert.equal(A.filtrarPorHora(CASOS, "todo").length, 6);
  assert.equal(A.filtrarPorHora(CASOS, "noche").length, 3); // 2, 20 y 23 h
  assert.equal(A.filtrarPorHora(CASOS, "dia").length, 2);
  assert.equal(A.filtrarPorHora(CASOS, "madrugada").length, 1);
  assert.equal(A.filtrarPorHora(CASOS, "inventada").length, 6);
});

test("enlace para compartir, ida y vuelta", () => {
  const estado = { lugares: [MARISCAL, QUITUMBE], desde: 2024, hasta: 2026, radio: "1", hora: "noche" };
  const enlace = A.aEnlace(estado);
  assert.equal(enlace, "#p=-0.2030,-78.4900;-0.3000,-78.5550&desde=2024&hasta=2026&radio=1&hora=noche");
  const leido = A.deEnlace(enlace);
  assert.deepEqual(leido, { lugares: [{ lat: -0.203, lon: -78.49 }, { lat: -0.3, lon: -78.555 }], desde: 2024, hasta: 2026, radio: "1", hora: "noche" });
});

test("un enlace raro no rompe nada", () => {
  assert.deepEqual(A.deEnlace("#p=abc;1,2,3&desde=hola&radio=99&hora=<script>&x=1"), { lugares: [{ lat: 1, lon: 2 }] });
  assert.deepEqual(A.deEnlace(""), { lugares: [] });
});

test("barrios desde los subcircuitos, búsqueda sin tildes y el más cercano", () => {
  const casos = [
    { lat: -0.20, lon: -78.49, sc: "LA MARISCAL 1" }, { lat: -0.21, lon: -78.50, sc: "LA MARISCAL 3" },
    { lat: -0.30, lon: -78.55, sc: "GUAMANÍ 1" }, { lat: -0.31, lon: -78.56, sc: "GUAMANÍ 2" },
    { lat: -0.1, lon: -78.4, sc: "SIN DATO" }, { lat: -0.1, lon: -78.4, sc: "SIN DATO" }, { lat: -0.4, lon: -78.6, sc: "SOLO 1" },
  ];
  const lista = A.barrios(casos);
  assert.deepEqual(lista.map((b) => b.nombre), ["Guamaní", "La Mariscal"]);
  assert.ok(Math.abs(lista[1].lat - -0.205) < 1e-9);
  assert.equal(A.buscarBarrio(lista, "guamani").nombre, "Guamaní");
  assert.equal(A.buscarBarrio(lista, "Marisc").nombre, "La Mariscal");
  assert.equal(A.buscarBarrio(lista, "la"), null);
  assert.equal(A.buscarBarrio(lista, "Cumbayá"), null);
  assert.equal(A.barrioCercano(lista, -0.206, -78.494).nombre, "La Mariscal");
  assert.equal(A.barrioCercano(lista, 0.5, -78.0), null);
  assert.equal(A.nombrePropio("LADERAS DE SAN FRANCISCO"), "Laderas de San Francisco");
});
