import React, { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {
    Bold, Italic, Underline, Strikethrough, Heading2, Heading3, Quote,
    List, ListOrdered, Link, Unlink, ImagePlus, Columns2, Minus, Undo2, Redo2, AlignLeft, AlignCenter, AlignRight, Trash2, X, Video as VideoIcon,
} from 'lucide-react';
import api from '../services/api';
import { Instagram } from './instagramExtension';
import { Figure } from './figureExtension';
import { Gallery, MAX_GALLERY } from './galleryExtension';
import { Video } from './videoExtension';
import { parseVideo } from '../../shared/articleVideo';
import { parseInstagram } from '../../shared/instagram';

function ToolbarButton({ onClick, active, disabled, title, children }) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={active}
            disabled={disabled}
            onMouseDown={e => e.preventDefault()} // no robar el foco al editor
            onClick={onClick}
            className={`p-1.5 rounded transition-colors disabled:opacity-30 ${active ? 'bg-[#1d1d1b] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
            {children}
        </button>
    );
}

/** lucide ya no incluye logos de marcas */
const InstagramIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".8" fill="currentColor" />
    </svg>
);

const Divider = () => <span className="w-px h-5 bg-gray-200 mx-1" aria-hidden="true" />;

const metaInput = 'w-full border border-gray-200 rounded-md px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#1d1d1b]';

/**
 * Datos de la imagen seleccionada en el editor. Cambia los atributos del
 * nodo sin mover el foco, así se puede escribir aquí mientras la imagen
 * sigue seleccionada.
 */
function FigurePanel({ editor, autoFocus, onAutoFocused }) {
    const altRef = useRef(null);
    const attrs = editor.getAttributes('figure');
    const update = (name, value) => editor.chain().updateAttributes('figure', { [name]: value }).run();

    useEffect(() => {
        if (autoFocus) { altRef.current?.focus(); onAutoFocused(); }
    }, [autoFocus]);

    return (
        <div className="px-3 py-3 border-b border-gray-200 bg-white" role="group" aria-label="Datos de la imagen">
            <div className="flex gap-3">
                <img src={attrs.src} alt="" className="hidden sm:block w-20 h-20 rounded-md object-cover bg-gray-100 shrink-0" />
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2 min-w-0">
                    <label className="block">
                        <span className="block text-[11px] font-medium text-gray-500 mb-0.5">Texto alternativo <span className="text-gray-400 font-normal">· describe la foto para lectores de pantalla y Google</span></span>
                        <input ref={altRef} value={attrs.alt || ''} onChange={e => update('alt', e.target.value)} maxLength={255} placeholder="Ej.: Modelo con abrigo rojo en la pasarela de Dior" className={metaInput} />
                    </label>
                    <label className="block">
                        <span className="block text-[11px] font-medium text-gray-500 mb-0.5">Título <span className="text-gray-400 font-normal">· aparece al pasar el ratón</span></span>
                        <input value={attrs.title || ''} onChange={e => update('title', e.target.value)} maxLength={255} className={metaInput} />
                    </label>
                    <label className="block">
                        <span className="block text-[11px] font-medium text-gray-500 mb-0.5">Pie de foto</span>
                        <input value={attrs.caption || ''} onChange={e => update('caption', e.target.value)} maxLength={500} placeholder="Se muestra bajo la imagen" className={metaInput} />
                    </label>
                    <label className="block">
                        <span className="block text-[11px] font-medium text-gray-500 mb-0.5">Crédito</span>
                        <input value={attrs.credit || ''} onChange={e => update('credit', e.target.value)} maxLength={255} placeholder="Ej.: Foto: Getty Images" className={metaInput} />
                    </label>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                    <button type="button" title="Listo" aria-label="Cerrar datos de la imagen" onClick={() => editor.chain().focus().setTextSelection(editor.state.selection.to).run()} className="p-1.5 rounded text-gray-500 hover:bg-gray-100"><X size={16} /></button>
                    <button type="button" title="Quitar imagen" aria-label="Quitar imagen" onClick={() => editor.chain().focus().deleteSelection().run()} className="p-1.5 rounded text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                </div>
            </div>
            {!attrs.alt && <p className="mt-2 text-xs text-amber-700">Falta el texto alternativo.</p>}
        </div>
    );
}

const megas = (bytes) => `${Math.floor(bytes / 1024 / 1024)} MB`;

/** ¿El archivo es más alto que ancho? */
const isVerticalFile = (file) => new Promise((resolve) => {
    const probe = document.createElement('video');
    const src = URL.createObjectURL(file);
    const done = (value) => { URL.revokeObjectURL(src); resolve(value); };
    probe.onloadedmetadata = () => done(probe.videoHeight > probe.videoWidth);
    probe.onerror = () => done(false);
    probe.preload = 'metadata';
    probe.src = src;
});

/** Barra para insertar un video: enlace de YouTube o Vimeo, o archivo. */
function VideoInsert({ editor, onClose }) {
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');
    const [progress, setProgress] = useState(null);
    const [limit, setLimit] = useState(null);
    const fileInput = useRef(null);
    const uploading = progress !== null;

    useEffect(() => { api.get('/admin/uploads/video').then(res => setLimit(res.data.max_upload)).catch(() => {}); }, []);

    const insert = () => {
        if (!parseVideo(url)) { setError('Ese enlace no es de un video de YouTube o Vimeo.'); return; }
        editor.chain().focus().setVideo(url).run();
        onClose();
    };

    const upload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (limit && file.size > limit) {
            setError(`Pesa ${Math.ceil(file.size / 1024 / 1024)} MB y el servidor admite hasta ${megas(limit)}. Súbelo a YouTube o Vimeo y pega el enlace.`);
            return;
        }
        setError('');
        setProgress(0);
        try {
            const data = new FormData();
            data.append('file', file);
            const [vertical, res] = await Promise.all([
                isVerticalFile(file),
                api.post('/admin/uploads/video', data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: ev => ev.total && setProgress(Math.round((ev.loaded / ev.total) * 100)),
                }),
            ]);
            editor.chain().focus().setVideo(res.data.url, vertical).run();
            onClose();
        } catch (err) {
            setError(err.response?.data?.errors?.file?.[0] || 'No se pudo subir el video. Inténtalo de nuevo.');
            setProgress(null);
        }
    };

    return (
        <div className="px-3 py-2.5 border-b border-gray-200 bg-white">
            <div className="flex flex-wrap gap-2">
                <input
                    autoFocus
                    value={url}
                    disabled={uploading}
                    onChange={e => { setUrl(e.target.value); setError(''); }}
                    onKeyDown={e => {
                        if (e.key === 'Enter') { e.preventDefault(); insert(); }
                        if (e.key === 'Escape') onClose();
                    }}
                    placeholder="Pega el enlace de YouTube o Vimeo"
                    aria-label="Enlace del video"
                    className="flex-1 min-w-[220px] border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#1d1d1b]"
                />
                <button type="button" disabled={uploading} onClick={insert} className="px-3 py-1.5 rounded-lg text-sm bg-[#1d1d1b] text-white hover:bg-[#333] disabled:opacity-50">Insertar</button>
                <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="px-3 py-1.5 rounded-lg text-sm border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">{uploading ? `Subiendo ${progress}%` : 'Subir archivo'}</button>
                <button type="button" disabled={uploading} onClick={onClose} className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50">Cancelar</button>
                <input ref={fileInput} type="file" accept="video/mp4,video/webm" className="hidden" onChange={upload} />
            </div>
            {error
                ? <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>
                : <p className="mt-1.5 text-xs text-gray-500">Archivos MP4 o WebM{limit ? ` de hasta ${megas(limit)}` : ''}. Para videos largos usa YouTube o Vimeo.</p>}
        </div>
    );
}

/** Opciones del video seleccionado en el editor. */
function VideoPanel({ editor }) {
    const { vertical } = editor.getAttributes('video');
    const shape = (value, label) => (
        <button
            type="button"
            aria-pressed={vertical === value}
            onMouseDown={e => e.preventDefault()}
            onClick={() => {
                const { from } = editor.state.selection;
                editor.chain().updateAttributes('video', { vertical: value }).setNodeSelection(from).run();
            }}
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${vertical === value ? 'bg-[#1d1d1b] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
            {label}
        </button>
    );
    return (
        <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-200 bg-white" role="group" aria-label="Opciones del video">
            <span className="text-xs text-gray-500 mr-1">Forma del video</span>
            {shape(false, 'Horizontal')}
            {shape(true, 'Vertical')}
            <button type="button" title="Quitar video" aria-label="Quitar video" onClick={() => editor.chain().focus().deleteSelection().run()} className="ml-auto p-1.5 rounded text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
        </div>
    );
}

/**
 * Editor visual del cuerpo de los artículos. Devuelve HTML por `onChange`;
 * el servidor lo limpia antes de guardarlo.
 */
export default function RichTextEditor({ value, onChange }) {
    const fileInput = useRef(null);
    const galleryInput = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [instagramOpen, setInstagramOpen] = useState(false);
    const [instagramUrl, setInstagramUrl] = useState('');
    const [instagramError, setInstagramError] = useState('');
    const [videoOpen, setVideoOpen] = useState(false);
    const [focusFigure, setFocusFigure] = useState(false);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3, 4] },
                code: false,
                codeBlock: false,
                link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
            }),
            Figure,
            Gallery,
            Instagram,
            Video,
            // Alineación de párrafos y subtítulos (se guarda como style="text-align: …")
            TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right'] }),
        ],
        content: value || '',
        shouldRerenderOnTransaction: true,
        editorProps: {
            attributes: { class: 'hb-editor-content', 'aria-label': 'Contenido del artículo' },
        },
        onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    });

    // Al editar un artículo el contenido llega después de montar el editor
    useEffect(() => {
        if (!editor || editor.isFocused) return;
        if ((value || '') !== (editor.isEmpty ? '' : editor.getHTML())) {
            editor.commands.setContent(value || '', { emitUpdate: false });
        }
    }, [value, editor]);

    if (!editor) return null;

    const chain = () => editor.chain().focus();

    const setLink = () => {
        const previous = editor.getAttributes('link').href || '';
        const url = window.prompt('URL del enlace (déjalo vacío para quitarlo)', previous);
        if (url === null) return;
        if (url.trim() === '') {
            chain().extendMarkRange('link').unsetLink().run();
        } else {
            chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
        }
    };

    const closeInstagram = () => { setInstagramOpen(false); setInstagramUrl(''); setInstagramError(''); };

    const insertInstagram = () => {
        if (!parseInstagram(instagramUrl)) {
            setInstagramError('Ese enlace no es de una publicación. Debe ser como https://www.instagram.com/p/… o /reel/…');
            return;
        }
        chain().setInstagram(instagramUrl).run();
        closeInstagram();
    };

    const uploadImage = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploading(true);
        setUploadError('');
        try {
            const data = new FormData();
            data.append('image', file);
            const res = await api.post('/admin/uploads', data, { headers: { 'Content-Type': 'multipart/form-data' } });
            const { url, caption, credit } = res.data;
            chain().setFigure({ src: url, alt: '', caption: caption || '', credit: credit || '' }).run();
            // Se selecciona la imagen recién puesta para rellenar sus datos
            let pos = null;
            editor.state.doc.descendants((node, p) => { if (node.type.name === 'figure' && node.attrs.src === url) pos = p; });
            if (pos !== null) { editor.commands.setNodeSelection(pos); setFocusFigure(true); }
        } catch (err) {
            setUploadError(err.response?.data?.message || 'No se pudo subir la imagen');
        } finally {
            setUploading(false);
        }
    };

    const uploadGallery = async (e) => {
        const files = [...(e.target.files || [])];
        e.target.value = '';
        if (!files.length) return;
        if (files.length < 2 || files.length > MAX_GALLERY) {
            setUploadError(`Elige de 2 a ${MAX_GALLERY} imágenes a la vez (mantén pulsado Cmd o Ctrl para elegir varias).`);
            return;
        }
        setUploading(true);
        setUploadError('');
        try {
            const results = await Promise.all(files.map(file => {
                const data = new FormData();
                data.append('image', file);
                return api.post('/admin/uploads', data, { headers: { 'Content-Type': 'multipart/form-data' } }).then(res => res.data);
            }));
            const figures = results.map(({ url, caption, credit }) => ({ src: url, alt: '', caption: caption || '', credit: credit || '' }));
            chain().setGallery(figures).run();
            // Se selecciona la primera para rellenar sus datos
            let pos = null;
            editor.state.doc.descendants((node, p) => { if (pos === null && node.type.name === 'figure' && node.attrs.src === figures[0].src) pos = p; });
            if (pos !== null) { editor.commands.setNodeSelection(pos); setFocusFigure(true); }
        } catch (err) {
            setUploadError(err.response?.data?.message || 'No se pudieron subir las imágenes');
        } finally {
            setUploading(false);
        }
    };

    const figureSelected = editor.isActive('figure');

    return (
        <div className="border border-gray-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-[#1d1d1b]">
            {/* Herramientas fijas: siguen a la vista mientras se baja por el texto */}
            <div className="sticky z-20 rounded-t-lg shadow-[0_1px_0_rgba(0,0,0,0.04)]" style={{ top: 'var(--editor-sticky-top, 0px)' }}>
            <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-gray-200 bg-gray-50 rounded-t-lg">
                <ToolbarButton title="Negrita" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()}><Bold size={16} /></ToolbarButton>
                <ToolbarButton title="Cursiva" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()}><Italic size={16} /></ToolbarButton>
                <ToolbarButton title="Subrayado" active={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()}><Underline size={16} /></ToolbarButton>
                <ToolbarButton title="Tachado" active={editor.isActive('strike')} onClick={() => chain().toggleStrike().run()}><Strikethrough size={16} /></ToolbarButton>
                <Divider />
                <ToolbarButton title="Subtítulo" active={editor.isActive('heading', { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 size={16} /></ToolbarButton>
                <ToolbarButton title="Subtítulo menor" active={editor.isActive('heading', { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 size={16} /></ToolbarButton>
                <ToolbarButton title="Cita" active={editor.isActive('blockquote')} onClick={() => chain().toggleBlockquote().run()}><Quote size={16} /></ToolbarButton>
                <ToolbarButton title="Lista" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()}><List size={16} /></ToolbarButton>
                <ToolbarButton title="Lista numerada" active={editor.isActive('orderedList')} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={16} /></ToolbarButton>
                <Divider />
                <ToolbarButton title="Alinear a la izquierda" active={!editor.isActive({ textAlign: 'center' }) && !editor.isActive({ textAlign: 'right' })} onClick={() => chain().unsetTextAlign().run()}><AlignLeft size={16} /></ToolbarButton>
                <ToolbarButton title="Centrar" active={editor.isActive({ textAlign: 'center' })} onClick={() => chain().setTextAlign('center').run()}><AlignCenter size={16} /></ToolbarButton>
                <ToolbarButton title="Alinear a la derecha" active={editor.isActive({ textAlign: 'right' })} onClick={() => chain().setTextAlign('right').run()}><AlignRight size={16} /></ToolbarButton>
                <Divider />
                <ToolbarButton title="Enlace" active={editor.isActive('link')} onClick={setLink}><Link size={16} /></ToolbarButton>
                <ToolbarButton title="Quitar enlace" disabled={!editor.isActive('link')} onClick={() => chain().unsetLink().run()}><Unlink size={16} /></ToolbarButton>
                <ToolbarButton title={uploading ? 'Subiendo imagen…' : 'Insertar imagen'} disabled={uploading} onClick={() => fileInput.current?.click()}><ImagePlus size={16} /></ToolbarButton>
                <ToolbarButton title={uploading ? 'Subiendo imágenes…' : `Imágenes en paralelo (2 o ${MAX_GALLERY})`} disabled={uploading} onClick={() => galleryInput.current?.click()}><Columns2 size={16} /></ToolbarButton>
                <ToolbarButton title="Insertar post de Instagram" active={instagramOpen} onClick={() => { setVideoOpen(false); if (instagramOpen) closeInstagram(); else setInstagramOpen(true); }}><InstagramIcon /></ToolbarButton>
                <ToolbarButton title="Insertar video" active={videoOpen} onClick={() => { closeInstagram(); setVideoOpen(open => !open); }}><VideoIcon size={16} /></ToolbarButton>
                <ToolbarButton title="Separador" onClick={() => chain().setHorizontalRule().run()}><Minus size={16} /></ToolbarButton>
                <Divider />
                <ToolbarButton title="Deshacer" disabled={!editor.can().undo()} onClick={() => chain().undo().run()}><Undo2 size={16} /></ToolbarButton>
                <ToolbarButton title="Rehacer" disabled={!editor.can().redo()} onClick={() => chain().redo().run()}><Redo2 size={16} /></ToolbarButton>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={uploadImage} />
                <input ref={galleryInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={uploadGallery} />
            </div>
            {instagramOpen && (
                // Sin <form>: el editor ya está dentro del formulario del artículo
                <div className="px-3 py-2.5 border-b border-gray-200 bg-white">
                    <div className="flex flex-wrap gap-2">
                        <input
                            autoFocus
                            value={instagramUrl}
                            onChange={e => { setInstagramUrl(e.target.value); setInstagramError(''); }}
                            onKeyDown={e => {
                                if (e.key === 'Enter') { e.preventDefault(); insertInstagram(); }
                                if (e.key === 'Escape') closeInstagram();
                            }}
                            placeholder="Pega el enlace del post o reel de Instagram"
                            aria-label="Enlace de Instagram"
                            className="flex-1 min-w-[220px] border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#1d1d1b]"
                        />
                        <button type="button" onClick={insertInstagram} className="px-3 py-1.5 rounded-lg text-sm bg-[#1d1d1b] text-white hover:bg-[#333]">Insertar</button>
                        <button type="button" onClick={closeInstagram} className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
                    </div>
                    {instagramError && <p role="alert" className="mt-1.5 text-xs text-red-600">{instagramError}</p>}
                </div>
            )}
            {videoOpen && <VideoInsert editor={editor} onClose={() => setVideoOpen(false)} />}
            {editor.isActive('video') && <VideoPanel editor={editor} />}
            {figureSelected && <FigurePanel editor={editor} autoFocus={focusFigure} onAutoFocused={() => setFocusFigure(false)} />}
            {uploadError && <div className="px-4 py-2 text-sm text-red-600 bg-red-50">{uploadError}</div>}
            </div>
            <EditorContent editor={editor} />
        </div>
    );
}
