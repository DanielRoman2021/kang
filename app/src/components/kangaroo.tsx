import { useMemo } from 'react';
import { Image, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { AvatarConfig } from '@/lib/api';
import { kangarooSvg } from '@/lib/kangaroo-svg';

type Props = {
  config?: Partial<AvatarConfig> | null;
  size?: number;
  /** Când există cangurul făcut de AI după selfie, el ia locul desenului. */
  imageUrl?: string | null;
  style?: StyleProp<ViewStyle>;
  label?: string;
};

/**
 * Cangurul 2D din desenul lui Daniel, cu straturile alese de om: blană, expresie, haine,
 * adidași, accesoriu, ochelari și pălărie. Desenul propriu-zis e în `lib/kangaroo-svg.ts`.
 */
export function KangarooAvatar({ config, size = 64, imageUrl, style, label }: Props) {
  const key = JSON.stringify(config ?? null);
  // Textul SVG depinde doar de ce poartă cangurul, nu de identitatea obiectului primit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const xml = useMemo(() => kangarooSvg(config), [key]);

  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[
          { width: size, height: size, borderRadius: size / 2 },
          style as StyleProp<ImageStyle>,
        ]}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[{ width: size, height: size }, style]}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
