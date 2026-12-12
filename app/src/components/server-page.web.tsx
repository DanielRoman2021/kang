/** O pagină de pe server, pe web: aceeași pagină, într-un iframe. */
export function ServerPage({ url }: { url: string }) {
  return <iframe src={url} title="page" allow="autoplay" style={{ flex: 1, width: '100%', height: '100%', border: 0 }} />;
}
