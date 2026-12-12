import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { C } from '@/constants/theme';

/**
 * O pagină de pe server, pe telefon, într-un WebView (de pildă pagina de comentarii a unei piese).
 * Pagina își ține singură legătura în timp real cu serverul. Varianta de web e în server-page.web.tsx.
 */
export function ServerPage({ url }: { url: string }) {
  return (
    // `WebView<object>`: fără parametru, tipurile pachetului dau proprietăți imposibile (`never`)
    <WebView<object>
      source={{ uri: url }}
      // opacity sub 1: ocolește o cădere cunoscută a WebView-ului pe Android la schimbarea ecranului
      style={{ flex: 1, backgroundColor: C.bg, opacity: 0.99 }}
      startInLoadingState
      renderLoading={() => (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
          <ActivityIndicator color={C.accent} />
        </View>
      )}
      // piesa și clipurile se redau în pagină, nu pe tot ecranul
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      setBuiltInZoomControls={false}
      overScrollMode="never"
    />
  );
}
