import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import type { NivelAccion } from '../tipos/triaje';
import type { EstadoReporte } from '../tipos/hallazgo';
import type { Autoridad } from '../tipos/autoridad';
import { obtenerAutoridad } from '../servicios/Autoridades';
import { armarGuion, autoridadesPorNivel, textoCompartir } from '../servicios/Reporte';
import type { DatosReporte } from '../servicios/Reporte';
import TarjetaVidrio from './TarjetaVidrio';
import { colores, espacios, fuentes } from '../tema/tema';
import {
  AYUDA_SIN_UBICACION,
  BOTON_COMPARTIR_REPORTE,
  ETIQUETA_GUION,
  ETIQUETA_REPORTADO,
  MENSAJE_NO_SE_PUEDE_LLAMAR,
  TEXTO_SI_CAMBIA,
  TITULO_REPORTE,
} from '../datos/textos';

type Props = {
  nivel: NivelAccion;
  datos: DatosReporte;
  reporte: EstadoReporte;
  alReportar: (estado: 'llamada_iniciada' | 'compartido') => void;
  // Red de seguridad (F11, paso 3): solo el botón, sin guion ni compartir.
  compacto?: boolean;
  // D16 (ajuste): en "observar" con el animal vivo, una línea y un botón secundario, sin guion.
  discreto?: boolean;
};

// F12: botones para llamar (la persona confirma la llamada, D19), guion y compartir.
export default function ReporteAutoridad({
  nivel,
  datos,
  reporte,
  alReportar,
  compacto = false,
  discreto = false,
}: Props) {
  const { principal, secundarias } = autoridadesPorNivel(nivel, datos.respuestas);
  const autoridadPrincipal = obtenerAutoridad(principal);
  const otras = secundarias.map(obtenerAutoridad).filter((a): a is Autoridad => a !== null);
  const reportado = reporte === 'llamada_iniciada' || reporte === 'compartido';

  async function llamar(a: Autoridad) {
    try {
      // tel: abre el marcador del sistema; la llamada no empieza hasta que la persona la confirma.
      await Linking.openURL(`tel:${a.telefono}`);
      alReportar('llamada_iniciada');
    } catch {
      // Simulador o iPad: no hay marcador.
      Alert.alert(a.nombre, `${MENSAJE_NO_SE_PUEDE_LLAMAR} ${a.telefono_visible}`);
    }
  }

  async function compartir() {
    try {
      const r = await Share.share({ message: textoCompartir(datos) });
      if (r.action === Share.sharedAction) alReportar('compartido');
    } catch (e) {
      console.error('Error al compartir el reporte:', e);
    }
  }

  if (discreto) {
    return (
      <View style={styles.discreto}>
        <View style={styles.discretoFila}>
          <Feather name="info" size={14} color={colores.textoSecundario} />
          <Text style={styles.discretoTexto}>{TEXTO_SI_CAMBIA}</Text>
          {reportado && (
            <View style={styles.insignia}>
              <Feather name="check" size={12} color="#6FD3A0" />
              <Text style={styles.insigniaTexto}>{ETIQUETA_REPORTADO}</Text>
            </View>
          )}
        </View>
        {autoridadPrincipal && (
          <BotonLlamar autoridad={autoridadPrincipal} onPress={() => llamar(autoridadPrincipal)} />
        )}
      </View>
    );
  }

  return (
    <TarjetaVidrio variante="vidrioSinBlur" style={styles.tarjeta}>
      {!compacto && (
        <View style={styles.encabezado}>
          <Text style={styles.titulo}>{TITULO_REPORTE}</Text>
          {reportado && (
            <View style={styles.insignia}>
              <Feather name="check" size={12} color="#6FD3A0" />
              <Text style={styles.insigniaTexto}>{ETIQUETA_REPORTADO}</Text>
            </View>
          )}
        </View>
      )}

      {!compacto && (
        <View style={styles.guion}>
          <Text style={styles.guionEtiqueta}>{ETIQUETA_GUION}</Text>
          <Text style={styles.guionTexto}>“{armarGuion(datos)}”</Text>
          {!datos.ubicacion && <Text style={styles.ayuda}>{AYUDA_SIN_UBICACION}</Text>}
        </View>
      )}

      {autoridadPrincipal && (
        <BotonLlamar autoridad={autoridadPrincipal} principal onPress={() => llamar(autoridadPrincipal)} />
      )}
      {otras.map((a) => (
        <BotonLlamar key={a.id} autoridad={a} onPress={() => llamar(a)} />
      ))}

      {!compacto && (
        <Pressable onPress={compartir} accessibilityRole="button" style={styles.compartir}>
          <Feather name="share" size={16} color={colores.texto} />
          <Text style={styles.compartirTexto}>{BOTON_COMPARTIR_REPORTE}</Text>
        </Pressable>
      )}
    </TarjetaVidrio>
  );
}

function BotonLlamar({
  autoridad,
  principal = false,
  onPress,
}: {
  autoridad: Autoridad;
  principal?: boolean;
  onPress: () => void;
}) {
  const contenido = (
    <>
      <Feather name="phone" size={18} color={principal ? colores.textoSobreAcento : colores.texto} />
      <View style={styles.botonTextos}>
        <Text style={[styles.botonTitulo, principal && styles.botonTituloPrincipal]}>
          Llamar a {autoridad.nombre}
        </Text>
        <Text style={[styles.botonNumero, principal && styles.botonNumeroPrincipal]}>
          {autoridad.telefono_visible}
        </Text>
      </View>
    </>
  );
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Llamar a ${autoridad.nombre}, ${autoridad.telefono_visible}`}
      accessibilityHint={autoridad.cuando_llamar}
      style={principal ? styles.botonPrincipalWrapper : styles.botonContorno}
    >
      {({ pressed }) =>
        principal ? (
          <LinearGradient
            colors={[colores.acentoInicio, colores.acentoFin]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.boton, pressed && styles.presionado]}
          >
            {contenido}
          </LinearGradient>
        ) : (
          <View style={[styles.boton, pressed && styles.presionado]}>{contenido}</View>
        )
      }
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: espacios.m },
  discreto: { alignSelf: 'stretch', gap: espacios.s, paddingHorizontal: espacios.xs },
  discretoFila: { flexDirection: 'row', alignItems: 'flex-start', gap: espacios.s },
  discretoTexto: { flex: 1, fontSize: 14, lineHeight: 19, color: colores.textoSecundario },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontFamily: fuentes.tituloSuave, fontSize: 20, color: colores.texto },
  insignia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: espacios.s,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(111,211,160,0.15)',
  },
  insigniaTexto: { fontSize: 12, color: '#6FD3A0', fontWeight: '600' },
  guion: { gap: espacios.xs },
  guionEtiqueta: { fontSize: 13, color: colores.textoSecundario },
  guionTexto: { fontSize: 15, lineHeight: 21, color: colores.texto, fontStyle: 'italic' },
  ayuda: { fontSize: 13, lineHeight: 18, color: colores.precaucionTitulo },
  botonPrincipalWrapper: { borderRadius: 14, overflow: 'hidden' },
  botonContorno: { borderRadius: 14, borderWidth: 1, borderColor: colores.bordeVidrio },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacios.m,
    paddingVertical: espacios.m,
    paddingHorizontal: espacios.l,
  },
  botonTextos: { flex: 1 },
  botonTitulo: { fontSize: 16, fontWeight: '600', color: colores.texto },
  botonTituloPrincipal: { color: colores.textoSobreAcento },
  botonNumero: { fontSize: 13, color: colores.textoSecundario },
  botonNumeroPrincipal: { color: colores.textoSobreAcento, opacity: 0.8 },
  compartir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacios.s,
    paddingVertical: espacios.s,
  },
  compartirTexto: { fontSize: 15, color: colores.texto },
  presionado: { opacity: 0.78 },
});
