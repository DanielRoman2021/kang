import { useEffect, useRef } from 'react';

/** Harta orașului, pe web: aceeași pagină de pe server, într-un iframe. */
export function CityMap({ url, refreshKey }: { url: string; refreshKey: number }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // mesajul nu poartă date: îi spune doar paginii hărții să-și recitească starea
    if (refreshKey > 0) ref.current?.contentWindow?.postMessage('refresh', '*');
  }, [refreshKey]);

  return <iframe ref={ref} src={url} title="map" style={{ flex: 1, width: '100%', height: '100%', border: 0 }} />;
}
