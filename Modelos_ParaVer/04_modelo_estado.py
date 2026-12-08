# Modelo de estado (v2, proyecto de IA): ¿el animal está vivo o muerto?
# -*- coding: utf-8 -*-
"""04_modelo_estado.ipynb

# 04 — Modelo de estado: vivo o muerto
Spec: `specs/03-model.md`, sección "Versión 2" → "Modelo de estado". Es la *pista* que usa el triaje (F11): la decisión
final la toman las reglas con las respuestas de la persona (D15), así que este modelo nunca decide solo.

- Datos: `estado_inat/muerto/` y `estado_inat/vivo/` (notebook 02 v2, anotación "Alive or Dead" de iNaturalist).
  Se ignora cualquier carpeta que empiece con `_` (por ejemplo `_descartadas/`).
- Mismo pipeline que el modelo principal: MobileNetV2 congelada, `Dense(64)`, Adam 1e-4, `Rescaling` dentro del modelo.
- Partición 70/15/15 **estratificada por estado y por especie**, para que prueba tenga lobos, ballenas y delfines.
- Métrica principal: **recall de `muerto`** (decir "vivo" a un animal muerto es el error grave, D16). Meta: ≥ 0.80.
- Calibración (temperature scaling), umbral para la app y Grad-CAM, igual que en el notebook 03 v2.
- Salida en `salida_estado/`: `modelo_estado.tflite`, `clases_estado.json` y `metricas_estado.json`.
"""

# 1. Montar Drive
from google.colab import drive
drive.mount('/content/drive')
BASE = '/content/drive/MyDrive/ProyectoFinal_modelo'

# 2. Configuración
import os, json, random
import numpy as np

ESTADO = f'{BASE}/estado_inat'
SALIDA = f'{BASE}/salida_estado'
os.makedirs(SALIDA, exist_ok=True)

SEED = 42
PROP = (0.70, 0.15, 0.15)
IMG = 224
AUMENTAR = True
EPOCAS_MAX = 40
PESOS = 'imagenet'
EXT = ('.jpg', '.jpeg', '.png')
META_RECALL_MUERTO = 0.80
NOMBRES_TAXON = {'zalophus': 'lobo marino', 'eschrichtius': 'ballena gris', 'delphinus': 'delfín común',
                 'tursiops': 'tonina'}

# 3. Inventario y partición estratificada por estado y especie
# Nombre de archivo (notebook 02 v2): <taxón>_<estado>_<idObservación>.jpg → una foto por observación,
# así que cada foto es su propio grupo y no hay fugas de una misma observación entre conjuntos.
class_names = sorted(d for d in os.listdir(ESTADO) if os.path.isdir(f'{ESTADO}/{d}') and not d.startswith(('_', '.')))
assert class_names == ['muerto', 'vivo'], f'Se esperaban las carpetas muerto/ y vivo/, hay: {class_names}'

rng = random.Random(SEED)
particion = {'train': [], 'val': [], 'test': []}     # listas de (ruta, índice de clase)
print(f"{'estado':7s} {'especie':13s} total train  val test")
for i, clase in enumerate(class_names):
    archivos = sorted(f for f in os.listdir(f'{ESTADO}/{clase}') if f.lower().endswith(EXT))
    por_taxon = {}
    for f in archivos:
        por_taxon.setdefault(f.split('_')[0], []).append(f'{ESTADO}/{clase}/{f}')
    for taxon, rutas in sorted(por_taxon.items()):
        rng.shuffle(rutas)
        n = len(rutas)
        a, b = round(n * PROP[0]), round(n * (PROP[0] + PROP[1]))
        partes = {'train': rutas[:a], 'val': rutas[a:b], 'test': rutas[b:]}
        for s, lista in partes.items():
            particion[s] += [(r, i) for r in lista]
        print(f"{clase:7s} {taxon:13s} {n:5d} {len(partes['train']):5d} {len(partes['val']):4d} {len(partes['test']):4d}")

descartadas = f'{ESTADO}/_descartadas'
if os.path.isdir(descartadas):
    print('Fotos descartadas a mano en la revisión:', len(os.listdir(descartadas)))

# 4. Cargar imágenes: EXIF, recorte cuadrado central y 224x224 (igual que la app, F02)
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
    X, y, rutas, ilegibles = [], [], [], []
    for ruta, idx in pares:
        try:
            X.append(cargar(ruta)); y.append(idx); rutas.append(ruta)
        except Exception as e:
            ilegibles.append((ruta, str(e)[:60]))
    if ilegibles:
        print('No se pudieron leer', len(ilegibles), 'archivos, ejemplo:', ilegibles[0])
    return np.stack(X), np.array(y), rutas

Xtr, ytr, _ = armar(particion['train'])
Xva, yva, rutas_va = armar(particion['val'])
Xte, yte, rutas_te = armar(particion['test'])
taxon_te = np.array([os.path.basename(r).split('_')[0] for r in rutas_te])
print(Xtr.shape, Xva.shape, Xte.shape)

# 5. tf.data y modelo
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

capa_rescale = layers.Rescaling(1. / 127.5, offset=-1)      # la app pasa píxeles en [0, 255]
capa_gap = layers.GlobalAveragePooling2D()
capa_densa = layers.Dense(64, activation='relu')
capa_salida = layers.Dense(len(class_names), activation='softmax')

entrada = tf.keras.Input(shape=(IMG, IMG, 3))
model = tf.keras.Model(entrada, capa_salida(capa_densa(capa_gap(base_model(capa_rescale(entrada), training=False)))))
model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
              loss='sparse_categorical_crossentropy', metrics=['accuracy'])
model.summary()

# 6. Entrenar (mejores pesos según la pérdida de validación)
cb = [tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)]
history = model.fit(train_ds, validation_data=val_ds, epochs=EPOCAS_MAX, callbacks=cb)
model.save(f'{SALIDA}/modelo_estado.keras')
print('Épocas entrenadas:', len(history.history['loss']),
      '| mejor val_accuracy:', round(max(history.history['val_accuracy']), 3))

# 7. Evaluación en PRUEBA: matriz de confusión, recall de muerto (global y por especie)
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix

IM = class_names.index('muerto')

def predecir(m, X):
    return m.predict(X.astype('float32'), batch_size=32, verbose=0)

pred_te = predecir(model, Xte).argmax(1)
print(classification_report(yte, pred_te, target_names=class_names, zero_division=0))
cm = confusion_matrix(yte, pred_te, labels=[0, 1])
fig, ax = plt.subplots(figsize=(4, 3.5))
ax.imshow(cm, cmap='Blues')
ax.set_xticks([0, 1]); ax.set_xticklabels(class_names); ax.set_yticks([0, 1]); ax.set_yticklabels(class_names)
for i in range(2):
    for j in range(2):
        ax.text(j, i, cm[i, j], ha='center', va='center', color='black' if cm[i, j] < cm.max() / 2 else 'white')
ax.set_xlabel('Predicha'); ax.set_ylabel('Real'); ax.set_title('PRUEBA')
plt.tight_layout(); plt.savefig(f'{SALIDA}/matriz_prueba.png', dpi=150); plt.show()

recall_muerto = cm[IM, IM] / cm[IM].sum()
print(f'Recall de muerto en prueba: {recall_muerto:.2f}',
      'OK' if recall_muerto >= META_RECALL_MUERTO else f'NO CUMPLE la meta de {META_RECALL_MUERTO}: el estado se usa solo como pista')
print('\nRecall de muerto por especie (prueba):')
for t in sorted(set(taxon_te)):
    m = (taxon_te == t) & (yte == IM)
    if m.any():
        print(f'  {NOMBRES_TAXON.get(t, t):13s} {int((pred_te[m] == IM).sum())}/{int(m.sum())} = {(pred_te[m] == IM).mean():.2f}')

# 8. Calibración (temperature scaling), igual que en el notebook 03 v2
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

capa_logits = layers.Dense(len(class_names), name='logits')
z = capa_logits(capa_densa(capa_gap(base_model(capa_rescale(entrada), training=False))))
z = layers.Rescaling(1.0 / TEMPERATURA, name='temperatura')(z)
modelo_calibrado = tf.keras.Model(entrada, layers.Softmax()(z))
capa_logits.set_weights([W, b])
assert np.allclose(predecir(modelo_calibrado, Xte[:16]), softmax(lg_te[:16] / TEMPERATURA), atol=1e-4)
modelo_calibrado.save(f'{SALIDA}/modelo_estado_calibrado.keras')

# 9. Umbral para la app, en VALIDACIÓN
# En la app (F11), el modelo solo cuenta como "dice muerto" si P(muerto) >= UMBRAL. Si lo dice, el triaje puede
# subir a "reportar" (R2, R4). Un falso "muerto" solo cuesta un reporte de más; un "muerto" que no se detecta
# deja todo en manos de las preguntas. Por eso se busca recall alto de muerto sin que la precisión se desplome.
p_muerto_va = softmax(lg_va / TEMPERATURA)[:, IM]
print('umbral | recall muerto | precisión muerto')
filas_umbral = []
for t in (0.5, 0.6, 0.7, 0.8, 0.9):
    dice = p_muerto_va >= t
    rec = (dice & (yva == IM)).sum() / max((yva == IM).sum(), 1)
    pre = (dice & (yva == IM)).sum() / max(dice.sum(), 1)
    filas_umbral.append((t, rec, pre))
    print(f'  {t:.1f}  |     {rec:.2f}      |      {pre:.2f}')
# Sugerencia: el umbral más alto que mantiene el recall de muerto en la meta (más alto = menos falsos "muerto")
validos = [t for t, rec, _ in filas_umbral if rec >= META_RECALL_MUERTO]
UMBRAL_ESTADO = max(validos) if validos else 0.5
print(f'Umbral sugerido: {UMBRAL_ESTADO}', '' if validos else '(ningún umbral llega a la meta; se usa 0.5)')

# 10. Grad-CAM: ¿mira al animal o al fondo? (por ejemplo, la arena seca puede "sonar" a muerto)
def grad_cam(img_uint8):
    x = tf.convert_to_tensor(img_uint8[None].astype('float32'))
    with tf.GradientTape() as tape:
        mapa = base_model(capa_rescale(x), training=False)
        tape.watch(mapa)
        probs = capa_salida(capa_densa(capa_gap(mapa)))
        c = int(tf.argmax(probs[0]))
        objetivo = probs[:, c]
    grads = tape.gradient(objetivo, mapa)[0]
    pesos = tf.reduce_mean(grads, axis=(0, 1))
    cam = tf.nn.relu(tf.reduce_sum(mapa[0] * pesos, axis=-1)).numpy()
    cam = cam / (cam.max() + 1e-8)
    cam = tf.image.resize(cam[..., None], (IMG, IMG)).numpy()[..., 0]
    return cam, c, float(probs[0, c])

def mostrar_grad_cam(indices, titulo):
    if not indices:
        return
    cols = 6
    filas = (len(indices) + cols - 1) // cols
    fig, ejes = plt.subplots(filas, cols, figsize=(3 * cols, 3.3 * filas), squeeze=False)
    for k, ax in enumerate(ejes.flat):
        ax.axis('off')
        if k >= len(indices):
            continue
        j = indices[k]
        cam, c, p = grad_cam(Xte[j])
        ax.imshow(Xte[j]); ax.imshow(cam, cmap='jet', alpha=0.4)
        ax.set_title(f'{NOMBRES_TAXON.get(taxon_te[j], taxon_te[j])}\nreal: {class_names[yte[j]]} | pred: {class_names[c]} {p:.0%}',
                     fontsize=8, color='black' if c == yte[j] else 'red')
    fig.suptitle(titulo); plt.tight_layout()
    plt.savefig(f'{SALIDA}/gradcam_{titulo.split()[0].lower()}.png', dpi=150); plt.show()

rng_cam = random.Random(SEED)
muestra = []
for t in sorted(set(taxon_te)):
    for i in range(len(class_names)):
        idx = [k for k in range(len(yte)) if taxon_te[k] == t and yte[k] == i]
        muestra += rng_cam.sample(idx, min(2, len(idx)))
mostrar_grad_cam(muestra, 'PRUEBA (2 por especie y estado)')
mostrar_grad_cam([k for k in range(len(yte)) if pred_te[k] != yte[k]][:12], 'ERRORES de prueba (en rojo)')

# 11. Exportar el modelo calibrado a TFLite (f32 y f16) y comparar en VALIDACIÓN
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

variantes = {'f32': exportar(modelo_calibrado, 'modelo_estado_f32'),
             'f16': exportar(modelo_calibrado, 'modelo_estado_f16', ajuste_f16)}
for v, contenido in variantes.items():
    print(f'{v}: {len(contenido) / 1e6:.1f} MB | exactitud en validación {(predecir_tflite(contenido, Xva).argmax(1) == yva).mean():.3f}')

# 12. Elegir la variante, guardar y descargar modelo_estado.tflite, clases_estado.json y metricas_estado.json
import shutil
ELEGIDO = 'f32'    # cambia a 'f16' si no pierde más de ~1-2 puntos

contenido = variantes[ELEGIDO]
shutil.copy(f'{SALIDA}/modelo_estado_{ELEGIDO}.tflite', f'{SALIDA}/modelo_estado.tflite')
with open(f'{SALIDA}/clases_estado.json', 'w') as f:
    json.dump(class_names, f, ensure_ascii=False)

p_tfl = predecir_tflite(contenido, Xte)
cm_tfl = confusion_matrix(yte, p_tfl.argmax(1), labels=[0, 1])
metricas = {
    'variante': ELEGIDO, 'tamano_mb': round(len(contenido) / 1e6, 2), 'clases': class_names,
    'temperatura': TEMPERATURA, 'umbral_sugerido': UMBRAL_ESTADO,
    'ece_prueba_antes': round(float(ece(softmax(lg_te), yte)), 4),
    'ece_prueba_despues': round(float(ece(p_tfl, yte)), 4),
    'exactitud_prueba': round(float((p_tfl.argmax(1) == yte).mean()), 4),
    'recall_muerto_prueba': round(float(cm_tfl[IM, IM] / cm_tfl[IM].sum()), 4),
    'precision_muerto_prueba': round(float(cm_tfl[IM, IM] / max(cm_tfl[:, IM].sum(), 1)), 4),
    'recall_muerto_por_especie': {
        NOMBRES_TAXON.get(t, t): round(float((p_tfl.argmax(1)[(taxon_te == t) & (yte == IM)] == IM).mean()), 4)
        for t in sorted(set(taxon_te)) if ((taxon_te == t) & (yte == IM)).any()},
}
with open(f'{SALIDA}/metricas_estado.json', 'w') as f:
    json.dump(metricas, f, ensure_ascii=False, indent=1)
print(json.dumps(metricas, ensure_ascii=False, indent=1))

from google.colab import files
for nombre in ('modelo_estado.tflite', 'clases_estado.json', 'metricas_estado.json'):
    files.download(f'{SALIDA}/{nombre}')
