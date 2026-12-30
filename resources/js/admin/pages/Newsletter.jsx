import React, { useEffect, useState } from 'react';
import { Download, Mail, Search, Trash2 } from 'lucide-react';
import api from '../services/api';
import { Button, EmptyState, IconButton, PageHeader, Skeleton, formatDate, inputClass, useUI } from '../components/ui';

/** Entre comillas y, si empieza como una fórmula, con apóstrofo: Excel no debe ejecutar lo que escribió un visitante. */
const csvCell = (value) => {
    const text = String(value ?? '');
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

function downloadCsv(subscribers) {
    const rows = [['Nombre', 'Correo electrónico', 'Fecha de alta'], ...subscribers.map(s => [s.name, s.email, s.created_at.slice(0, 10)])];
    // El BOM hace que Excel muestre bien los acentos
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TH = 'text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider';

export default function Newsletter() {
    const [subscribers, setSubscribers] = useState([]);
    const [state, setState] = useState('loading'); // loading | ready | error
    const [query, setQuery] = useState('');
    const { toast, confirm } = useUI();

    const load = () => api.get('/admin/newsletter')
        .then(res => { setSubscribers(res.data); setState('ready'); })
        .catch(() => setState('error'));
    useEffect(() => { load(); }, []);

    const visible = subscribers.filter(s => !query || `${s.name} ${s.email}`.toLowerCase().includes(query.toLowerCase()));

    const remove = async (s) => {
        const ok = await confirm({
            title: `¿Borrar a ${s.name}?`,
            message: `${s.email} dejará de estar en la lista de la newsletter.`,
            confirmLabel: 'Borrar suscriptor', danger: true,
        });
        if (!ok) return;
        try {
            await api.delete(`/admin/newsletter/${s.id}`);
            setSubscribers(list => list.filter(x => x.id !== s.id));
            toast(`${s.name} se ha borrado de la lista`);
        } catch {
            toast('No se pudo borrar el suscriptor', 'error');
        }
    };

    return (
        <div className="max-w-6xl mx-auto">
            <PageHeader
                title="Newsletter"
                description="Personas que se suscribieron desde el sitio."
                actions={<Button icon={Download} disabled={subscribers.length === 0} onClick={() => downloadCsv(subscribers)}>Descargar CSV</Button>}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <p className="text-sm text-gray-500">{state === 'ready' && `${subscribers.length} ${subscribers.length === 1 ? 'suscriptor' : 'suscriptores'}`}</p>
                <label className="relative">
                    <span className="sr-only">Buscar suscriptores</span>
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre o email" className={`${inputClass} pl-9 w-64`} />
                </label>
            </div>

            <div className="bg-white rounded-xl border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
                {state === 'loading' ? (
                    <div className="p-5 space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>
                ) : state === 'error' ? (
                    <EmptyState icon={Mail} title="No se pudo cargar la lista" description="Revisa tu conexión y vuelve a cargar la página." />
                ) : visible.length === 0 ? (
                    <EmptyState
                        icon={Mail}
                        title={subscribers.length ? 'Nadie coincide con la búsqueda' : 'Todavía no hay suscriptores'}
                        description={subscribers.length ? 'Prueba con otro nombre o correo.' : 'Aquí aparecerá quien rellene el formulario de /newsletter.'}
                    />
                ) : (
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className={TH}>Nombre</th>
                                <th className={`${TH} hidden md:table-cell`}>Email</th>
                                <th className={`${TH} hidden md:table-cell`}>Alta</th>
                                <th className="px-6 py-3"><span className="sr-only">Acciones</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {visible.map(s => (
                                <tr key={s.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-3 break-words">
                                        <span className="font-medium text-gray-900">{s.name}</span>
                                        <div className="text-xs text-gray-500 md:hidden break-all">{s.email}</div>
                                    </td>
                                    <td className="px-6 py-3 text-gray-600 hidden md:table-cell break-all">{s.email}</td>
                                    <td className="px-6 py-3 text-gray-500 hidden md:table-cell whitespace-nowrap">{formatDate(s.created_at)}</td>
                                    <td className="px-6 py-3 text-right"><IconButton icon={Trash2} label={`Borrar a ${s.name}`} variant="danger-ghost" onClick={() => remove(s)} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
