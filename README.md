# Identificador de Hallazgos de Playa

App móvil que identifica, a partir de una foto, basura o fauna que encuentras en la playa, te dice qué precaución tomar y, si es un animal marino varado, herido o muerto, **te ayuda a avisar a las autoridades**. Funciona **sin internet**: los modelos de visión por computadora corren dentro del teléfono.

Pensada para quien visita las playas de Ensenada y la costa de Baja California.

> **Identificación orientativa.** Los modelos pueden equivocarse. Ante la duda, no toques el hallazgo y avisa a las autoridades.

## Versiones

- **v1, proyecto final de Aplicaciones Móviles:** identificar 5 clases de basura y fauna, con ficha de precaución e historial.
- **v2, proyecto final de Inteligencia Artificial (rama `v2-ia`):** 3 especies nuevas, un segundo modelo que estima si el animal está vivo o muerto, un triaje que combina los modelos con preguntas y reglas, y el reporte a las autoridades.

## El problema

Un visitante de playa encuentra basura o un animal y no sabe qué es ni qué precaución tomar, y en ese momento no hay señal para averiguarlo.

El caso más grave es un **animal marino varado, herido o muerto**. La persona no sabe si es peligroso ni a quién avisar, y muchas veces se acerca o lo toca:

- El cadáver de una ballena puede **reventar** por la acumulación de gases.
- Un lobo marino muerto o enfermo puede transmitir enfermedades (leptospirosis) o, si está intoxicado por algas (ácido domoico), morder.

En Baja California los varamientos van en aumento y PROFEPA opera con pocos inspectores para todo el estado, así que los reportes ciudadanos con ubicación son la forma principal en que se enteran.

## Qué hace

1. Toma una foto o elige una de la galería (la app la recorta al cuadrado central).
2. Clasifica la foto en el teléfono, sin internet, entre 9 clases.
3. Muestra el nombre y la confianza. Si la confianza es baja o el modelo responde `otro`, dice "No se pudo identificar" en lugar de forzar una respuesta. En ese caso muestra también una **red de seguridad**: "si es un animal marino varado, avisa a PROFEPA", con el botón para llamar.
4. Si es **fauna marina protegida** (lobo marino, ballena gris o delfín), hace un **triaje**:
   - Con lobo marino, un segundo modelo da una pista: "Parece vivo" o "Parece muerto".
   - La persona contesta 4 preguntas de un toque: ¿se mueve?, ¿heridas o redes?, ¿huele mal o está hinchado?, ¿hay gente cerca?
   - Un motor de reglas decide el nivel de acción: **observar a distancia**, **reportar a PROFEPA** o **llamar al 911 y alejarse**.
5. **Reporte:**
   - Botones para llamar al 911 o a PROFEPA; la persona confirma la llamada.
   - Un guion para leer en voz alta, con especie, estado, fecha y coordenadas.
   - Un botón para compartir el reporte con un enlace al mapa.
6. Muestra una ficha curada con descripción, precaución según el nivel de riesgo, qué hacer si hay un problema y la fuente.
7. Guarda el hallazgo en un historial local, con la ubicación si hay permiso. Si había que reportar y no se hizo, queda marcado como **"Reporte pendiente"** y se puede reportar después desde el detalle.

## Autoridades

| Situación | A quién | Número |
|---|---|---|
| Personas en riesgo, animal vivo en peligro, o ballena o delfín varado | Emergencias | **911** |
| Mamífero marino o tortuga varado, herido, enredado o muerto | PROFEPA | **800 776 3372** (800-PROFEPA) · denuncias@profepa.gob.mx |

En internet circula mucho el número **800 770 3372**, pero está mal: "PROFEPA" en el teclado del teléfono es 776-3372, que es el que aparece en las páginas oficiales de PROFEPA. La app valida que no se use el número incorrecto. Los teléfonos y sus fuentes están en `src/datos/autoridades.json`.

## Estado del proyecto

| Funcionalidad | Estado |
|---|---|
| Captura de foto (cámara y galería) con recorte cuadrado | Hecho (v1) |
| Clasificación en el teléfono (TFLite), 9 clases | Hecho (v2) |
| Umbral de confianza calibrado (0.6) y clase `otro` | Hecho (v2) |
| Ficha curada con nivel de riesgo | Hecho (fuentes en verificación) |
| Historial local (SQLite) con ubicación | Hecho (v1, migrado en la v2) |
| Modelo de vivo o muerto (pista del triaje, solo lobo marino) | Hecho (v2) |
| Triaje con preguntas y motor de reglas | Hecho (v2), probado en iPhone |
| Reporte a autoridades (llamada, guion, compartir, pendientes) | Hecho (v2), probado en iPhone |
| Mapa comunitario anónimo | No incluido |
| Android | Experimental, solo la v1 (ver sección Android) |

## Clases que identifica

| Clase | Tipo | Nivel de riesgo | Triaje |
|---|---|---|---|
| Botella de plástico | Basura | Seguro | No |
| Colilla de cigarro | Basura | Precaución | No |
| Erizo morado | Fauna | Precaución | No |
| Cangrejo rayado de orilla | Fauna | Seguro | No |
| Lobo marino californiano | Fauna | Precaución | Sí, con pista de vivo o muerto |
| **Ballena gris** (v2) | Fauna | Peligro | Sí, siempre "llama al 911" |
| **Delfín** (v2, delfín común y tonina) | Fauna | Peligro | Sí, siempre "llama al 911" |
| **Raya** (v2, raya redonda y raya murciélago) | Fauna | Precaución | No: su riesgo es la picadura |
| `otro` | Cualquier cosa fuera de las anteriores | Precaución general | Red de seguridad |

Cada clase tiene una ficha en `src/datos/fichas.json`.

## Los modelos (IA)

### Modelo principal: ¿qué es?

- Clasificador de imágenes con **MobileNetV2** (transfer learning), con fine-tuning de sus últimas 36 capas y la normalización dentro del modelo. Recibe la foto de 224×224×3 con píxeles en [0, 255].
- **Datos:**
  - Basura: **TACO**, recortada por caja delimitadora.
  - Fauna: **iNaturalist**, observaciones de grado de investigación de Baja California y, para las especies nuevas, también de California.
  - `otro` y conjunto de campo: fotos propias tomadas en Ensenada.
- **Incluye cadáveres:** las clases con triaje llevan alrededor de 30 % de fotos de animales muertos (anotación "Alive or Dead" de iNaturalist). Sin ellas, el modelo solo conocería animales vivos y un cadáver podría salir como `otro`.
- **Calibración de la confianza** (temperature scaling, T = 1.27). Está incluida dentro del `.tflite`, así que el modelo ya entrega probabilidades calibradas.

**Resultados en prueba (286 fotos):**

| Métrica | Valor |
|---|---|
| Exactitud | 0.808 |
| Recall por clase | 0.77–0.90, salvo lobo marino 0.67 |
| Conjunto de campo (28 fotos en Ensenada) | 0.821 |
| Error de calibración (ECE) | 0.052 → 0.046 |
| **Seguridad del triaje** | ballena 1.00 · delfín 0.97 · lobo marino 0.97 |

La **seguridad del triaje** es una métrica propia del proyecto: la fracción de fotos de lobo marino, ballena y delfín con las que la app termina ofreciendo reportar. Mide el error que de verdad importa: que un animal protegido salga como una clase sin triaje con confianza alta.

### Modelo de estado: ¿está vivo o muerto?

- Clasificador binario con la misma arquitectura, entrenado con fotos de iNaturalist marcadas como "Alive" o "Dead" (lobo marino, ballena gris, delfín común y tonina). Se descartaron a mano 31 fotos mal etiquetadas.
- Prueba: exactitud 0.969, recall de "muerto" 0.98.
- **Hallazgo con Grad-CAM:** en ballenas y delfines, el modelo aprendió un **atajo**: "agua = vivo, arena = muerto". En iNaturalist casi todos los cetáceos vivos están nadando, y el caso real de la app es un cetáceo varado en la playa. Por eso la pista se usa **solo con el lobo marino**, donde hay fotos de vivos y muertos en tierra y el modelo sí mira al animal (recall de vivo 0.82). Con ballenas y delfines, la regla ya manda a llamar al 911 de todos modos.
- La pista es orientativa: solo cuenta como "muerto" si P(muerto) ≥ 0.7, y las respuestas de la persona pesan más.

### Lo que se aprendió

- **El fine-tuning aportó poco** (+0.007 en validación) y mostró sobreajuste: 98 % en entrenamiento contra 80 % en validación. El límite de este proyecto son los datos (unas 140 fotos por clase), no la arquitectura.
- **Una métrica alta no basta:** el 0.969 del modelo de estado estaba inflado por el atajo del fondo, y Grad-CAM lo destapó.
- **Medir el error que importa:** el recall del lobo marino (0.67) no cumple la meta de 0.70, pero 29 de 30 lobos terminan en una pantalla que ofrece reportar. Esa excepción está documentada en `specs/03-model.md` (D27).

Los notebooks están en `Modelos_ParaVer/` (`02_dataset_inaturalist_v2`, `03_entrenamiento_v2`, `04_modelo_estado`) y los resultados de cada entrenamiento, con sus gráficas, en `Modelos_ParaVer/resultados/`.

## Tecnologías

- **React Native** con **Expo** (SDK 57, con *development build*) y **TypeScript**
- **React Navigation** (`native-stack`)
- **react-native-fast-tflite** para correr los dos modelos en el teléfono
- **TensorFlow / Keras** en Google Colab: MobileNetV2, fine-tuning, calibración, Grad-CAM y exportación a TFLite
- **expo-sqlite** para el historial local, con migraciones por versión
- **expo-location** para la ubicación del hallazgo
- **expo-linking** para abrir el marcador del teléfono
- **expo-image-picker** para cámara y galería
- **Jest** (`jest-expo`) para las pruebas del motor de reglas, el reporte y los datos

## Cómo correrla (iPhone)

La app usa código nativo (TFLite), así que **no funciona en Expo Go**. Necesita un *development build*.

Requisitos: Node.js, Xcode y un iPhone (el proyecto se probó en un iPhone 11).

```bash
git clone <URL-DEL-REPOSITORIO>
cd ProyectoFinal
git checkout v2-ia
npm install
npx expo run:ios --device
```

La primera vez compila e instala la app en el teléfono. Después, para trabajar:

```bash
npx expo start --dev-client
```

Pruebas automáticas:

```bash
npm test
```

## Android

El APK se genera con EAS Build desde la rama **`build-apk`**, que tiene la **v1**. En esa rama el modelo se carga con un respaldo basado en `expo-asset`, necesario porque en las versiones de producción de Android la carga directa del modelo falla. La v2 (dos modelos, triaje y reporte) todavía no se ha llevado a esa rama.

```bash
git checkout build-apk
npx eas-cli build -p android --profile preview
```

APK de la entrega de la v1: https://expo.dev/accounts/alondrajudith/projects/ProyectoFinal/builds/5e86aec8-5fdc-42c5-94d8-82836a5b086e

## Estructura del repositorio

```
ProyectoFinal/
├── specs/                  Especificaciones (SDD): proyecto, navegación, datos, modelo y features F01–F12
├── src/
│   ├── componentes/        Interfaz (FichaCurada, PreguntasTriaje, TarjetaNivelAccion, ReporteAutoridad...)
│   ├── datos/              fichas.json, autoridades.json y textos fijos
│   ├── navegacion/         Pantallas y rutas
│   ├── pantallas/          Inicio, Resultado, Historial, Detalle
│   ├── servicios/          Clasificador, Estado, Triaje, Reporte, Historial, Fichas, Autoridades...
│   │   └── __tests__/      Pruebas con Jest
│   ├── tema/               Colores, espacios, tipografías y colores por nivel de riesgo
│   └── tipos/              Tipos de TypeScript
├── assets/modelos/         modelo.tflite + clases.json, modelo_estado.tflite + clases_estado.json
├── Modelos_ParaVer/        Notebooks de dataset y entrenamiento
│   └── resultados/         Notebooks ejecutados, métricas y modelos de cada intento
├── docs/                   Notas técnicas (bitácora y diario de la v1)
├── App.tsx
└── README.md
```

## Privacidad

- Las fotos nunca salen del teléfono.
- No hay cuentas, login ni datos personales. El historial vive solo en el dispositivo.
- La ubicación se guarda localmente con cada hallazgo y solo si el usuario da permiso.
- La app **nunca llama ni envía nada por su cuenta**: abre el marcador o la hoja de compartir, y la persona decide. El reporte compartido lleva especie, estado, fecha y coordenadas, sin la foto.

## Contenido de las fichas

Las precauciones sobre fauna pueden causar daño si son erróneas, por eso cada ficha lleva un campo `fuente` obligatorio (nombre, enlace y fecha de consulta) y la app muestra siempre el aviso de identificación orientativa. Las fuentes de las fichas están **en proceso de verificación**; mientras falten el enlace o la fecha de consulta, la validación en desarrollo avisa en la consola. Los textos del triaje se revisarán contra el protocolo oficial de atención a varamientos de PROFEPA/SEMARNAT.

## Decisiones de diseño

El proyecto sigue **Spec-Driven Development**: si algo cambia, primero se actualiza la spec y después el código. Las decisiones están registradas en `specs/00-project.md` (D1–D20) y `specs/03-model.md` (D21–D27).

## Limitaciones conocidas

- La identificación es orientativa y el modelo solo reconoce las clases listadas.
- El lobo marino tiene recall 0.67 y reconoce pocos lobos muertos (2 de 7 en prueba). La mayoría de sus errores igual terminan ofreciendo reportar.
- La pista de vivo o muerto no se usa con ballenas ni delfines, por el atajo del fondo.
- Las especies nuevas no tienen fotos en el conjunto de campo; se evaluaron solo con iNaturalist.
- Algunas fotos de iNaturalist tienen licencia "todos los derechos reservados"; se usan con fines académicos y su atribución está en `inaturalist/metadata.csv` (en la carpeta de datos de Google Drive, junto con las fotos).
- Solo iOS está probado a fondo; Android tiene solo la v1.
- Las fuentes de las fichas siguen en verificación.

## Créditos

- Imágenes de entrenamiento: [TACO](http://tacodataset.org/) e [iNaturalist](https://www.inaturalist.org/). Las fotos de iNaturalist tienen licencias distintas según cada observación; la licencia y la atribución de cada una están en `inaturalist/metadata.csv`, en la carpeta de datos de Google Drive.
- Autora: Alondra Judith Gonzalez Borbolla
- Proyecto final de Aplicaciones Móviles (v1) e Inteligencia Artificial (v2), UABC, 7.º semestre.
