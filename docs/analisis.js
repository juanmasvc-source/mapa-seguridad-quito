/*
 * Cálculos del mapa de seguridad de Quito. Funciones puras, sin dependencias, para que se
 * puedan probar con Node y usar en el navegador.
 *
 * Cada caso tiene: f (fecha AAAA-MM-DD), h (hora 0-23 o null), lat, lon, sc (subcircuito),
 * d (distrito) y pub (1 si fue en un lugar público).
 */
(function (raiz) {
  "use strict";

  const RADIO_TIERRA_KM = 6371;

  function distanciaKm(lat1, lon1, lat2, lon2) {
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
  }

  function anio(caso) {
    return Number(caso.f.slice(0, 4));
  }

  /** Casos entre dos años, ambos incluidos. */
  function filtrar(casos, desde, hasta) {
    return casos.filter((c) => anio(c) >= desde && anio(c) <= hasta);
  }

  function enRadio(casos, lat, lon, km) {
    return casos.filter((c) => distanciaKm(lat, lon, c.lat, c.lon) <= km);
  }

  /** Cuántos casos hubo en cada franja del día. */
  function franjas(casos) {
    const r = { madrugada: 0, manana: 0, tarde: 0, noche: 0, sinDato: 0 };
    for (const c of casos) {
      if (c.h === null || c.h === undefined) r.sinDato++;
      else if (c.h < 6) r.madrugada++;
      else if (c.h < 12) r.manana++;
      else if (c.h < 18) r.tarde++;
      else r.noche++;
    }
    return r;
  }

  function sumarMeses(fechaIso, meses) {
    const [a, m, d] = fechaIso.split("-").map(Number);
    const fecha = new Date(Date.UTC(a, m - 1 + meses, d));
    return fecha.toISOString().slice(0, 10);
  }

  /** Compara los últimos 12 meses (hasta `fechaFin`) con los 12 anteriores. */
  function tendencia(casos, fechaFin) {
    const hace12 = sumarMeses(fechaFin, -12);
    const hace24 = sumarMeses(fechaFin, -24);
    let ultimos = 0;
    let anteriores = 0;
    for (const c of casos) {
      if (c.f > hace12 && c.f <= fechaFin) ultimos++;
      else if (c.f > hace24 && c.f <= hace12) anteriores++;
    }
    const cambioPct = anteriores === 0 ? null : Math.round(((ultimos - anteriores) / anteriores) * 100);
    return { ultimos12: ultimos, anteriores12: anteriores, cambioPct };
  }

  /**
   * Puntos de referencia para comparar: el centro de cada celda de ~1 km que tuvo al menos un
   * caso en todo el período. Así se compara con zonas habitadas, no con montañas vacías.
   */
  function celdasReferencia(casos, tamano = 0.01) {
    const vistas = new Map();
    for (const c of casos) {
      const i = Math.floor(c.lat / tamano);
      const j = Math.floor(c.lon / tamano);
      const clave = i + ":" + j;
      if (!vistas.has(clave)) vistas.set(clave, { lat: (i + 0.5) * tamano, lon: (j + 0.5) * tamano });
    }
    return [...vistas.values()];
  }

  /** Percentil de un conteo frente a los conteos de referencia, y nivel en tercios. */
  function nivel(conteo, conteosReferencia) {
    if (!conteosReferencia.length) return { percentil: null, nivel: "sin datos" };
    const menores = conteosReferencia.filter((x) => x < conteo).length;
    const iguales = conteosReferencia.filter((x) => x === conteo).length;
    const percentil = Math.round(((menores + iguales / 2) / conteosReferencia.length) * 100);
    const etiqueta = percentil < 34 ? "bajo" : percentil < 67 ? "medio" : "alto";
    return { percentil, nivel: etiqueta };
  }

  function contarPor(casos, campo) {
    const conteo = new Map();
    for (const c of casos) conteo.set(c[campo], (conteo.get(c[campo]) || 0) + 1);
    return conteo;
  }

  /** Los `n` valores de `campo` con más casos. */
  function ranking(casos, campo = "sc", n = 10) {
    return [...contarPor(casos, campo).entries()]
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre))
      .slice(0, n);
  }

  function porAnio(casos) {
    const conteo = contarPor(casos.map((c) => ({ a: anio(c) })), "a");
    return [...conteo.entries()].sort((a, b) => a[0] - b[0]).map(([a, total]) => ({ anio: a, total }));
  }

  /**
   * Informe de la zona alrededor de un punto.
   * opciones: { desde, hasta, radioKm, fechaFin, referencia }
   */
  function informeZona(todos, lat, lon, opciones) {
    const { desde, hasta, radioKm = 1, fechaFin } = opciones;
    const enPeriodo = filtrar(todos, desde, hasta);
    const cerca = enRadio(enPeriodo, lat, lon, radioKm);
    const referencia = opciones.referencia || celdasReferencia(todos);
    const conteos = referencia.map((p) => enRadio(enPeriodo, p.lat, p.lon, radioKm).length);
    const anios = hasta - desde + 1;
    return {
      lat,
      lon,
      radioKm,
      total: cerca.length,
      porAnio: Math.round((cerca.length / anios) * 10) / 10,
      enLugarPublico: cerca.filter((c) => c.pub === 1).length,
      franjas: franjas(cerca),
      tendencia: tendencia(enRadio(todos, lat, lon, radioKm), fechaFin),
      subcircuitos: ranking(cerca, "sc", 3),
      ...nivel(cerca.length, conteos),
    };
  }

  /** Compara dos lugares, por ejemplo dos departamentos para alquilar. */
  function comparar(todos, a, b, opciones) {
    const ia = informeZona(todos, a.lat, a.lon, opciones);
    const ib = informeZona(todos, b.lat, b.lon, opciones);
    let menor = "empate";
    if (ia.total < ib.total) menor = "a";
    else if (ib.total < ia.total) menor = "b";
    return { a: ia, b: ib, menosCasos: menor };
  }

  const FRANJAS = {
    todo: { nombre: "Todo el día", horas: null },
    noche: { nombre: "Noche (18 a 6 h)", horas: (h) => h >= 18 || h < 6 },
    dia: { nombre: "Día (6 a 18 h)", horas: (h) => h >= 6 && h < 18 },
    madrugada: { nombre: "Madrugada (0 a 6 h)", horas: (h) => h < 6 },
  };

  /** Casos de una franja horaria. Los casos sin hora solo cuentan en "todo". */
  function filtrarPorHora(casos, franja) {
    const f = FRANJAS[franja];
    if (!f || !f.horas) return casos;
    return casos.filter((c) => c.h !== null && c.h !== undefined && f.horas(c.h));
  }

  /** Guarda la consulta en el enlace (después de #) para compartirla. */
  function aEnlace(estado) {
    const partes = [];
    if (estado.lugares && estado.lugares.length) {
      partes.push("p=" + estado.lugares.map((l) => `${l.lat.toFixed(4)},${l.lon.toFixed(4)}`).join(";"));
    }
    for (const clave of ["desde", "hasta", "radio", "hora"]) {
      if (estado[clave] !== undefined && estado[clave] !== null) partes.push(`${clave}=${encodeURIComponent(estado[clave])}`);
    }
    return "#" + partes.join("&");
  }

  /** Texto sin tildes ni mayúsculas, para comparar nombres de barrios. */
  function sinTildes(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  const MINUSCULAS = new Set(["de", "del", "la", "las", "los", "el", "y"]);

  /** "LADERAS DE SAN FRANCISCO" → "Laderas de San Francisco". */
  function nombrePropio(texto) {
    return String(texto || "").toLowerCase().split(" ").filter(Boolean)
      .map((p, i) => (i && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(" ");
  }

  /**
   * Barrios sacados de los propios datos: cada subcircuito policial sin su número ("LA MARISCAL 3" →
   * "La Mariscal"), con el punto medio de sus casos. Sirven para buscar sin depender de internet.
   */
  function barrios(casos, minimo = 2) {
    const grupos = new Map();
    for (const c of casos) {
      const base = String(c.sc || "").replace(/\s+\d+$/, "").trim();
      if (!base || base === "SIN DATO" || /[<>]/.test(base)) continue;
      const g = grupos.get(base) || { lat: 0, lon: 0, total: 0 };
      g.lat += c.lat; g.lon += c.lon; g.total++;
      grupos.set(base, g);
    }
    return [...grupos].filter(([, g]) => g.total >= minimo)
      .map(([base, g]) => ({ nombre: nombrePropio(base), lat: g.lat / g.total, lon: g.lon / g.total, total: g.total }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  /** El barrio que mejor coincide con lo escrito: igual, luego que empiece así, luego que lo contenga. */
  function buscarBarrio(lista, texto) {
    const q = sinTildes(texto);
    if (q.length < 3) return null;
    const con = lista.map((b) => ({ b, n: sinTildes(b.nombre) }));
    const hallado = con.find((x) => x.n === q) || con.find((x) => x.n.startsWith(q)) || con.find((x) => x.n.includes(q));
    return hallado ? hallado.b : null;
  }

  /** El barrio más cercano a un punto, si hay uno a menos de `maxKm`. */
  function barrioCercano(lista, lat, lon, maxKm = 1.5) {
    let mejor = null;
    let distancia = Infinity;
    for (const b of lista) {
      const d = distanciaKm(lat, lon, b.lat, b.lon);
      if (d < distancia) { distancia = d; mejor = b; }
    }
    return distancia <= maxKm ? mejor : null;
  }

  /**
   * Distrito policial de un punto: el que más se repite entre los casos cercanos. Es mejor guía que el
   * centro más cercano, porque los distritos no son redondos (Cumbayá queda lejos del centro de Tumbaco).
   */
  function distritoCercano(casos, lat, lon, radioKm = 2) {
    const conteo = new Map();
    for (const c of casos) {
      if (!c.d || distanciaKm(lat, lon, c.lat, c.lon) > radioKm) continue;
      conteo.set(c.d, (conteo.get(c.d) || 0) + 1);
    }
    let mejor = null;
    let max = 0;
    for (const [d, n] of conteo) if (n > max) { max = n; mejor = d; }
    return mejor;
  }

  /** Lee una consulta compartida. Ignora lo que no entiende. */
  function deEnlace(hash) {
    const estado = { lugares: [] };
    for (const parte of String(hash || "").replace(/^#/, "").split("&")) {
      const [clave, valor = ""] = parte.split("=");
      const texto = decodeURIComponent(valor);
      if (clave === "p") {
        estado.lugares = texto.split(";").slice(0, 2).map((par) => par.split(",").map(Number))
          .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
          .map(([lat, lon]) => ({ lat, lon }));
      } else if (clave === "desde" || clave === "hasta") {
        const n = Number(texto);
        if (Number.isInteger(n) && n > 1900 && n < 2200) estado[clave] = n;
      } else if (clave === "radio") {
        if (["0.5", "1", "2"].includes(texto)) estado.radio = texto;
      } else if (clave === "hora" && FRANJAS[texto]) {
        estado.hora = texto;
      }
    }
    return estado;
  }

  const Analisis = {
    FRANJAS, filtrarPorHora, aEnlace, deEnlace, sinTildes, nombrePropio, barrios, buscarBarrio, barrioCercano, distritoCercano,
    distanciaKm, filtrar, enRadio, franjas, tendencia, celdasReferencia, nivel,
    ranking, porAnio, informeZona, comparar, sumarMeses,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Analisis;
  else raiz.Analisis = Analisis;
})(typeof window !== "undefined" ? window : globalThis);
