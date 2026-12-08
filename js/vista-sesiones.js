// Vista de la lista de sesiones: abrir una para editarla o crear una nueva.

import * as datos from './datos.js';
import * as plantillas from './plantillas.js';
import { $, esc } from './util.js';

function resumen(sesion) {
    const ejercicios = sesion.bloques.reduce((n, b) => n + b.ejercicios.length, 0);
    if (!ejercicios) return 'sin ejercicios';
    const bloques = sesion.bloques.length;
    return `${bloques} ${bloques === 1 ? 'bloque' : 'bloques'} · ${ejercicios} ejercicios`;
}

function tarjeta(sesion) {
    return (
        `<a class="entrada" href="#/sesiones/${esc(sesion.id)}">` +
        `<b>${esc(sesion.nombre)}</b><span>${esc(sesion.titulo || '')}</span>` +
        `<em>${resumen(sesion)}</em></a>`
    );
}

export function pintarSesiones() {
    const todas = datos.sesiones.datos.sesiones;
    const activas = todas.filter((s) => !s.archivada);
    const archivadas = todas.filter((s) => s.archivada);

    $('principal').innerHTML =
        `<h2>Sesiones</h2>` +
        `<p class="detalle">Cada sesión tiene bloques y ejercicios con sus series y repeticiones. ` +
        `Las que archives dejan de salir al elegir sesión en un día.</p>` +
        `<p><button class="btn pri" data-accion="nueva">+ Nueva sesión</button></p>` +
        (activas.length ? activas.map(tarjeta).join('') : '<p class="vacio">No hay sesiones.</p>') +
        (archivadas.length
            ? `<details class="archivadas"><summary>Archivadas (${archivadas.length})</summary>` +
              archivadas.map(tarjeta).join('') +
              `</details>`
            : '');
}

export function iniciarEventosSesiones() {
    $('principal').addEventListener('click', (evento) => {
        if ($('principal').dataset.vista !== 'sesiones') return;
        if (!evento.target.closest('[data-accion="nueva"]')) return;
        const sesion = plantillas.crearSesion();
        location.hash = `#/sesiones/${sesion.id}`;
    });
}
