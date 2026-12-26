// Small enough for the free database, still sharp enough to read a bill: [longest side, quality].
const TRIES = [[1600, 0.72], [1600, 0.5], [1200, 0.5], [900, 0.45], [600, 0.4]];
const MOST = 300_000; // characters; the rules allow 400,000

/** Shrinks a picture from the phone to JPEG text. Redrawing it also leaves out where it was taken. */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const paint = canvas.getContext('2d');
    let data;
    for (const [side, quality] of TRIES) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      paint.fillStyle = '#fff'; // JPEG has no see-through parts
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.drawImage(img, 0, 0, canvas.width, canvas.height);
      data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= MOST) return data;
    }
    throw new Error('too big');
  } finally {
    URL.revokeObjectURL(url);
  }
}
