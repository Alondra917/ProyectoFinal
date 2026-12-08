import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  uri: string;
  style: StyleProp<ViewStyle>; // tamaño y bordes del recuadro
  onError?: () => void;
};

// Muestra la foto completa, sin recortarla (04-ui.md): la foto va con "contain" y el espacio
// que sobra se rellena con la misma foto desenfocada, para que no queden franjas vacías.
export default function FotoCompleta({ uri, style, onError }: Props) {
  return (
    <View style={[styles.marco, style]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        blurRadius={25}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View style={[StyleSheet.absoluteFill, styles.velo]} />
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" onError={onError} />
    </View>
  );
}

const styles = StyleSheet.create({
  marco: { overflow: 'hidden' },
  velo: { backgroundColor: 'rgba(0,0,0,0.25)' },
});
