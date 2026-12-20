// Turns the first page of a PDF into a large, sharp image for the map view.
import * as pdfjs from 'pdfjs-dist';
import workerCode from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';

let ready = false;
function setup() {
  if (ready) return;
  const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
  pdfjs.GlobalWorkerOptions.workerSrc = url;
  ready = true;
}

export async function pdfToImage(file: File, maxSide = 6000): Promise<{ image: string; w: number; h: number }> {
  setup();
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  // as big as possible, but inside what the browser can draw
  const scale = Math.min(maxSide / Math.max(base.width, base.height), Math.sqrt(16_000_000 / (base.width * base.height)) * 1.4, 12);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: vp } as any).promise;
  const image = canvas.toDataURL('image/jpeg', 0.9);
  (pdf as any).destroy?.();
  return { image, w: canvas.width, h: canvas.height };
}
