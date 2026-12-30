<p align="center">
  <img src="https://raw.githubusercontent.com/juanmasvc-source/mapa-seguridad-quito/main/assets/logo.svg" alt="Logo de Mapa de seguridad de Quito" width="160" />
</p>

<h1 align="center">¿Qué tan segura es esta zona de Quito?</h1>

<p align="center"><b>Mapa de calor de los homicidios en Quito con datos oficiales, para decidir dónde vivir o por dónde pasar.</b></p>

<p align="center">
  <a href="https://juanmasvc-source.github.io/mapa-seguridad-quito/"><b>Abrir el mapa</b></a> ·
  <a href="#cómo-usarlo">Cómo usarlo</a> ·
  <a href="LICENSE">Licencia MIT</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juanmasvc-source/mapa-seguridad-quito/main/assets/capturas/mapa.jpg" alt="Mapa de calor de homicidios en Quito con el ranking de subcircuitos" width="860" />
</p>

## Para qué sirve

- **Toca el mapa, busca un barrio o usa tu ubicación** y ves cuántos casos hubo a 500 m, 1 km o 2 km, si suben o bajan y a qué hora pasan más.
- **Nivel bajo, medio o alto** frente al resto de zonas de Quito.
- **Compara dos lugares**, por ejemplo dos departamentos que piensas alquilar.
- **Filtra por hora** para ver por dónde es más riesgoso pasar de noche.
- **Robos por zona**: activa la capa naranja para ver los robos de cada administración zonal y si suben o bajan, separados por tipo.
- **Comparte la consulta por WhatsApp**: quien abre el enlace ve el mismo informe.

Homicidios: datos abiertos del Ministerio del Interior, de 2014 a noviembre de 2026, con el lugar redondeado a unos 100 metros y sin datos de las víctimas. Robos: cifras de la Policía Nacional por administración zonal, publicadas por el Municipio de Quito (enero a mayo de 2025).

## Cómo se ve

<p align="center">
  <img src="https://raw.githubusercontent.com/juanmasvc-source/mapa-seguridad-quito/main/assets/capturas/comparar.jpg" alt="Comparación de dos lugares de Quito con su nivel, casos y casos de noche" width="860" />
  <br><sub>Comparar dos lugares: nivel, casos, tendencia y casos de noche, lado a lado.</sub>
</p>

## Cómo usarlo

Ábrelo en línea en **[juanmasvc-source.github.io/mapa-seguridad-quito](https://juanmasvc-source.github.io/mapa-seguridad-quito/)**, o descarga el repositorio y abre `docs/index.html` en tu navegador. Es una página estática: no necesita servidor.

<details>
<summary><b>Actualizar los datos</b></summary>

El Ministerio del Interior publica cada mes el conjunto
[Homicidios Intencionales](https://www.datosabiertos.gob.ec/dataset/homicidios-intencionales) en
Datos Abiertos Ecuador. Descarga los Excel (el histórico y el del año en curso) y ejecuta:

```sh
pip install openpyxl
python preparar_datos.py mdi_homicidios_intencionales_pm_2014_2025.xlsx mdi_homicidios_intencionales_pm_2026_enero_noviembre.xlsx
```

Eso escribe `docs/datos.js`. El script también acepta un CSV con las mismas columnas.

</details>

<details>
<summary><b>Cómo se calcula</b></summary>

- **Casos cerca**: homicidios a la distancia elegida del punto, en los años elegidos.
- **Tendencia**: los 12 meses hasta el último dato frente a los 12 anteriores.
- **Nivel**: se divide Quito en celdas de unos 1,1 km y se toman las que tuvieron al menos un caso
  desde 2014. Para cada una se cuentan los casos con el mismo radio y período. El percentil dice
  qué parte de esas zonas tuvo menos casos que tu punto: menos de 34 es "bajo", menos de 67 es
  "medio" y el resto "alto".

</details>

<details>
<summary><b>Límites</b></summary>

- Los **homicidios intencionales** (homicidio, asesinato, femicidio, sicariato) tienen el lugar de cada caso.
- Los **robos** solo se publican sumados por administración zonal, sin el lugar de cada robo. El círculo
  de cada zona se dibuja en el centro de los casos de su distrito policial y representa toda la zona.
  La cifra más reciente que encontré publicada es de enero a mayo de 2025.
- Las **extorsiones** y otros delitos no tienen datos abiertos por zona o con ubicación, así que no
  aparecen. Si se publican, se pueden agregar igual que los robos.
- Los números no están ajustados por población ni por cuánta gente pasa por la zona.
- Un nivel "bajo" no garantiza seguridad. Úsalo como un dato más para decidir.
- Los 85 barrios que aparecen en los datos se buscan sin conexión. Otras direcciones se buscan en
  Nominatim de OpenStreetMap; si no responde, toca el mapa. Tu ubicación se usa solo en tu navegador.

</details>

<details>
<summary><b>Pruebas</b></summary>

```sh
pip install pytest openpyxl
pytest                 # preparación de datos
npm test               # cálculos e interfaz (Node 18 o más nuevo)
```

</details>

---

Responde al problema ["Cómo saber cuáles son los lugares más seguros o inseguros de Quito"](https://soluciones.redplanettribe.org/problemas/2-como-saber-cuales-son-los-lugares-mas-seguros-o-inseguros-de) de [soluciones.redplanettribe.org](https://soluciones.redplanettribe.org). Se enfoca en Quito y en la pregunta "¿me conviene vivir o pasar por aquí?"; el [Observatorio de Seguridad](https://github.com/jp1309/crimen) cubre todo el país con los mismos datos.

- Datos: Ministerio del Interior del Ecuador, Datos Abiertos Ecuador. Los datos incluidos se
  prepararon a partir de esos archivos oficiales, tal como los recopila y limpia el
  [Observatorio de Seguridad](https://github.com/jp1309/crimen) (MIT).
- Robos: Policía Nacional / DAI Nacional, publicados en el
  [Boletín #13 de Seguridad Ciudadana](https://siomsc.quito.gob.ec/seguridaddmq/documentos/2025/Boletin_Junio_2025.pdf)
  (junio 2025, página 3) del Observatorio Metropolitano de Seguridad Ciudadana del Municipio de Quito.
  Corte: 31 de mayo de 2025. Las cifras están copiadas en `docs/robos.js` y una prueba comprueba
  que suman lo mismo que el boletín (6.133 en 2024 y 6.207 en 2025).
- Mapa: [Leaflet](https://leafletjs.com) (BSD-2), [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat)
  y teselas de © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright).

Código: [MIT](LICENSE).
