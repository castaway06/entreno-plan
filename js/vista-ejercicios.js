// Vista del catálogo de ejercicios: buscar, crear, editar, archivar y eliminar.

import * as datos from './datos.js';
import * as plantillas from './plantillas.js';
import { abrirFormularioEjercicio } from './dialogos-ejercicio.js';
import { $, esc } from './util.js';

let verArchivados = false;
let busqueda = '';

function filaEjercicio(ejercicio) {
    const usos = plantillas.sesionesQueUsan(ejercicio.id).length;
    const uso = usos
        ? `Usado en ${usos} ${usos === 1 ? 'sesión' : 'sesiones'}`
        : 'Sin usar todavía';
    const instrucciones = datos.instruccionesDe(ejercicio);
    const video = ejercicio.video
        ? `<a class="btn" href="${esc(ejercicio.video)}" target="_blank" rel="noopener">▶ Vídeo</a>`
        : '';
    return (
        `<article class="elemento${ejercicio.archivado ? ' archivado' : ''}" data-id="${esc(ejercicio.id)}">` +
        `<h4>${esc(ejercicio.nombre)}</h4>` +
        `<p class="detalle">${uso}${ejercicio.archivado ? ' · archivado' : ''}</p>` +
        (instrucciones ? `<p class="detalle">${esc(instrucciones)}</p>` : '') +
        `<div class="botones">${video}` +
        `<a class="btn" href="#/historial/ejercicio/${esc(ejercicio.id)}">Historial</a>` +
        `<button class="btn" data-accion="editar">Editar</button>` +
        `<button class="btn" data-accion="archivar">${ejercicio.archivado ? 'Restaurar' : 'Archivar'}</button>` +
        `<button class="btn peligro" data-accion="eliminar">Eliminar</button></div></article>`
    );
}

function pintarLista() {
    const buscado = busqueda.trim().toLowerCase();
    const ejercicios = datos.catalogo.datos.ejercicios
        .filter((e) => verArchivados || !e.archivado)
        .filter((e) => e.nombre.toLowerCase().includes(buscado));
    $('lista-ejercicios').innerHTML = ejercicios.length
        ? ejercicios.map(filaEjercicio).join('')
        : '<p class="vacio">No hay ejercicios que coincidan.</p>';
}

export function pintarEjercicios() {
    $('principal').innerHTML =
        `<h2>Ejercicios</h2>` +
        `<p class="detalle">Un ejercicio se define una vez (nombre y vídeo) y se usa en las sesiones que quieras.</p>` +
        `<div class="barra-lista"><input id="buscar-ejercicio" type="search" placeholder="Buscar ejercicio" value="${esc(busqueda)}">` +
        `<button class="btn pri" data-accion="nuevo">Nuevo</button></div>` +
        `<label class="opcion"><input type="checkbox" id="ver-archivados"${verArchivados ? ' checked' : ''}> Mostrar archivados</label>` +
        `<div id="lista-ejercicios"></div>`;
    pintarLista();
}

function eliminar(id) {
    const ejercicio = datos.buscarEjercicio(id);
    const usadoPor = plantillas.sesionesQueUsan(id);
    if (usadoPor.length) {
        const nombres = usadoPor.map((s) => s.nombre).join(', ');
        alert(
            `No se puede eliminar «${ejercicio.nombre}»: lo usan estas sesiones (${nombres}). ` +
                `Quítalo de ellas o, si solo quieres ocultarlo, archívalo.`,
        );
        return;
    }
    if (confirm(`¿Eliminar «${ejercicio.nombre}» del catálogo? No se puede deshacer.`)) {
        plantillas.eliminarEjercicio(id);
    }
}

function alPulsar(evento) {
    if ($('principal').dataset.vista !== 'ejercicios') return;
    const boton = evento.target.closest('[data-accion]');
    if (!boton) return;
    const id = boton.closest('.elemento')?.dataset.id;

    if (boton.dataset.accion === 'nuevo') abrirFormularioEjercicio();
    else if (boton.dataset.accion === 'editar') {
        abrirFormularioEjercicio({ ejercicio: datos.buscarEjercicio(id) });
    } else if (boton.dataset.accion === 'archivar') {
        plantillas.archivarEjercicio(id, !datos.buscarEjercicio(id).archivado);
    } else if (boton.dataset.accion === 'eliminar') eliminar(id);
}

export function iniciarEventosEjercicios() {
    const principal = $('principal');
    principal.addEventListener('click', alPulsar);
    principal.addEventListener('input', (evento) => {
        if (evento.target.id !== 'buscar-ejercicio') return;
        busqueda = evento.target.value;
        pintarLista();
    });
    principal.addEventListener('change', (evento) => {
        if (evento.target.id !== 'ver-archivados') return;
        verArchivados = evento.target.checked;
        pintarLista();
    });
}
