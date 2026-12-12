import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { C } from '@/constants/theme';

/**
 * Harta orașului, pe telefon: pagina hărții de pe server, într-un WebView.
 * Pagina își ține singură legătura în timp real cu serverul; de aici îi cerem doar să se reîmprospăteze
 * (schimbând `refreshKey`) după ce omul și-a aprins punctul. Varianta de web e în city-map.web.tsx.
 */
export function CityMap({ url, refreshKey }: { url: string; refreshKey: number }) {
  // `WebView<object>`: fără parametru, tipurile pachetului dau proprietăți imposibile (`never`)
  const ref = useRef<WebView<object>>(null);

  useEffect(() => {
    if (refreshKey > 0) ref.current?.injectJavaScript('window.refreshCity && window.refreshCity(); true;');
  }, [refreshKey]);

  return (
    <WebView<object>
      ref={ref}
      source={{ uri: url }}
      // opacity sub 1: ocolește o cădere cunoscută a WebView-ului pe Android la schimbarea ecranului
      style={{ flex: 1, backgroundColor: C.bg, opacity: 0.99 }}
      startInLoadingState
      renderLoading={() => (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
          <ActivityIndicator color={C.accent} />
        </View>
      )}
      setBuiltInZoomControls={false}
      overScrollMode="never"
    />
  );
}
