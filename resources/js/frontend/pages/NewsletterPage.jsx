import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import api from '../services/api';
import useDocumentMeta from '../hooks/useDocumentMeta';

const TITLE = 'Suscríbete a nuestra newsletter mensual';

const FIELDS = [
    { name: 'name', label: 'Nombre:', type: 'text', autoComplete: 'name', maxLength: 120 },
    { name: 'email', label: 'Correo electrónico:', type: 'email', autoComplete: 'email', maxLength: 255 },
];

async function subscribe(values) {
    try {
        await api.post('/newsletter', values);
    } catch (err) {
        if (err.response?.status !== 419) throw err;
        // La página llevaba horas abierta y la sesión caducó: se renueva y se reintenta
        await axios.get('/sanctum/csrf-cookie');
        await api.post('/newsletter', values);
    }
}

function errorMessage(err) {
    if (err.response?.status === 429) return 'Demasiados intentos. Espera un minuto y vuelve a probar.';
    return 'No se pudo completar la suscripción. Revisa tu conexión e inténtalo de nuevo.';
}

export default function NewsletterPage() {
    const [values, setValues] = useState({ name: '', email: '', website: '' });
    const [errors, setErrors] = useState({});
    const [status, setStatus] = useState('idle'); // idle | sending | done
    const done = useRef(null);
    useDocumentMeta('Newsletter', `${TITLE}.`);

    useEffect(() => { if (status === 'done') done.current.focus(); }, [status]);

    const set = e => setValues(v => ({ ...v, [e.target.name]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        if (status === 'sending') return;
        setErrors({});
        setStatus('sending');
        try {
            await subscribe(values);
            setStatus('done');
        } catch (err) {
            const fields = err.response?.status === 422 ? err.response.data.errors : null;
            setErrors(fields ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])) : { form: errorMessage(err) });
            setStatus('idle');
        }
    };

    return (
        <section className="hb-newsletter">
            {status === 'done' ? (
                <div ref={done} tabIndex={-1} className="hb-newsletter-done" role="status">
                    <h1 className="hb-article-title">Gracias por suscribirte</h1>
                    <p>Hemos guardado tu correo, {values.email.trim()}, para enviarte nuestra newsletter mensual.</p>
                    <Link to="/" className="hb-cta">Volver al inicio</Link>
                </div>
            ) : (
                <>
                    <h1 className="hb-article-title">{TITLE}</h1>
                    <form onSubmit={submit}>
                        {FIELDS.map(({ name, label, ...input }) => (
                            <div key={name} className="hb-field">
                                <label htmlFor={`newsletter-${name}`}>{label}</label>
                                <input
                                    id={`newsletter-${name}`}
                                    name={name}
                                    required
                                    value={values[name]}
                                    onChange={set}
                                    aria-invalid={Boolean(errors[name])}
                                    aria-describedby={errors[name] ? `newsletter-${name}-error` : undefined}
                                    {...input}
                                />
                                {errors[name] && <p id={`newsletter-${name}-error`} className="hb-field-error" role="alert">{errors[name]}</p>}
                            </div>
                        ))}
                        {/* Trampa para robots: las personas no la ven */}
                        <div className="hb-field-trap" aria-hidden="true">
                            <label>No rellenar <input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set} /></label>
                        </div>
                        {errors.form && <p className="hb-field-error" role="alert">{errors.form}</p>}
                        <button type="submit" className="hb-cta" disabled={status === 'sending'}>{status === 'sending' ? 'Enviando…' : 'Suscribirme'}</button>
                        <p className="hb-newsletter-legal">
                            Al suscribirte aceptas recibir nuestra newsletter y el tratamiento de tus datos según
                            el <Link to="/aviso-de-privacidad">Aviso de Privacidad</Link>.
                        </p>
                    </form>
                </>
            )}
        </section>
    );
}
