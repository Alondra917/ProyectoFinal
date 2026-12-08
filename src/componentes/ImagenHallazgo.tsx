import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colores } from '../tema/tema';
import FotoCompleta from './FotoCompleta';

type Props = {
  uri: string;
  tamano: number;
  completa?: boolean; // true: sin recortar (Detalle); false: miniatura recortada (Historial)
};

export default function ImagenHallazgo({ uri, tamano, completa = false }: Props) {
  const [fallo, setFallo] = useState(false);
  const medida = { width: tamano, height: tamano, borderRadius: tamano > 100 ? 24 : 12 };

  if (fallo) {
    return (
      <View style={[styles.alternativo, medida]}>
        <Text style={{ fontSize: tamano / 3 }}>🖼️</Text>
        {tamano > 100 && <Text style={styles.leyenda}>Foto no disponible</Text>}
      </View>
    );
  }
  if (completa) return <FotoCompleta uri={uri} style={medida} onError={() => setFallo(true)} />;
  return <Image source={{ uri }} style={medida} onError={() => setFallo(true)} />;
}

const styles = StyleSheet.create({
  alternativo: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.tarjetaSolida,
    borderWidth: 1,
    borderColor: colores.bordeVidrio,
  },
  leyenda: { fontSize: 12, color: colores.textoSecundario },
});