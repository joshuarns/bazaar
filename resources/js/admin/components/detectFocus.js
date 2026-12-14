/**
 * Propone el punto de enfoque de una foto (en % del ancho y alto) para que los
 * recortes de cada formato no corten caras.
 *
 * 1. Si el navegador trae detector de rostros (FaceDetector, Chrome/Android),
 *    centra el encuadre en las caras.
 * 2. Si no, analiza la foto reducida: busca tonos de piel con detalle (caras,
 *    manos) y, si no hay, la zona con más detalle y color. Se queda con la
 *    ventana más densa y devuelve su centro de gravedad.
 *
 * Devuelve { x, y, method } o null si no se puede analizar (por ejemplo, una
 * imagen de otro dominio que el navegador no deja leer).
 */
export async function detectFocus(img) {
    if (!img?.naturalWidth) return null;
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const pct = (v) => Math.round(Math.min(100, Math.max(0, v * 100)));

    if ('FaceDetector' in window) {
        try {
            const faces = await new window.FaceDetector({ fastMode: true, maxDetectedFaces: 10 }).detect(img);
            if (faces.length) {
                const box = faces.reduce((acc, f) => {
                    const b = f.boundingBox;
                    return {
                        left: Math.min(acc.left, b.left), top: Math.min(acc.top, b.top),
                        right: Math.max(acc.right, b.right), bottom: Math.max(acc.bottom, b.bottom),
                    };
                }, { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
                return { x: pct((box.left + box.right) / 2 / W), y: pct((box.top + box.bottom) / 2 / H), method: 'faces' };
            }
        } catch {
            // No soportado de verdad: se usa el análisis de la imagen
        }
    }

    try {
        return analyze(img, W, H);
    } catch {
        return null; // lienzo bloqueado (imagen de otro dominio sin CORS)
    }
}

// Color de piel de referencia (normalizado), el mismo que usa smartcrop
const SKIN = [0.78, 0.57, 0.44];

function analyze(img, W, H) {
    const size = 160;
    const scale = size / Math.max(W, H);
    const w = Math.max(8, Math.round(W * scale));
    const h = Math.max(8, Math.round(H * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data; // lanza si la imagen es de otro dominio

    const light = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        light[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
    }

    const skin = new Float32Array(w * h);
    const other = new Float32Array(w * h);
    let skinTotal = 0;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const p = i * 4;
            const r = data[p], g = data[p + 1], b = data[p + 2];
            // Detalle: bordes (laplaciano de la luminosidad)
            const edge = x > 0 && y > 0 && x < w - 1 && y < h - 1
                ? Math.min(1, Math.abs(4 * light[i] - light[i - 1] - light[i + 1] - light[i - w] - light[i + w]) * 4)
                : 0;
            // Piel: cerca del tono de referencia y con luz suficiente
            const mag = Math.sqrt(r * r + g * g + b * b) || 1;
            const d = Math.hypot(r / mag - SKIN[0], g / mag - SKIN[1], b / mag - SKIN[2]);
            const s = 1 - d > 0.8 && light[i] > 0.2 ? (1 - d - 0.8) / 0.2 : 0;
            // Saturación
            const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
            const sat = max === 0 ? 0 : (max - min) / max;
            skin[i] = s * (0.3 + edge);
            other[i] = edge + Math.max(0, sat - 0.4);
            skinTotal += s;
        }
    }

    // Con muy poca piel no hay personas: manda el detalle y el color
    const useSkin = skinTotal > w * h * 0.004;
    const weights = useSkin ? skin : other;

    // Ventana más densa (un 25 % del lado corto) con imagen integral
    const win = Math.max(4, Math.round(Math.min(w, h) * 0.25));
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 1; y <= h; y++) {
        let row = 0;
        for (let x = 1; x <= w; x++) {
            row += weights[(y - 1) * w + (x - 1)];
            sum[y * (w + 1) + x] = sum[(y - 1) * (w + 1) + x] + row;
        }
    }
    const boxSum = (x0, y0, x1, y1) => sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
    let best = -1, bx = 0, by = 0;
    for (let y = 0; y + win <= h; y++) {
        for (let x = 0; x + win <= w; x++) {
            const v = boxSum(x, y, x + win, y + win);
            if (v > best) { best = v; bx = x; by = y; }
        }
    }
    if (best <= 0) return null;

    // Centro de gravedad dentro de esa ventana
    let tx = 0, ty = 0, tw = 0;
    for (let y = by; y < by + win; y++) {
        for (let x = bx; x < bx + win; x++) {
            const v = weights[y * w + x];
            tx += (x + 0.5) * v; ty += (y + 0.5) * v; tw += v;
        }
    }
    const round = (v) => Math.round(Math.min(100, Math.max(0, v * 100)));
    return { x: round(tx / tw / w), y: round(ty / tw / h), method: useSkin ? 'skin' : 'content' };
}
