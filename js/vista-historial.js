// Historial: lista de sesiones por meses, calendario mensual y consulta por ejercicio.
//
//   #/historial/lista[/AAAA]                    sesiones empezadas de un año, por meses
//   #/historial/calendario[/AAAA-MM[-DD]]       calendario de un mes (y las sesiones de un día)
//   #/historial/ejercicio[/<id de ejercicio>]   veces que se ha hecho un ejercicio

import * as datos from './datos.js';
import { ejerciciosDe, ejercicioTrabajado } from './registro.js';
import { DIAS, MESES, aTexto, deTexto, diaMes, diaSemana, hoy } from './fechas.js';
import { $, esc } from './util.js';

const PESTANAS = [
    ['lista', 'Lista'],
    ['calendario', 'Calendario'],
    ['ejercicio', 'Por ejercicio'],
];

function barraPestanas(activa) {
    const enlaces = PESTANAS.map(
        ([clave, texto]) =>
            `<a href="#/historial/${clave}"${clave === activa ? ' class="activa"' : ''}>${texto}</a>`,
    );
    return `<nav class="pestanas">${enlaces.join('')}</nav>`;
}

/** "2026-12-14" -> "14/12/2026" */
function fechaCompleta(fecha) {
    return `${diaMes(deTexto(fecha))}/${fecha.slice(0, 4)}`;
}

/** "2026-12-14" -> "Lun 14/12" */
function fechaCorta(fecha) {
    const dia = deTexto(fecha);
    return `${DIAS[diaSemana(dia)].slice(0, 3)} ${diaMes(dia)}`;
}

/** Una sesión del historial, como enlace a su pantalla. */
function tarjeta(entrada, { conFecha = true } = {}) {
    const contenido = datos.contenidoDe(entrada);
    const progreso = datos.progresoDe(entrada);
    const hecha = entrada.estado === 'hecha';
    const estado = hecha
        ? '✓ hecha'
        : progreso.total
          ? `${progreso.hechas}/${progreso.total} series`
          : 'pendiente';
    const observaciones = (entrada.observaciones ?? '').trim();
    const detalle = [contenido?.titulo, observaciones && `Obs.: ${observaciones.slice(0, 80)}`]
        .filter(Boolean)
        .join(' · ');
    const cuando = conFecha ? `${fechaCorta(entrada.fecha)} · ` : '';
    return (
        `<a class="entrada${hecha ? ' hecha' : ''}" href="#/sesion/${esc(entrada.id)}">` +
        `<b>${cuando}${esc(contenido?.nombre ?? '(sesión no disponible)')}</b>` +
        `<span>${esc(detalle)}</span><em>${estado}</em></a>`
    );
}

// ------------------------------------------------------------------ lista por meses

function pintarLista(valor) {
    const actual = new Date().getFullYear();
    const pedido = Number(valor);
    const anio = pedido >= datos.PRIMER_ANIO && pedido <= actual ? pedido : actual;

    const opciones = [];
    for (let a = actual; a >= datos.PRIMER_ANIO; a--) {
        opciones.push(`<option value="${a}"${a === anio ? ' selected' : ''}>${a}</option>`);
    }

    const entradas = datos.entradasEmpezadas().filter((e) => e.fecha.startsWith(`${anio}-`));
    let mes = '';
    const cuerpo = entradas
        .map((entrada) => {
            const delMes = entrada.fecha.slice(0, 7);
            const titulo =
                delMes === mes
                    ? ''
                    : `<h3 class="mes-titulo">${MESES[Number(delMes.slice(5)) - 1]} ${anio}</h3>`;
            mes = delMes;
            return titulo + tarjeta(entrada);
        })
        .join('');

    return (
        `<div class="barra-lista"><label for="hist-anio">Año</label>` +
        `<select id="hist-anio">${opciones.join('')}</select></div>` +
        (cuerpo || `<p class="vacio">Todavía no hay sesiones empezadas en ${anio}.</p>`)
    );
}

// ------------------------------------------------------------------ calendario mensual

function enlaceMes(fecha, texto, etiqueta) {
    const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
    return `<a class="nav" href="#/historial/calendario/${clave}" aria-label="${etiqueta}">${texto}</a>`;
}

function pintarCalendario(valor) {
    const partes = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(valor ?? '');
    const hoyDate = deTexto(hoy());
    const primero = partes
        ? new Date(Number(partes[1]), Number(partes[2]) - 1, 1)
        : new Date(hoyDate.getFullYear(), hoyDate.getMonth(), 1);
    const elegido = partes?.[3] ? valor : null;
    const diasDelMes = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
    const ultimo = new Date(primero.getFullYear(), primero.getMonth(), diasDelMes);
    const entradas = datos.entradasEntre(aTexto(primero), aTexto(ultimo));

    const celdas = Array(diaSemana(primero)).fill('<span class="vacia"></span>');
    for (let dia = 1; dia <= diasDelMes; dia++) {
        const fecha = aTexto(new Date(primero.getFullYear(), primero.getMonth(), dia));
        const delDia = entradas.filter((e) => e.fecha === fecha);
        const estado = delDia.some((e) => e.estado === 'hecha')
            ? ' hecho'
            : delDia.some((e) => datos.progresoDe(e).hechas > 0 || (e.observaciones ?? '').trim())
              ? ' parcial'
              : delDia.length
                ? ' plan'
                : '';
        const marcas = (fecha === hoy() ? ' hoy' : '') + (fecha === elegido ? ' elegido' : '');
        celdas.push(
            `<a class="dia-cal${estado}${marcas}" href="#/historial/calendario/${fecha}">${dia}</a>`,
        );
    }

    const cabecera = DIAS.map((d) => `<b>${d[0]}</b>`).join('');
    const anterior = enlaceMes(
        new Date(primero.getFullYear(), primero.getMonth() - 1, 1),
        '‹',
        'Mes anterior',
    );
    const siguiente = enlaceMes(
        new Date(primero.getFullYear(), primero.getMonth() + 1, 1),
        '›',
        'Mes siguiente',
    );

    let detalle = '';
    if (elegido) {
        const delDia = entradas.filter((e) => e.fecha === elegido);
        detalle =
            `<h3>${fechaCorta(elegido)}</h3>` +
            (delDia.length
                ? delDia.map((e) => tarjeta(e, { conFecha: false })).join('')
                : '<p class="vacio">Sin sesiones ese día.</p>');
    }

    return (
        `<div class="cal-cabecera">${anterior}<h3>${MESES[primero.getMonth()]} ${primero.getFullYear()}</h3>${siguiente}</div>` +
        `<div class="calendario">${cabecera}${celdas.join('')}</div>` +
        `<p class="leyenda"><span class="dia-cal hecho">hecha</span> <span class="dia-cal parcial">empezada</span> <span class="dia-cal plan">planificada</span></p>` +
        detalle
    );
}

// ------------------------------------------------------------------ por ejercicio

let busqueda = '';

/** Ejercicios que se han trabajado alguna vez, con las veces: [{ id, nombre, veces }] por nombre. */
function ejerciciosTrabajados() {
    const cuentas = new Map();
    for (const entrada of datos.entradasEmpezadas()) {
        if (!entrada.copia) continue;
        for (const ejercicio of ejerciciosDe(entrada.copia)) {
            if (!ejercicioTrabajado(ejercicio)) continue;
            const previo = cuentas.get(ejercicio.ejercicio);
            const nombre = datos.buscarEjercicio(ejercicio.ejercicio)?.nombre ?? ejercicio.nombre;
            cuentas.set(ejercicio.ejercicio, {
                id: ejercicio.ejercicio,
                nombre,
                veces: (previo?.veces ?? 0) + 1,
            });
        }
    }
    return [...cuentas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function listaEjercicios() {
    const buscado = busqueda.trim().toLowerCase();
    const lista = ejerciciosTrabajados().filter((e) => e.nombre.toLowerCase().includes(buscado));
    if (!lista.length) {
        return `<p class="vacio">${buscado ? 'Ningún ejercicio coincide.' : 'Todavía no has trabajado ningún ejercicio.'}</p>`;
    }
    return lista
        .map(
            (e) =>
                `<a class="entrada" href="#/historial/ejercicio/${esc(e.id)}"><b>${esc(e.nombre)}</b>` +
                `<span></span><em>${e.veces} ${e.veces === 1 ? 'vez' : 'veces'}</em></a>`,
        )
        .join('');
}

function pintarEjercicio(id) {
    if (!id) {
        return (
            `<div class="barra-lista"><input id="hist-buscar" type="search" placeholder="Buscar ejercicio" ` +
            `autocomplete="off" value="${esc(busqueda)}"></div><div id="hist-ejercicios">${listaEjercicios()}</div>`
        );
    }
    const veces = datos.apariciones(id);
    const nombre = datos.buscarEjercicio(id)?.nombre ?? veces[0]?.ejercicio.nombre ?? id;
    const volver =
        '<p class="volver"><a href="#/historial/ejercicio">‹ Todos los ejercicios</a></p>';
    if (!veces.length) {
        return `${volver}<h2>${esc(nombre)}</h2><p class="vacio">Todavía no has trabajado este ejercicio.</p>`;
    }
    const filas = veces
        .map(({ entrada, ejercicio }) => {
            const hechas = ejercicio.hechas.filter(Boolean).length;
            const carga = (ejercicio.carga ?? '').trim();
            const comentario = (ejercicio.comentario ?? '').trim();
            const detalle =
                [carga && `Carga: ${carga}`, comentario && `Comentario: ${comentario}`]
                    .filter(Boolean)
                    .join(' · ') || 'Sin carga ni comentario';
            const nombreSesion = datos.contenidoDe(entrada)?.nombre ?? '(sesión no disponible)';
            return (
                `<a class="entrada${hechas === ejercicio.series ? ' hecha' : ''}" href="#/sesion/${esc(entrada.id)}">` +
                `<b>${fechaCompleta(entrada.fecha)} · ${esc(nombreSesion)}</b><span>${esc(detalle)}</span>` +
                `<em>${hechas}/${ejercicio.series} · ${ejercicio.series} × ${esc(ejercicio.reps)}</em></a>`
            );
        })
        .join('');
    const resumen = `${veces.length} ${veces.length === 1 ? 'vez' : 'veces'} · última: ${fechaCompleta(veces[0].entrada.fecha)}`;
    return `${volver}<h2>${esc(nombre)}</h2><p class="sub">${resumen}</p>${filas}`;
}

// ------------------------------------------------------------------ pantalla y eventos

export function pintarHistorial(pestana, valor) {
    const activa = PESTANAS.some(([clave]) => clave === pestana) ? pestana : 'lista';
    const cuerpo =
        activa === 'calendario'
            ? pintarCalendario(valor)
            : activa === 'ejercicio'
              ? pintarEjercicio(valor)
              : pintarLista(valor);
    $('principal').innerHTML = barraPestanas(activa) + cuerpo;
}

export function iniciarEventosHistorial() {
    const principal = $('principal');
    principal.addEventListener('change', (evento) => {
        if (evento.target.id === 'hist-anio')
            location.hash = `#/historial/lista/${evento.target.value}`;
    });
    principal.addEventListener('input', (evento) => {
        if (evento.target.id !== 'hist-buscar') return;
        busqueda = evento.target.value;
        $('hist-ejercicios').innerHTML = listaEjercicios();
    });
}
