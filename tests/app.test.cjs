// Prueba la interfaz (app.js) con un DOM y un Leaflet simulados, sin navegador.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function elemento(id) {
  return {
    id, textContent: "", innerHTML: "", value: "", checked: false, opciones: [], oyentes: {},
    add(op) { this.opciones.push(op); if (!this.value) this.value = String(op.value); },
    addEventListener(tipo, fn) { this.oyentes[tipo] = fn; },
  };
}

function cargarApp(datos, { hash = "", robos = null } = {}) {
  const ids = ["resumen-datos", "fuente", "desde", "hasta", "radio", "hora", "modo-comparar", "instruccion", "informe", "ranking", "buscar", "direccion", "barrios", "mi-ubicacion", "robos", "fuente-robos", "capa-homicidios", "capa-robos"];
  const elementos = Object.fromEntries(ids.map((id) => [id, elemento(id)]));
  elementos.radio.value = "1";
  elementos["capa-homicidios"].checked = true;
  let clicMapa = null;
  const capa = () => ({ enMapa: false, addTo() { this.enMapa = true; return this; }, remove() { this.enMapa = false; }, bindTooltip(t) { this.tooltip = t; return this; }, setLatLngs(p) { this.puntos = p; } });
  const circulos = [];
  const grupo = capa();
  const calor = capa();
  const L = {
    map: () => ({ setView() { return this; }, on(tipo, fn) { if (tipo === "click") clicMapa = fn; } }),
    tileLayer: capa, heatLayer: () => calor, circle: capa, marker: capa, layerGroup: () => grupo,
    circleMarker: () => { const c = capa(); circulos.push(c); return c; },
  };
  const ventana = { DATOS_HOMICIDIOS: datos, DATOS_ROBOS: robos };
  const historial = [];
  const contexto = vm.createContext({
    window: ventana, document: { getElementById: (id) => elementos[id] }, L,
    location: { hash, href: "https://ejemplo.github.io/mapa/" + hash },
    history: { replaceState: (_a, _b, url) => historial.push(url) },
    Option: function (texto, valor) { this.text = texto; this.value = valor; }, console,
  });
  const web = path.join(__dirname, "..", "docs");
  vm.runInContext(fs.readFileSync(path.join(web, "analisis.js"), "utf8").replace("typeof module !== \"undefined\" && module.exports", "false"), contexto);
  vm.runInContext(fs.readFileSync(path.join(web, "app.js"), "utf8"), contexto);
  return { elementos, clic: (lat, lng) => clicMapa({ latlng: { lat, lng } }), calor, historial, grupo, circulos };
}

const DATOS = {
  meta: { total: 3, desde: "2024-01-10", hasta: "2026-11-30", fuente: "Prueba" },
  casos: [
    { f: "2024-01-10", h: 2, lat: -0.203, lon: -78.49, sc: "MARISCAL 1", d: "EUGENIO ESPEJO", pub: 1 },
    { f: "2025-05-05", h: 21, lat: -0.3, lon: -78.555, sc: "<b>QUITUMBE</b>", d: "QUITUMBE", pub: 0 },
    { f: "2026-03-03", h: 14, lat: -0.3, lon: -78.555, sc: "<b>QUITUMBE</b>", d: "QUITUMBE", pub: 1 },
  ],
};

test("carga, dibuja el calor y el ranking", () => {
  const app = cargarApp(DATOS);
  assert.match(app.elementos["resumen-datos"].textContent, /3 homicidios intencionales en Quito/);
  assert.equal(app.calor.puntos.length, 3);
  assert.match(app.elementos.ranking.innerHTML, /Subcircuitos con más casos/);
  // Los nombres que vienen de los datos se escapan.
  assert.ok(!app.elementos.ranking.innerHTML.includes("<b>QUITUMBE</b>"));
  assert.ok(app.elementos.ranking.innerHTML.includes("&lt;b&gt;QUITUMBE&lt;/b&gt;"));
});

test("un clic muestra el informe de la zona", () => {
  const app = cargarApp(DATOS);
  app.clic(-0.3, -78.555);
  const html = app.elementos.informe.innerHTML;
  assert.match(html, /<span class="cifra">2<\/span> homicidios a 1 km de 2024 a 2026/);
  assert.match(html, /Nivel alto/);
});

test("modo comparar muestra A y B", () => {
  const app = cargarApp(DATOS);
  app.elementos["modo-comparar"].checked = true;
  app.elementos["modo-comparar"].oyentes.change();
  app.clic(-0.203, -78.49);
  assert.match(app.elementos.instruccion.textContent, /segundo lugar/);
  app.clic(-0.3, -78.555);
  const html = app.elementos.informe.innerHTML;
  assert.match(html, /Comparación/);
  assert.match(html, /tuvo 1 homicidios menos cerca/);
});

test("sin datos muestra cómo generarlos", () => {
  const app = cargarApp({ meta: {}, casos: [] });
  assert.match(app.elementos["resumen-datos"].textContent, /preparar_datos\.py/);
});

test("filtro por hora cambia el mapa de calor", () => {
  const app = cargarApp(DATOS);
  assert.equal(app.calor.puntos.length, 3);
  app.elementos.hora.value = "noche";
  app.elementos.hora.oyentes.change();
  assert.equal(app.calor.puntos.length, 2); // 2 h y 21 h
  assert.match(app.historial.at(-1), /hora=noche/);
});

test("abre una consulta compartida por enlace y ofrece compartirla", () => {
  const app = cargarApp(DATOS, { hash: "#p=-0.3000,-78.5550&desde=2025&hasta=2026&radio=1&hora=todo" });
  const html = app.elementos.informe.innerHTML;
  assert.match(html, /Lugar compartido/);
  assert.match(html, /<span class="cifra">2<\/span> homicidios a 1 km de 2025 a 2026/);
  assert.match(html, /https:\/\/wa\.me\/\?text=/);
  assert.match(decodeURIComponent(html.match(/wa\.me\/\?text=([^"]+)/)[1]), /mapa\/#p=-0\.3000,-78\.5550/);
});

test("busca un barrio de los datos sin internet y nombra el punto tocado", async () => {
  const datos = { ...DATOS, casos: [...DATOS.casos, { f: "2025-01-01", h: 3, lat: -0.205, lon: -78.492, sc: "MARISCAL 2", d: "EUGENIO ESPEJO", pub: 1 }] };
  const app = cargarApp(datos);
  assert.match(app.elementos.barrios.innerHTML, /<option value="Mariscal">/);
  app.elementos.direccion.value = "mariscal";
  await app.elementos.buscar.oyentes.submit({ preventDefault() {} });
  assert.match(app.elementos.informe.innerHTML, /<h3>Mariscal<\/h3>/);
  app.clic(-0.2045, -78.4915);
  assert.match(app.elementos.informe.innerHTML, /<h3>Cerca de Mariscal<\/h3>/);
});

test("si la búsqueda en internet falla, lo dice sin romperse", async () => {
  const app = cargarApp(DATOS);
  app.elementos.direccion.value = "Calle que no existe";
  await app.elementos.buscar.oyentes.submit({ preventDefault() {} });
  assert.match(app.elementos.instruccion.textContent, /Elige un barrio de la lista o toca el mapa/);
});

test("la capa de robos muestra un círculo por zona, con su tabla y su fuente", () => {
  const contexto = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "docs", "robos.js"), "utf8"), contexto);
  const robos = contexto.window.DATOS_ROBOS;
  const app = cargarApp(DATOS, { robos });
  assert.equal(app.circulos.length, 10);
  assert.match(app.circulos[0].tooltip, /Eugenio Espejo: 1\.532 robos de enero a mayo 2025 \(-3% que en 2024\)/);
  assert.equal(app.grupo.enMapa, false);
  assert.equal(app.elementos.robos.innerHTML, "");
  assert.match(app.elementos["fuente-robos"].textContent, /Policía Nacional/);

  app.elementos["capa-robos"].checked = true;
  app.elementos["capa-robos"].oyentes.change();
  assert.equal(app.grupo.enMapa, true);
  const html = app.elementos.robos.innerHTML;
  assert.match(html, /<td>La Mariscal<\/td><td class="num">531<\/td><td class="num sube">\+14%<\/td>/);
  assert.match(html, /<td>Todo Quito<\/td><td class="num">6\.207<\/td>/);
  assert.match(html, /Robo a domicilios<\/td><td class="num">357<\/td><td class="num baja">-14%/);
  assert.match(html, /Boletin_Junio_2025\.pdf/);

  app.elementos["capa-homicidios"].checked = false;
  app.elementos["capa-homicidios"].oyentes.change();
  assert.equal(app.calor.enMapa, false);
});

test("los totales de robos por zona y por tipo coinciden con el boletín", () => {
  const contexto = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "docs", "robos.js"), "utf8"), contexto);
  const r = contexto.window.DATOS_ROBOS;
  const suma = (lista, k) => lista.reduce((s, x) => s + x[k], 0);
  // Boletín #13, página 3: 6.133 robos de enero a mayo de 2024 y 6.207 en 2025.
  for (const lista of [r.porZona, r.porTipo]) {
    assert.equal(suma(lista, "a2024"), 6133);
    assert.equal(suma(lista, "a2025"), 6207);
  }
});

test("el informe del lugar suma los robos de su zona, sin decir que son de ese punto", () => {
  const contexto = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "docs", "robos.js"), "utf8"), contexto);
  const app = cargarApp(DATOS, { robos: contexto.window.DATOS_ROBOS });
  app.clic(-0.3, -78.555);
  const html = app.elementos.informe.innerHTML;
  assert.match(html, /<span class="cifra">2<\/span> homicidios/);
  assert.match(html, /Robos en la zona Quitumbe:<\/strong> 713 de enero a mayo 2025/);
  assert.match(html, /no solo de este punto/);
  const sin = cargarApp(DATOS);
  sin.clic(-0.3, -78.555);
  assert.ok(!sin.elementos.informe.innerHTML.includes("Robos en la zona"));
});
