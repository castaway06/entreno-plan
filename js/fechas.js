// Utilidades de fechas.
// Las fechas del registro son texto "AAAA-MM-DD" en hora local.
// Las semanas son semanas ISO: empiezan en lunes y la semana 1 es la que contiene el 4 de enero.

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export const MESES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
];

const MS_POR_SEMANA = 7 * 24 * 3600 * 1000;

export function dosDigitos(n) {
    return String(n).padStart(2, '0');
}

/** Date -> "2026-12-08" */
export function aTexto(fecha) {
    return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

/** "2026-12-08" -> Date (a las 00:00, hora local) */
export function deTexto(texto) {
    const [anio, mes, dia] = texto.split('-').map(Number);
    return new Date(anio, mes - 1, dia);
}

/** Fecha de hoy como texto. */
export function hoy() {
    return aTexto(new Date());
}

export function sumarDias(fecha, dias) {
    const copia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    copia.setDate(copia.getDate() + dias);
    return copia;
}

/** Las siete fechas (texto) de la semana que empieza en `lunes` (un Date). */
export function diasDeSemana(lunes) {
    return Array.from({ length: 7 }, (_, i) => aTexto(sumarDias(lunes, i)));
}

/** 0 = lunes ... 6 = domingo */
export function diaSemana(fecha) {
    return (fecha.getDay() + 6) % 7;
}

/** Date -> "08/12" */
export function diaMes(fecha) {
    return `${dosDigitos(fecha.getDate())}/${dosDigitos(fecha.getMonth() + 1)}`;
}

/** El jueves de la semana de una fecha (decide a qué año ISO pertenece la semana). */
function juevesDeSemana(fecha) {
    return sumarDias(fecha, 3 - diaSemana(fecha));
}

/** Lunes de la semana ISO indicada. */
export function lunesDeSemana(anio, semana) {
    const cuatroEnero = new Date(anio, 0, 4);
    return sumarDias(cuatroEnero, -diaSemana(cuatroEnero) + (semana - 1) * 7);
}

/** Semana ISO a la que pertenece una fecha: { anio, semana } */
export function semanaIso(fecha) {
    const jueves = juevesDeSemana(fecha);
    const anio = jueves.getFullYear();
    const primerJueves = juevesDeSemana(new Date(anio, 0, 4));
    const semana = 1 + Math.round((jueves - primerJueves) / MS_POR_SEMANA);
    return { anio, semana };
}

/** Número de semanas ISO de un año (52 o 53). */
export function semanasDelAnio(anio) {
    return semanaIso(new Date(anio, 11, 28)).semana;
}

/** { anio: 2026, semana: 50 } -> "2026-W50" */
export function claveSemana(anio, semana) {
    return `${anio}-W${dosDigitos(semana)}`;
}

/** "2026-W50" -> { anio: 2026, semana: 50 }, o null si no es válida */
export function deClaveSemana(clave) {
    const m = /^(\d{4})-W(\d{1,2})$/.exec(clave);
    return m ? { anio: Number(m[1]), semana: Number(m[2]) } : null;
}
