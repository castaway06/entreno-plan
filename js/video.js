// Reproductor de vídeo de YouTube incrustado en un panel fijo, para ver el ejercicio sin salir de la app.

import { $ } from './util.js';

/** Identificador de 11 caracteres de un enlace de YouTube (watch, shorts, youtu.be o embed). */
function idDeVideo(url) {
    const m =
        url.match(/[?&]v=([\w-]{11})/) ||
        url.match(/shorts\/([\w-]{11})/) ||
        url.match(/youtu\.be\/([\w-]{11})/) ||
        url.match(/embed\/([\w-]{11})/);
    return m ? m[1] : null;
}

/** Segundo de inicio indicado en el enlace (&t=1s), si lo hay. */
function inicioDeVideo(url) {
    const m = url.match(/[?&]t=(\d+)/);
    return m ? m[1] : null;
}

export function cerrarVideo() {
    $('rep-marco').src = 'about:blank';
    $('reproductor').hidden = true;
    document.body.classList.remove('con-reproductor');
    document.querySelector('.ejercicio.reproduciendo')?.classList.remove('reproduciendo');
}

/** Abre el vídeo de un enlace «Ver vídeo». Devuelve false si no es un enlace de YouTube reconocible. */
export function abrirVideo(enlace) {
    const url = enlace.href;
    const id = idDeVideo(url);
    if (!id) return false;

    document.querySelector('.ejercicio.reproduciendo')?.classList.remove('reproduciendo');
    const tarjeta = enlace.closest('.ejercicio');
    tarjeta?.classList.add('reproduciendo');

    const inicio = inicioDeVideo(url);
    const origen = location.protocol.startsWith('http')
        ? `&origin=${encodeURIComponent(location.origin)}`
        : '';
    $('rep-marco').src =
        `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${origen}` +
        (inicio ? `&start=${inicio}` : '');

    $('rep-titulo').textContent = tarjeta?.querySelector('h4').textContent ?? 'Vídeo';
    $('rep-abrir').href = url;
    $('rep-abrir2').href = url;
    $('rep-aviso').textContent =
        location.protocol === 'file:'
            ? 'Abierto como archivo local: YouTube suele bloquear la incrustación sin una dirección web (error 153).'
            : '';
    $('reproductor').hidden = false;
    document.body.classList.add('con-reproductor');
    return true;
}
