// Lógica de las entradas del registro (una sesión realizada o planificada en un día).
//
// Una entrada tiene esta forma:
//   {
//     id, fecha: "2026-12-08", sesion: "sesion-a", estado: "planificada" | "hecha",
//     creada, mod, observaciones, eliminada,
//     grupo_repeticion: "g-xxxx"   (solo en las que se repiten cada semana: las del mismo grupo comparten valor)
//     copia: null | { nombre, titulo, objetivo, duracion, bloques: [...] }
//   }
//
// `copia` es una fotografía de la sesión (con sus ejercicios, series y repeticiones) y se guarda
// con los resultados. Hasta que se abre la sesión por primera vez vale null y se usa la sesión
// actual; a partir de ese momento la copia queda fija, aunque después se edite la sesión.

import { ahora, nuevoId } from './util.js';

export function crearEntrada(fecha, sesionId, grupo = null) {
    const momento = ahora();
    const entrada = {
        id: nuevoId(fecha),
        fecha,
        sesion: sesionId,
        estado: 'planificada',
        creada: momento,
        mod: momento,
        observaciones: '',
        copia: null,
        eliminada: false,
    };
    if (grupo) entrada.grupo_repeticion = grupo;
    return entrada;
}

/** Identificador de un grupo de repetición, p. ej. "g-k3f9x2". */
export function nuevoGrupo() {
    return `g-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Fotografía de una sesión tal como está ahora.
 * `buscarEjercicio(id)` devuelve el ejercicio del catálogo (o undefined si ya no existe).
 */
export function construirCopia(sesion, buscarEjercicio) {
    return {
        nombre: sesion.nombre,
        titulo: sesion.titulo,
        objetivo: sesion.objetivo,
        duracion: sesion.duracion,
        bloques: sesion.bloques.map((bloque) => ({
            nombre: bloque.nombre,
            duracion: bloque.duracion,
            ejercicios: bloque.ejercicios.map((uso) => ({
                ejercicio: uso.ejercicio,
                nombre: buscarEjercicio(uso.ejercicio)?.nombre ?? '(ejercicio no encontrado)',
                series: uso.series,
                reps: uso.reps,
                descanso: uso.descanso,
                nota: uso.nota,
                hechas: Array(uso.series).fill(false),
                carga: '',
                comentario: '',
            })),
        })),
    };
}

/** Todos los ejercicios de una copia, en orden, sin los bloques. */
export function ejerciciosDe(copia) {
    return copia.bloques.flatMap((bloque) => bloque.ejercicios);
}

/** Series hechas y totales de una lista de ejercicios. */
export function contarSeries(ejercicios) {
    let hechas = 0;
    let total = 0;
    for (const ejercicio of ejercicios) {
        total += ejercicio.series;
        hechas += ejercicio.hechas.filter(Boolean).length;
    }
    return { hechas, total };
}

/** ¿Se ha trabajado en este ejercicio de la copia? (alguna serie marcada, carga o comentario) */
export function ejercicioTrabajado(ejercicio) {
    const escrito = (texto) => Boolean(texto && texto.trim());
    return (
        ejercicio.hechas.some(Boolean) || escrito(ejercicio.carga) || escrito(ejercicio.comentario)
    );
}

/**
 * ¿Se ha empezado la sesión de esta entrada? Cuenta si está marcada como hecha, tiene
 * observaciones o se ha trabajado en algún ejercicio. Las planificadas sin tocar, no.
 */
export function estaEmpezada(entrada) {
    if (entrada.eliminada) return false;
    if (entrada.estado === 'hecha' || (entrada.observaciones ?? '').trim()) return true;
    return Boolean(entrada.copia && ejerciciosDe(entrada.copia).some(ejercicioTrabajado));
}

/** Si la sesión tiene series, está hecha cuando están todas marcadas. Las sesiones sin series
 *  (Tenis, Pádel, Running…) se marcan a mano, así que no se tocan aquí. */
export function recalcularEstado(entrada) {
    if (!entrada.copia) return;
    const { hechas, total } = contarSeries(ejerciciosDe(entrada.copia));
    if (total > 0) entrada.estado = hechas === total ? 'hecha' : 'planificada';
}
