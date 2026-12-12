// Vista de una sesión: bloques, ejercicios con sus series, carga, comentarios y observaciones.

import * as datos from './datos.js';
import { contarSeries, ejerciciosDe } from './registro.js';
import { DIAS, claveSemana, deTexto, diaMes, semanaIso } from './fechas.js';
import { abrirCopiar, abrirRepetir, quitarSesion } from './dialogos-repetir.js';
import { $, esc } from './util.js';

function textoSeries({ hechas, total }) {
    return `${hechas}/${total} series`;
}

function casillas(ejercicio) {
    return ejercicio.hechas
        .map(
            (hecha, s) =>
                `<label class="casilla"><input type="checkbox" data-s="${s}"${hecha ? ' checked' : ''}><span></span></label>`,
        )
        .join('');
}

function tarjetaEjercicio(ejercicio, indiceBloque, indiceEjercicio, numero) {
    const deCatalogo = datos.buscarEjercicio(ejercicio.ejercicio);
    const video = deCatalogo?.video;
    const instrucciones = datos.instruccionesDe(deCatalogo); // siempre las actuales del catálogo
    const hecha = ejercicio.hechas.every(Boolean);
    const descanso = ejercicio.descanso ? `<span>Descanso ${ejercicio.descanso} s</span>` : '';
    const nota = ejercicio.nota ? `<p class="nota">${esc(ejercicio.nota)}</p>` : '';
    const guia = instrucciones
        ? `<details class="instrucciones"><summary>Instrucciones</summary><p>${esc(instrucciones)}</p></details>`
        : '';
    const enlace = video
        ? `<a class="btn-video" href="${esc(video)}" target="_blank" rel="noopener">▶ Ver vídeo</a>`
        : '';
    return (
        `<article class="ejercicio${hecha ? ' hecha' : ''}" data-b="${indiceBloque}" data-e="${indiceEjercicio}">` +
        `<div class="cabecera"><span class="num">${numero}</span><h4>${esc(ejercicio.nombre)}</h4></div>` +
        `<div class="meta"><span>${ejercicio.series} × ${esc(ejercicio.reps)}</span>${descanso}</div>` +
        nota +
        guia +
        `<div class="fila"><div class="casillas">${casillas(ejercicio)}</div>${enlace}</div>` +
        `<input class="carga" type="text" placeholder="Carga / goma" value="${esc(ejercicio.carga)}">` +
        `<input class="comentario" type="text" placeholder="Comentario del ejercicio" aria-label="Comentario del ejercicio" value="${esc(ejercicio.comentario)}">` +
        `</article>`
    );
}

function bloques(copia) {
    let numero = 0;
    return copia.bloques
        .map((bloque, b) => {
            const titulo = bloque.nombre
                ? `<h3>${esc(bloque.nombre)} <small>${esc(bloque.duracion || '')}</small>` +
                  `<span class="progreso-bloque" data-b="${b}">${textoSeries(contarSeries(bloque.ejercicios))}</span></h3>`
                : '';
            const tarjetas = bloque.ejercicios
                .map((ejercicio, e) => tarjetaEjercicio(ejercicio, b, e, ++numero))
                .join('');
            return titulo + tarjetas;
        })
        .join('');
}

/** Para sesiones sin ejercicios (Tenis, Pádel, Running…): se marcan como hechas a mano. */
function botonHecha(entrada) {
    const hecha = entrada.estado === 'hecha';
    return (
        `<button class="btn ${hecha ? '' : 'pri'}" data-accion="hecha">` +
        `${hecha ? '✓ Hecha · desmarcar' : 'Marcar como hecha'}</button>`
    );
}

/** Dibuja la sesión de una entrada. Devuelve false si la entrada no existe. */
export function pintarSesion(id) {
    const entrada = datos.abrirEntrada(id); // la primera vez fija la copia de la sesión
    if (!entrada) return false;

    const fecha = deTexto(entrada.fecha);
    const semana = semanaIso(fecha);
    const volver = `<p class="volver"><a href="#/semana/${claveSemana(semana.anio, semana.semana)}">‹ Semana ${semana.semana}</a></p>`;
    const copia = datos.contenidoDe(entrada);

    $('principal').dataset.entrada = id;

    if (!copia) {
        $('principal').innerHTML =
            volver +
            `<p class="sub">Sesión no disponible</p><p>La sesión «${esc(entrada.sesion)}» ya no existe en tu catálogo.</p>` +
            `<button class="btn peligro" data-accion="quitar">Quitar esta sesión del día</button>`;
        return true;
    }

    const conEjercicios = ejerciciosDe(copia).length > 0;
    const cuerpo = conEjercicios
        ? bloques(copia)
        : `<p>Sesión sin ejercicios: márcala cuando la hayas hecho.</p>${botonHecha(entrada)}`;

    $('principal').innerHTML =
        volver +
        `<h2>${DIAS[(fecha.getDay() + 6) % 7]} ${diaMes(fecha)} · ${esc(copia.nombre)}</h2>` +
        `<p class="sub">${esc(copia.titulo || '')}</p>` +
        (entrada.grupo_repeticion ? '<p class="sub">↻ Se repite cada semana</p>' : '') +
        (copia.objetivo ? `<p>Objetivo: ${esc(copia.objetivo)}</p>` : '') +
        (copia.duracion ? `<p>Duración: ${esc(copia.duracion)}</p>` : '') +
        (conEjercicios ? '<p class="progreso-sesion" id="progreso-sesion"></p>' : '') +
        cuerpo +
        `<h3>Molestias / observaciones</h3>` +
        `<textarea id="observaciones" rows="3" placeholder="Anota molestias, sensaciones u observaciones de la sesión">${esc(entrada.observaciones)}</textarea>` +
        `<div class="acciones">` +
        `<button class="btn" data-accion="repetir">Repetir cada semana</button>` +
        `<button class="btn" data-accion="copiar">Copiar a otro día</button></div>` +
        `<p class="zona-peligro"><button class="btn peligro" data-accion="quitar">Quitar esta sesión del día</button></p>`;
    actualizarProgreso(id);
    return true;
}

/** Actualiza contadores y marcas de «hecho» sin volver a dibujar la sesión (así no se pierde el foco). */
function actualizarProgreso(id) {
    const entrada = datos.entradaPorId(id);
    const copia = entrada && datos.contenidoDe(entrada);
    if (!copia) return;

    const total = $('progreso-sesion');
    if (total) total.textContent = textoSeries(contarSeries(ejerciciosDe(copia)));

    copia.bloques.forEach((bloque, b) => {
        const contador = document.querySelector(`.progreso-bloque[data-b="${b}"]`);
        if (contador) contador.textContent = textoSeries(contarSeries(bloque.ejercicios));
        bloque.ejercicios.forEach((ejercicio, e) => {
            const tarjeta = document.querySelector(`.ejercicio[data-b="${b}"][data-e="${e}"]`);
            tarjeta?.classList.toggle('hecha', ejercicio.hechas.every(Boolean));
        });
    });
}

// ------------------------------------------------------------------ eventos

function entradaActual() {
    const principal = $('principal');
    return principal.dataset.vista === 'sesion' ? principal.dataset.entrada : null;
}

function ejercicioDeElemento(copia, elemento) {
    const tarjeta = elemento.closest('.ejercicio');
    if (!tarjeta) return null;
    return copia.bloques[tarjeta.dataset.b].ejercicios[tarjeta.dataset.e];
}

function alMarcarSerie(evento) {
    const id = entradaActual();
    const casilla = evento.target;
    if (!id || casilla.type !== 'checkbox') return;
    datos.modificarEntrada(id, (entrada) => {
        const ejercicio = ejercicioDeElemento(entrada.copia, casilla);
        ejercicio.hechas[Number(casilla.dataset.s)] = casilla.checked;
    });
    actualizarProgreso(id);
}

function alEscribir(evento) {
    const id = entradaActual();
    const campo = evento.target;
    if (!id) return;
    if (campo.id === 'observaciones') {
        datos.modificarEntrada(id, (entrada) => (entrada.observaciones = campo.value));
    } else if (campo.classList.contains('carga') || campo.classList.contains('comentario')) {
        const propiedad = campo.classList.contains('carga') ? 'carga' : 'comentario';
        datos.modificarEntrada(id, (entrada) => {
            ejercicioDeElemento(entrada.copia, campo)[propiedad] = campo.value;
        });
    }
}

function alPulsar(evento) {
    const id = entradaActual();
    const boton = evento.target.closest('[data-accion]');
    if (!id || !boton) return;

    if (boton.dataset.accion === 'hecha') {
        datos.modificarEntrada(id, (entrada) => {
            entrada.estado = entrada.estado === 'hecha' ? 'planificada' : 'hecha';
        });
        pintarSesion(id);
    } else if (boton.dataset.accion === 'repetir') {
        abrirRepetir(id);
    } else if (boton.dataset.accion === 'copiar') {
        abrirCopiar(id);
    } else if (boton.dataset.accion === 'quitar') {
        quitarSesion(id);
    }
}

export function iniciarEventosSesion() {
    const principal = $('principal');
    principal.addEventListener('change', alMarcarSerie);
    principal.addEventListener('input', alEscribir);
    principal.addEventListener('click', alPulsar);
}
