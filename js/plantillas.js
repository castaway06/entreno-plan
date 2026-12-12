// Operaciones sobre el catálogo de ejercicios y las sesiones (plantillas).
//
// Editar una sesión o un ejercicio nunca toca lo ya hecho: cada entrada del registro guarda su
// propia copia desde que se abre. Aquí solo se cambia lo que se usará a partir de ahora.

import * as datos from './datos.js';
import { ahora, hacerSlug } from './util.js';

const SERIES_POR_DEFECTO = 3;
const REPS_POR_DEFECTO = '10';
const DESCANSO_POR_DEFECTO = 30;

/** Un identificador libre (ni en uso ni de algo eliminado, para que la fusión no lo borre). */
function idLibre(base, elementos, eliminados = []) {
    const usados = new Set([...elementos.map((x) => x.id), ...eliminados]);
    let id = base;
    for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
    return id;
}

// ------------------------------------------------------------------ ejercicios

/** ¿Ya hay un ejercicio con ese nombre? (sin distinguir mayúsculas; `exceptoId` = el que se edita) */
export function nombreDeEjercicioEnUso(nombre, exceptoId = null) {
    const buscado = nombre.trim().toLowerCase();
    return datos.catalogo.datos.ejercicios.some(
        (e) => e.id !== exceptoId && e.nombre.trim().toLowerCase() === buscado,
    );
}

export function crearEjercicio({ nombre, video, instrucciones }) {
    let creado = null;
    datos.modificarCatalogo((catalogo) => {
        const id = idLibre(hacerSlug(nombre), catalogo.ejercicios, catalogo.eliminados);
        creado = { id, nombre, video, instrucciones, archivado: false, mod: ahora() };
        catalogo.ejercicios.push(creado);
    });
    return creado;
}

export function editarEjercicio(id, campos) {
    datos.modificarCatalogo(() => {
        const ejercicio = datos.buscarEjercicio(id);
        if ('notas' in ejercicio) {
            // `notas` era el nombre antiguo de `instrucciones`: se conserva el texto
            ejercicio.instrucciones ??= ejercicio.notas;
            delete ejercicio.notas;
        }
        Object.assign(ejercicio, campos, { mod: ahora() });
    });
}

export function archivarEjercicio(id, archivado) {
    editarEjercicio(id, { archivado });
}

/** Sesiones que usan un ejercicio (archivadas incluidas). */
export function sesionesQueUsan(ejercicioId) {
    return datos.sesiones.datos.sesiones.filter((s) =>
        s.bloques.some((b) => b.ejercicios.some((x) => x.ejercicio === ejercicioId)),
    );
}

/** Elimina un ejercicio del catálogo. Si alguna sesión lo usa no se toca: devuelve esas sesiones. */
export function eliminarEjercicio(id) {
    const usadoPor = sesionesQueUsan(id);
    if (usadoPor.length) return { eliminado: false, usadoPor };
    datos.modificarCatalogo((catalogo) => {
        catalogo.ejercicios = catalogo.ejercicios.filter((e) => e.id !== id);
        catalogo.eliminados = [...(catalogo.eliminados ?? []), id];
    });
    return { eliminado: true, usadoPor: [] };
}

// ------------------------------------------------------------------ sesiones

/** Cambia una sesión y apunta cuándo. `estructural` = hay que redibujar la pantalla. */
function cambiarSesion(id, cambio, estructural = true) {
    datos.modificarSesiones(() => {
        const sesion = datos.buscarSesion(id);
        cambio(sesion);
        sesion.mod = ahora();
    }, estructural);
}

function idDeSesionLibre(nombre) {
    const { sesiones, eliminados } = datos.sesiones.datos;
    return idLibre(hacerSlug(nombre), sesiones, eliminados);
}

/** Crea una sesión vacía (sin bloques: sirve tal cual para Tenis, Pádel…). */
export function crearSesion() {
    const nombre = 'Nueva sesión';
    const sesion = {
        id: idDeSesionLibre(nombre),
        nombre,
        titulo: '',
        objetivo: '',
        duracion: '',
        archivada: false,
        bloques: [],
        mod: ahora(),
    };
    datos.modificarSesiones((sesiones) => sesiones.sesiones.push(sesion));
    return sesion;
}

export function duplicarSesion(id) {
    const original = datos.buscarSesion(id);
    const nombre = `${original.nombre} (copia)`;
    const copia = {
        ...structuredClone(original),
        id: idDeSesionLibre(nombre),
        nombre,
        archivada: false,
        mod: ahora(),
    };
    datos.modificarSesiones((sesiones) => {
        const posicion = sesiones.sesiones.findIndex((s) => s.id === id);
        sesiones.sesiones.splice(posicion + 1, 0, copia);
    });
    return copia;
}

/** Cambia nombre, título, objetivo o duración (mientras se escribe, no hace falta redibujar). */
export function editarSesion(id, campos) {
    cambiarSesion(id, (sesion) => Object.assign(sesion, campos), false);
}

export function archivarSesion(id, archivada) {
    cambiarSesion(id, (sesion) => (sesion.archivada = archivada));
}

/** Cuántas entradas planificadas sin abrir se quitarían al eliminar la sesión. */
export function planificadasSinAbrir(id) {
    return datos.entradasSinAbrirDe(id).length;
}

/** Elimina una sesión y quita de los días las entradas que aún no se habían abierto. */
export function eliminarSesion(id) {
    const quitadas = datos.quitarEntradasSinAbrir(id);
    datos.modificarSesiones((sesiones) => {
        sesiones.sesiones = sesiones.sesiones.filter((s) => s.id !== id);
        sesiones.eliminados = [...(sesiones.eliminados ?? []), id];
    });
    return quitadas;
}

// ------------------------------------------------------------------ bloques y ejercicios de una sesión

/** Mueve un elemento de una lista una posición arriba (-1) o abajo (+1). */
function mover(lista, indice, paso) {
    const destino = indice + paso;
    if (destino < 0 || destino >= lista.length) return;
    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
}

export function agregarBloque(id) {
    cambiarSesion(id, (sesion) =>
        sesion.bloques.push({ nombre: '', duracion: '', ejercicios: [] }),
    );
}

export function editarBloque(id, b, campos) {
    cambiarSesion(id, (sesion) => Object.assign(sesion.bloques[b], campos), false);
}

export function moverBloque(id, b, paso) {
    cambiarSesion(id, (sesion) => mover(sesion.bloques, b, paso));
}

export function quitarBloque(id, b) {
    cambiarSesion(id, (sesion) => sesion.bloques.splice(b, 1));
}

/** Añade un ejercicio del catálogo al final de un bloque, con valores por defecto. */
export function agregarUso(id, b, ejercicioId) {
    cambiarSesion(id, (sesion) =>
        sesion.bloques[b].ejercicios.push({
            ejercicio: ejercicioId,
            series: SERIES_POR_DEFECTO,
            reps: REPS_POR_DEFECTO,
            descanso: DESCANSO_POR_DEFECTO,
            nota: '',
        }),
    );
}

/** Cambia series, repeticiones, descanso o nota de un ejercicio dentro de una sesión. */
export function editarUso(id, b, e, campos) {
    cambiarSesion(id, (sesion) => Object.assign(sesion.bloques[b].ejercicios[e], campos), false);
}

export function moverUso(id, b, e, paso) {
    cambiarSesion(id, (sesion) => mover(sesion.bloques[b].ejercicios, e, paso));
}

export function quitarUso(id, b, e) {
    cambiarSesion(id, (sesion) => sesion.bloques[b].ejercicios.splice(e, 1));
}
