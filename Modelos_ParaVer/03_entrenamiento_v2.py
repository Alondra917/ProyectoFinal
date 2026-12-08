# Entrenamiento v2 (proyecto de IA): modelo principal con 9 clases
# -*- coding: utf-8 -*-
"""03_entrenamiento_v2.ipynb

# 03 v2 — Modelo principal: 9 clases, calibración y Grad-CAM
Spec: `specs/03-model.md`, sección "Versión 2". Mismo pipeline que `03_entrenamiento_3.py` (v1): MobileNetV2 congelada,
`Dense(64)`, Adam 1e-4, `Rescaling` dentro del modelo, partición por grupos 70/15/15 con semilla fija y tope por clase.

Lo nuevo de la v2:
- Clases nuevas del lote 1 (`ballena_gris`, `delfin`, `raya`), que salen solas de las carpetas de `inaturalist/`.
- Celda 8: ¿reconoce **cadáveres**? Recall solo en las fotos de animales muertos (D23).
- Celda 9: **calibración** de la confianza (temperature scaling) con el error de calibración (ECE) antes y después.
  La temperatura se mete dentro del modelo exportado, así que la app no cambia.
- Celda 10: tabla para **recalibrar el umbral** de F04 (`UMBRAL_CONFIANZA` en `src/servicios/Clasificador.ts`).
- Celda 11: **Grad-CAM**, para ver en qué parte de la foto se fija el modelo.
- Celda 7b: **fine-tuning** opcional (`FINE_TUNING = True`): descongela las últimas capas de MobileNetV2 (D9).
- Celda 8: **seguridad del triaje**: qué parte de las fotos de lobo marino, ballena y delfín termina en una
  pantalla que ofrece reportar (una clase con triaje, `otro` o confianza baja).
- Sin fine-tuning todo se guarda en `salida_v2/`; con fine-tuning, en `salida_v2_ft/`. El modelo de la v1 (`salida/`) no se toca.
"""

# 1. Montar Drive
from google.colab import drive
drive.mount('/content/drive')
BASE = '/content/drive/MyDrive/ProyectoFinal_modelo'

# 2. Configuración y carpetas
import os, json, random, csv
import numpy as np

RECORTES = f'{BASE}/recortes_taco'
INAT = f'{BASE}/inaturalist'
OTRO = f'{BASE}/otro'                       # fotos propias
OTRO_TACO = f'{BASE}/otro_taco'             # otras basuras de TACO (notebook 01, celda 5c)
INAT_OTRO = f'{BASE}/inaturalist_otro'      # aves y otro cangrejo (notebook 02)
PROPIAS = f'{BASE}/propias'                 # fotos propias de las clases: propias/<clase>/*.jpg
CAMPO = f'{BASE}/campo'
FINE_TUNING = True       # intento 2: True. El intento 1 (sin fine-tuning) quedó en salida_v2/
SALIDA = f'{BASE}/salida_v2_ft' if FINE_TUNING else f'{BASE}/salida_v2'   # la de la v1 (salida/) no se toca
os.makedirs(SALIDA, exist_ok=True)

SEED = 42
MAX_POR_CLASE = 200
MAX_OTRO = 350
PROP = (0.70, 0.15, 0.15)
IMG = 224
AUMENTAR = True
EPOCAS_MAX = 40
PESOS = 'imagenet'
EXT = ('.jpg', '.jpeg', '.png')
CLASES_V2 = ['ballena_gris', 'delfin', 'raya']   # para revisar que sí están

# Fine-tuning (celda 7b)
CAPA_DESDE = 100      # MobileNetV2 tiene 154 capas: se ajustan de la 100 en adelante (las más específicas)
EPOCAS_FT = 20
LR_FT = 1e-5          # 10 veces menor que el entrenamiento inicial, para no destruir lo que ya sabe

# Seguridad del triaje (celdas 8 y 13)
CLASES_TRIAJE = ['ballena_gris', 'delfin', 'lobo_marino']   # fichas con requiere_triaje
UMBRAL_APP = 0.6      # umbral de confianza que se usará en la app (F04); con menos, la app dice "No se pudo identificar"
RECALL_INTENTO_1 = {'ballena_gris': 0.73, 'botella_plastico': 0.83, 'cangrejo_rayado': 0.87, 'colilla': 0.73,
                    'delfin': 0.80, 'erizo_morado': 0.90, 'lobo_marino': 0.73, 'otro': 0.70, 'raya': 0.80}

# 3. Inventario: clase -> [(ruta, grupo)]
def listar(carpeta):
    return sorted(os.path.join(carpeta, f) for f in os.listdir(carpeta) if f.lower().endswith(EXT))

def grupo_de(raiz, clase, ruta):
    nombre = os.path.splitext(os.path.basename(ruta))[0]
    if raiz in (RECORTES, OTRO_TACO):
        return 'taco_' + nombre.split('_')[0]    # idImagen: los recortes de una misma foto van juntos
    return f'{clase}_{nombre}'                    # iNaturalist (1 foto por observación) y otro: cada foto es su grupo

datos = {}
for raiz in (RECORTES, INAT):
    for clase in sorted(os.listdir(raiz)):
        if os.path.isdir(f'{raiz}/{clase}') and not clase.startswith(('_', '.')):
            datos[clase] = [(r, grupo_de(raiz, clase, r)) for r in listar(f'{raiz}/{clase}')]

# Fotos propias de las clases (por ejemplo, colillas sobre arena): propias/<clase>/
if os.path.isdir(PROPIAS):
    for clase in sorted(os.listdir(PROPIAS)):
        carpeta = f'{PROPIAS}/{clase}'
        if os.path.isdir(carpeta) and not clase.startswith(('_', '.')):
            assert clase in datos, f'propias/{clase}: no es una clase del modelo ({sorted(datos)})'
            nuevas = [(r, f"propia_{clase}_{os.path.splitext(os.path.basename(r))[0]}") for r in listar(carpeta)]
            datos[clase] += nuevas
            print(f'Fotos propias de {clase}:', len(nuevas))

assert os.path.isdir(OTRO) and listar(OTRO), 'Falta la carpeta otro/ con fotos (.jpg o .png)'
fuentes_otro = {'propias': [(r, grupo_de(OTRO, 'otro', r)) for r in listar(OTRO)]}
if os.path.isdir(OTRO_TACO):
    fuentes_otro['basura TACO'] = [(r, grupo_de(OTRO_TACO, 'otro', r)) for r in listar(OTRO_TACO)]
if os.path.isdir(INAT_OTRO):
    fuentes_otro['iNaturalist'] = [(r, grupo_de(INAT_OTRO, sub, r)) for sub in sorted(os.listdir(INAT_OTRO))
                                   if os.path.isdir(f'{INAT_OTRO}/{sub}') for r in listar(f'{INAT_OTRO}/{sub}')]
datos['otro'] = [par for lista in fuentes_otro.values() for par in lista]
print('Fuentes de otro:', {k: len(v) for k, v in fuentes_otro.items()})

# Avisar de archivos que no se leerán (por ejemplo HEIC)
for carpeta in [OTRO] + [f'{CAMPO}/{c}' for c in (os.listdir(CAMPO) if os.path.isdir(CAMPO) else [])]:
    if os.path.isdir(carpeta):
        raros = [f for f in os.listdir(carpeta) if not f.lower().endswith(EXT) and not f.startswith('.')]
        if raros:
            print('OJO: archivos que no se leerán en', carpeta, '->', raros[:5])

class_names = sorted(datos)
print('Clases (orden de la salida del modelo):', class_names)
for c in class_names:
    print(f'{c:18s}', len(datos[c]), 'archivos,', len({g for _, g in datos[c]}), 'grupos')
assert all(c in class_names for c in CLASES_V2), f'Faltan clases nuevas: {[c for c in CLASES_V2 if c not in class_names]}'

# 4. Tope por clase y partición por grupos (estratificada, semilla fija)
rng = random.Random(SEED)
particion = {}   # clase -> {'train': [...], 'val': [...], 'test': [...]}

for clase in class_names:
    grupos = {}
    for ruta, g in datos[clase]:
        grupos.setdefault(g, []).append(ruta)
    ids = sorted(grupos)
    rng.shuffle(ids)
    elegidos, total = [], 0
    tope = MAX_OTRO if clase == 'otro' else MAX_POR_CLASE
    for g in ids:
        if total >= tope:
            break
        elegidos.append(g)
        total += len(grupos[g])
    out = {'train': [], 'val': [], 'test': []}
    acumulado = 0
    for g in elegidos:
        frac = acumulado / total
        s = 'train' if frac < PROP[0] else ('val' if frac < PROP[0] + PROP[1] else 'test')
        out[s] += grupos[g]
        acumulado += len(grupos[g])
    particion[clase] = out

print(f"{'clase':18s} train  val  test")
for c in class_names:
    p = particion[c]
    print(f"{c:18s} {len(p['train']):5d} {len(p['val']):4d} {len(p['test']):5d}")

with open(f'{SALIDA}/particion.csv', 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['clase', 'conjunto', 'ruta'])
    for c in class_names:
        for s, rutas in particion[c].items():
            for r in rutas:
                w.writerow([c, s, r])

# 5. Cargar imágenes: EXIF, recorte cuadrado central y 224x224
import tensorflow as tf
from PIL import Image, ImageOps

def cargar(ruta):
    img = ImageOps.exif_transpose(Image.open(ruta)).convert('RGB')
    w, h = img.size
    lado = min(w, h)
    x0, y0 = (w - lado) // 2, (h - lado) // 2
    img = img.crop((x0, y0, x0 + lado, y0 + lado))
    arr = np.asarray(img, dtype=np.float32)
    arr = tf.image.resize(arr[None], (IMG, IMG), method='bilinear')[0].numpy()
    return np.clip(np.rint(arr), 0, 255).astype('uint8')

def armar(pares):
    X, y, ilegibles = [], [], []
    armar.rutas = []          # v2: rutas que sí se leyeron, en el mismo orden que X (para Grad-CAM y muertos)
    for ruta, idx in pares:
        try:
            X.append(cargar(ruta)); y.append(idx); armar.rutas.append(ruta)
        except Exception as e:
            ilegibles.append((ruta, str(e)[:60]))
    if ilegibles:
        print('No se pudieron leer', len(ilegibles), 'archivos, ejemplo:', ilegibles[0])
    return np.stack(X), np.array(y)

def pares_de(conjunto):
    return [(r, i) for i, c in enumerate(class_names) for r in particion[c][conjunto]]

Xtr, ytr = armar(pares_de('train'))
Xva, yva = armar(pares_de('val'))
Xte, yte = armar(pares_de('test'))
rutas_te = armar.rutas
print(Xtr.shape, Xva.shape, Xte.shape)

# 6. tf.data y modelo (igual que el de prueba, con Rescaling dentro)
from tensorflow.keras import layers

aug = tf.keras.Sequential([layers.RandomFlip('horizontal'), layers.RandomRotation(0.05), layers.RandomZoom(0.1)])

def hacer_ds(X, y, entrenar):
    d = tf.data.Dataset.from_tensor_slices((X, y))
    if entrenar:
        d = d.shuffle(len(X), seed=SEED)
    d = d.batch(32).map(lambda a, b: (tf.cast(a, tf.float32), b))
    if entrenar and AUMENTAR:
        d = d.map(lambda a, b: (aug(a, training=True), b))
    return d.prefetch(tf.data.AUTOTUNE)

train_ds, val_ds = hacer_ds(Xtr, ytr, True), hacer_ds(Xva, yva, False)

base_model = tf.keras.applications.MobileNetV2(input_shape=(IMG, IMG, 3), include_top=False, weights=PESOS)
base_model.trainable = False

# Se guardan las capas en variables para usarlas después en la calibración (celda 9) y en Grad-CAM (celda 11).
capa_rescale = layers.Rescaling(1. / 127.5, offset=-1)      # la app pasa píxeles en [0, 255]
capa_gap = layers.GlobalAveragePooling2D()
capa_densa = layers.Dense(64, activation='relu')
capa_salida = layers.Dense(len(class_names), activation='softmax')

entrada = tf.keras.Input(shape=(IMG, IMG, 3))
x = capa_rescale(entrada)
x = base_model(x, training=False)
x = capa_gap(x)
x = capa_densa(x)
salida_modelo = capa_salida(x)
model = tf.keras.Model(entrada, salida_modelo)

model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
              loss='sparse_categorical_crossentropy', metrics=['accuracy'])
model.summary()



# 7. Entrenar: se queda con los mejores pesos según la pérdida de validación
cb = [tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)]
history = model.fit(train_ds, validation_data=val_ds, epochs=EPOCAS_MAX, callbacks=cb)
model.save(f'{SALIDA}/modelo.keras')
print('Épocas entrenadas:', len(history.history['loss']),
      '| mejor val_accuracy:', round(max(history.history['val_accuracy']), 3))

# 7b. Fine-tuning (D9): descongelar las últimas capas de MobileNetV2 y seguir entrenando con learning rate muy bajo
# La base congelada solo sabe "cosas de ImageNet". Ajustar sus últimas capas le permite aprender rasgos propios de
# este problema (piel de lobo marino contra raya, aleta de delfín contra ballena). Se ajustan pocas capas y con un
# learning rate muy bajo para no olvidar lo aprendido (y no sobreajustar con ~140 fotos por clase).
if FINE_TUNING:
    val_antes = max(history.history['val_accuracy'])
    base_model.trainable = True
    for capa in base_model.layers[:CAPA_DESDE]:
        capa.trainable = False
    for capa in base_model.layers:
        if isinstance(capa, layers.BatchNormalization):
            capa.trainable = False      # las BatchNormalization se quedan fijas (práctica estándar con datasets chicos)
    print('Capas de MobileNetV2 que se ajustan:', sum(c.trainable for c in base_model.layers), 'de', len(base_model.layers))
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=LR_FT),
                  loss='sparse_categorical_crossentropy', metrics=['accuracy'])
    epoca0 = len(history.history['loss'])
    cb_ft = [tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)]
    history_ft = model.fit(train_ds, validation_data=val_ds, epochs=epoca0 + EPOCAS_FT,
                           initial_epoch=epoca0, callbacks=cb_ft)
    model.save(f'{SALIDA}/modelo_ft.keras')
    print(f"Mejor val_accuracy: antes {val_antes:.3f} | con fine-tuning {max(history_ft.history['val_accuracy']):.3f}")

    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(1, 2, figsize=(11, 4))
    for k, (metrica, titulo) in enumerate((('loss', 'Pérdida'), ('accuracy', 'Exactitud'))):
        for pref, estilo in (('', '-'), ('val_', '--')):
            ax[k].plot(history.history[pref + metrica] + history_ft.history[pref + metrica], estilo,
                       label='validación' if pref else 'entrenamiento')
        ax[k].axvline(epoca0 - 0.5, color='gray', linestyle=':', label='inicio del fine-tuning')
        ax[k].set_title(titulo); ax[k].set_xlabel('Época'); ax[k].legend()
    plt.tight_layout(); plt.savefig(f'{SALIDA}/curvas_entrenamiento.png', dpi=150); plt.show()
else:
    print('FINE_TUNING = False: se usa el modelo de la celda 7 tal cual.')

# 8. Evaluación: precisión y recall por clase, matriz de confusión y recall en animales muertos
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix

def predecir(m, X):
    return m.predict(X.astype('float32'), batch_size=32, verbose=0)

def evaluar(m, X, y, titulo, exigir_recall=None):
    pred = predecir(m, X).argmax(1)
    presentes = sorted(set(y.tolist()))
    print(f'=== {titulo}: {len(y)} fotos, exactitud global {(pred == y).mean():.3f} ===')
    print(classification_report(y, pred, labels=presentes, target_names=[class_names[i] for i in presentes], zero_division=0))
    cm = confusion_matrix(y, pred, labels=list(range(len(class_names))))
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.imshow(cm, cmap='Blues')
    ax.set_xticks(range(len(class_names))); ax.set_xticklabels(class_names, rotation=45, ha='right')
    ax.set_yticks(range(len(class_names))); ax.set_yticklabels(class_names)
    for i in range(len(class_names)):
        for j in range(len(class_names)):
            ax.text(j, i, cm[i, j], ha='center', va='center', color='black' if cm[i, j] < cm.max() / 2 else 'white')
    ax.set_xlabel('Predicha'); ax.set_ylabel('Real'); ax.set_title(titulo)
    plt.tight_layout(); plt.savefig(f'{SALIDA}/matriz_{titulo.lower()}.png', dpi=150); plt.show()
    if exigir_recall is not None:
        for i in presentes:
            r = cm[i, i] / cm[i].sum()
            print(f'{class_names[i]:18s} recall {r:.2f}', 'OK' if r >= exigir_recall else 'NO CUMPLE')
    return pred

pred_te = evaluar(model, Xte, yte, 'PRUEBA', exigir_recall=0.70)

print('\nRecall en prueba: intento 1 (sin fine-tuning) contra este entrenamiento')
for i, c in enumerate(class_names):
    m = yte == i
    if m.any() and c in RECALL_INTENTO_1:
        ahora = (pred_te[m] == i).mean()
        print(f'{c:18s} {RECALL_INTENTO_1[c]:.2f} -> {ahora:.2f}  ({ahora - RECALL_INTENTO_1[c]:+.2f})')

# Seguridad del triaje: una foto de lobo marino, ballena o delfín es "segura" si la app termina ofreciendo reportar:
# - la predicción es una clase con triaje (aunque sea otra especie: ballena <-> delfín sigue mostrando el reporte), o
# - es "otro" o la confianza es menor a UMBRAL_APP (la app muestra la red de seguridad con el botón de PROFEPA).
# El caso peligroso es que salga como una clase SIN triaje con confianza alta (por ejemplo lobo marino -> raya).
def seguridad_triaje(probs, y, rutas):
    pred, conf = probs.argmax(1), probs.max(1)
    con_reporte = [class_names.index(c) for c in CLASES_TRIAJE + ['otro']]
    seguro = np.isin(pred, con_reporte) | (conf < UMBRAL_APP)
    muerto = np.array(['_muerto_' in os.path.basename(r) for r in rutas])
    resultado = {}
    for c in CLASES_TRIAJE:
        m = y == class_names.index(c)
        md = m & muerto
        resultado[c] = {'todas': round(float(seguro[m].mean()), 4) if m.any() else None,
                        'muertos': round(float(seguro[md].mean()), 4) if md.any() else None}
        peligrosas = [class_names[k] for k in pred[m & ~seguro]]
        print(f"{c:13s} todas {resultado[c]['todas']} | muertos {resultado[c]['muertos']}"
              + (f" | sin reporte: {peligrosas}" if peligrosas else ''))
    return resultado

print(f'\nSeguridad del triaje en PRUEBA (umbral de la app {UMBRAL_APP}): fracción que termina ofreciendo reportar')
seguridad_triaje(predecir(model, Xte), yte, rutas_te)

# D23: ¿reconoce cadáveres? Las fotos de animales muertos tienen "_muerto_" en el nombre (notebook 02 v2).
muertas = np.array(['_muerto_' in os.path.basename(r) for r in rutas_te])
print('\nRecall en fotos de animales MUERTOS del conjunto de prueba:')
for i, c in enumerate(class_names):
    m = muertas & (yte == i)
    if m.any():
        print(f'{c:18s} {int((pred_te[m] == i).sum())}/{int(m.sum())} = {(pred_te[m] == i).mean():.2f}')

# Conjunto de campo: campo/<clase>/*.jpg (sin umbral, solo se reporta; las clases nuevas pueden no tener)
rutas_campo = []
if os.path.isdir(CAMPO):
    for clase in sorted(os.listdir(CAMPO)):
        if os.path.isdir(f'{CAMPO}/{clase}') and not clase.startswith(('_', '.')):
            assert clase in class_names, f'Carpeta de campo desconocida: {clase} (clases: {class_names})'
            rutas_campo += [(r, class_names.index(clase)) for r in listar(f'{CAMPO}/{clase}')]
if rutas_campo:
    Xca, yca = armar(rutas_campo)
    evaluar(model, Xca, yca, 'CAMPO')
else:
    Xca = yca = None
    print('Todavía no hay fotos de campo.')

# 9. Calibración de la confianza (temperature scaling)
# Un modelo puede decir "95 %" y acertar solo el 80 % de las veces. La temperatura T divide los logits antes del
# softmax: T > 1 baja la confianza, T < 1 la sube. Se elige con VALIDACIÓN (nunca con prueba) minimizando la
# pérdida logarítmica, y se mide con el ECE (error de calibración esperado: diferencia promedio entre la
# confianza y el acierto real, por tramos de confianza). Menos es mejor.
# Logits = salida de la última capa SIN softmax. Se calculan con los mismos pesos de capa_salida.
penultima = tf.keras.Model(entrada, capa_densa.output)
W, b = capa_salida.get_weights()
def logits_de(X):
    return predecir(penultima, X) @ W + b

def softmax(z):
    z = z - z.max(1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(1, keepdims=True)

def ece(probs, y, tramos=10):
    conf, pred = probs.max(1), probs.argmax(1)
    total = 0.0
    for lo in np.linspace(0, 1, tramos, endpoint=False):
        m = (conf > lo) & (conf <= lo + 1 / tramos)
        if m.any():
            total += m.mean() * abs((pred[m] == y[m]).mean() - conf[m].mean())
    return total

def nll(probs, y):
    return -np.log(probs[np.arange(len(y)), y] + 1e-12).mean()

lg_va, lg_te = logits_de(Xva), logits_de(Xte)
candidatas = np.round(np.geomspace(0.2, 10, 200), 3)   # de 0.2 a 10, más fino cerca de 1
TEMPERATURA = float(candidatas[np.argmin([nll(softmax(lg_va / t), yva) for t in candidatas])])
if TEMPERATURA in (candidatas[0], candidatas[-1]):
    print('OJO: la temperatura quedó en el borde del rango buscado; el modelo está muy mal calibrado o algo falló.')
print(f'Temperatura elegida en validación: T = {TEMPERATURA}')
print(f'ECE en PRUEBA: antes {ece(softmax(lg_te), yte):.3f} | después {ece(softmax(lg_te / TEMPERATURA), yte):.3f}')

def diagrama_confiabilidad(probs, y, titulo, ax, tramos=10):
    conf, acierto = probs.max(1), probs.argmax(1) == y
    centros, exactitudes = [], []
    for lo in np.linspace(0, 1, tramos, endpoint=False):
        m = (conf > lo) & (conf <= lo + 1 / tramos)
        if m.any():
            centros.append(lo + 0.5 / tramos); exactitudes.append(acierto[m].mean())
    ax.plot([0, 1], [0, 1], '--', color='gray', label='calibración perfecta')
    ax.bar(centros, exactitudes, width=1 / tramos, alpha=0.7, edgecolor='black', label='exactitud real')
    ax.set_xlabel('Confianza del modelo'); ax.set_ylabel('Exactitud real'); ax.set_title(titulo); ax.legend()

fig, ejes = plt.subplots(1, 2, figsize=(11, 4.5))
diagrama_confiabilidad(softmax(lg_te), yte, f'Antes (ECE {ece(softmax(lg_te), yte):.3f})', ejes[0])
diagrama_confiabilidad(softmax(lg_te / TEMPERATURA), yte, f'Con T={TEMPERATURA} (ECE {ece(softmax(lg_te / TEMPERATURA), yte):.3f})', ejes[1])
plt.tight_layout(); plt.savefig(f'{SALIDA}/calibracion.png', dpi=150); plt.show()

# Modelo calibrado para exportar: mismas capas, pero los logits se dividen entre T antes del softmax.
# Así el .tflite ya da probabilidades calibradas y la app no cambia.
capa_logits = layers.Dense(len(class_names), name='logits')
x = capa_densa(capa_gap(base_model(capa_rescale(entrada), training=False)))
z = capa_logits(x)
z = layers.Rescaling(1.0 / TEMPERATURA, name='temperatura')(z)
modelo_calibrado = tf.keras.Model(entrada, layers.Softmax()(z))
capa_logits.set_weights([W, b])
assert np.allclose(predecir(modelo_calibrado, Xte[:16]), softmax(lg_te[:16] / TEMPERATURA), atol=1e-4)
assert (predecir(modelo_calibrado, Xte).argmax(1) == pred_te).all(), 'La calibración no debe cambiar la clase predicha'
modelo_calibrado.save(f'{SALIDA}/modelo_calibrado.keras')
print('modelo_calibrado listo: misma clase predicha, confianza calibrada')

# 10. Umbral de confianza (F04) con el modelo calibrado, en VALIDACIÓN
# rechazada = la foto de "otro" sale como "No se pudo identificar" (lo que queremos)
# bien = una foto de una clase real sale identificada y con la clase correcta
probs_va = softmax(lg_va / TEMPERATURA)
pred_va, conf_va = probs_va.argmax(1), probs_va.max(1)
io = class_names.index('otro')
print('umbral | "otro" rechazada | clases bien identificadas')
for t in (0.4, 0.5, 0.6, 0.7, 0.8, 0.9):
    rech = ((pred_va == io) | (conf_va < t))[yva == io].mean()
    bien = ((pred_va == yva) & (conf_va >= t))[yva != io].mean()
    print(f'  {t:.1f}  |      {rech:.2f}        |      {bien:.2f}')
print('Elige el umbral con mejor equilibrio y ponlo en UMBRAL_CONFIANZA (src/servicios/Clasificador.ts; hoy 0.7).')

# 11. Grad-CAM: ¿en qué parte de la foto se fija el modelo?
# Se calcula el gradiente de la clase predicha respecto al último mapa de MobileNetV2: las zonas en rojo son las
# que más empujan la decisión. Si el rojo cae en la arena o en el cielo y no en el animal, el modelo aprendió el fondo.
def grad_cam(img_uint8):
    x = tf.convert_to_tensor(img_uint8[None].astype('float32'))
    with tf.GradientTape() as tape:
        mapa = base_model(capa_rescale(x), training=False)
        tape.watch(mapa)
        probs = capa_salida(capa_densa(capa_gap(mapa)))
        c = int(tf.argmax(probs[0]))
        objetivo = probs[:, c]
    grads = tape.gradient(objetivo, mapa)[0]               # (7, 7, 1280)
    pesos = tf.reduce_mean(grads, axis=(0, 1))             # importancia de cada canal
    cam = tf.nn.relu(tf.reduce_sum(mapa[0] * pesos, axis=-1)).numpy()
    cam = cam / (cam.max() + 1e-8)
    cam = tf.image.resize(cam[..., None], (IMG, IMG)).numpy()[..., 0]
    return cam, c, float(probs[0, c])

def mostrar_grad_cam(X, y, rutas, titulo, por_clase=2, clases=None):
    rng_cam = random.Random(SEED)
    elegidos = []
    for i, c in enumerate(class_names):
        if clases and c not in clases:
            continue
        idx = [k for k in range(len(y)) if y[k] == i]
        elegidos += rng_cam.sample(idx, min(por_clase, len(idx)))
    if not elegidos:
        return
    cols = 6
    filas = (len(elegidos) + cols - 1) // cols
    fig, ejes = plt.subplots(filas, cols, figsize=(3 * cols, 3.3 * filas), squeeze=False)
    for k, ax in enumerate(ejes.flat):
        ax.axis('off')
        if k >= len(elegidos):
            continue
        j = elegidos[k]
        cam, c, p = grad_cam(X[j])
        ax.imshow(X[j]); ax.imshow(cam, cmap='jet', alpha=0.4)
        marca = 'OK' if c == y[j] else 'ERROR'
        muerto = ' (muerto)' if rutas and '_muerto_' in os.path.basename(rutas[j]) else ''
        ax.set_title(f'real: {class_names[y[j]]}{muerto}\npred: {class_names[c]} {p:.0%} {marca}', fontsize=8)
    fig.suptitle(titulo); plt.tight_layout()
    plt.savefig(f'{SALIDA}/gradcam_{titulo.split()[0].lower()}.png', dpi=150); plt.show()

mostrar_grad_cam(Xte, yte, rutas_te, 'PRUEBA (2 por clase)')
# Animales muertos de prueba: ¿se fija en el cadáver?
idx_m = [k for k in range(len(yte)) if muertas[k]]
if idx_m:
    mostrar_grad_cam(Xte[idx_m], yte[idx_m], [rutas_te[k] for k in idx_m], 'MUERTOS de prueba', por_clase=3)
if Xca is not None:
    mostrar_grad_cam(Xca, yca, None, 'CAMPO (2 por clase)')
# Errores de prueba: aquí suele verse por qué se equivoca
idx_e = [k for k in range(len(yte)) if pred_te[k] != yte[k]][:12]
if idx_e:
    mostrar_grad_cam(Xte[idx_e], yte[idx_e], [rutas_te[k] for k in idx_e], 'ERRORES de prueba', por_clase=12)

# 12. Exportar el modelo CALIBRADO en tres variantes de TFLite y comparar en VALIDACIÓN
def exportar(m, nombre, ajustar=None):
    conv = tf.lite.TFLiteConverter.from_keras_model(m)
    if ajustar:
        ajustar(conv)
    contenido = conv.convert()
    with open(f'{SALIDA}/{nombre}.tflite', 'wb') as f:
        f.write(contenido)
    return contenido

def ajuste_f16(c):
    c.optimizations = [tf.lite.Optimize.DEFAULT]
    c.target_spec.supported_types = [tf.float16]

def ajuste_int8(c):
    c.optimizations = [tf.lite.Optimize.DEFAULT]

def predecir_tflite(contenido, X):
    it = tf.lite.Interpreter(model_content=contenido)
    it.allocate_tensors()
    e, s = it.get_input_details()[0], it.get_output_details()[0]
    salida = []
    for i in range(len(X)):
        it.set_tensor(e['index'], X[i:i + 1].astype('float32'))
        it.invoke()
        salida.append(it.get_tensor(s['index'])[0].copy())
    return np.array(salida)

variantes = {v: exportar(modelo_calibrado, f'modelo_{v}', a)
             for v, a in (('f32', None), ('f16', ajuste_f16), ('int8', ajuste_int8))}
print('Keras calibrado, exactitud en validación:', round(float((predecir(modelo_calibrado, Xva).argmax(1) == yva).mean()), 3))
for v, contenido in variantes.items():
    print(f'{v}: {len(contenido) / 1e6:.1f} MB | exactitud en validación {(predecir_tflite(contenido, Xva).argmax(1) == yva).mean():.3f}')

# 13. Elegir la variante, guardar modelo.tflite + clases.json + metricas.json y descargarlos
import shutil
ELEGIDO = 'f16'    # intento 1: int8 cambió 11 de 286 predicciones y calibró peor; f16 fue igual que f32 con la mitad de tamaño

contenido = variantes[ELEGIDO]
shutil.copy(f'{SALIDA}/modelo_{ELEGIDO}.tflite', f'{SALIDA}/modelo.tflite')
with open(f'{SALIDA}/clases.json', 'w') as f:
    json.dump(class_names, f, ensure_ascii=False)

p_tfl = predecir_tflite(contenido, Xte)
coinciden = int((p_tfl.argmax(1) == predecir(modelo_calibrado, Xte).argmax(1)).sum())
print(f'{ELEGIDO} coincide con Keras en {coinciden} de {len(Xte)} fotos de prueba')
cm = confusion_matrix(yte, p_tfl.argmax(1), labels=list(range(len(class_names))))
metricas = {
    'variante': ELEGIDO, 'tamano_mb': round(len(contenido) / 1e6, 2), 'clases': class_names,
    'temperatura': TEMPERATURA,
    'ece_prueba_antes': round(float(ece(softmax(lg_te), yte)), 4),
    'ece_prueba_despues': round(float(ece(p_tfl, yte)), 4),
    'exactitud_prueba': round(float((p_tfl.argmax(1) == yte).mean()), 4),
    'recall_prueba': {c: round(float(cm[i, i] / cm[i].sum()), 4) for i, c in enumerate(class_names) if cm[i].sum()},
    'fine_tuning': FINE_TUNING,
    'umbral_app': UMBRAL_APP,
    'seguridad_triaje_prueba': seguridad_triaje(p_tfl, yte, rutas_te),
}
with open(f'{SALIDA}/metricas.json', 'w') as f:
    json.dump(metricas, f, ensure_ascii=False, indent=1)
print(json.dumps(metricas, ensure_ascii=False, indent=1))

from google.colab import files
for nombre in ('modelo.tflite', 'clases.json', 'metricas.json'):
    files.download(f'{SALIDA}/{nombre}')
