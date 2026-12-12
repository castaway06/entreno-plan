// Ventana de ajustes: conexión con el repositorio privado de datos.

import * as gh from './github.js';
import * as datos from './datos.js';
import { $ } from './util.js';

function mensaje(texto, esError = false) {
    $('aj-mensaje').textContent = texto || '';
    $('aj-mensaje').className = `mensaje${esError ? ' error' : ''}`;
}

export function abrirAjustes() {
    const config = gh.obtenerConfig() ?? {};
    $('aj-usuario').value = config.usuario || '';
    $('aj-repo').value = config.repo || '';
    $('aj-rama').value = config.rama || '';
    $('aj-token').value = '';
    $('aj-token').placeholder = config.token
        ? '(guardado; déjalo vacío para conservarlo)'
        : 'github_pat_…';
    $('aj-desconectar').hidden = !gh.hayConfig();
    mensaje('');
    $('ajustes').hidden = false;
}

export function cerrarAjustes() {
    $('ajustes').hidden = true;
}

/** Prueba el acceso con los datos del formulario y, si va bien, los guarda y sincroniza. */
export async function guardarAjustes() {
    const anterior = gh.obtenerConfig();
    const nueva = {
        usuario: $('aj-usuario').value.trim(),
        repo: $('aj-repo').value.trim(),
        rama: $('aj-rama').value.trim(),
        token: $('aj-token').value.trim() || anterior?.token || '',
    };
    if (!nueva.usuario || !nueva.repo || !nueva.token) {
        mensaje('Rellena usuario, repositorio y token.', true);
        return false;
    }

    gh.guardarConfig(nueva);
    try {
        await datos.probarRepositorio(mensaje);
    } catch (error) {
        if (anterior) gh.guardarConfig(anterior);
        else gh.borrarConfig();
        const sinConexion = error instanceof TypeError ? 'Sin conexión: ' : '';
        mensaje(sinConexion + (error.message || error), true);
        return false;
    }
    cerrarAjustes();
    return true;
}

/** Borra la configuración y los datos locales de este dispositivo. Devuelve false si se cancela. */
export function desconectar() {
    const aviso =
        'Hay cambios sin enviar a GitHub que se perderán en este dispositivo. ¿Desconectar igualmente?';
    if (datos.hayCambiosSinEnviar() && !confirm(aviso)) return false;
    datos.olvidarTodo();
    cerrarAjustes();
    return true;
}
