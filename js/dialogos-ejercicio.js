// Ventanas para trabajar con ejercicios: el formulario (crear o editar) y el selector del catálogo.

import * as datos from './datos.js';
import * as plantillas from './plantillas.js';
import { $, esc } from './util.js';

// ------------------------------------------------------------------ formulario

let alGuardarFormulario = null;
let idEnEdicion = null;

function mensajeFormulario(texto) {
    $('fe-mensaje').textContent = texto;
}

/**
 * Abre el formulario de un ejercicio.
 * Sin `ejercicio` crea uno nuevo; `alGuardar(ejercicio)` recibe el ejercicio creado o editado.
 */
export function abrirFormularioEjercicio({ ejercicio = null, alGuardar = null } = {}) {
    idEnEdicion = ejercicio?.id ?? null;
    alGuardarFormulario = alGuardar;
    $('fe-titulo').textContent = ejercicio ? 'Editar ejercicio' : 'Nuevo ejercicio';
    $('fe-nombre').value = ejercicio?.nombre ?? '';
    $('fe-video').value = ejercicio?.video ?? '';
    $('fe-instrucciones').value = datos.instruccionesDe(ejercicio);
    mensajeFormulario('');
    $('form-ejercicio').hidden = false;
    $('fe-nombre').focus();
}

export function cerrarFormularioEjercicio() {
    $('form-ejercicio').hidden = true;
}

function guardarFormulario() {
    const nombre = $('fe-nombre').value.trim();
    const video = $('fe-video').value.trim();
    const instrucciones = $('fe-instrucciones').value.trim();

    if (!nombre) return mensajeFormulario('Escribe un nombre para el ejercicio.');
    if (plantillas.nombreDeEjercicioEnUso(nombre, idEnEdicion)) {
        return mensajeFormulario('Ya existe un ejercicio con ese nombre.');
    }
    if (video && !/^https?:\/\//i.test(video)) {
        return mensajeFormulario('El enlace del vídeo debe empezar por http:// o https://');
    }

    let ejercicio;
    if (idEnEdicion) {
        plantillas.editarEjercicio(idEnEdicion, { nombre, video, instrucciones });
        ejercicio = datos.buscarEjercicio(idEnEdicion);
    } else {
        ejercicio = plantillas.crearEjercicio({ nombre, video, instrucciones });
    }
    cerrarFormularioEjercicio();
    alGuardarFormulario?.(ejercicio);
}

// ------------------------------------------------------------------ selector del catálogo

let alElegir = null;

function pintarOpciones() {
    const buscado = $('ee-buscar').value.trim().toLowerCase();
    const lista = datos.catalogo.datos.ejercicios
        .filter((e) => !e.archivado && e.nombre.toLowerCase().includes(buscado))
        .map(
            (e) =>
                `<button class="opcion-ejercicio" data-id="${esc(e.id)}">${esc(e.nombre)}</button>`,
        );
    $('ee-lista').innerHTML = lista.length
        ? lista.join('')
        : '<p class="vacio">No hay ejercicios que coincidan.</p>';
}

/** Abre el catálogo para elegir un ejercicio; `elegido(id)` recibe el elegido (o el recién creado). */
export function abrirSelectorEjercicio(elegido) {
    alElegir = elegido;
    $('ee-buscar').value = '';
    pintarOpciones();
    $('elegir-ejercicio').hidden = false;
}

function cerrarSelectorEjercicio() {
    $('elegir-ejercicio').hidden = true;
}

export function iniciarDialogosEjercicio() {
    $('fe-guardar').addEventListener('click', guardarFormulario);
    $('fe-cancelar').addEventListener('click', cerrarFormularioEjercicio);
    $('form-ejercicio').addEventListener('click', (evento) => {
        if (evento.target === $('form-ejercicio')) cerrarFormularioEjercicio();
    });

    $('ee-buscar').addEventListener('input', pintarOpciones);
    $('ee-lista').addEventListener('click', (evento) => {
        const opcion = evento.target.closest('[data-id]');
        if (!opcion) return;
        cerrarSelectorEjercicio();
        alElegir(opcion.dataset.id);
    });
    $('ee-nuevo').addEventListener('click', () => {
        const elegido = alElegir;
        cerrarSelectorEjercicio();
        abrirFormularioEjercicio({ alGuardar: (ejercicio) => elegido(ejercicio.id) });
    });
    $('ee-cancelar').addEventListener('click', cerrarSelectorEjercicio);
    $('elegir-ejercicio').addEventListener('click', (evento) => {
        if (evento.target === $('elegir-ejercicio')) cerrarSelectorEjercicio();
    });
}
