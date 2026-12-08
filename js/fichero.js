// Un fichero JSON del repositorio de datos, con su copia local en este dispositivo.
//
// - Los cambios se guardan primero en el dispositivo y se envían a GitHub después.
// - Al sincronizar: si no hay cambios locales se adopta lo que haya en GitHub; si los hay se
//   fusionan con lo nuevo de GitHub (solo si alguien más lo ha cambiado) y se envían.
// - Un fichero ilegible nunca se sobrescribe.

import * as gh from './github.js';
import { leerJson, guardar, borrar } from './almacen.js';
import { aJson } from './json.js';
import { ahora } from './util.js';

const MAX_INTENTOS = 4;

export class Fichero {
    /**
     * @param {object} opciones
     * @param {string} opciones.ruta        ruta en el repositorio, p. ej. "sesiones.json"
     * @param {function} opciones.validar   lanza un error si el contenido no tiene el formato esperado
     * @param {function} [opciones.fusionar]  (local, remoto) => datos fusionados; solo si se escribe
     * @param {function} [opciones.vacio]   crea el contenido inicial si el fichero aún no existe
     * @param {boolean} [opciones.obligatorio]  si es true, que falte en GitHub es un error
     * @param {string} [opciones.nombre]    nombre para el mensaje del commit
     */
    constructor({ ruta, validar, fusionar = null, vacio = null, obligatorio = false, nombre }) {
        this.ruta = ruta;
        this.validar = validar;
        this.fusionar = fusionar;
        this.vacio = vacio;
        this.obligatorio = obligatorio;
        this.nombre = nombre || ruta;
        this.clave = `entreno:fichero:${ruta}`;

        this.datos = null; // contenido (objeto), o null si aún no se ha cargado
        this.sha = null; // última versión conocida en GitHub
        this.sucio = false; // hay cambios locales sin enviar
        this.cambios = 0; // contador para detectar cambios hechos mientras se envía
        this.activo = false; // se ha usado en esta sesión (se sincroniza)
    }

    /** Carga la copia guardada en este dispositivo, si existe y es válida. */
    cargarLocal() {
        const guardado = leerJson(this.clave);
        if (!guardado?.datos) return;
        try {
            this.validar(guardado.datos);
        } catch {
            return;
        }
        this.datos = guardado.datos;
        this.sha = guardado.sha || null;
        this.sucio = Boolean(guardado.sucio);
    }

    guardarLocal() {
        guardar(
            this.clave,
            JSON.stringify({ datos: this.datos, sha: this.sha, sucio: this.sucio }),
        );
    }

    borrarLocal() {
        borrar(this.clave);
        this.datos = null;
        this.sha = null;
        this.sucio = false;
    }

    /** Contenido actual; si aún no hay, crea el inicial (vacío) sin marcarlo como cambio. */
    obtener() {
        if (!this.datos && this.vacio) this.datos = this.vacio();
        return this.datos;
    }

    /** Hay que llamarlo después de modificar `datos`. */
    marcarCambio() {
        this.cambios++;
        this.sucio = true;
        this.guardarLocal();
    }

    interpretar(texto) {
        try {
            const datos = JSON.parse(texto);
            this.validar(datos);
            return datos;
        } catch {
            throw new Error(`«${this.ruta}» no tiene el formato esperado; no se ha tocado`);
        }
    }

    async faltaEnElRepositorio() {
        await gh.comprobarRepo(); // si el problema es el repositorio o el token, se explica mejor
        return new Error(`No encuentro «${this.ruta}» en el repositorio de datos`);
    }

    /** Pone al día este fichero con GitHub (descarga y, si hay cambios locales, envía). */
    async sincronizar() {
        for (let intento = 0; intento < MAX_INTENTOS; intento++) {
            const remoto = await gh.leerFichero(this.ruta);
            const datosRemotos = remoto ? this.interpretar(remoto.texto) : null;

            if (!remoto && !this.datos && this.obligatorio) throw await this.faltaEnElRepositorio();

            if (!this.sucio) {
                if (remoto) {
                    this.datos = datosRemotos;
                    this.sha = remoto.sha;
                    this.guardarLocal();
                }
                return;
            }

            if (remoto && remoto.sha !== this.sha) {
                this.datos = this.fusionar(this.datos, datosRemotos);
            }
            this.datos.actualizado = ahora();

            const cambiosAlEnviar = this.cambios;
            const respuesta = await gh.escribirFichero(
                this.ruta,
                aJson(this.datos) + '\n',
                remoto ? remoto.sha : null,
                `${this.nombre} ${this.datos.actualizado}`,
            );
            if (respuesta.status === 409 || respuesta.status === 422) continue; // alguien escribió antes: reintentar
            if (!respuesta.ok) {
                throw gh.errorDeRespuesta(
                    respuesta,
                    'No se pudo escribir: comprueba que el repositorio existe y que el token tiene «Contents: Read and write»',
                );
            }

            this.sha = (await respuesta.json()).content.sha;
            this.sucio = this.cambios !== cambiosAlEnviar; // si hubo cambios durante el envío, quedan pendientes
            this.guardarLocal();
            return;
        }
        throw new Error('Conflicto repetido al guardar; reintenta');
    }
}
