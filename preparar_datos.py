"""Prepara los datos del mapa a partir de los archivos oficiales del Ministerio del Interior.

Fuente: conjunto "Homicidios Intencionales" de Datos Abiertos Ecuador
(https://www.datosabiertos.gob.ec/dataset/homicidios-intencionales). Lee los Excel oficiales
(.xlsx) o un CSV con las mismas columnas, se queda con el cantón Quito y guarda un archivo
liviano para la página web.

Por privacidad, solo guarda lo que el mapa necesita: fecha, franja de hora, coordenadas
redondeadas a unos 100 metros, subcircuito, distrito y si el lugar es público o privado.
No guarda edad, sexo, etnia ni ningún otro dato de las víctimas.

Uso:
    python preparar_datos.py ARCHIVO.xlsx [OTRO.xlsx ...] --salida docs/datos.js
"""

import argparse
import csv
import json
import sys
import unicodedata
from datetime import date, datetime
from pathlib import Path

COLUMNAS = ("canton", "coordenada_y", "coordenada_x", "fecha_infraccion", "hora_infraccion",
            "subcircuito", "distrito", "tipo_lugar")
DECIMALES = 3  # unos 110 metros


def _normalizar(texto) -> str:
    texto = unicodedata.normalize("NFD", str(texto or "").strip().upper())
    return "".join(c for c in texto if unicodedata.category(c) != "Mn")


def _numero(valor) -> float | None:
    if valor is None or valor == "":
        return None
    if isinstance(valor, (int, float)):
        return float(valor)
    try:
        return float(str(valor).strip().replace(",", "."))
    except ValueError:
        return None


def _fecha(valor) -> date | None:
    if isinstance(valor, datetime):
        return valor.date()
    if isinstance(valor, date):
        return valor
    texto = str(valor or "").strip()[:10]
    for formato in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(texto, formato).date()
        except ValueError:
            continue
    return None


def _hora(valor) -> int | None:
    if valor is None or valor == "":
        return None
    if hasattr(valor, "hour"):
        return valor.hour
    try:
        hora = int(str(valor).strip().split(":")[0])
    except ValueError:
        return None
    return hora if 0 <= hora <= 23 else None


def _filas_csv(ruta: Path):
    with ruta.open(encoding="utf-8-sig", newline="") as f:
        for fila in csv.DictReader(f):
            yield {k.strip().lower().replace(" ", "_"): v for k, v in fila.items() if k}


def _filas_xlsx(ruta: Path):
    try:
        import openpyxl
    except ImportError:
        sys.exit("Para leer .xlsx instala openpyxl: pip install openpyxl")
    libro = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
    for hoja in libro.worksheets:
        filas = hoja.iter_rows(values_only=True)
        encabezado = None
        for _ in range(15):  # el encabezado puede no estar en la primera fila
            fila = next(filas, None)
            if fila is None:
                break
            nombres = [str(c or "").strip().lower().replace(" ", "_") for c in fila]
            if "canton" in nombres and "coordenada_y" in nombres:
                encabezado = nombres
                break
        if encabezado is None:
            continue
        for fila in filas:
            yield dict(zip(encabezado, fila))


def leer(rutas: list[str | Path]) -> list[dict]:
    registros = []
    for ruta in map(Path, rutas):
        filas = _filas_xlsx(ruta) if ruta.suffix.lower() in (".xlsx", ".xlsm") else _filas_csv(ruta)
        for fila in filas:
            if _normalizar(fila.get("canton")) != "QUITO":
                continue
            lat, lon = _numero(fila.get("coordenada_y")), _numero(fila.get("coordenada_x"))
            fecha = _fecha(fila.get("fecha_infraccion"))
            # Descarta coordenadas vacías, 0,0 o fuera de la zona de Quito.
            if not lat or not lon or not (-0.45 < lat < 0.15 and -78.85 < lon < -78.15) or fecha is None:
                continue
            registros.append({
                "f": fecha.isoformat(),
                "h": _hora(fila.get("hora_infraccion")),
                "lat": round(lat, DECIMALES),
                "lon": round(lon, DECIMALES),
                "sc": str(fila.get("subcircuito") or "").strip().upper() or "SIN DATO",
                "d": str(fila.get("distrito") or "").strip().upper().replace(" - DMQ", "") or "SIN DATO",
                "pub": 1 if _normalizar(fila.get("tipo_lugar")) == "PUBLICO" else 0,
            })
    registros.sort(key=lambda r: (r["f"], r["lat"], r["lon"]))
    return registros


def guardar(registros: list[dict], salida: Path, fuentes: list[str]) -> None:
    meta = {
        "generado": date.today().isoformat(),
        "desde": registros[0]["f"] if registros else None,
        "hasta": registros[-1]["f"] if registros else None,
        "total": len(registros),
        "fuente": "Ministerio del Interior del Ecuador, conjunto Homicidios Intencionales (Datos Abiertos Ecuador)",
        "archivos": [Path(f).name for f in fuentes],
    }
    contenido = json.dumps({"meta": meta, "casos": registros}, ensure_ascii=False, separators=(",", ":"))
    salida.parent.mkdir(parents=True, exist_ok=True)
    if salida.suffix == ".js":
        salida.write_text(f"window.DATOS_HOMICIDIOS = {contenido};\n", encoding="utf-8")
    else:
        salida.write_text(contenido, encoding="utf-8")


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("archivos", nargs="+", help="Archivos .xlsx oficiales o .csv con las mismas columnas")
    p.add_argument("--salida", default="docs/datos.js", help="docs/datos.js (por defecto) o un .json")
    args = p.parse_args(argv)
    registros = leer(args.archivos)
    if not registros:
        print("No encontré casos de Quito con coordenadas en esos archivos.", file=sys.stderr)
        return 1
    guardar(registros, Path(args.salida), args.archivos)
    print(f"{len(registros)} casos de Quito guardados en {args.salida} ({registros[0]['f']} a {registros[-1]['f']}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
