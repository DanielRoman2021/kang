import { Alert, Platform } from 'react-native';

/**
 * Confirmare care merge și pe telefon, și în browser.
 * Pe telefon folosește Alert; în browser, fereastra simplă a browserului.
 */
export function confirmAction(
  title: string,
  message: string,
  cancelLabel: string,
  confirmLabel: string,
  action: () => void,
) {
  if (Platform.OS === 'web') {
    const ask = (globalThis as { confirm?: (text: string) => boolean }).confirm;
    if (ask?.(`${title}\n\n${message}`)) action();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: action },
  ]);
}
