// Barra de estado de la parte superior: conexión con GitHub, errores y botones de acción.

import { $, esc } from './util.js';
import { dosDigitos } from './fechas.js';
import { obtenerConfig } from './github.js';

/** Dibuja un aviso. `botones`: [{ accion, texto, principal }]; la acción la gestiona app.js. */
function mostrar(clase, mensajeHtml, botones = []) {
    const html = botones
        .map(
            (b) =>
                `<button class="btn${b.principal ? ' pri' : ''}" data-accion="${b.accion}">${b.texto}</button>`,
        )
        .join('');
    $('estado').innerHTML = `<div class="aviso ${clase}"><span>${mensajeHtml}</span>${html}</div>`;
}

export function estadoSinConfig() {
    mostrar('', 'Conecta tu repositorio de datos para cargar tus sesiones y guardar tu registro.', [
        { accion: 'ajustes', texto: 'Configurar', principal: true },
    ]);
}

export function estadoSincronizado() {
    const config = obtenerConfig();
    const ahora = new Date();
    const hora = `${dosDigitos(ahora.getHours())}:${dosDigitos(ahora.getMinutes())}`;
    mostrar(
        'ok',
        `Sincronizado con GitHub ✓ ${hora} · <b>${esc(config.usuario)}/${esc(config.repo)}</b>`,
        [
            { accion: 'sincronizar', texto: 'Sincronizar' },
            { accion: 'ajustes', texto: 'Ajustes' },
        ],
    );
}

export function estadoError(error) {
    const sinConexion = error instanceof TypeError;
    const mensaje = sinConexion
        ? 'Sin conexión con GitHub. Los cambios están guardados en este dispositivo y se enviarán al reintentar.'
        : `No se pudo sincronizar: ${esc(error.message || error)}. Los cambios siguen guardados en este dispositivo.`;
    mostrar('err', mensaje, [
        { accion: 'sincronizar', texto: 'Reintentar', principal: true },
        { accion: 'ajustes', texto: 'Ajustes' },
    ]);
}
