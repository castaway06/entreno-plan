// Editor de una sesión: datos generales, bloques y ejercicios con sus series y repeticiones.
// Los cambios se guardan al momento. Solo afectan a lo que se haga a partir de ahora: las
// sesiones que ya se abrieron en el registro conservan su copia.

import * as datos from './datos.js';
import * as plantillas from './plantillas.js';
import { abrirFormularioEjercicio, abrirSelectorEjercicio } from './dialogos-ejercicio.js';
import { $, esc } from './util.js';

function botonesDeOrden(indice, total, accionSubir, accionBajar) {
    return (
        `<button class="btn mini" data-accion="${accionSubir}" aria-label="Subir"${indice === 0 ? ' disabled' : ''}>↑</button>` +
        `<button class="btn mini" data-accion="${accionBajar}" aria-label="Bajar"${indice === total - 1 ? ' disabled' : ''}>↓</button>`
    );
}

function cajaEjercicio(uso, e, total) {
    const ejercicio = datos.buscarEjercicio(uso.ejercicio);
    const nombre = ejercicio ? esc(ejercicio.nombre) : '(ejercicio no encontrado)';
    return (
        `<article class="uso" data-e="${e}">` +
        `<h4>${nombre}${ejercicio?.archivado ? ' <small>(archivado)</small>' : ''}</h4>` +
        `<div class="campos">` +
        `<label>Series<input class="u-series" type="number" min="1" inputmode="numeric" value="${uso.series}"></label>` +
        `<label>Repeticiones<input class="u-reps" type="text" value="${esc(uso.reps)}"></label>` +
        `<label>Descanso (s)<input class="u-descanso" type="number" min="0" inputmode="numeric" value="${uso.descanso ?? ''}"></label>` +
        `</div>` +
        `<input class="u-nota" type="text" placeholder="Nota (opcional)" value="${esc(uso.nota)}">` +
        `<div class="mover"><button class="btn mini peligro" data-accion="uso-quitar">Quitar</button>` +
        `${botonesDeOrden(e, total, 'uso-subir', 'uso-bajar')}</div></article>`
    );
}

function cajaBloque(bloque, b, total) {
    const ejercicios = bloque.ejercicios.map((uso, e) =>
        cajaEjercicio(uso, e, bloque.ejercicios.length),
    );
    return (
        `<section class="bloque-editor" data-b="${b}">` +
        `<div class="campos">` +
        `<label>Bloque ${b + 1}<input class="b-nombre" type="text" placeholder="Nombre (opcional)" value="${esc(bloque.nombre)}"></label>` +
        `<label>Duración<input class="b-duracion" type="text" placeholder="p. ej. 15 min" value="${esc(bloque.duracion)}"></label>` +
        `</div>` +
        ejercicios.join('') +
        `<div class="botones">` +
        `<button class="btn" data-accion="del-catalogo">+ Del catálogo</button>` +
        `<button class="btn" data-accion="ejercicio-nuevo">+ Ejercicio nuevo</button></div>` +
        `<div class="mover"><button class="btn mini peligro" data-accion="bloque-quitar">Quitar bloque</button>` +
        `${botonesDeOrden(b, total, 'bloque-subir', 'bloque-bajar')}</div></section>`
    );
}

/** Dibuja el editor de una sesión. Devuelve false si la sesión no existe. */
export function pintarEditor(id) {
    const sesion = datos.buscarSesion(id);
    if (!sesion) return false;

    $('principal').dataset.sesion = id;
    $('principal').innerHTML =
        `<p class="volver"><a href="#/sesiones">‹ Sesiones</a></p>` +
        `<h2>Editar sesión${sesion.archivada ? ' <small>(archivada)</small>' : ''}</h2>` +
        `<p class="detalle">Los cambios se guardan al momento y valen desde ahora. ` +
        `Las sesiones que ya has abierto en tu registro conservan lo que hiciste.</p>` +
        `<div class="campos columna">` +
        `<label>Nombre<input class="s-nombre" type="text" value="${esc(sesion.nombre)}"></label>` +
        `<label>Título<input class="s-titulo" type="text" value="${esc(sesion.titulo)}"></label>` +
        `<label>Objetivo<textarea class="s-objetivo" rows="2">${esc(sesion.objetivo)}</textarea></label>` +
        `<label>Duración<input class="s-duracion" type="text" placeholder="p. ej. 15–20 min" value="${esc(sesion.duracion)}"></label>` +
        `</div>` +
        (sesion.bloques.length
            ? ''
            : `<p class="detalle">Sin bloques: se usará como sesión libre (Tenis, Pádel, Running…).</p>`) +
        sesion.bloques.map((bloque, b) => cajaBloque(bloque, b, sesion.bloques.length)).join('') +
        `<p><button class="btn" data-accion="bloque-nuevo">+ Añadir bloque</button></p>` +
        `<div class="botones zona-peligro">` +
        `<button class="btn" data-accion="duplicar">Duplicar sesión</button>` +
        `<button class="btn" data-accion="archivar">${sesion.archivada ? 'Restaurar sesión' : 'Archivar sesión'}</button>` +
        `<button class="btn peligro" data-accion="eliminar">Eliminar sesión</button></div>`;
    return true;
}

// ------------------------------------------------------------------ eventos

function sesionActual() {
    const principal = $('principal');
    return principal.dataset.vista === 'editor' ? principal.dataset.sesion : null;
}

function posicion(elemento) {
    return {
        b: Number(elemento.closest('[data-b]')?.dataset.b),
        e: Number(elemento.closest('[data-e]')?.dataset.e),
    };
}

/** Número entero ≥ mínimo, o null si el texto no lo es. */
function entero(texto, minimo) {
    const n = Number(texto);
    return texto.trim() !== '' && Number.isInteger(n) && n >= minimo ? n : null;
}

function alEscribir(evento) {
    const id = sesionActual();
    const campo = evento.target;
    if (!id) return;
    const { b, e } = posicion(campo);
    const clase = [...campo.classList].find((c) => /^(s|b|u)-/.test(c));

    const campos = {
        's-nombre': () =>
            campo.value.trim() && plantillas.editarSesion(id, { nombre: campo.value }),
        's-titulo': () => plantillas.editarSesion(id, { titulo: campo.value }),
        's-objetivo': () => plantillas.editarSesion(id, { objetivo: campo.value }),
        's-duracion': () => plantillas.editarSesion(id, { duracion: campo.value }),
        'b-nombre': () => plantillas.editarBloque(id, b, { nombre: campo.value }),
        'b-duracion': () => plantillas.editarBloque(id, b, { duracion: campo.value }),
        'u-reps': () => plantillas.editarUso(id, b, e, { reps: campo.value }),
        'u-nota': () => plantillas.editarUso(id, b, e, { nota: campo.value }),
        'u-series': () => {
            const series = entero(campo.value, 1);
            if (series !== null) plantillas.editarUso(id, b, e, { series });
        },
        'u-descanso': () => {
            const descanso = campo.value.trim() === '' ? 0 : entero(campo.value, 0);
            if (descanso !== null) plantillas.editarUso(id, b, e, { descanso });
        },
    };
    campos[clase]?.();
}

/** Al salir de un campo, deja en pantalla el valor que realmente está guardado. */
function alTerminarDeEscribir(evento) {
    const id = sesionActual();
    const campo = evento.target;
    if (!id) return;
    const sesion = datos.buscarSesion(id);
    const { b, e } = posicion(campo);
    if (campo.classList.contains('s-nombre')) campo.value = sesion.nombre;
    else if (campo.classList.contains('u-series'))
        campo.value = sesion.bloques[b].ejercicios[e].series;
    else if (campo.classList.contains('u-descanso')) {
        campo.value = sesion.bloques[b].ejercicios[e].descanso ?? '';
    }
}

function eliminarSesion(id, sesion) {
    const planificadas = plantillas.planificadasSinAbrir(id);
    const aviso = planificadas
        ? ` También se quitarán ${planificadas} ${planificadas === 1 ? 'día planificado' : 'días planificados'} que aún no has abierto.`
        : '';
    const texto = `¿Eliminar la sesión «${sesion.nombre}»?${aviso} Lo ya hecho en tu registro se conserva. No se puede deshacer.`;
    if (!confirm(texto)) return;
    plantillas.eliminarSesion(id);
    location.hash = '#/sesiones';
}

function quitarBloque(id, b, sesion) {
    const ejercicios = sesion.bloques[b].ejercicios.length;
    if (
        ejercicios &&
        !confirm(`¿Quitar el bloque con sus ${ejercicios} ejercicios de esta sesión?`)
    )
        return;
    plantillas.quitarBloque(id, b);
}

function alPulsar(evento) {
    const id = sesionActual();
    const boton = evento.target.closest('[data-accion]');
    if (!id || !boton) return;
    const sesion = datos.buscarSesion(id);
    const { b, e } = posicion(boton);

    const acciones = {
        'bloque-nuevo': () => plantillas.agregarBloque(id),
        'bloque-subir': () => plantillas.moverBloque(id, b, -1),
        'bloque-bajar': () => plantillas.moverBloque(id, b, 1),
        'bloque-quitar': () => quitarBloque(id, b, sesion),
        'del-catalogo': () =>
            abrirSelectorEjercicio((ejercicioId) => plantillas.agregarUso(id, b, ejercicioId)),
        'ejercicio-nuevo': () =>
            abrirFormularioEjercicio({
                alGuardar: (nuevo) => plantillas.agregarUso(id, b, nuevo.id),
            }),
        'uso-subir': () => plantillas.moverUso(id, b, e, -1),
        'uso-bajar': () => plantillas.moverUso(id, b, e, 1),
        'uso-quitar': () => plantillas.quitarUso(id, b, e),
        duplicar: () => {
            location.hash = `#/sesiones/${plantillas.duplicarSesion(id).id}`;
        },
        archivar: () => plantillas.archivarSesion(id, !sesion.archivada),
        eliminar: () => eliminarSesion(id, sesion),
    };
    acciones[boton.dataset.accion]?.();
}

export function iniciarEventosEditor() {
    const principal = $('principal');
    principal.addEventListener('input', alEscribir);
    principal.addEventListener('change', alTerminarDeEscribir);
    principal.addEventListener('click', alPulsar);
}
