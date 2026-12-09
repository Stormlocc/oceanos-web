// Decodifica bloques de los COG (DEFLATE + predictor) fuera del hilo principal.
import { getDecoder } from 'geotiff';
self.addEventListener('message', async (e: MessageEvent) => {
  const { id, fileDirectory, buffer } = e.data;
  try {
    const decoder = await getDecoder(fileDirectory);
    const decoded = await decoder.decode(fileDirectory, buffer);
    (self as unknown as Worker).postMessage({ decoded, id }, [decoded]);
  } catch {
    // El Pool de geotiff no conoce errores: un búfer vacío hace fallar la lectura
    // (la tesela queda vacía) en vez de dejarla esperando para siempre.
    (self as unknown as Worker).postMessage({ decoded: new ArrayBuffer(0), id });
  }
});
