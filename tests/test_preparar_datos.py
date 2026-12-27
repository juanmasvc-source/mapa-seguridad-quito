import json
from pathlib import Path

import pytest

import preparar_datos as pd

MUESTRA = Path(__file__).parent / "datos" / "muestra.csv"


def test_solo_quito_con_coordenadas():
    casos = pd.leer([MUESTRA])
    # Descarta Guayaquil y el caso con coordenadas 0,0.
    assert len(casos) == 3
    assert {c["sc"] for c in casos} == {"GUAMANI 1", "SOLANDA 2", "COTOCOLLAO 1"}


def test_formatos_de_numero_fecha_y_hora():
    casos = {c["sc"]: c for c in pd.leer([MUESTRA])}
    assert casos["GUAMANI 1"]["lat"] == -0.33 and casos["GUAMANI 1"]["lon"] == -78.551
    assert casos["GUAMANI 1"]["h"] == 22 and casos["GUAMANI 1"]["pub"] == 1
    assert casos["SOLANDA 2"]["f"] == "2025-05-04" and casos["SOLANDA 2"]["h"] is None
    assert casos["SOLANDA 2"]["d"] == "ELOY ALFARO" and casos["SOLANDA 2"]["pub"] == 0
    assert casos["COTOCOLLAO 1"]["pub"] == 1  # "PÚBLICO" con tilde


def test_no_guarda_datos_de_las_victimas(tmp_path):
    salida = tmp_path / "datos.json"
    pd.guardar(pd.leer([MUESTRA]), salida, [str(MUESTRA)])
    texto = salida.read_text(encoding="utf-8")
    for dato in ("edad", "sexo", "etnia", "HOMBRE", "MUJER", "MESTIZO"):
        assert dato not in texto
    datos = json.loads(texto)
    assert datos["meta"]["total"] == 3
    assert datos["meta"]["desde"] == "2025-03-04" and datos["meta"]["hasta"] == "2026-01-02"


def test_salida_js_para_la_pagina(tmp_path):
    salida = tmp_path / "datos.js"
    assert pd.main([str(MUESTRA), "--salida", str(salida)]) == 0
    assert salida.read_text(encoding="utf-8").startswith("window.DATOS_HOMICIDIOS = {")


def test_sin_casos_devuelve_error(tmp_path):
    vacio = tmp_path / "vacio.csv"
    vacio.write_text("canton,coordenada_y,coordenada_x,fecha_infraccion\nCUENCA,-2.9,-79.0,2025-01-01\n")
    assert pd.main([str(vacio), "--salida", str(tmp_path / "x.js")]) == 1


def test_lee_excel_oficial(tmp_path):
    openpyxl = pytest.importorskip("openpyxl")
    from datetime import datetime

    libro = openpyxl.Workbook()
    libro.active.title = "Contenido"
    libro.active.append(["Índice del archivo"])
    hoja = libro.create_sheet("1. Homicidios Intencionales")
    hoja.append(["Homicidios intencionales 2026"])  # título antes del encabezado
    hoja.append(["canton", "coordenada_y", "coordenada_x", "fecha_infraccion", "hora_infraccion",
                 "subcircuito", "distrito", "tipo_lugar"])
    hoja.append(["QUITO", "-0,2", "-78,5", datetime(2026, 2, 1), "18:30:00", "LA MARISCAL 1", "EUGENIO ESPEJO", "PUBLICO"])
    ruta = tmp_path / "oficial.xlsx"
    libro.save(ruta)
    (caso,) = pd.leer([ruta])
    assert caso == {"f": "2026-02-01", "h": 18, "lat": -0.2, "lon": -78.5, "sc": "LA MARISCAL 1",
                    "d": "EUGENIO ESPEJO", "pub": 1}
