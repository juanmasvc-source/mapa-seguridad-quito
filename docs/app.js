/* Interfaz del mapa. Los cálculos están en analisis.js. */
(function () {
  "use strict";

  const datos = window.DATOS_HOMICIDIOS;
  const A = window.Analisis;
  const $ = (id) => document.getElementById(id);
  const QUITO = [-0.2, -78.5];

  if (!datos || !datos.casos.length) {
    $("resumen-datos").textContent = "No hay datos. Ejecuta preparar_datos.py para generar docs/datos.js.";
    return;
  }

  const casos = datos.casos;
  const meta = datos.meta;
  const referencia = A.celdasReferencia(casos);
  // Barrios de los propios datos: la búsqueda los encuentra aunque no haya internet para Nominatim.
  const listaBarrios = A.barrios(casos);
  if ($("barrios")) $("barrios").innerHTML = listaBarrios.map((b) => `<option value="${escapar(b.nombre)}"></option>`).join("");
  const anioMin = Number(meta.desde.slice(0, 4));
  const anioMax = Number(meta.hasta.slice(0, 4));

  $("resumen-datos").textContent =
    `${meta.total.toLocaleString("es-EC")} homicidios intencionales en Quito, del ${fechaLarga(meta.desde)} al ${fechaLarga(meta.hasta)}.`;
  $("fuente").textContent = meta.fuente;
  const robos = window.DATOS_ROBOS;
  if ($("fuente-robos")) $("fuente-robos").textContent = robos ? robos.fuente : "no cargados";

  for (let a = anioMin; a <= anioMax; a++) {
    $("desde").add(new Option(a, a));
    $("hasta").add(new Option(a, a));
  }
  $("desde").value = Math.max(anioMin, anioMax - 2); // últimos 3 años por defecto
  $("hasta").value = anioMax;
  for (const [clave, f] of Object.entries(A.FRANJAS)) $("hora").add(new Option(f.nombre, clave));
  $("hora").value = "todo";

  // Una consulta compartida por enlace (#p=...&desde=...) abre igual que la dejó quien la envió.
  const compartido = A.deEnlace(typeof location !== "undefined" ? location.hash : "");
  if (compartido.desde) $("desde").value = Math.min(Math.max(compartido.desde, anioMin), anioMax);
  if (compartido.hasta) $("hasta").value = Math.min(Math.max(compartido.hasta, anioMin), anioMax);
  if (compartido.radio) $("radio").value = compartido.radio;
  if (compartido.hora) $("hora").value = compartido.hora;
  if (compartido.lugares.length === 2) $("modo-comparar").checked = true;

  const mapa = L.map("mapa").setView(QUITO, 12);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapa);
  const calor = L.heatLayer([], { radius: 18, blur: 20, maxZoom: 15 }).addTo(mapa);

  // Robos: solo hay cifras por administración zonal, así que se dibuja un círculo por zona, con otro color.
  const capaRobos = L.layerGroup();
  if (robos) {
    const maximo = Math.max(...robos.porZona.map((z) => z.a2025));
    for (const z of robos.porZona) {
      L.circleMarker([z.lat, z.lon], {
        radius: 8 + 26 * Math.sqrt(z.a2025 / maximo), color: "#d9480f", weight: 2, fillColor: "#d9480f", fillOpacity: 0.3,
      }).bindTooltip(`${escapar(z.zona)}: ${z.a2025.toLocaleString("es-EC")} robos de ${robos.periodo} ${robos.anios[1]} (${textoCambio(z.a2024, z.a2025)} que en ${robos.anios[0]})`)
        .addTo(capaRobos);
    }
  }

  // Distrito policial (en los homicidios) → administración zonal (en los robos). La Mariscal no tiene distrito
  // propio, así que se reconoce por el barrio más cercano.
  const ZONA_DE_DISTRITO = {
    "ELOY ALFARO": "Eloy Alfaro", QUITUMBE: "Quitumbe", "LA DELICIA": "La Delicia", "EUGENIO ESPEJO": "Eugenio Espejo",
    "MANUELA SÁENZ": "Manuela Sáenz", "CALDERÓN": "Calderón", TUMBACO: "Tumbaco", "LOS CHILLOS": "Los Chillos", NANEGAL: "Chocó Andino",
  };

  function zonaDeRobos(lat, lon) {
    if (!robos) return null;
    const barrio = A.barrioCercano(listaBarrios, lat, lon, 0.9);
    let nombre = barrio && barrio.nombre === "La Mariscal" ? "La Mariscal" : ZONA_DE_DISTRITO[A.distritoCercano(casos, lat, lon)];
    if (!nombre) {
      let menor = Infinity;
      for (const z of robos.porZona) {
        const d = A.distanciaKm(lat, lon, z.lat, z.lon);
        if (d < menor) { menor = d; nombre = z.zona; }
      }
    }
    return robos.porZona.find((z) => z.zona === nombre) || null;
  }

  function lineaRobos(lugar) {
    const z = zonaDeRobos(lugar.lat, lugar.lon);
    if (!z) return "";
    const total = robos.porZona.reduce((s, x) => s + x.a2025, 0);
    const pct = z.a2024 ? Math.round(((z.a2025 - z.a2024) / z.a2024) * 100) : 0;
    return `<div class="robos-zona"><span class="muestra robos"></span><div>
      <strong>Robos en la zona ${escapar(z.zona)}:</strong> ${z.a2025.toLocaleString("es-EC")} de ${robos.periodo} ${robos.anios[1]}
      (<span class="${pct > 0 ? "sube" : pct < 0 ? "baja" : ""}">${textoCambio(z.a2024, z.a2025)}</span> que en ${robos.anios[0]}),
      el ${Math.round((z.a2025 / total) * 100)}% de los robos de Quito. Es la cifra de toda la administración zonal, no solo de este punto.</div></div>`;
  }

  function textoCambio(antes, ahora) {
    if (!antes) return "sin dato anterior";
    const pct = Math.round(((ahora - antes) / antes) * 100);
    return pct === 0 ? "igual" : `${pct > 0 ? "+" : ""}${pct}%`;
  }

  let lugares = compartido.lugares.map((l, i) => ({ ...l, nombre: compartido.lugares.length === 2 ? (i ? "Lugar B" : "Lugar A") : "Lugar compartido" }));
  let marcas = [];

  function opciones() {
    let desde = Number($("desde").value);
    let hasta = Number($("hasta").value);
    if (desde > hasta) [desde, hasta] = [hasta, desde];
    return { desde, hasta, radioKm: Number($("radio").value), fechaFin: meta.hasta, referencia };
  }

  function fechaLarga(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }

  function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  /** Casos de la franja horaria elegida: así se ve por dónde es más riesgoso pasar de noche. */
  function activos() {
    return A.filtrarPorHora(casos, $("hora").value || "todo");
  }

  function enlaceActual() {
    const o = opciones();
    return A.aEnlace({ lugares, desde: o.desde, hasta: o.hasta, radio: $("radio").value, hora: $("hora").value });
  }

  function guardarEnlace() {
    if (typeof history !== "undefined" && history.replaceState) history.replaceState(null, "", enlaceActual());
  }

  function botonCompartir(texto) {
    const base = typeof location !== "undefined" ? location.href.split("#")[0] : "";
    const url = "https://wa.me/?text=" + encodeURIComponent(texto + " " + base + enlaceActual());
    return `<p><a class="compartir" href="${url}" target="_blank" rel="noopener">Compartir por WhatsApp</a></p>`;
  }

  function dibujarCalor() {
    const o = opciones();
    calor.setLatLngs(A.filtrar(activos(), o.desde, o.hasta).map((c) => [c.lat, c.lon, 0.6]));
  }

  function textoTendencia(t) {
    if (t.cambioPct === null) return t.ultimos12 ? `${t.ultimos12} casos en los últimos 12 meses (antes no hubo).` : "Sin casos en los últimos 24 meses.";
    if (t.cambioPct === 0) return `Igual que el año anterior (${t.ultimos12} casos).`;
    const sube = t.cambioPct > 0;
    return `${sube ? "Subió" : "Bajó"} ${Math.abs(t.cambioPct)}% en los últimos 12 meses (${t.anteriores12} → ${t.ultimos12}).`;
  }

  function barras(franjas, total) {
    const nombres = { madrugada: "0 a 6 h", manana: "6 a 12 h", tarde: "12 a 18 h", noche: "18 a 24 h" };
    return Object.entries(nombres).map(([clave, nombre]) => {
      const n = franjas[clave];
      const ancho = total ? Math.round((n / total) * 100) : 0;
      return `<div class="barra"><span>${nombre}</span><div><span class="relleno" style="width:${ancho}%"></span></div><span>${n}</span></div>`;
    }).join("");
  }

  function tarjetaInforme(inf, titulo, lugarRobos) {
    const o = opciones();
    const periodo = o.desde === o.hasta ? `en ${o.desde}` : `de ${o.desde} a ${o.hasta}`;
    const radio = inf.radioKm < 1 ? `${inf.radioKm * 1000} m` : `${inf.radioKm} km`;
    const peor = Object.entries({ madrugada: "la madrugada", manana: "la mañana", tarde: "la tarde", noche: "la noche" })
      .sort((a, b) => inf.franjas[b[0]] - inf.franjas[a[0]])[0];
    return `
      <div class="tarjeta">
        <h3>${escapar(titulo)}</h3>
        <p><span class="nivel ${inf.nivel}">Nivel ${inf.nivel}</span>
           <span class="mini">más casos que el ${inf.percentil}% de las zonas de Quito</span></p>
        <p><span class="cifra">${inf.total}</span> homicidios a ${radio} ${periodo} (${inf.porAnio} por año).</p>
        <p>${textoTendencia(inf.tendencia)}</p>
        ${inf.total ? `<p>${inf.enLugarPublico} de ${inf.total} fueron en la vía pública u otro lugar público. Hora con más casos: ${peor[1]}.</p>
        ${barras(inf.franjas, inf.total)}` : ""}
        ${inf.subcircuitos.length ? `<p class="mini">Subcircuitos policiales: ${inf.subcircuitos.map((s) => escapar(s.nombre)).join(", ")}.</p>` : ""}
        ${lugarRobos ? lineaRobos(lugarRobos) : ""}
      </div>`;
  }

  function dibujarInforme() {
    const o = opciones();
    if (!lugares.length) {
      $("informe").innerHTML = "";
      return;
    }
    if (lugares.length === 2) {
      const r = A.comparar(activos(), lugares[0], lugares[1], o);
      const veredicto = r.menosCasos === "empate"
        ? "Los dos lugares tienen la misma cantidad de casos."
        : `${escapar(lugares[r.menosCasos === "a" ? 0 : 1].nombre)} tuvo ${Math.abs(r.a.total - r.b.total)} homicidios menos cerca.`;
      $("informe").innerHTML = `
        <div class="tarjeta">
          <h3>Comparación</h3>
          <p>${veredicto}</p>
          <table class="comparacion">
            <tr><th></th><th>A</th><th>B</th></tr>
            <tr><td>Nivel</td><td>${r.a.nivel}</td><td>${r.b.nivel}</td></tr>
            <tr><td>Casos</td><td>${r.a.total}</td><td>${r.b.total}</td></tr>
            <tr><td>Por año</td><td>${r.a.porAnio}</td><td>${r.b.porAnio}</td></tr>
            <tr><td>Últimos 12 meses</td><td>${r.a.tendencia.ultimos12}</td><td>${r.b.tendencia.ultimos12}</td></tr>
            <tr><td>De noche (18 a 6 h)</td><td>${r.a.franjas.noche + r.a.franjas.madrugada}</td><td>${r.b.franjas.noche + r.b.franjas.madrugada}</td></tr>
          </table>
        </div>
        ${botonCompartir(`Comparé dos lugares de Quito: A tuvo ${r.a.total} homicidios cerca y B tuvo ${r.b.total} (${o.desde}-${o.hasta}).`)}
        ${tarjetaInforme(r.a, "A: " + lugares[0].nombre, lugares[0])}
        ${tarjetaInforme(r.b, "B: " + lugares[1].nombre, lugares[1])}`;
      return;
    }
    const lugar = lugares[0];
    const inf = A.informeZona(activos(), lugar.lat, lugar.lon, o);
    $("informe").innerHTML = tarjetaInforme(inf, lugar.nombre, lugar)
      + botonCompartir(`Esta zona de Quito tuvo ${inf.total} homicidios a ${inf.radioKm} km (${o.desde}-${o.hasta}), nivel ${inf.nivel}.`);
  }

  function dibujarRobos() {
    if (!robos || !$("robos")) return;
    if (!$("capa-robos") || !$("capa-robos").checked) {
      $("robos").innerHTML = "";
      return;
    }
    const [antes, ahora] = robos.anios;
    const fila = (nombre, a, b) => {
      const pct = a ? Math.round(((b - a) / a) * 100) : 0;
      return `<tr><td>${escapar(nombre)}</td><td class="num">${b.toLocaleString("es-EC")}</td><td class="num ${pct > 0 ? "sube" : pct < 0 ? "baja" : ""}">${textoCambio(a, b)}</td></tr>`;
    };
    const total = (k) => robos.porZona.reduce((s, z) => s + z[k], 0);
    $("robos").innerHTML = `
      <div class="tarjeta">
        <h3>Robos por administración zonal</h3>
        <p class="mini">De ${robos.periodo} de ${ahora}, frente al mismo periodo de ${antes}. Cada círculo naranja es toda la zona, no el lugar del robo.</p>
        <table class="robos-tabla"><tr><th>Zona</th><th class="num">${ahora}</th><th class="num">vs ${antes}</th></tr>
          ${robos.porZona.map((z) => fila(z.zona, z.a2024, z.a2025)).join("")}
          ${fila("Todo Quito", total("a2024"), total("a2025"))}
        </table>
        <h3 style="margin-top:.8rem">Por tipo de robo, todo Quito</h3>
        <table class="robos-tabla">${robos.porTipo.map((t) => fila(t.tipo, t.a2024, t.a2025)).join("")}</table>
        <p class="mini">Fuente: ${escapar(robos.fuente)}. Corte: ${fechaLarga(robos.corte)}. <a href="${escapar(robos.url)}" target="_blank" rel="noopener">Ver el boletín</a>.</p>
      </div>`;
  }

  function capas() {
    if ($("capa-homicidios")) {
      if ($("capa-homicidios").checked) calor.addTo(mapa);
      else calor.remove();
    }
    if ($("capa-robos")) {
      if ($("capa-robos").checked) capaRobos.addTo(mapa);
      else capaRobos.remove();
    }
    dibujarRobos();
  }

  function dibujarRanking() {
    const o = opciones();
    const enPeriodo = A.filtrar(activos(), o.desde, o.hasta);
    const top = A.ranking(enPeriodo, "sc", 10);
    const anios = A.porAnio(casos);
    const maximo = Math.max(...anios.map((x) => x.total));
    $("ranking").innerHTML = `
      <div class="tarjeta">
        <h3>Subcircuitos con más casos (${o.desde}${o.hasta !== o.desde ? "–" + o.hasta : ""})</h3>
        <ol class="lista">${top.map((s) => `<li>${escapar(s.nombre)}: ${s.total}</li>`).join("")}</ol>
      </div>
      <div class="tarjeta">
        <h3>Homicidios por año en Quito</h3>
        ${anios.map((x) => `<div class="barra"><span>${x.anio}${x.anio === anioMax ? "*" : ""}</span><div><span class="relleno" style="width:${Math.round((x.total / maximo) * 100)}%"></span></div><span>${x.total}</span></div>`).join("")}
        <p class="mini">* Año en curso: datos hasta el ${fechaLarga(meta.hasta)}.</p>
      </div>`;
  }

  function dibujarMarcas() {
    marcas.forEach((m) => m.remove());
    const radio = opciones().radioKm * 1000;
    marcas = lugares.flatMap((l, i) => [
      L.circle([l.lat, l.lon], { radius: radio, color: i ? "#7a3db8" : "#24476b", weight: 2, fillOpacity: 0.05 }).addTo(mapa),
      L.marker([l.lat, l.lon], { title: l.nombre }).addTo(mapa).bindTooltip(lugares.length === 2 ? (i ? "B" : "A") : "Aquí", { permanent: true }),
    ]);
  }

  function nombreDelPunto(lat, lon) {
    const b = A.barrioCercano(listaBarrios, lat, lon);
    return b ? `Cerca de ${b.nombre}` : `Punto (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
  }

  /** En el celular el informe queda debajo del mapa: se lleva a la vista para que no pase desapercibido. */
  function mostrarInformeEnPantalla() {
    const panel = $("informe");
    const angosta = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 860px)").matches;
    if (angosta && panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function elegir(lat, lon, nombre) {
    const lugar = { lat, lon, nombre: nombre || nombreDelPunto(lat, lon) };
    if ($("modo-comparar").checked) {
      lugares = lugares.length >= 2 ? [lugar] : [...lugares, lugar];
      $("instruccion").textContent = lugares.length === 1 ? "Ahora elige el segundo lugar (B)." : "Toca el mapa para empezar otra comparación.";
    } else {
      lugares = [lugar];
    }
    dibujarMarcas();
    dibujarInforme();
    guardarEnlace();
    if (!$("modo-comparar").checked || lugares.length === 2) mostrarInformeEnPantalla();
  }

  function actualizarTodo() {
    guardarEnlace();
    dibujarCalor();
    dibujarMarcas();
    dibujarInforme();
    dibujarRanking();
  }

  mapa.on("click", (e) => elegir(e.latlng.lat, e.latlng.lng));
  ["capa-homicidios", "capa-robos"].forEach((id) => { if ($(id)) $(id).addEventListener("change", capas); });
  if (!robos && $("capa-robos")) $("capa-robos").disabled = true;
  ["desde", "hasta", "radio", "hora"].forEach((id) => $(id).addEventListener("change", actualizarTodo));
  $("modo-comparar").addEventListener("change", () => {
    lugares = lugares.slice(0, 1);
    $("instruccion").textContent = $("modo-comparar").checked
      ? "Elige dos lugares (A y B), por ejemplo dos departamentos que estás pensando alquilar."
      : "Toca el mapa o busca una dirección para ver el informe de esa zona.";
    dibujarMarcas();
    dibujarInforme();
  });

  function irA(lat, lon, nombre) {
    mapa.setView([lat, lon], 14);
    elegir(lat, lon, nombre);
  }

  // Primero se busca entre los barrios de los datos; si no está, en Nominatim (OpenStreetMap), limitado a Quito.
  $("buscar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = $("direccion").value.trim();
    if (!texto) return;
    const barrio = A.buscarBarrio(listaBarrios, texto);
    if (barrio) {
      irA(barrio.lat, barrio.lon, barrio.nombre);
      return;
    }
    const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ec&bounded=1"
      + "&viewbox=-78.85,0.15,-78.15,-0.45&q=" + encodeURIComponent(texto + ", Quito");
    try {
      const respuesta = await fetch(url, { headers: { "Accept-Language": "es" } });
      const resultados = await respuesta.json();
      if (!resultados.length) {
        $("instruccion").textContent = `No encontré "${texto}". Prueba con otro nombre o toca el mapa.`;
        return;
      }
      const r = resultados[0];
      irA(Number(r.lat), Number(r.lon), texto);
    } catch (error) {
      $("instruccion").textContent = `No pude buscar "${texto}" en este momento. Elige un barrio de la lista o toca el mapa.`;
    }
  });

  // "¿Qué tan segura es la zona donde estoy?": la ubicación se usa solo en este navegador.
  const botonUbicacion = $("mi-ubicacion");
  if (botonUbicacion) {
    if (typeof navigator === "undefined" || !navigator.geolocation) botonUbicacion.hidden = true;
    botonUbicacion.addEventListener("click", () => {
      $("instruccion").textContent = "Buscando tu ubicación…";
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude: lat, longitude: lon } = pos.coords;
          if (Math.abs(lat - QUITO[0]) > 0.4 || Math.abs(lon - QUITO[1]) > 0.4) {
            $("instruccion").textContent = "Parece que no estás en Quito. Busca un barrio o toca el mapa.";
            return;
          }
          $("instruccion").textContent = "Este es el informe de la zona donde estás.";
          irA(lat, lon, "Donde estás");
        },
        () => { $("instruccion").textContent = "No pude ver tu ubicación. Busca un barrio o toca el mapa."; },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    });
  }

  // Si pegan otro enlace compartido en la misma pestaña, se abre esa consulta.
  if (typeof window.addEventListener === "function") {
    window.addEventListener("hashchange", () => {
      if (location.hash === enlaceActual()) return;
      const nuevo = A.deEnlace(location.hash);
      if (nuevo.desde) $("desde").value = Math.min(Math.max(nuevo.desde, anioMin), anioMax);
      if (nuevo.hasta) $("hasta").value = Math.min(Math.max(nuevo.hasta, anioMin), anioMax);
      if (nuevo.radio) $("radio").value = nuevo.radio;
      if (nuevo.hora) $("hora").value = nuevo.hora;
      $("modo-comparar").checked = nuevo.lugares.length === 2;
      lugares = nuevo.lugares.map((l, i) => ({ ...l, nombre: nuevo.lugares.length === 2 ? (i ? "Lugar B" : "Lugar A") : nombreDelPunto(l.lat, l.lon) }));
      if (lugares[0]) mapa.setView([lugares[0].lat, lugares[0].lon], 14);
      actualizarTodo();
    });
  }

  actualizarTodo();
  capas();
})();
