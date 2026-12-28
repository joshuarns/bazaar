/**
 * Sube un video por trozos (ver Admin\VideoUploadController): así no depende del
 * tamaño máximo por petición del servidor, y si se corta se reintenta el trozo.
 */
export const megas = (bytes) => `${Math.floor(bytes / 1024 / 1024)} MB`;

export const tooBig = (file, max) => (max && file.size > max
    ? `Pesa ${Math.ceil(file.size / 1024 / 1024)} MB y el máximo es ${megas(max)}. Súbelo a YouTube o Vimeo y pega el enlace.`
    : null);

export const videoLimits = (api) => api.get('/admin/uploads/video').then(res => res.data);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function sendChunk(api, data, onUploadProgress) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await api.post('/admin/uploads/video', data, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress });
        } catch (err) {
            const status = err.response?.status;
            if (attempt >= 3 || (status && status < 500)) throw err;
            await wait(1000 * 2 ** attempt);
        }
    }
}

/** `target`: 'home' o 'article'. Devuelve { path, url }. `isCancelled` permite parar entre trozos. */
export async function uploadVideo(api, file, target, onProgress = () => {}, isCancelled = () => false) {
    const { chunk_size: chunkSize } = await videoLimits(api);
    const id = crypto.randomUUID();
    let result;
    for (let offset = 0; offset < file.size; offset += chunkSize) {
        if (isCancelled()) return null;
        const chunk = file.slice(offset, offset + chunkSize);
        const data = new FormData();
        data.append('id', id);
        data.append('for', target);
        data.append('size', file.size);
        data.append('offset', offset);
        data.append('chunk', chunk, 'chunk');
        const sent = offset;
        const res = await sendChunk(api, data, ev => onProgress(Math.min(99, Math.round(((sent + Math.min(ev.loaded, chunk.size)) / file.size) * 100))));
        result = res.data;
    }
    onProgress(100);
    return result;
}
