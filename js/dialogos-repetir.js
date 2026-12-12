// Ventanas para repetir una sesión cada semana, copiarla a otro día y quitarla (sola o con sus repeticiones).

import * as datos from './datos.js';
import {
    DIAS,
    aTexto,
    claveSemana,
    deTexto,
    diaMes,
    diaSemana,
    semanaIso,
    sumarDias,
} from './fechas.js';
import { $ } from './util.js';

/** Textos de «N semanas»: la fecha del último día y cuántas sesiones se crean. */
function resumenRepeticion(fecha, semanas) {
    const inicio = deTexto(fecha);
    const ultimo = sumarDias(inicio, 7 * (semanas - 1));
    const dia = DIAS[diaSemana(inicio)].toLowerCase();
    return `Se crearán ${semanas - 1} sesiones más: cada ${dia} hasta el ${diaMes(ultimo)}/${ultimo.getFullYear()}.`;
}

/** Lee un número de semanas válido (entero entre 2 y MAX_SEMANAS) o devuelve null. */
export function leerSemanas(texto) {
    const n = Number(texto);
    return Number.isInteger(n) && n >= 2 && n <= datos.MAX_SEMANAS ? n : null;
}

export const textoSemanasInvalidas = `Escribe un número de semanas entre 2 y ${datos.MAX_SEMANAS}.`;

/** Avisa si algún día ya tenía la sesión y se ha dejado como estaba. */
export function avisarOmitidas(omitidas) {
    if (omitidas) {
        alert(
            `${omitidas} ${omitidas === 1 ? 'día ya tenía' : 'días ya tenían'} esta sesión y se ` +
                `${omitidas === 1 ? 'ha' : 'han'} dejado como estaba.`,
        );
    }
}

function irASemanaDe(fecha) {
    const semana = semanaIso(deTexto(fecha));
    location.hash = `#/semana/${claveSemana(semana.anio, semana.semana)}`;
}

// ------------------------------------------------------------------ repetir cada semana

let entradaRepetir = null;

function actualizarResumen() {
    const entrada = datos.entradaPorId(entradaRepetir);
    const semanas = leerSemanas($('rp-semanas').value);
    $('rp-resumen').textContent =
        entrada && semanas ? resumenRepeticion(entrada.fecha, semanas) : '';
}

export function abrirRepetir(id) {
    const entrada = datos.entradaPorId(id);
    if (!entrada) return;
    entradaRepetir = id;
    const dia = deTexto(entrada.fecha);
    $('rp-texto').textContent =
        `Repite esta sesión cada ${DIAS[diaSemana(dia)].toLowerCase()} a partir del ${diaMes(dia)}. ` +
        'Las repeticiones son sesiones nuevas y vacías: lo que anotes en una no afecta a las demás.';
    $('rp-mensaje').textContent = '';
    actualizarResumen();
    $('repetir').hidden = false;
    $('rp-semanas').focus();
}

function aceptarRepetir() {
    const semanas = leerSemanas($('rp-semanas').value);
    if (!semanas) {
        $('rp-mensaje').textContent = textoSemanasInvalidas;
        return;
    }
    const { creadas, omitidas } = datos.repetirEntrada(entradaRepetir, semanas);
    $('repetir').hidden = true;
    if (!creadas && !omitidas) return;
    avisarOmitidas(omitidas);
}

// ------------------------------------------------------------------ copiar a otro día

let entradaCopiar = null;

export function abrirCopiar(id) {
    const entrada = datos.entradaPorId(id);
    if (!entrada) return;
    entradaCopiar = id;
    $('cp-fecha').value = aTexto(sumarDias(deTexto(entrada.fecha), 1));
    $('cp-mensaje').textContent = '';
    $('copiar').hidden = false;
    $('cp-fecha').focus();
}

function aceptarCopiar() {
    const fecha = $('cp-fecha').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        $('cp-mensaje').textContent = 'Elige el día al que quieres copiarla.';
        return;
    }
    datos.copiarEntrada(entradaCopiar, fecha);
    $('copiar').hidden = true;
    irASemanaDe(fecha);
}

// ------------------------------------------------------------------ quitar una sesión del día

let entradaQuitar = null;

function terminarQuitar(entrada) {
    irASemanaDe(entrada.fecha);
}

/** Quita una sesión del día. Si se repite y hay repeticiones futuras sin empezar, deja elegir. */
export function quitarSesion(id) {
    const entrada = datos.entradaPorId(id);
    if (!entrada) return;
    const futuras = datos.futurasSinEmpezar(id).length;
    if (!futuras) {
        if (!confirm('¿Quitar esta sesión del día? Se perderá lo que hayas anotado en ella.'))
            return;
        datos.quitarEntrada(id);
        terminarQuitar(entrada);
        return;
    }
    entradaQuitar = id;
    $('qr-texto').textContent =
        `Esta sesión se repite cada semana y quedan ${futuras} ` +
        `${futuras === 1 ? 'repetición futura' : 'repeticiones futuras'} sin empezar. ` +
        'Se perderá lo que hayas anotado en esta sesión.';
    $('qr-futuras').textContent = `Quitar esta y las ${futuras} futuras`;
    $('quitar-opciones').hidden = false;
}

function quitarElegido(conFuturas) {
    const entrada = datos.entradaPorId(entradaQuitar);
    if (!entrada) return;
    if (conFuturas) datos.quitarEntradaYFuturas(entradaQuitar);
    else datos.quitarEntrada(entradaQuitar);
    $('quitar-opciones').hidden = true;
    terminarQuitar(entrada);
}

// ------------------------------------------------------------------ cableado

function cerrarAlPulsarFuera(modal) {
    $(modal).addEventListener('click', (evento) => {
        if (evento.target === $(modal)) $(modal).hidden = true;
    });
}

export function iniciarDialogosRepetir() {
    $('rp-semanas').addEventListener('input', actualizarResumen);
    $('rp-aceptar').addEventListener('click', aceptarRepetir);
    $('rp-cancelar').addEventListener('click', () => ($('repetir').hidden = true));
    $('cp-aceptar').addEventListener('click', aceptarCopiar);
    $('cp-cancelar').addEventListener('click', () => ($('copiar').hidden = true));
    $('qr-solo').addEventListener('click', () => quitarElegido(false));
    $('qr-futuras').addEventListener('click', () => quitarElegido(true));
    $('qr-cancelar').addEventListener('click', () => ($('quitar-opciones').hidden = true));
    ['repetir', 'copiar', 'quitar-opciones'].forEach(cerrarAlPulsarFuera);
}
