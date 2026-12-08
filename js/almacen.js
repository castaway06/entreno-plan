// Guardado en este dispositivo (localStorage).
// Todas las claves empiezan por "entreno:". Si el navegador no deja guardar, la app sigue
// funcionando sin copia local en vez de fallar.

const PREFIJO = 'entreno:';

export function leer(clave) {
    try {
        return localStorage.getItem(clave);
    } catch {
        return null;
    }
}

export function guardar(clave, texto) {
    try {
        localStorage.setItem(clave, texto);
        return true;
    } catch {
        return false;
    }
}

export function borrar(clave) {
    try {
        localStorage.removeItem(clave);
    } catch {
        // sin acceso al almacenamiento: no hay nada que borrar
    }
}

/** Lee un valor JSON; devuelve null si no existe o está dañado. */
export function leerJson(clave) {
    try {
        return JSON.parse(leer(clave));
    } catch {
        return null;
    }
}

/** Todas las claves de esta aplicación que empiezan por un prefijo (p. ej. "entreno:fichero:"). */
export function claves(prefijo) {
    const encontradas = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const clave = localStorage.key(i);
            if (clave.startsWith(prefijo)) encontradas.push(clave);
        }
    } catch {
        // sin acceso al almacenamiento
    }
    return encontradas;
}

/** Borra todo lo que esta aplicación guarda en el dispositivo (configuración incluida). */
export function borrarTodo() {
    claves(PREFIJO).forEach(borrar);
}
