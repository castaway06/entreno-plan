// Escritura de JSON legible: estructura con sangría, pero los objetos y listas sencillos
// (sin otros objetos dentro) y cortos van en una sola línea. Así los ficheros se revisan bien
// a ojo en GitHub y los cambios se ven línea a línea.

const ANCHO_MAX = 160;

function esContenedor(valor) {
    return typeof valor === 'object' && valor !== null;
}

function esHoja(valor) {
    return Object.values(valor).every((v) => !esContenedor(v));
}

function enUnaLinea(valor) {
    if (Array.isArray(valor)) return `[${valor.map((v) => JSON.stringify(v)).join(', ')}]`;
    const partes = Object.entries(valor)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
    return `{${partes.join(', ')}}`;
}

export function aJson(valor, nivel = 0) {
    if (!esContenedor(valor) || Object.keys(valor).length === 0) return JSON.stringify(valor);

    if (esHoja(valor)) {
        const linea = enUnaLinea(valor);
        if (linea.length <= ANCHO_MAX) return linea;
    }

    const sangria = '  '.repeat(nivel + 1);
    const cierre = '  '.repeat(nivel);

    if (Array.isArray(valor)) {
        const partes = valor.map((v) => sangria + aJson(v, nivel + 1));
        return `[\n${partes.join(',\n')}\n${cierre}]`;
    }

    const partes = Object.entries(valor)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${sangria}${JSON.stringify(k)}: ${aJson(v, nivel + 1)}`);
    return `{\n${partes.join(',\n')}\n${cierre}}`;
}
