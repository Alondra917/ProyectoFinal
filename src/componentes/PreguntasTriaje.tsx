import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { EstadoModelo, PreguntaTriaje, RespuestasTriaje } from '../tipos/triaje';
import TarjetaVidrio from './TarjetaVidrio';
import { colores, espacios, fuentes } from '../tema/tema';
import {
  ACLARACION_PISTA,
  PISTA_ESTADO,
  PREGUNTAS_TRIAJE,
  RESPUESTA_NO,
  RESPUESTA_NO_SE,
  RESPUESTA_SI,
  TITULO_TRIAJE,
} from '../datos/textos';

type Props = {
  estado: EstadoModelo | null;
  respuestas: Partial<RespuestasTriaje>;
  alResponder: <P extends PreguntaTriaje>(pregunta: P, valor: RespuestasTriaje[P]) => void;
};

const ORDEN: PreguntaTriaje[] = ['se_mueve', 'heridas_o_redes', 'olor_o_hinchado', 'personas_cerca'];

// Preguntas del triaje (F11). La pista del modelo de estado se muestra solo si existe.
export default function PreguntasTriaje({ estado, respuestas, alResponder }: Props) {
  return (
    <TarjetaVidrio variante="vidrioSinBlur" style={styles.tarjeta}>
      <Text style={styles.titulo}>{TITULO_TRIAJE}</Text>

      {estado && (
        <View style={styles.pista}>
          <Feather name="cpu" size={14} color={colores.textoSecundario} />
          <Text style={styles.pistaTexto}>
            {PISTA_ESTADO[estado.estado]} ({Math.round(estado.confianza * 100)}%). {ACLARACION_PISTA}
          </Text>
        </View>
      )}

      {ORDEN.map((pregunta) => {
        const opciones =
          pregunta === 'personas_cerca'
            ? ([['si', RESPUESTA_SI], ['no', RESPUESTA_NO]] as const)
            : ([['si', RESPUESTA_SI], ['no', RESPUESTA_NO], ['no_se', RESPUESTA_NO_SE]] as const);
        return (
          <View key={pregunta} style={styles.pregunta}>
            <Text style={styles.preguntaTexto}>{PREGUNTAS_TRIAJE[pregunta]}</Text>
            <View style={styles.opciones} accessibilityRole="radiogroup">
              {opciones.map(([valor, etiqueta]) => {
                const activo = respuestas[pregunta] === valor;
                return (
                  <Pressable
                    key={valor}
                    onPress={() => alResponder(pregunta, valor as RespuestasTriaje[typeof pregunta])}
                    accessibilityRole="radio"
                    accessibilityLabel={`${PREGUNTAS_TRIAJE[pregunta]} ${etiqueta}`}
                    accessibilityState={{ selected: activo }}
                    style={[styles.opcion, activo && styles.opcionActiva]}
                  >
                    <Text style={[styles.opcionTexto, activo && styles.opcionTextoActivo]}>
                      {etiqueta}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </TarjetaVidrio>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: espacios.m },
  titulo: { fontFamily: fuentes.tituloSuave, fontSize: 20, color: colores.texto },
  pista: { flexDirection: 'row', gap: espacios.s, alignItems: 'flex-start' },
  pistaTexto: { flex: 1, fontSize: 14, lineHeight: 19, color: colores.textoSecundario },
  pregunta: { gap: espacios.s },
  preguntaTexto: { fontSize: 16, lineHeight: 22, color: colores.texto },
  opciones: { flexDirection: 'row', gap: espacios.s },
  opcion: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: espacios.s,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.bordeVidrio,
  },
  opcionActiva: { backgroundColor: 'rgba(245,158,59,0.18)', borderColor: colores.acentoInicio },
  opcionTexto: { fontSize: 15, color: colores.textoSecundario },
  opcionTextoActivo: { color: colores.texto, fontWeight: '600' },
});
