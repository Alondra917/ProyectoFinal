import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navegacion/tipos';
import type { Hallazgo } from '../tipos/hallazgo';
import { actualizarReporte, actualizarTriaje, obtenerHallazgo } from '../servicios/Historial';
import { decidirNivel } from '../servicios/Triaje';
import { reporteDiscreto, reporteSegunNivel } from '../servicios/Reporte';
import type { PreguntaTriaje, RespuestasTriaje } from '../tipos/triaje';
import { estadoGuardado } from '../servicios/Estado';
import PreguntasTriaje from '../componentes/PreguntasTriaje';
import ReporteAutoridad from '../componentes/ReporteAutoridad';
import TarjetaNivelAccion from '../componentes/TarjetaNivelAccion';
import { obtenerFicha } from '../servicios/Fichas';
import { esIdentificado, fechaLegible, tituloHallazgo } from '../servicios/Presentacion';
import AvisoOrientativo from '../componentes/AvisoOrientativo';
import BotonSecundario from '../componentes/BotonSecundario';
import FichaCurada from '../componentes/FichaCurada';
import FondoDegradado from '../componentes/FondoDegradado';
import ImagenHallazgo from '../componentes/ImagenHallazgo';
import PrecaucionRiesgo from '../componentes/PrecaucionRiesgo';
import TarjetaVidrio from '../componentes/TarjetaVidrio';
import { colores, espacios, fuentes } from '../tema/tema';
import {
  MENSAJE_ERROR_HISTORIAL,
  MENSAJE_FICHA_NO_DISPONIBLE,
  MENSAJE_HALLAZGO_NO_ENCONTRADO,
  MENSAJE_UBICACION_NO_REGISTRADA,
  PRECAUCION_GENERAL,
} from '../datos/textos';

type Props = NativeStackScreenProps<RootStackParamList, 'DetalleHallazgo'>;

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'error' }
  | { tipo: 'noEncontrado' }
  | { tipo: 'listo'; hallazgo: Hallazgo };

export default function DetalleHallazgoScreen({ navigation, route }: Props) {
  const { id } = route.params;
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  const cargar = useCallback(() => {
    setEstado({ tipo: 'cargando' });
    obtenerHallazgo(id)
      .then((hallazgo) =>
        setEstado(hallazgo ? { tipo: 'listo', hallazgo } : { tipo: 'noEncontrado' }),
      )
      .catch((e) => {
        console.error('Error al leer el hallazgo:', e);
        setEstado({ tipo: 'error' });
      });
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (estado.tipo === 'cargando') {
    return (
      <FondoDegradado>
        <View style={styles.centro}>
          <ActivityIndicator color={colores.texto} />
        </View>
      </FondoDegradado>
    );
  }

  if (estado.tipo === 'error') {
    return (
      <FondoDegradado>
        <View style={styles.centro}>
          <TarjetaVidrio variante="solida" style={styles.estado}>
            <Text style={styles.texto}>{MENSAJE_ERROR_HISTORIAL}</Text>
            <BotonSecundario titulo="Reintentar" onPress={cargar} />
          </TarjetaVidrio>
        </View>
      </FondoDegradado>
    );
  }

  if (estado.tipo === 'noEncontrado') {
    return (
      <FondoDegradado>
        <View style={styles.centro}>
          <TarjetaVidrio variante="solida" style={styles.estado}>
            <Text style={styles.texto}>{MENSAJE_HALLAZGO_NO_ENCONTRADO}</Text>
            <BotonSecundario
              titulo="Volver al historial"
              onPress={() => navigation.popTo('Historial')}
            />
          </TarjetaVidrio>
        </View>
      </FondoDegradado>
    );
  }

  const h = estado.hallazgo;
  const identificado = esIdentificado(h);
  const ficha = identificado ? obtenerFicha(h.clase_predicha) : null;
  const ubicacion =
    h.latitud !== null && h.longitud !== null
      ? `Ubicación: ${h.latitud.toFixed(5)}, ${h.longitud.toFixed(5)}`
      : MENSAJE_UBICACION_NO_REGISTRADA;

  // Triaje (F11, paso 6): editable en el Detalle de toda especie con requiere_triaje,
  // también en hallazgos de la v1, que no tienen respuestas guardadas.
  // D26: la pista guardada se reconstruye con el mismo umbral que en Resultado.
  const estadoModelo = estadoGuardado(h.estado_modelo, h.confianza_estado);
  const respuestas = h.respuestas_triaje ?? {};
  const decision =
    identificado && ficha?.requiere_triaje ? decidirNivel(ficha, estadoModelo, respuestas) : null;

  async function responder<P extends PreguntaTriaje>(pregunta: P, valor: RespuestasTriaje[P]) {
    if (!ficha) return;
    const nuevas = { ...respuestas, [pregunta]: valor };
    const nivel = decidirNivel(ficha, estadoModelo, nuevas).nivel;
    const reporte = reporteSegunNivel(nivel, h.reporte);
    // Se muestra de inmediato y luego se guarda.
    setEstado({
      tipo: 'listo',
      hallazgo: { ...h, respuestas_triaje: nuevas, nivel_accion: nivel, reporte },
    });
    try {
      await actualizarTriaje(h.id, nuevas, nivel, reporte);
    } catch (e) {
      console.error('Error al guardar el triaje:', e);
    }
  }

  async function alReportar(reporte: 'llamada_iniciada' | 'compartido') {
    setEstado({ tipo: 'listo', hallazgo: { ...h, reporte } });
    try {
      await actualizarReporte(h.id, reporte);
    } catch (e) {
      console.error('Error al actualizar el reporte:', e);
    }
  }

  return (
    <FondoDegradado>
      <ScrollView contentContainerStyle={styles.contenido}>
        <ImagenHallazgo uri={h.foto} tamano={300} completa />
        <Text style={styles.titulo}>{tituloHallazgo(h)}</Text>
        <Text style={styles.meta}>{fechaLegible(h.fecha)}</Text>
        <Text style={styles.meta}>{ubicacion}</Text>

        {decision && ficha && (
          <>
            <View style={styles.ancho}>
              <PreguntasTriaje
                estado={estadoModelo}
                respuestas={respuestas}
                alResponder={responder}
              />
            </View>
            <TarjetaNivelAccion decision={decision} />
            <View style={styles.ancho}>
              <ReporteAutoridad
                discreto={reporteDiscreto(decision.nivel, estadoModelo)}
                nivel={decision.nivel}
                datos={{
                  nombre: `${ficha.articulo} ${ficha.nombre_visible.toLowerCase()}`,
                  decision,
                  respuestas,
                  ubicacion:
                    h.latitud !== null && h.longitud !== null
                      ? { latitud: h.latitud, longitud: h.longitud }
                      : null,
                  fecha: new Date(h.fecha),
                }}
                reporte={h.reporte}
                alReportar={alReportar}
              />
            </View>
          </>
        )}

        {identificado ? (
          ficha ? (
            <FichaCurada ficha={ficha} />
          ) : (
            <TarjetaVidrio variante="solida" style={styles.estado}>
              <Text style={styles.texto}>{MENSAJE_FICHA_NO_DISPONIBLE}</Text>
            </TarjetaVidrio>
          )
        ) : (
          <PrecaucionRiesgo nivel="precaucion" lineas={[PRECAUCION_GENERAL]} />
        )}
        <AvisoOrientativo />
      </ScrollView>
    </FondoDegradado>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', padding: espacios.xl },
  contenido: { alignItems: 'center', gap: espacios.m, padding: espacios.xl },
  estado: { gap: espacios.m, alignItems: 'center', alignSelf: 'stretch' },
  ancho: { alignSelf: 'stretch' },
  titulo: {
    fontFamily: fuentes.titulo,
    fontSize: 30,
    textAlign: 'center',
    color: colores.texto,
  },
  // 12 → 14 para legibilidad
  meta: { fontSize: 14, color: colores.textoSecundario },
  texto: { fontSize: 15, textAlign: 'center', color: colores.texto },
});