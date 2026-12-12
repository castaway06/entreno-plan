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

/** Identificador legible a partir de un nombre: "Remo con banda" -> "remo-con-banda". */
export function hacerSlug(texto, maximo = 45) {
    const sinAcentos = texto.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    let slug = sinAcentos
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    if (slug.length > maximo) slug = slug.slice(0, maximo).replace(/-[^-]*$/, '');
    return slug || 'sin-nombre';
}
