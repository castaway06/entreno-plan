// Utilidades pequeñas que usan todos los módulos.

/** Atajo para document.getElementById. */
export const $ = (id) => document.getElementById(id);

/** Escapa texto para insertarlo dentro de HTML. */
export function esc(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Momento actual como texto ISO (UTC); se puede comparar como texto. */
export function ahora() {
    return new Date().toISOString();
}

/** Identificador de una entrada del registro, p. ej. "e-20261208-k3f9". */
export function nuevoId(fecha) {
    const azar = Math.random().toString(36).slice(2, 6);
    return `e-${fecha.replaceAll('-', '')}-${azar}`;
}
