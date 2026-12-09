#!/usr/bin/env python3
"""Métricas de la clase 7 (Dr. Zatarain) a partir de las matrices de confusión de los notebooks ejecutados.

Calcula, para cada modelo: VP, VN, FP, FN, exactitud (ACC), sensibilidad (SEN), especificidad (SPE),
tasas de falsos positivos (FPR) y negativos (FNR), valores predictivos positivo (PPV, precisión) y
negativo (NPV), valor F (F1), coeficiente de correlación de Matthews (MCC) y kappa de Cohen.
Las curvas ROC y el AUC necesitan las probabilidades de cada foto: ver la celda de Colab en
docs/metricas_clase07.md.

Uso:  python3 metricas_clase07.py   (escribe resultados/metricas_clase07.json)
"""
import json
import math
import os

CLASES = ["ballena_gris", "botella_plastico", "cangrejo_rayado", "colilla", "delfin",
          "erizo_morado", "lobo_marino", "otro", "raya"]

# Filas = clase real, columnas = clase predicha (mismo orden que CLASES).
# Fuente: celda 8 de resultados/v2_intento2_ft/03_entrenamiento_v2_ft_ejecutado.ipynb (figura PRUEBA).
# Comprobada contra el classification_report del mismo notebook (precisión y recall coinciden).
MC_PRUEBA = [
    [24, 0, 0, 0, 3, 0, 3, 0, 0],
    [0, 25, 0, 0, 0, 0, 0, 5, 0],
    [0, 0, 27, 0, 0, 0, 0, 3, 0],
    [0, 0, 0, 25, 0, 1, 0, 4, 0],
    [4, 0, 0, 0, 23, 0, 0, 2, 1],
    [0, 0, 1, 0, 0, 27, 0, 2, 0],
    [3, 0, 0, 0, 3, 0, 20, 1, 3],
    [3, 2, 1, 1, 1, 1, 0, 37, 0],
    [2, 0, 0, 0, 3, 0, 1, 1, 23],
]
# Conjunto de campo (28 fotos propias en Ensenada; sin ballena, delfín ni raya).
MC_CAMPO = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 2, 0, 0, 0, 0, 0, 1, 0],
    [0, 0, 3, 0, 0, 0, 1, 0, 0],
    [0, 0, 0, 2, 0, 0, 0, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 5, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 4, 0, 0],
    [0, 0, 0, 1, 0, 0, 0, 7, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
]
# Modelo de estado. Clase positiva = "muerto" (lo que importa detectar). Fuente: celda 7 del notebook 04.
MC_ESTADO = [[59, 1],   # real muerto: predicho muerto, predicho vivo
             [3, 66]]   # real vivo


def div(a, b):
    return a / b if b else None


def binarias(vp, vn, fp, fn):
    """Métricas de la clase 7 para una matriz 2x2."""
    n = vp + vn + fp + fn
    sen, spe = div(vp, vp + fn), div(vn, vn + fp)
    ppv, npv = div(vp, vp + fp), div(vn, vn + fn)
    f1 = div(2 * vp, 2 * vp + fp + fn)
    den = math.sqrt((vp + fp) * (vp + fn) * (vn + fp) * (vn + fn))
    mcc = div(vp * vn - fp * fn, den)
    pa = div(vp + vn, n)                                            # acuerdo observado Pr(a)
    pe = div((vp + fp) * (vp + fn) + (fn + vn) * (fp + vn), n * n)  # acuerdo por azar Pr(e)
    kappa = div(pa - pe, 1 - pe) if pe is not None and pe != 1 else None
    return {"VP": vp, "VN": vn, "FP": fp, "FN": fn,
            "ACC": div(vp + vn, n), "SEN": sen, "SPE": spe,
            "FPR": None if spe is None else 1 - spe, "FNR": None if sen is None else 1 - sen,
            "PPV": ppv, "NPV": npv, "F1": f1, "MCC": mcc, "kappa": kappa}


def multiclase(mc, clases):
    k = len(mc)
    n = sum(map(sum, mc))
    fila = [sum(mc[i]) for i in range(k)]
    col = [sum(mc[i][j] for i in range(k)) for j in range(k)]
    diag = sum(mc[i][i] for i in range(k))
    por_clase = {}
    for i, c in enumerate(clases):
        if fila[i] == 0:      # la clase no aparece en este conjunto
            continue
        vp = mc[i][i]; fn = fila[i] - vp; fp = col[i] - vp; vn = n - vp - fn - fp
        por_clase[c] = binarias(vp, vn, fp, fn)
    presentes = list(por_clase)
    macro = {m: sum(por_clase[c][m] for c in presentes) / len(presentes)
             for m in ["SEN", "SPE", "FPR", "FNR", "PPV", "NPV", "F1", "MCC"]
             if all(por_clase[c][m] is not None for c in presentes)}
    pa = diag / n
    pe = sum(fila[i] * col[i] for i in range(k)) / (n * n)
    # MCC multiclase (Gorodkin, 2004): generalización del coeficiente de Matthews a k clases
    s = n
    num = diag * s - sum(col[i] * fila[i] for i in range(k))
    den = math.sqrt((s * s - sum(c * c for c in col)) * (s * s - sum(f * f for f in fila)))
    return {"n": n, "ACC": pa, "kappa": (pa - pe) / (1 - pe), "MCC": num / den if den else None,
            "macro": macro, "por_clase": por_clase}


def r(x):
    return None if x is None else round(x, 4)


def redondear(d):
    if isinstance(d, dict):
        return {k: redondear(v) for k, v in d.items()}
    return r(d) if isinstance(d, float) else d


if __name__ == "__main__":
    res = {
        "fuente": "Matrices de confusión de los notebooks ejecutados (prueba, campo y estado).",
        "especies_prueba": multiclase(MC_PRUEBA, CLASES),
        "especies_campo": multiclase(MC_CAMPO, CLASES),
        "estado_prueba_positivo_muerto": binarias(MC_ESTADO[0][0], MC_ESTADO[1][1], MC_ESTADO[1][0], MC_ESTADO[0][1]),
    }
    res = redondear(res)
    os.makedirs("resultados", exist_ok=True)
    with open("resultados/metricas_clase07.json", "w") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)

    p = res["especies_prueba"]
    print(f"ESPECIES · PRUEBA (n={p['n']}): ACC {p['ACC']}  kappa {p['kappa']}  MCC {p['MCC']}")
    print(f"{'clase':17s}  VP  FN  FP   VN   SEN   SPE   FPR   FNR   PPV   NPV    F1   MCC")
    for c, m in p["por_clase"].items():
        print(f"{c:17s} {m['VP']:3d} {m['FN']:3d} {m['FP']:3d} {m['VN']:4d}  " +
              "  ".join(f"{m[k]:.2f}" for k in ["SEN", "SPE", "FPR", "FNR", "PPV", "NPV", "F1", "MCC"]))
    print("macro:", p["macro"])
    q = res["especies_campo"]
    print(f"\nESPECIES · CAMPO (n={q['n']}): ACC {q['ACC']}  kappa {q['kappa']}  MCC {q['MCC']}  macro F1 {q['macro'].get('F1')}")
    e = res["estado_prueba_positivo_muerto"]
    print("\nESTADO · PRUEBA (positivo = muerto):", {k: e[k] for k in e})
