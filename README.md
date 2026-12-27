# ¿Qué tan segura es esta zona de Quito?

Un mapa de calor histórico de los homicidios en Quito, con datos oficiales, para decidir dónde
alquilar, comprar o por dónde transitar. Tocas el mapa (o buscas un barrio) y te dice cuántos
casos hubo cerca, si van subiendo o bajando, a qué hora pasan más y cómo se compara esa zona con
el resto de la ciudad. También puedes **comparar dos lugares**, por ejemplo dos departamentos.

Responde al problema
["Cómo saber cuáles son los lugares más seguros o inseguros de Quito"](https://soluciones.redplanettribe.org/problemas/2-como-saber-cuales-son-los-lugares-mas-seguros-o-inseguros-de)
publicado en [soluciones.redplanettribe.org](https://soluciones.redplanettribe.org).

## Qué tiene de distinto

Ya existe el [Observatorio de Seguridad de Ecuador](https://github.com/jp1309/crimen), un tablero
nacional muy completo con los mismos datos. Este proyecto se enfoca en otra pregunta: **"¿me
conviene vivir o pasar por aquí?"**.

- **Informe de un punto**: casos a 500 m, 1 km o 2 km, casos por año, tendencia de los últimos 12
  meses, franjas horarias y cuántos fueron en la vía pública.
- **Nivel bajo, medio o alto**: compara la zona con las demás zonas de Quito.
- **Comparar dos lugares** lado a lado, con cuál tuvo menos casos y cuántos fueron de noche.
- **¿Por dónde paso de noche?**: filtra el mapa y los informes por franja horaria (noche, día,
  madrugada) para ver qué zonas cambian cuando oscurece.
- **Compartir la consulta**: el enlace guarda el lugar, los años, el radio y la hora. Con un botón
  se envía por WhatsApp y quien lo abre ve el mismo informe, por ejemplo para decidir un arriendo en
  familia.
- **Solo Quito** y por subcircuito policial, con el ranking del período elegido.
- **Privacidad**: el archivo de la página no guarda edad, sexo, etnia ni otros datos de las
  víctimas, y redondea las ubicaciones a unos 100 metros.
- **Funciona sin servidor**: es una página estática. Se abre con doble clic o se publica gratis en
  GitHub Pages.

## Cómo usarlo

Abre `docs/index.html` en tu navegador. Ya trae los datos de 2014 a noviembre de 2026.

Para publicarlo en internet gratis: en GitHub, **Settings → Pages**, elige la rama `main` y la
carpeta `/docs`. También puedes copiar `docs/` a cualquier hosting estático.

## Actualizar los datos

El Ministerio del Interior publica cada mes el conjunto
[Homicidios Intencionales](https://www.datosabiertos.gob.ec/dataset/homicidios-intencionales) en
Datos Abiertos Ecuador. Descarga los Excel (el histórico y el del año en curso) y ejecuta:

```sh
pip install openpyxl
python preparar_datos.py mdi_homicidios_intencionales_pm_2014_2025.xlsx mdi_homicidios_intencionales_pm_2026_enero_noviembre.xlsx
```

Eso escribe `docs/datos.js`. El script también acepta un CSV con las mismas columnas.

## Pruebas

```sh
pip install pytest openpyxl
pytest                 # preparación de datos
npm test               # cálculos e interfaz (Node 18 o más nuevo)
```

## Cómo se calcula

- **Casos cerca**: homicidios a la distancia elegida del punto, en los años elegidos.
- **Tendencia**: los 12 meses hasta el último dato frente a los 12 anteriores.
- **Nivel**: se divide Quito en celdas de unos 1,1 km y se toman las que tuvieron al menos un caso
  desde 2014. Para cada una se cuentan los casos con el mismo radio y período. El percentil dice
  qué parte de esas zonas tuvo menos casos que tu punto: menos de 34 es "bajo", menos de 67 es
  "medio" y el resto "alto".

## Límites

- Solo hay **homicidios intencionales** (homicidio, asesinato, femicidio, sicariato). Los robos y
  otros delitos no están publicados con ubicación como datos abiertos; si se publican, se pueden
  agregar con el mismo formato.
- Los números no están ajustados por población ni por cuánta gente pasa por la zona.
- Un nivel "bajo" no garantiza seguridad. Úsalo como un dato más para decidir.
- La búsqueda de direcciones usa Nominatim de OpenStreetMap y necesita internet; si falla, toca el
  mapa.

## Créditos

- Datos: Ministerio del Interior del Ecuador, Datos Abiertos Ecuador. Los datos incluidos se
  prepararon a partir de esos archivos oficiales, tal como los recopila y limpia el
  [Observatorio de Seguridad](https://github.com/jp1309/crimen) (MIT).
- Mapa: [Leaflet](https://leafletjs.com) (BSD-2), [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat)
  y teselas de © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Licencia

Código: [MIT](LICENSE).
