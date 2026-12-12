// Acceso al repositorio privado de datos a través de la API de GitHub.
// El token se guarda solo en este dispositivo (localStorage), nunca en el código ni en la página.

import { leerJson, guardar, borrar } from './almacen.js';

const CLAVE_CONFIG = 'entreno:config';
const CLAVE_CONFIG_ANTIGUA = 'hombro-plan:gh'; // versión anterior de la app

/** Aprovecha la configuración de la app anterior para no tener que pedir el token otra vez. */
function importarConfigAntigua() {
    const antigua = leerJson(CLAVE_CONFIG_ANTIGUA);
    if (!antigua?.owner || !antigua.repo || !antigua.token) return null;
    const nueva = {
        usuario: antigua.owner,
        repo: antigua.repo,
        rama: antigua.branch || '',
        token: antigua.token,
    };
    guardar(CLAVE_CONFIG, JSON.stringify(nueva));
    return nueva;
}

let config = leerJson(CLAVE_CONFIG) ?? importarConfigAntigua();

export function hayConfig() {
    return Boolean(config?.usuario && config.repo && config.token);
}

export function obtenerConfig() {
    return config;
}

export function guardarConfig(nueva) {
    config = nueva;
    guardar(CLAVE_CONFIG, JSON.stringify(nueva));
}

export function borrarConfig() {
    config = null;
    borrar(CLAVE_CONFIG);
}

// ------------------------------------------------------------------ peticiones

function urlRepo() {
    return `https://api.github.com/repos/${encodeURIComponent(config.usuario)}/${encodeURIComponent(config.repo)}`;
}

function urlFichero(ruta) {
    return `${urlRepo()}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}`;
}

function cabeceras() {
    return {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${config.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
    };
}

/** Convierte una respuesta de error de GitHub en un Error con un mensaje comprensible. */
export function errorDeRespuesta(respuesta, siNoExiste) {
    const mensajes = {
        401: 'Token no válido o caducado',
        403: 'Permiso denegado o límite de peticiones alcanzado',
        404: siNoExiste || 'No encontrado',
    };
    const error = new Error(mensajes[respuesta.status] || `GitHub respondió ${respuesta.status}`);
    error.estado = respuesta.status;
    return error;
}

/** Comprueba que el repositorio existe y que el token puede escribir en él. */
export async function comprobarRepo() {
    const respuesta = await fetch(urlRepo(), { headers: cabeceras(), cache: 'no-store' });
    if (!respuesta.ok) {
        throw errorDeRespuesta(
            respuesta,
            'Repositorio no encontrado, o el token no tiene acceso a él',
        );
    }
    const repo = await respuesta.json();
    if (repo.permissions && repo.permissions.push === false) {
        throw new Error('El token solo puede leer: necesita «Contents: Read and write»');
    }
}

function aBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let binario = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binario);
}

function deBase64(base64) {
    const binario = atob(base64.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

/** Lee un fichero del repositorio. Devuelve { sha, texto }, o null si no existe. */
export async function leerFichero(ruta) {
    const rama = config.rama ? `?ref=${encodeURIComponent(config.rama)}` : '';
    const url = urlFichero(ruta) + rama;
    const respuesta = await fetch(url, { headers: cabeceras(), cache: 'no-store' });
    if (respuesta.status === 404) return null;
    if (!respuesta.ok) throw errorDeRespuesta(respuesta);

    const info = await respuesta.json();
    if (Array.isArray(info)) throw new Error(`«${ruta}» es una carpeta, no un fichero`);
    if (info.encoding === 'base64') return { sha: info.sha, texto: deBase64(info.content) };

    // Los ficheros de más de 1 MB llegan sin contenido: se piden aparte, en bruto.
    const bruto = await fetch(url, {
        headers: { ...cabeceras(), Accept: 'application/vnd.github.raw+json' },
        cache: 'no-store',
    });
    if (!bruto.ok) throw errorDeRespuesta(bruto);
    return { sha: info.sha, texto: await bruto.text() };
}

/**
 * Escribe un fichero. Con `sha` lo actualiza; sin `sha` lo crea.
 * Devuelve la respuesta sin interpretar: el que llama decide qué hacer con 409/422 (conflicto).
 */
export function escribirFichero(ruta, texto, sha, mensaje) {
    const cuerpo = { message: mensaje, content: aBase64(texto) };
    if (sha) cuerpo.sha = sha;
    if (config.rama) cuerpo.branch = config.rama;
    return fetch(urlFichero(ruta), {
        method: 'PUT',
        headers: { ...cabeceras(), 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
    });
}
