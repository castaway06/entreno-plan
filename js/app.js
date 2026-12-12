// Arranque de la aplicación: rutas, eventos generales y coordinación entre las vistas.
//
// Rutas (en la parte # de la dirección):
//   #/semana/2026-W50     semana con sus días y sesiones
//   #/sesion/<id>         una sesión del registro (la que se hace un día concreto)
//   #/sesiones            lista de sesiones (plantillas)
//   #/sesiones/<id>       editor de una sesión
//   #/ejercicios          catálogo de ejercicios
// Sin ruta se muestra la semana actual.

import * as datos from './datos.js';
import * as gh from './github.js';
import { abrirAjustes, cerrarAjustes, desconectar, guardarAjustes } from './ajustes.js';
import { estadoError, estadoSincronizado, estadoSinConfig } from './estado.js';
import { claveSemana, deClaveSemana, hoy, semanaIso, semanasDelAnio } from './fechas.js';
import { iniciarDialogosEjercicio } from './dialogos-ejercicio.js';
import {
    avisarOmitidas,
    iniciarDialogosRepetir,
    leerSemanas,
    textoSemanasInvalidas,
} from './dialogos-repetir.js';
import { iniciarEventosEditor, pintarEditor } from './vista-editor.js';
import { iniciarEventosEjercicios, pintarEjercicios } from './vista-ejercicios.js';
import { iniciarEventosSesiones, pintarSesiones } from './vista-sesiones.js';
import { iniciarEventosHistorial, pintarHistorial } from './vista-historial.js';
import { abrirSelector, cerrarSelector, pintarBarra, pintarSemana } from './vista-semana.js';
import { iniciarEventosSesion, pintarSesion } from './vista-sesion.js';
import { abrirVideo, cerrarVideo } from './video.js';
import { $ } from './util.js';

// ------------------------------------------------------------------ rutas

/** Interpreta la dirección actual: { vista: 'semana' | 'sesion' | 'sesiones' | 'editor' | 'ejercicios' | 'historial', ... }. */
function leerRuta() {
    const [, vista, valor, extra] = location.hash.split('/');
    if (vista === 'sesion' && valor) return { vista: 'sesion', id: valor };
    if (vista === 'sesiones') return valor ? { vista: 'editor', id: valor } : { vista: 'sesiones' };
    if (vista === 'ejercicios') return { vista: 'ejercicios' };
    if (vista === 'historial') return { vista: 'historial', pestana: valor, valor: extra };
    const semana = vista === 'semana' ? deClaveSemana(valor) : null;
    return { vista: 'semana', ...(semana ?? semanaIso(new Date())) };
}

function irASemana(anio, semana) {
    location.hash = `#/semana/${claveSemana(anio, semana)}`;
}

/** Año del registro que necesita la pantalla actual. */
function anioDeRuta() {
    const ruta = leerRuta();
    if (ruta.vista === 'sesion') return Number(ruta.id.slice(2, 6)) || new Date().getFullYear();
    return ruta.anio ?? new Date().getFullYear();
}

let desplazarAHoy = false;

/** Qué opción del menú se ilumina para cada vista. */
const SECCION_DE_VISTA = {
    semana: 'semana',
    sesion: 'semana',
    sesiones: 'sesiones',
    editor: 'sesiones',
    ejercicios: 'ejercicios',
    historial: 'historial',
};

function pintarMenu(vista) {
    $('menu').hidden = !datos.hayBase();
    for (const enlace of $('menu').querySelectorAll('a')) {
        enlace.classList.toggle('activa', enlace.dataset.seccion === SECCION_DE_VISTA[vista]);
    }
}

function pintar() {
    const ruta = leerRuta();
    const principal = $('principal');
    principal.dataset.vista = ruta.vista;
    delete principal.dataset.entrada;
    delete principal.dataset.sesion;
    pintarMenu(ruta.vista);

    if (!datos.hayBase()) {
        $('barra-semana').hidden = true;
        principal.dataset.vista = 'vacia';
        principal.innerHTML =
            '<p class="sub">Aún no hay datos cargados.</p><p>Conecta tu repositorio de datos para descargar tus sesiones.</p>';
        return;
    }

    if (ruta.vista === 'historial') {
        $('barra-semana').hidden = true;
        pintarHistorial(ruta.pestana, ruta.valor);
        return;
    }

    if (ruta.vista === 'sesiones' || ruta.vista === 'ejercicios') {
        $('barra-semana').hidden = true;
        if (ruta.vista === 'sesiones') pintarSesiones();
        else pintarEjercicios();
        return;
    }

    if (ruta.vista === 'editor') {
        $('barra-semana').hidden = true;
        if (!pintarEditor(ruta.id)) {
            principal.dataset.vista = 'vacia';
            principal.innerHTML =
                '<p class="sub">No encuentro esa sesión.</p><p><a href="#/sesiones">Ir a la lista de sesiones</a></p>';
        }
        return;
    }

    if (ruta.vista === 'sesion') {
        $('barra-semana').hidden = true;
        if (!pintarSesion(ruta.id)) {
            principal.dataset.vista = 'vacia';
            principal.innerHTML =
                '<p class="sub">No encuentro esa sesión.</p><p><a href="#/">Ir a la semana actual</a></p>';
        }
        return;
    }

    $('barra-semana').hidden = false;
    pintarBarra(ruta.anio, ruta.semana);
    pintarSemana(ruta.anio, ruta.semana);
    if (desplazarAHoy) {
        desplazarAHoy = false;
        $(`dia-${hoy()}`)?.scrollIntoView({ block: 'start' });
    }
}

/** Redibuja tras un cambio de datos, salvo que se esté escribiendo en un campo de texto. */
function repintar() {
    const enfocado = document.activeElement;
    const escribiendo = enfocado && /^(INPUT|TEXTAREA)$/.test(enfocado.tagName);
    if (escribiendo && $('principal').contains(enfocado)) {
        if (!$('barra-semana').hidden) {
            const { anio, semana } = rutaDeSemana();
            pintarBarra(anio, semana);
        }
        return;
    }
    pintar();
}

function rutaDeSemana() {
    const { anio, semana } = leerRuta();
    return { anio, semana };
}

window.addEventListener('hashchange', () => {
    const vaAHoy = desplazarAHoy; // pintar() consume el aviso
    pintar();
    if (!vaAHoy) window.scrollTo(0, 0);
});

// ------------------------------------------------------------------ barra de la semana

$('semana').addEventListener('change', () => {
    location.hash = `#/semana/${$('semana').value}`;
});

function moverSemana(pasos) {
    const { anio, semana } = rutaDeSemana();
    const nueva = semana + pasos;
    if (nueva < 1) irASemana(anio - 1, semanasDelAnio(anio - 1));
    else if (nueva > semanasDelAnio(anio)) irASemana(anio + 1, 1);
    else irASemana(anio, nueva);
}

function moverAnio(pasos) {
    const { anio, semana } = rutaDeSemana();
    irASemana(anio + pasos, Math.min(semana, semanasDelAnio(anio + pasos)));
}

$('semana-anterior').addEventListener('click', () => moverSemana(-1));
$('semana-siguiente').addEventListener('click', () => moverSemana(1));
$('anio-anterior').addEventListener('click', () => moverAnio(-1));
$('anio-siguiente').addEventListener('click', () => moverAnio(1));

$('ir-hoy').addEventListener('click', () => {
    const actual = semanaIso(new Date());
    const destino = `#/semana/${claveSemana(actual.anio, actual.semana)}`;
    desplazarAHoy = true;
    if (location.hash === destino) pintar();
    else location.hash = destino;
});

// ------------------------------------------------------------------ semana: añadir sesiones

$('principal').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-accion="agregar"]');
    if (boton) abrirSelector(boton.dataset.fecha);
});

$('selector-lista').addEventListener('click', (evento) => {
    const opcion = evento.target.closest('[data-sesion]');
    if (!opcion) return;
    const fecha = $('selector').dataset.fecha;
    if ($('sel-repetir').checked) {
        const semanas = leerSemanas($('sel-semanas').value);
        if (!semanas) {
            $('sel-mensaje').textContent = textoSemanasInvalidas;
            return;
        }
        const { omitidas } = datos.agregarEntradaRepetida(fecha, opcion.dataset.sesion, semanas);
        cerrarSelector();
        avisarOmitidas(omitidas);
        return;
    }
    datos.agregarEntrada(fecha, opcion.dataset.sesion);
    cerrarSelector();
});
$('sel-repetir').addEventListener('change', () => {
    $('sel-semanas-caja').hidden = !$('sel-repetir').checked;
    $('sel-mensaje').textContent = '';
});
$('selector-cerrar').addEventListener('click', cerrarSelector);
$('selector').addEventListener('click', (evento) => {
    if (evento.target === $('selector')) cerrarSelector();
});

// ------------------------------------------------------------------ vídeo

$('principal').addEventListener('click', (evento) => {
    const enlace = evento.target.closest('a.btn-video');
    const normal = evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey;
    if (enlace && normal && abrirVideo(enlace)) evento.preventDefault();
});
$('rep-cerrar').addEventListener('click', cerrarVideo);
document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !$('reproductor').hidden) cerrarVideo();
});

// ------------------------------------------------------------------ ajustes y estado

$('estado').addEventListener('click', (evento) => {
    const accion = evento.target.dataset?.accion;
    if (accion === 'ajustes') abrirAjustes();
    else if (accion === 'sincronizar') datos.sincronizar();
});

$('aj-guardar').addEventListener('click', async () => {
    if (await guardarAjustes()) datos.sincronizar();
});
$('aj-cancelar').addEventListener('click', cerrarAjustes);
$('ajustes').addEventListener('click', (evento) => {
    if (evento.target === $('ajustes')) cerrarAjustes();
});
$('aj-desconectar').addEventListener('click', () => {
    if (!desconectar()) return;
    cerrarVideo();
    estadoSinConfig();
    pintar();
});

// ------------------------------------------------------------------ sincronización

datos.eventos.addEventListener('cambio', repintar);
datos.eventos.addEventListener('sincronizado', (evento) => {
    const { error } = evento.detail;
    if (!gh.hayConfig()) estadoSinConfig();
    else if (error) estadoError(error);
    else estadoSincronizado();
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && gh.hayConfig()) datos.sincronizar();
});
window.addEventListener('online', () => {
    if (gh.hayConfig() && datos.hayCambiosSinEnviar()) datos.sincronizar();
});

// ------------------------------------------------------------------ arranque

iniciarEventosSesion();
iniciarDialogosRepetir();
iniciarEventosHistorial();
iniciarEventosSesiones();
iniciarEventosEditor();
iniciarEventosEjercicios();
iniciarDialogosEjercicio();
datos.cargarLocales();
if (!location.hash) desplazarAHoy = true;
pintar();

if (gh.hayConfig()) {
    datos.registroDe(anioDeRuta()); // el registro de lo que se está viendo entra en la primera sincronización
    datos.sincronizar();
} else {
    estadoSinConfig();
    abrirAjustes();
}
