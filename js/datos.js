// Los datos de la aplicación y su sincronización con el repositorio privado.
//
//   ejercicios.json      catálogo de ejercicios
//   sesiones.json        sesiones con bloques y ejercicios
//   registro-AAAA.json   planificación e histórico de cada año

import * as gh from './github.js';
import { Fichero } from './fichero.js';
import { claves, borrarTodo } from './almacen.js';
import { deTexto } from './fechas.js';
import { ahora } from './util.js';
import {
    construirCopia,
    contarSeries,
    crearEntrada,
    ejerciciosDe,
    recalcularEstado,
} from './registro.js';

const VERSION = 2;
const PREFIJO_REGISTRO = 'registro-';

/**
 * Avisos para la interfaz:
 *   'edicion'      se ha editado algo desde la pantalla (la pantalla ya está al día)
 *   'cambio'       los datos han cambiado por otro motivo (sincronización, sesión añadida): hay que redibujar
 *   'sincronizado' ha terminado una sincronización (con { error } en `detail`)
 */
export const eventos = new EventTarget();

// ------------------------------------------------------------------ formato de los ficheros

function comprobarVersion(datos) {
    if (!datos || typeof datos !== 'object') throw new Error('no es un objeto');
    if (datos.version > VERSION) throw new Error('creado con una versión más nueva');
}

function validarCatalogo(datos) {
    comprobarVersion(datos);
    const correcto = datos.ejercicios?.every((e) => e.id && e.nombre);
    if (!correcto) throw new Error('catálogo incorrecto');
}

function validarSesiones(datos) {
    comprobarVersion(datos);
    const correcto = datos.sesiones?.every(
        (s) =>
            s.id &&
            s.nombre &&
            s.bloques?.every((b) =>
                b.ejercicios?.every((x) => x.ejercicio && Number.isInteger(x.series)),
            ),
    );
    if (!correcto) throw new Error('sesiones incorrectas');
}

function validarRegistro(datos) {
    comprobarVersion(datos);
    const correcto = datos.entradas?.every((e) => e.id && e.fecha && e.sesion);
    if (!correcto) throw new Error('registro incorrecto');
}

/** Dos copias del registro: de cada entrada gana la modificada más recientemente. */
function fusionarRegistros(local, remoto) {
    const porId = new Map(remoto.entradas.map((e) => [e.id, e]));
    for (const entrada of local.entradas) {
        const otra = porId.get(entrada.id);
        if (!otra || entrada.mod >= otra.mod) porId.set(entrada.id, entrada);
    }
    return { ...local, entradas: ordenarEntradas([...porId.values()]) };
}

/**
 * Dos copias del catálogo o de las sesiones: de cada elemento gana el modificado más
 * recientemente. Lo eliminado se apunta en `eliminados` para que no reaparezca al fusionar.
 */
function fusionarColeccion(clave) {
    return (local, remoto) => {
        const eliminados = new Set([...(local.eliminados ?? []), ...(remoto.eliminados ?? [])]);
        const porId = new Map(remoto[clave].map((x) => [x.id, x]));
        for (const elemento of local[clave]) {
            const otro = porId.get(elemento.id);
            if (!otro || (elemento.mod ?? '') >= (otro.mod ?? '')) porId.set(elemento.id, elemento);
        }
        eliminados.forEach((id) => porId.delete(id));
        return { ...local, [clave]: [...porId.values()], eliminados: [...eliminados] };
    };
}

function ordenarEntradas(entradas) {
    return entradas.sort(
        (a, b) => a.fecha.localeCompare(b.fecha) || a.creada.localeCompare(b.creada),
    );
}

// ------------------------------------------------------------------ ficheros

export const catalogo = new Fichero({
    ruta: 'ejercicios.json',
    nombre: 'Catálogo',
    obligatorio: true,
    validar: validarCatalogo,
    fusionar: fusionarColeccion('ejercicios'),
});

export const sesiones = new Fichero({
    ruta: 'sesiones.json',
    nombre: 'Sesiones',
    obligatorio: true,
    validar: validarSesiones,
    fusionar: fusionarColeccion('sesiones'),
});

const registros = new Map(); // año -> Fichero

function nuevoRegistro(anio) {
    const registro = new Fichero({
        ruta: `${PREFIJO_REGISTRO}${anio}.json`,
        nombre: `Registro ${anio}`,
        validar: validarRegistro,
        fusionar: fusionarRegistros,
        vacio: () => ({ version: VERSION, anio, actualizado: null, entradas: [] }),
    });
    registro.cargarLocal();
    registros.set(anio, registro);
    return registro;
}

/** El registro de un año. La primera vez que se usa en la sesión, se sincroniza en segundo plano. */
export function registroDe(anio) {
    const registro = registros.get(anio) ?? nuevoRegistro(anio);
    if (!registro.activo) {
        registro.activo = true;
        if (gh.hayConfig()) queueMicrotask(sincronizar);
    }
    return registro;
}

/** Carga la copia local de todo lo que haya guardado en este dispositivo. */
export function cargarLocales() {
    catalogo.cargarLocal();
    sesiones.cargarLocal();
    for (const clave of claves(`entreno:fichero:${PREFIJO_REGISTRO}`)) {
        const anio = Number(clave.match(/registro-(\d{4})\.json$/)?.[1]);
        if (anio && !registros.has(anio)) nuevoRegistro(anio);
    }
}

/** Hay catálogo y sesiones cargados: se puede dibujar la app. */
export function hayBase() {
    return Boolean(catalogo.datos && sesiones.datos);
}

export function hayCambiosSinEnviar() {
    return [catalogo, sesiones, ...registros.values()].some((f) => f.sucio);
}

// ------------------------------------------------------------------ consultas

export function buscarEjercicio(id) {
    return catalogo.datos?.ejercicios.find((e) => e.id === id);
}

/** Instrucciones de un ejercicio del catálogo ("" si no tiene). Acepta el nombre antiguo `notas`. */
export function instruccionesDe(ejercicio) {
    return ejercicio?.instrucciones ?? ejercicio?.notas ?? '';
}

export function buscarSesion(id) {
    return sesiones.datos?.sesiones.find((s) => s.id === id);
}

/** Sesiones que se pueden elegir para un día (las archivadas quedan ocultas). */
export function sesionesElegibles() {
    return (sesiones.datos?.sesiones ?? []).filter((s) => !s.archivada);
}

/** Lo que contiene una entrada: su copia fija, o la sesión actual si aún no se ha abierto. */
export function contenidoDe(entrada) {
    if (entrada.copia) return entrada.copia;
    const sesion = buscarSesion(entrada.sesion);
    return sesion ? construirCopia(sesion, buscarEjercicio) : null;
}

/** Series hechas y totales de una entrada. */
export function progresoDe(entrada) {
    const contenido = contenidoDe(entrada);
    return contenido ? contarSeries(ejerciciosDe(contenido)) : { hechas: 0, total: 0 };
}

/** Entradas entre dos fechas (texto, ambas incluidas), ordenadas, sin las eliminadas. */
export function entradasEntre(desde, hasta) {
    const primerAnio = deTexto(desde).getFullYear();
    const ultimoAnio = deTexto(hasta).getFullYear();
    const encontradas = [];
    for (let anio = primerAnio; anio <= ultimoAnio; anio++) {
        for (const entrada of registroDe(anio).obtener().entradas) {
            const dentro = entrada.fecha >= desde && entrada.fecha <= hasta;
            if (dentro && !entrada.eliminada) encontradas.push(entrada);
        }
    }
    return ordenarEntradas(encontradas);
}

export function entradaPorId(id) {
    const anio = Number(id.slice(2, 6)); // "e-20261208-k3f9"
    if (!anio) return null;
    const entrada = registroDe(anio)
        .obtener()
        .entradas.find((e) => e.id === id);
    return entrada && !entrada.eliminada ? entrada : null;
}

// ------------------------------------------------------------------ cambios

let temporizador = null;

function registrarCambio(registro, cambiaLaPantalla = false) {
    registro.marcarCambio();
    eventos.dispatchEvent(new Event('edicion'));
    if (cambiaLaPantalla) eventos.dispatchEvent(new Event('cambio'));
    clearTimeout(temporizador);
    temporizador = setTimeout(sincronizar, 2500);
}

/**
 * Aplica un cambio al catálogo o a las sesiones: cambio(datos) lo modifica.
 * `estructural`: el cambio altera lo que se ve en pantalla (añadir, quitar, mover…) y hay que
 * redibujar; si es solo escribir en un campo, la pantalla ya está al día.
 */
export function modificarCatalogo(cambio, estructural = true) {
    cambio(catalogo.datos);
    registrarCambio(catalogo, estructural);
}

export function modificarSesiones(cambio, estructural = true) {
    cambio(sesiones.datos);
    registrarCambio(sesiones, estructural);
}

/** Entradas planificadas de una sesión que aún no se han abierto (solo en los años cargados). */
export function entradasSinAbrirDe(sesionId) {
    const encontradas = [];
    for (const registro of registros.values()) {
        for (const entrada of registro.obtener().entradas) {
            const sinAbrir = !entrada.copia && entrada.estado === 'planificada';
            if (entrada.sesion === sesionId && !entrada.eliminada && sinAbrir) {
                encontradas.push({ registro, entrada });
            }
        }
    }
    return encontradas;
}

/** Quita del día las entradas sin abrir de una sesión (al eliminarla). Devuelve cuántas. */
export function quitarEntradasSinAbrir(sesionId) {
    const afectadas = entradasSinAbrirDe(sesionId);
    for (const { entrada } of afectadas) {
        entrada.eliminada = true;
        entrada.mod = ahora();
    }
    for (const registro of new Set(afectadas.map((a) => a.registro))) {
        registrarCambio(registro, true);
    }
    return afectadas.length;
}

/** Añade una sesión a un día. Devuelve la entrada creada. */
export function agregarEntrada(fecha, sesionId) {
    const registro = registroDe(deTexto(fecha).getFullYear());
    const entrada = crearEntrada(fecha, sesionId);
    const entradas = registro.obtener().entradas;
    entradas.push(entrada);
    ordenarEntradas(entradas);
    registrarCambio(registro, true);
    return entrada;
}

/**
 * Abre una entrada para trabajar con ella: si todavía no tiene copia, la crea ahora
 * (a partir de este momento la sesión queda fija aunque se edite la plantilla).
 */
export function abrirEntrada(id) {
    const entrada = entradaPorId(id);
    if (!entrada) return null;
    if (!entrada.copia) {
        const sesion = buscarSesion(entrada.sesion);
        if (!sesion) return entrada; // la sesión ya no existe: nada que fijar
        entrada.copia = construirCopia(sesion, buscarEjercicio);
        entrada.mod = ahora();
        registrarCambio(registroDe(Number(id.slice(2, 6))));
    }
    return entrada;
}

/** Aplica un cambio a una entrada: cambio(entrada) modifica lo que haga falta. */
export function modificarEntrada(id, cambio) {
    const entrada = entradaPorId(id);
    if (!entrada) return;
    cambio(entrada);
    recalcularEstado(entrada);
    entrada.mod = ahora();
    registrarCambio(registroDe(Number(id.slice(2, 6))));
}

/** Quita una entrada del día. Queda marcada como eliminada para que la sincronización no la reviva. */
export function quitarEntrada(id) {
    modificarEntrada(id, (entrada) => {
        entrada.eliminada = true;
        entrada.copia = null;
        entrada.observaciones = '';
    });
}

// ------------------------------------------------------------------ sincronización

let cola = Promise.resolve();
let enEspera = null;

async function ejecutarSincronizacion() {
    if (!gh.hayConfig()) return { error: null };
    const activos = [...registros.values()].filter((r) => r.activo || r.sucio);
    try {
        for (const fichero of [catalogo, sesiones, ...activos]) await fichero.sincronizar();
        return { error: null };
    } catch (error) {
        return { error };
    } finally {
        eventos.dispatchEvent(new Event('cambio'));
    }
}

/** Sincroniza todo con GitHub. Nunca lanza errores: devuelve { error }. Las llamadas se encolan. */
export function sincronizar() {
    clearTimeout(temporizador);
    if (enEspera) return enEspera;
    enEspera = cola.then(() => {
        enEspera = null;
        return ejecutarSincronizacion();
    });
    cola = enEspera;
    return enEspera.then((resultado) => {
        eventos.dispatchEvent(new CustomEvent('sincronizado', { detail: resultado }));
        return resultado;
    });
}

/** Comprueba que el repositorio y los ficheros base son accesibles (al guardar los ajustes). */
export async function probarRepositorio(alAvanzar) {
    alAvanzar('Comprobando acceso al repositorio…');
    await gh.comprobarRepo();
    for (const fichero of [catalogo, sesiones]) {
        alAvanzar(`Leyendo ${fichero.ruta}…`);
        const remoto = await gh.leerFichero(fichero.ruta);
        if (!remoto) throw new Error(`No encuentro «${fichero.ruta}» en el repositorio de datos`);
        fichero.interpretar(remoto.texto);
    }
}

/** Borra de este dispositivo la configuración, el token y todas las copias locales. */
export function olvidarTodo() {
    clearTimeout(temporizador);
    registros.clear();
    gh.borrarConfig();
    borrarTodo();
    catalogo.datos = sesiones.datos = null;
    catalogo.sha = sesiones.sha = null;
}
