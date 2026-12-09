// Decodifica bloques de los COG (DEFLATE + predictor) fuera del hilo principal.
import { getDecoder } from 'geotiff';
self.addEventListener('message', async (e: MessageEvent) => {
  const { id, fileDirectory, buffer } = e.data;
  const decoder = await getDecoder(fileDirectory);
  const decoded = await decoder.decode(fileDirectory, buffer);
  (self as unknown as Worker).postMessage({ decoded, id }, [decoded]);
});
