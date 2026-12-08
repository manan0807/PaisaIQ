/**
 * Browser-based OCR wrapper using Tesseract.js.
 * Dynamically imports Tesseract.js so the main app bundle stays lightweight.
 */

export async function runReceiptOCR(imageSource, onProgress) {
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng', 1, {
      logger: (message) => {
        if (typeof onProgress === 'function') {
          onProgress({
            status: message.status || 'Processing...',
            progressPercent:
              typeof message.progress === 'number' ? Math.round(message.progress * 100) : 0,
          });
        }
      },
    });

    try {
      const result = await worker.recognize(imageSource);
      const text = result?.data?.text || '';
      const confidence =
        typeof result?.data?.confidence === 'number' ? Math.round(result.data.confidence) : 0;

      return {
        text,
        confidence,
      };
    } finally {
      await worker.terminate();
    }
  } catch (error) {
    console.error('[PaisaIQ OCR] Recognition failed:', error);
    throw new Error(
      'Unable to run OCR on this image. If you are offline for the first scan, Tesseract language data may require an initial internet connection, or you can enter details manually below.'
    );
  }
}

/**
 * Generates a realistic synthetic receipt PNG Blob on an HTML5 canvas
 * so users can test the real Tesseract.js OCR pipeline immediately.
 */
export function createSampleReceiptBlob(dateStr = '05/12/2026') {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D context not available.'));
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#111111';
    ctx.font = 'bold 28px monospace';
    ctx.fillText("DOMINO'S PIZZA INDIA", 48, 72);

    ctx.font = '18px monospace';
    ctx.fillText('TAX INVOICE #DM-4821', 48, 114);
    ctx.fillText(`Date: ${dateStr}`, 48, 148);
    ctx.fillText('----------------------------------------', 48, 184);

    ctx.font = '20px monospace';
    ctx.fillText('Margherita Medium        349.00', 48, 226);
    ctx.fillText('Garlic Breadsticks       149.00', 48, 266);
    ctx.fillText('Pepsi 500ml               60.00', 48, 306);
    ctx.fillText('----------------------------------------', 48, 346);
    ctx.fillText('Subtotal                 558.00', 48, 386);
    ctx.fillText('GST 5%                    27.90', 48, 424);
    ctx.fillText('----------------------------------------', 48, 462);

    ctx.font = 'bold 24px monospace';
    ctx.fillText('Grand Total          Rs. 585.90', 48, 510);

    ctx.font = '18px monospace';
    ctx.fillText('Paid via UPI', 48, 560);
    ctx.fillText('Thank you for ordering!', 48, 604);

    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to generate sample receipt image.'));
      }
    }, 'image/png');
  });
}
