// Vista de la semana: siete días, con las sesiones de cada uno y un botón para añadir más.

import * as datos from './datos.js';
import {
    DIAS,
    claveSemana,
    deTexto,
    diaMes,
    diasDeSemana,
    hoy,
    lunesDeSemana,
    semanasDelAnio,
    sumarDias,
} from './fechas.js';
import { $, esc } from './util.js';

/** Resumen de una semana: sesiones hechas y series hechas/totales. */
function resumenSemana(anio, semana) {
    const lunes = lunesDeSemana(anio, semana);
    const dias = diasDeSemana(lunes);
    const entradas = datos.entradasEntre(dias[0], dias[6]);
    let hechas = 0;
    let total = 0;
    let sesionesHechas = 0;
    for (const entrada of entradas) {
        const progreso = datos.progresoDe(entrada);
        hechas += progreso.hechas;
        total += progreso.total;
        if (entrada.estado === 'hecha') sesionesHechas++;
    }
    const porcentaje = total ? Math.round((100 * hechas) / total) : sesionesHechas ? 100 : 0;
    return { sesiones: entradas.length, sesionesHechas, porcentaje };
}

function textoOpcion(anio, semana) {
    const lunes = lunesDeSemana(anio, semana);
    const resumen = resumenSemana(anio, semana);
    const estado = resumen.sesiones
        ? `${resumen.sesionesHechas === resumen.sesiones ? '✓ ' : ''}${resumen.porcentaje}%`
        : 'sin sesiones';
    return `S${semana} · ${diaMes(lunes)}–${diaMes(sumarDias(lunes, 6))} · ${estado}`;
}

/** Barra fija superior: año, selector de semana y progreso. */
export function pintarBarra(anio, semana) {
    $('anio').textContent = anio;

    const opciones = [];
    for (let s = 1; s <= semanasDelAnio(anio); s++) {
        const marca = s === semana ? ' selected' : '';
        opciones.push(
            `<option value="${claveSemana(anio, s)}"${marca}>${textoOpcion(anio, s)}</option>`,
        );
    }
    $('semana').innerHTML = opciones.join('');

    const resumen = resumenSemana(anio, semana);
    $('progreso-barra').style.width = `${resumen.porcentaje}%`;
    $('progreso-texto').textContent = resumen.sesiones
        ? `${resumen.sesionesHechas} de ${resumen.sesiones} sesiones hechas · ${resumen.porcentaje}% de las series`
        : 'Sin sesiones planificadas esta semana';
}

function tarjetaEntrada(entrada) {
    const contenido = datos.contenidoDe(entrada);
    const progreso = datos.progresoDe(entrada);
    const hecha = entrada.estado === 'hecha';

    if (!contenido) {
        return `<a class="entrada" href="#/sesion/${entrada.id}"><b>Sesión no disponible</b><span>La sesión «${esc(entrada.sesion)}» ya no existe</span></a>`;
    }
    const estado = hecha
        ? '✓ hecha'
        : progreso.total
          ? `${progreso.hechas}/${progreso.total} series`
          : 'pendiente';
    return (
        `<a class="entrada${hecha ? ' hecha' : ''}" href="#/sesion/${entrada.id}">` +
        `<b>${esc(contenido.nombre)}${entrada.grupo_repeticion ? ' <span class="repite" title="Se repite cada semana">↻</span>' : ''}</b>` +
        `<span>${esc(contenido.titulo || '')}</span>` +
        `<em>${estado}</em></a>`
    );
}

function tarjetaDia(fecha, entradas) {
    const dia = deTexto(fecha);
    const esHoy = fecha === hoy();
    const lista = entradas.length
        ? entradas.map(tarjetaEntrada).join('')
        : '<p class="vacio">Sin sesión</p>';
    return (
        `<section class="dia${esHoy ? ' hoy' : ''}" id="dia-${fecha}">` +
        `<h3>${DIAS[(dia.getDay() + 6) % 7]} <small>${diaMes(dia)}</small>` +
        `${esHoy ? '<span class="etiqueta-hoy">hoy</span>' : ''}</h3>` +
        `${lista}` +
        `<button class="btn" data-accion="agregar" data-fecha="${fecha}">+ Sesión</button>` +
        `</section>`
    );
}

export function pintarSemana(anio, semana) {
    const dias = diasDeSemana(lunesDeSemana(anio, semana));
    const entradas = datos.entradasEntre(dias[0], dias[6]);
    $('principal').innerHTML = dias
        .map((fecha) =>
            tarjetaDia(
                fecha,
                entradas.filter((e) => e.fecha === fecha),
            ),
        )
        .join('');
}

// ------------------------------------------------------------------ elegir sesión para un día

export function abrirSelector(fecha) {
    const dia = deTexto(fecha);
    $('selector-titulo').textContent =
        `Añadir sesión · ${DIAS[(dia.getDay() + 6) % 7]} ${diaMes(dia)}`;
    $('selector').dataset.fecha = fecha;
    $('sel-repetir').checked = false;
    $('sel-semanas-caja').hidden = true;
    $('sel-mensaje').textContent = '';

    const sesiones = datos.sesionesElegibles();
    $('selector-lista').innerHTML = sesiones.length
        ? sesiones
              .map((s) => {
                  const ejercicios = s.bloques.reduce((n, b) => n + b.ejercicios.length, 0);
                  const detalle = ejercicios ? `${ejercicios} ejercicios` : 'sesión libre';
                  return (
                      `<button class="opcion-sesion" data-sesion="${esc(s.id)}">` +
                      `<b>${esc(s.nombre)}</b><span>${esc(s.titulo || '')}</span><em>${detalle}</em></button>`
                  );
              })
              .join('')
        : '<p class="vacio">No hay sesiones disponibles.</p>';
    $('selector').hidden = false;
}

export function cerrarSelector() {
    $('selector').hidden = true;
}
