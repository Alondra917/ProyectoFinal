import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { NivelRiesgo } from '../tipos/ficha';
import type { DecisionTriaje, NivelAccion } from '../tipos/triaje';
import { colores, espacios, fuentes } from '../tema/tema';
import { coloresRiesgo } from '../tema/riesgo';
import type { IconoFeather } from '../tema/riesgo';
import { ETIQUETA_NIVEL_ACCION } from '../datos/textos';

// Cada nivel de acción reutiliza los colores del nivel de riesgo equivalente.
const COLOR_POR_NIVEL: Record<NivelAccion, NivelRiesgo> = {
  observar: 'seguro',
  reportar: 'precaucion',
  emergencia: 'peligro',
};

const ICONO_POR_NIVEL: Record<NivelAccion, IconoFeather> = {
  observar: 'eye',
  reportar: 'alert-triangle',
  emergencia: 'phone-call',
};

// Resultado del motor de reglas (F11): nivel, qué hacer y la advertencia de la ficha.
export default function TarjetaNivelAccion({ decision }: { decision: DecisionTriaje }) {
  const riesgo = coloresRiesgo[COLOR_POR_NIVEL[decision.nivel]];
  return (
    <View
      style={[styles.tarjeta, { backgroundColor: riesgo.fondo, borderColor: riesgo.borde }]}
      accessibilityRole="summary"
    >
      <View style={styles.encabezado}>
        <Feather name={ICONO_POR_NIVEL[decision.nivel]} size={18} color={riesgo.titulo} />
        <Text style={[styles.titulo, { color: riesgo.titulo }]}>
          {ETIQUETA_NIVEL_ACCION[decision.nivel]}
        </Text>
      </View>
      {decision.textos.map((t) => (
        <Text key={t} style={styles.texto}>
          {t}
        </Text>
      ))}
      {decision.advertencia && (
        <View style={styles.advertencia}>
          <Feather name="alert-octagon" size={14} color={riesgo.titulo} />
          <Text style={styles.advertenciaTexto}>{decision.advertencia}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 1, padding: espacios.l, gap: espacios.s },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: espacios.s },
  titulo: { fontFamily: fuentes.tituloSuave, fontSize: 22 },
  texto: { fontSize: 16, lineHeight: 23, color: colores.texto },
  advertencia: { flexDirection: 'row', gap: espacios.s, alignItems: 'flex-start', marginTop: espacios.xs },
  advertenciaTexto: { flex: 1, fontSize: 14, lineHeight: 20, color: colores.texto, opacity: 0.9 },
});
