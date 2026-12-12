import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { C } from '@/constants/theme';
import type { Festival } from '@/lib/festival';
import type { Lang } from '@/lib/i18n';

/** Câte misiuni are o zonă și câte sunt făcute (sau așteaptă în coadă). */
export type ZoneCount = { total: number; done: number };

const PIN = 50;

/**
 * Harta schematică a festivalului, desenată din View-uri (react-native-svg nu e instalat):
 * formele sunt în procente din hartă, zonele sunt pini care se pot atinge.
 * Pin verde plin = tot ce era în zonă e făcut; contur verde = au rămas misiuni; fără număr = zonă fără misiuni.
 */
export function FestivalMap({
  festival,
  lang,
  counts,
  selected,
  onSelect,
}: {
  festival: Festival;
  lang: Lang;
  counts: Record<string, ZoneCount>;
  selected: string | null;
  onSelect: (zoneId: string) => void;
}) {
  return (
    <View
      style={{
        width: '100%',
        aspectRatio: festival.map.aspect,
        backgroundColor: C.bg,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.border,
        overflow: 'hidden',
      }}>
      {festival.map.areas.map((a) => (
        <View
          key={a.id}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${a.x}%`,
            top: `${a.y}%`,
            width: `${a.w}%`,
            height: `${a.h}%`,
            backgroundColor: a.color,
            borderRadius: a.kind === 'ellipse' ? 9999 : 12,
            borderWidth: a.border ? 1.5 : 0,
            borderColor: a.border ?? undefined,
          }}
        />
      ))}

      {festival.zones.map((z) => {
        const c = counts[z.id] ?? { total: 0, done: 0 };
        const allDone = c.total > 0 && c.done >= c.total;
        const open = c.total - c.done;
        const on = selected === z.id;
        const tint = c.total === 0 ? C.muted : allDone ? C.bg : C.accent;
        return (
          <View
            key={z.id}
            pointerEvents="box-none"
            style={{ position: 'absolute', left: `${z.x}%`, top: `${z.y}%`, width: 0, height: 0 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={lang === 'ro' ? z.name_ro : z.name_en}
              accessibilityState={{ selected: on }}
              onPress={() => onSelect(z.id)}
              hitSlop={8}
              style={{
                position: 'absolute',
                left: -PIN / 2,
                top: -PIN / 2,
                width: PIN,
                height: PIN,
                borderRadius: PIN / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: allDone ? C.accent : C.bg,
                borderWidth: on ? 3 : 2,
                borderColor: on ? C.accent2 : c.total === 0 ? C.border : C.accent,
                shadowColor: on ? C.accent2 : C.accent,
                shadowOpacity: c.total === 0 ? 0 : 0.8,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: c.total === 0 ? 0 : 6,
              }}>
              <Ionicons
                name={(allDone ? 'checkmark' : z.icon) as React.ComponentProps<typeof Ionicons>['name']}
                size={24}
                color={tint}
              />
              {open > 0 ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    minWidth: 20,
                    height: 20,
                    paddingHorizontal: 5,
                    borderRadius: 10,
                    backgroundColor: C.accent2,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ color: C.bg, fontSize: 12, fontWeight: '900' }}>{open}</Text>
                </View>
              ) : null}
            </Pressable>
            <Text
              pointerEvents="none"
              numberOfLines={1}
              style={{
                position: 'absolute',
                top: PIN / 2 + 4,
                left: -50,
                width: 100,
                textAlign: 'center',
                color: on ? C.text : C.muted,
                fontSize: 11,
                fontWeight: '700',
              }}>
              {lang === 'ro' ? z.name_ro : z.name_en}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
