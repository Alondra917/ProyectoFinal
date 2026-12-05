import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { ETIQUETA_REPORTE_PENDIENTE } from '../datos/textos';
import type { Hallazgo } from '../tipos/hallazgo';
import { esIdentificado, fechaLegible, tituloHallazgo } from '../servicios/Presentacion';
import ImagenHallazgo from './ImagenHallazgo';
import TarjetaVidrio from './TarjetaVidrio';
import { colores, espacios, fuentes } from '../tema/tema';

type Props = { hallazgo: Hallazgo; alPresionar: () => void };

export default function FilaHallazgo({ hallazgo, alPresionar }: Props) {
  const identificado = esIdentificado(hallazgo);

  return (
    <Pressable onPress={alPresionar} accessibilityRole="button">
      <TarjetaVidrio
        variante="vidrioSinBlur"
        style={[styles.fila, !identificado && styles.tenue]}
      >
        <ImagenHallazgo uri={hallazgo.foto} tamano={64} />
        <View style={styles.textos}>
          <Text style={[styles.titulo, !identificado && styles.tituloTenue]}>
            {tituloHallazgo(hallazgo)}
          </Text>
          <Text style={styles.fecha}>{fechaLegible(hallazgo.fecha)}</Text>
          {hallazgo.reporte === 'pendiente' && (
            <View style={styles.pendiente}>
              <Feather name="phone-missed" size={12} color={colores.precaucionTitulo} />
              <Text style={styles.pendienteTexto}>{ETIQUETA_REPORTE_PENDIENTE}</Text>
            </View>
          )}
        </View>
        <Text style={styles.flecha}>›</Text>
      </TarjetaVidrio>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacios.m,
    padding: espacios.m,
  },
  tenue: { opacity: 0.65 },
  textos: { flex: 1, gap: espacios.xs },
  titulo: { fontFamily: fuentes.tituloSuave, fontSize: 20, color: colores.texto },
  tituloTenue: { color: colores.textoSecundario },
  // 12 → 14 para legibilidad
  fecha: { fontSize: 14, color: colores.textoSecundario },
  flecha: { fontSize: 28, color: colores.textoSecundario },
  pendiente: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: espacios.s,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colores.precaucionFondo,
  },
  pendienteTexto: { fontSize: 12, fontWeight: '600', color: colores.precaucionTitulo },
});