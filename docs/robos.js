/*
 * Robos de mayor connotación en el Distrito Metropolitano de Quito, por administración zonal.
 * Copiados a mano del Boletín #13 de Seguridad Ciudadana (junio 2025) del Observatorio Metropolitano de
 * Seguridad Ciudadana y Gestión de Riesgos del Municipio de Quito, página 3.
 * Fuente que cita el boletín: Policía Nacional / DAI Nacional. Fecha de corte: 31/05/2025.
 * No hay datos abiertos de robos con coordenadas: el círculo de cada zona se dibuja en un punto de
 * referencia (el centro de los casos del distrito policial de esa zona en datos.js), no donde ocurrió el robo.
 */
window.DATOS_ROBOS = {
  fuente: "Policía Nacional / DAI Nacional, publicado por el Observatorio Metropolitano de Seguridad Ciudadana del Municipio de Quito (Boletín #13, junio 2025)",
  url: "https://siomsc.quito.gob.ec/seguridaddmq/documentos/2025/Boletin_Junio_2025.pdf",
  periodo: "enero a mayo",
  anios: [2024, 2025],
  corte: "2025-05-31",
  porTipo: [
    { tipo: "Robo a personas", a2024: 2662, a2025: 2694 },
    { tipo: "Robo de autopartes de vehículos", a2024: 1128, a2025: 1219 },
    { tipo: "Robo a carros", a2024: 1056, a2025: 975 },
    { tipo: "Robo a motos", a2024: 441, a2025: 507 },
    { tipo: "Robo a unidades económicas", a2024: 433, a2025: 455 },
    { tipo: "Robo a domicilios", a2024: 413, a2025: 357 },
  ],
  porZona: [
    { zona: "Eugenio Espejo", lat: -0.158, lon: -78.486, a2024: 1577, a2025: 1532 },
    { zona: "Eloy Alfaro", lat: -0.260, lon: -78.533, a2024: 834, a2025: 843 },
    { zona: "La Delicia", lat: -0.085, lon: -78.485, a2024: 772, a2025: 721 },
    { zona: "Quitumbe", lat: -0.311, lon: -78.551, a2024: 667, a2025: 713 },
    { zona: "Manuela Sáenz", lat: -0.221, lon: -78.509, a2024: 633, a2025: 631 },
    { zona: "La Mariscal", lat: -0.204, lon: -78.491, a2024: 467, a2025: 531 },
    { zona: "Calderón", lat: -0.086, lon: -78.426, a2024: 466, a2025: 493 },
    { zona: "Los Chillos", lat: -0.310, lon: -78.454, a2024: 318, a2025: 377 },
    { zona: "Tumbaco", lat: -0.193, lon: -78.340, a2024: 381, a2025: 349 },
    { zona: "Chocó Andino", lat: 0.105, lon: -78.764, a2024: 18, a2025: 17 },
  ],
};
