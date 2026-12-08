(function () {
    var PLAN = [];
    var LS = 'hombro-plan:data';
    var DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
    var data = { version: 1, actualizado: null, semanas: {} };
    var year,
        weekNo,
        dayIdx = 0,
        saveT = null,
        queue = Promise.resolve(),
        dirty = false,
        rev = 0;
    var $ = function (i) {
        return document.getElementById(i);
    };
    function pad(n) {
        return n < 10 ? '0' + n : '' + n;
    }
    function dm(d) {
        return pad(d.getDate()) + '/' + pad(d.getMonth() + 1);
    }
    function isoOf(d) {
        var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);
        var y = t.getFullYear();
        var j = new Date(y, 0, 4);
        j.setDate(j.getDate() - ((j.getDay() + 6) % 7) + 3);
        return [y, 1 + Math.round((t - j) / (7 * 864e5))];
    }
    function weeksIn(y) {
        return isoOf(new Date(y, 11, 28))[1];
    }
    function startOf(y, w) {
        var j = new Date(y, 0, 4);
        j.setDate(j.getDate() - ((j.getDay() + 6) % 7) + (w - 1) * 7);
        return j;
    }
    function addD(d, n) {
        var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        x.setDate(x.getDate() + n);
        return x;
    }
    function ymd(d) {
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }
    function wkey(y, w) {
        return y + '-W' + pad(w);
    }
    function totalSeries(s) {
        var n = 0;
        s.blocks.forEach(function (b) {
            b.ex.forEach(function (e) {
                n += e.s;
            });
        });
        return n;
    }
    function sessionId(i) {
        return PLAN[i].id;
    }
    function getEx(k, sid, n) {
        var w = data.semanas[k];
        if (!w || !w.sesiones[sid]) return null;
        return w.sesiones[sid].ejercicios[n] || null;
    }
    function ensure(y, w, sid, si) {
        var k = wkey(y, w);
        var W = data.semanas[k];
        if (!W) W = data.semanas[k] = { inicio: ymd(startOf(y, w)), sesiones: {} };
        var S = W.sesiones[sid];
        if (!S) {
            S = W.sesiones[sid] = {
                nombre: PLAN[si].name,
                completada: false,
                ejercicios: {},
                observaciones: '',
            };
        }
        var n = 0;
        PLAN[si].blocks.forEach(function (b) {
            b.ex.forEach(function (e) {
                n++;
                var E = S.ejercicios[n];
                if (!E) E = S.ejercicios[n] = { nombre: e.n, series: [], carga: '' };
                while (E.series.length < e.s) E.series.push(false);
            });
        });
        return S;
    }
    function sessDone(y, w, si) {
        var S = (data.semanas[wkey(y, w)] || { sesiones: {} }).sesiones[sessionId(si)];
        var tot = totalSeries(PLAN[si]),
            d = 0;
        if (S) {
            var n = 0;
            PLAN[si].blocks.forEach(function (b) {
                b.ex.forEach(function (e) {
                    n++;
                    var E = S.ejercicios[n];
                    if (E) for (var i = 0; i < e.s; i++) if (E.series[i]) d++;
                });
            });
        }
        return [d, tot];
    }
    function weekProg(y, w) {
        var d = 0,
            t = 0;
        for (var i = 0; i < PLAN.length; i++) {
            var r = sessDone(y, w, i);
            d += r[0];
            t += r[1];
        }
        return [d, t];
    }
    function stamp() {
        data.actualizado = new Date().toISOString();
        for (var k in data.semanas) {
            var ss = data.semanas[k].sesiones;
            for (var sid in ss) {
                var si = PLAN.findIndex(function (p) {
                    return p.id === sid;
                });
                if (si < 0) continue;
                var p = k.split('-W');
                var r = sessDone(+p[0], +p[1], si);
                ss[sid].completada = r[0] === r[1];
                ss[sid].series_hechas = r[0] + '/' + r[1];
            }
        }
    }
    function merge(a, b) {
        // b into a: checks OR, text prefers existing
        for (var k in b.semanas) {
            var bw = b.semanas[k];
            var aw = (a.semanas[k] = a.semanas[k] || { inicio: bw.inicio, sesiones: {} });
            for (var sid in bw.sesiones) {
                var bs = bw.sesiones[sid];
                var as = (aw.sesiones[sid] = aw.sesiones[sid] || {
                    nombre: bs.nombre,
                    completada: false,
                    ejercicios: {},
                    observaciones: '',
                });
                if (!as.observaciones) as.observaciones = bs.observaciones || '';
                for (var n in bs.ejercicios) {
                    var be = bs.ejercicios[n];
                    var ae = (as.ejercicios[n] = as.ejercicios[n] || {
                        nombre: be.nombre,
                        series: [],
                        carga: '',
                    });
                    if (!ae.carga) ae.carga = be.carga || '';
                    be.series.forEach(function (v, i) {
                        ae.series[i] = !!(ae.series[i] || v);
                    });
                }
            }
        }
        return a;
    }
    function normalize(o) {
        if (!o || typeof o !== 'object' || !o.semanas) throw new Error('formato');
        return o;
    }
    // ---------- datos: plan y progreso en un repositorio privado de GitHub ----------
    var CFG = 'hombro-plan:gh',
        DIRTYK = 'hombro-plan:dirty',
        PK = 'hombro-plan:plan';
    var gh = null;
    try {
        gh = JSON.parse(localStorage.getItem(CFG) || 'null');
    } catch (e) {}
    function ghOk() {
        return !!(gh && gh.owner && gh.repo && gh.path && gh.token);
    }
    function hasWeeks(o) {
        return o && o.semanas && Object.keys(o.semanas).length > 0;
    }
    function setDirty(v) {
        dirty = v;
        try {
            if (v) localStorage.setItem(DIRTYK, '1');
            else localStorage.removeItem(DIRTYK);
        } catch (e) {}
    }
    function localSave() {
        try {
            localStorage.setItem(LS, JSON.stringify(data));
        } catch (e) {}
    }
    function setStatus(cls, msg, btns) {
        var h = '<div class="st ' + cls + '"><span>' + msg + '</span>';
        (btns || []).forEach(function (b) {
            h +=
                '<button class="btn ' +
                (b.pri ? 'pri' : '') +
                '" data-a="' +
                b.a +
                '">' +
                b.t +
                '</button>';
        });
        $('estado').innerHTML = h + '</div>';
    }
    function b64enc(s) {
        var b = new TextEncoder().encode(s),
            r = '';
        for (var i = 0; i < b.length; i += 0x8000)
            r += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        return btoa(r);
    }
    function b64dec(s) {
        var r = atob(s.replace(/\s/g, '')),
            b = new Uint8Array(r.length);
        for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i);
        return new TextDecoder().decode(b);
    }
    function repoUrl() {
        return (
            'https://api.github.com/repos/' +
            encodeURIComponent(gh.owner) +
            '/' +
            encodeURIComponent(gh.repo)
        );
    }
    function fileUrl(p) {
        return repoUrl() + '/contents/' + p.split('/').map(encodeURIComponent).join('/');
    }
    function hdr() {
        return {
            Accept: 'application/vnd.github+json',
            Authorization: 'Bearer ' + gh.token,
            'X-GitHub-Api-Version': '2022-11-28',
        };
    }
    function ghErr(r, what) {
        var e = new Error(
            r.status === 401
                ? 'Token no válido o caducado'
                : r.status === 403
                  ? 'Permiso denegado o límite de peticiones alcanzado'
                  : r.status === 404
                    ? what || 'No encontrado'
                    : 'GitHub respondió ' + r.status,
        );
        e.status = r.status;
        return e;
    }
    async function ghRepoCheck() {
        var r = await fetch(repoUrl(), { headers: hdr(), cache: 'no-store' });
        if (!r.ok) throw ghErr(r, 'Repositorio no encontrado, o el token no tiene acceso a él');
        var j = await r.json();
        if (j.permissions && j.permissions.push === false)
            throw new Error('El token solo puede leer: necesita «Contents: Read and write»');
        return j;
    }
    async function ghFile(path) {
        var r = await fetch(
            fileUrl(path) + (gh.branch ? '?ref=' + encodeURIComponent(gh.branch) : ''),
            { headers: hdr(), cache: 'no-store' },
        );
        if (r.status === 404) return null;
        if (!r.ok) throw ghErr(r);
        var j = await r.json();
        if (Array.isArray(j) || j.encoding !== 'base64')
            throw new Error('«' + path + '» no es un archivo legible');
        return { sha: j.sha, text: b64dec(j.content) };
    }
    async function ghGet() {
        var f = await ghFile(gh.path);
        if (!f) {
            await ghRepoCheck();
            return { sha: null, obj: null };
        }
        var o;
        try {
            o = normalize(JSON.parse(f.text));
        } catch (e) {
            throw new Error('«' + gh.path + '» no tiene el formato de este plan; no se ha tocado');
        }
        return { sha: f.sha, obj: o };
    }
    function parsePlan(t) {
        var o = JSON.parse(t);
        var p = o && o.sesiones;
        if (
            !Array.isArray(p) ||
            !p.length ||
            !p.every(function (s) {
                return (
                    s &&
                    s.id &&
                    s.name &&
                    Array.isArray(s.blocks) &&
                    s.blocks.every(function (b) {
                        return (
                            Array.isArray(b.ex) &&
                            b.ex.every(function (e) {
                                return e && e.n && typeof e.s === 'number';
                            })
                        );
                    })
                );
            })
        )
            throw new Error('formato');
        return p;
    }
    function setPlan(p) {
        PLAN = p;
        if (dayIdx >= PLAN.length) dayIdx = 0;
    }
    async function loadPlan() {
        var pp = gh.plan || 'plan.json';
        var f = await ghFile(pp);
        if (!f) {
            await ghRepoCheck();
            throw new Error(
                'No encuentro «' + pp + '» en el repositorio. Súbelo con Add file → Upload files',
            );
        }
        var p;
        try {
            p = parsePlan(f.text);
        } catch (e) {
            throw new Error('«' + pp + '» no tiene el formato esperado');
        }
        if (JSON.stringify(p) === JSON.stringify(PLAN)) return false;
        setPlan(p);
        try {
            localStorage.setItem(PK, f.text);
        } catch (e) {}
        return true;
    }
    async function ghPut(sha) {
        var body = {
            message: 'Progreso hombro ' + data.actualizado,
            content: b64enc(JSON.stringify(data, null, 2)),
        };
        if (sha) body.sha = sha;
        if (gh.branch) body.branch = gh.branch;
        var h = hdr();
        h['Content-Type'] = 'application/json';
        return fetch(fileUrl(gh.path), { method: 'PUT', headers: h, body: JSON.stringify(body) });
    }
    function hora() {
        var d = new Date();
        return pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function statusOk() {
        setStatus(
            'ok',
            'Sincronizado con GitHub ✓ ' +
                hora() +
                ' · <b>' +
                esc(gh.owner + '/' + gh.repo) +
                '</b>',
            [
                { a: 'sync', t: 'Sincronizar' },
                { a: 'ajustes', t: 'Ajustes' },
                { a: 'bajar', t: 'Descargar JSON' },
                { a: 'cargar', t: 'Importar JSON' },
            ],
        );
    }
    function statusLocal() {
        setStatus(
            '',
            'Configura tu repositorio de datos para cargar el plan y guardar el progreso.',
            [{ a: 'ajustes', t: 'Configurar', pri: 1 }],
        );
    }
    function redraw() {
        var f = document.activeElement;
        if (f && f.type !== 'checkbox' && /^(INPUT|TEXTAREA)$/.test(f.tagName)) refresh();
        else render();
    }
    var lastSha = null;
    async function sync() {
        if (!ghOk()) {
            statusLocal();
            return;
        }
        try {
            await loadPlan();
            for (var i = 0; i < 4; i++) {
                var r0 = rev;
                var cur = await ghGet();
                var local = dirty || rev !== r0;
                if (cur.obj) {
                    if (!local) {
                        if (!data.actualizado || (cur.obj.actualizado || '') >= data.actualizado)
                            data = cur.obj;
                    } else if (cur.sha !== lastSha) merge(data, cur.obj);
                }
                if (cur.obj && !local) {
                    lastSha = cur.sha;
                    localSave();
                    redraw();
                    statusOk();
                    return;
                }
                stamp();
                var r1 = rev;
                var res = await ghPut(cur.sha);
                if (res.status === 409 || res.status === 422) continue;
                if (!res.ok)
                    throw ghErr(
                        res,
                        'No se pudo escribir: comprueba que el repositorio y la ruta existen y que el token tiene «Contents: Read and write»',
                    );
                try {
                    lastSha = (await res.json()).content.sha;
                } catch (e) {
                    lastSha = null;
                }
                setDirty(rev !== r1);
                localSave();
                redraw();
                statusOk();
                return;
            }
            throw new Error('Conflicto repetido al guardar; reintenta');
        } catch (e) {
            var off = e instanceof TypeError;
            if (PLAN.length) redraw();
            setStatus(
                'err',
                off
                    ? 'Sin conexión con GitHub. Los cambios están guardados en este dispositivo y se enviarán al reintentar.'
                    : 'No se pudo sincronizar: ' +
                          esc(e.message || e) +
                          '. Los cambios siguen guardados en este dispositivo.',
                [
                    { a: 'sync', t: 'Reintentar', pri: 1 },
                    { a: 'ajustes', t: 'Ajustes' },
                ].concat(PLAN.length ? [{ a: 'bajar', t: 'Descargar JSON' }] : []),
            );
        }
    }
    function scheduleSave() {
        rev++;
        setDirty(true);
        stamp();
        localSave();
        if (!ghOk()) return;
        clearTimeout(saveT);
        saveT = setTimeout(function () {
            queue = queue.then(sync);
        }, 1500);
    }
    function syncNow() {
        clearTimeout(saveT);
        queue = queue.then(sync);
        return queue;
    }
    function download() {
        stamp();
        var b = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'progreso_hombro.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
    }
    function importJson() {
        var i = document.createElement('input');
        i.type = 'file';
        i.accept = '.json,application/json';
        i.onchange = function () {
            var f = i.files[0];
            if (!f) return;
            f.text().then(function (t) {
                try {
                    var o = normalize(JSON.parse(t));
                    merge(data, o);
                    scheduleSave();
                    render();
                } catch (e) {
                    setStatus('err', 'Ese archivo no es un JSON válido de este plan.');
                }
            });
        };
        i.click();
    }
    // ---- configuración del repositorio ----
    function cfgMsg(m, err) {
        var e = $('c_m');
        e.textContent = m || '';
        e.className = 'msg' + (err ? ' err' : '');
    }
    function openCfg() {
        var g = gh || {};
        $('c_o').value = g.owner || '';
        $('c_r').value = g.repo || '';
        $('c_q').value = g.plan || 'plan.json';
        $('c_p').value = g.path || 'progreso_hombro.json';
        $('c_b').value = g.branch || '';
        $('c_t').value = '';
        $('c_t').placeholder = g.token
            ? '(guardado; déjalo vacío para conservarlo)'
            : 'github_pat_…';
        $('c_off').hidden = !gh;
        cfgMsg('');
        $('cfg').hidden = false;
    }
    function closeCfg() {
        $('cfg').hidden = true;
    }
    async function saveCfg() {
        var n = {
            owner: $('c_o').value.trim(),
            repo: $('c_r').value.trim(),
            plan: $('c_q').value.trim().replace(/^\/+/, ''),
            path: $('c_p').value.trim().replace(/^\/+/, ''),
            branch: $('c_b').value.trim(),
            token: $('c_t').value.trim() || (gh && gh.token) || '',
        };
        if (!n.owner || !n.repo || !n.plan || !n.path || !n.token) {
            cfgMsg('Rellena usuario, repositorio, archivos y token.', 1);
            return;
        }
        var old = gh;
        gh = n;
        cfgMsg('Comprobando acceso al repositorio…');
        try {
            await ghRepoCheck();
            cfgMsg('Leyendo el plan…');
            await loadPlan();
            cfgMsg('Leyendo el progreso…');
            await ghGet();
            try {
                localStorage.setItem(CFG, JSON.stringify(n));
            } catch (e) {}
            lastSha = null;
            if (hasWeeks(data)) setDirty(true);
            closeCfg();
            await syncNow();
        } catch (e) {
            gh = old;
            cfgMsg((e instanceof TypeError ? 'Sin conexión: ' : '') + (e.message || e), 1);
        }
    }
    $('c_ok').addEventListener('click', saveCfg);
    $('c_no').addEventListener('click', closeCfg);
    $('c_off').addEventListener('click', function () {
        if (
            dirty &&
            !confirm(
                'Hay cambios sin enviar a GitHub que se perderán en este dispositivo. ¿Desconectar igualmente?',
            )
        )
            return;
        gh = null;
        PLAN = [];
        data = { version: 1, actualizado: null, semanas: {} };
        lastSha = null;
        clearTimeout(saveT);
        try {
            localStorage.removeItem(CFG);
            localStorage.removeItem(PK);
            localStorage.removeItem(LS);
            localStorage.removeItem(DIRTYK);
        } catch (e) {}
        dirty = false;
        closeCfg();
        render();
        closeVid();
        statusLocal();
    });
    $('cfg').addEventListener('click', function (e) {
        if (e.target === $('cfg')) closeCfg();
    });
    $('estado').addEventListener('click', function (e) {
        var a = e.target.getAttribute && e.target.getAttribute('data-a');
        if (!a) return;
        if (a === 'bajar') download();
        else if (a === 'cargar') importJson();
        else if (a === 'ajustes') openCfg();
        else if (a === 'sync') syncNow();
    });
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden && ghOk()) syncNow();
    });
    window.addEventListener('online', function () {
        if (ghOk() && dirty) syncNow();
    });

    // ---------- interfaz ----------
    function renderSel() {
        var n = weeksIn(year);
        var o = '';
        for (var w = 1; w <= n; w++) {
            var s = startOf(year, w);
            var p = weekProg(year, w);
            var pc = p[1] ? Math.round((100 * p[0]) / p[1]) : 0;
            o +=
                '<option value="' +
                w +
                '"' +
                (w === weekNo ? ' selected' : '') +
                '>' +
                (pc === 100 ? '✓ ' : '') +
                'S' +
                w +
                ' · ' +
                dm(s) +
                '–' +
                dm(addD(s, 6)) +
                ' · ' +
                pc +
                '%</option>';
        }
        $('ws').innerHTML = o;
        $('yl').textContent = year;
    }
    function renderTabs() {
        var s = startOf(year, weekNo);
        var h = '';
        PLAN.forEach(function (p, i) {
            var r = sessDone(year, weekNo, i);
            var done = r[0] === r[1];
            h +=
                '<button class="tab' +
                (i === dayIdx ? ' on' : '') +
                (done ? ' done' : '') +
                '" data-i="' +
                i +
                '"><b>' +
                DIAS[i] +
                ' ' +
                dm(addD(s, i)) +
                '</b><span>' +
                p.name.replace('Sesión ', '') +
                '</span><em>' +
                (done ? '✓ hecha' : r[0] + '/' + r[1]) +
                '</em></button>';
        });
        $('tabs').innerHTML = h;
    }
    function renderProg() {
        var p = weekProg(year, weekNo);
        var pc = p[1] ? Math.round((100 * p[0]) / p[1]) : 0;
        $('wb').style.width = pc + '%';
        var c = 0;
        PLAN.forEach(function (x, i) {
            var r = sessDone(year, weekNo, i);
            if (r[0] === r[1]) c++;
        });
        $('wt').textContent =
            c + ' de ' + PLAN.length + ' sesiones completadas · ' + pc + '% de las series';
    }
    function esc(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function renderSession() {
        if (!PLAN.length) {
            $('main').innerHTML =
                '<p class="sub">Aún no hay plan cargado.</p><p>Configura tu repositorio de datos para descargarlo.</p>';
            return;
        }
        var si = dayIdx,
            s = PLAN[si];
        var d = addD(startOf(year, weekNo), si);
        var h =
            '<h2>' +
            s.day +
            ' ' +
            dm(d) +
            ' · ' +
            esc(s.name) +
            '</h2><p class="sub">' +
            esc(s.title) +
            '</p><p>Objetivo: ' +
            esc(s.obj) +
            '</p>' +
            (s.dur ? '<p>Duración: ' + esc(s.dur) + '</p>' : '');
        var n = 0;
        s.blocks.forEach(function (b) {
            if (b.t) h += '<h3>' + esc(b.t) + ' <small>' + esc(b.min) + '</small></h3>';
            b.ex.forEach(function (e) {
                n++;
                var E = getEx(wkey(year, weekNo), s.id, n) || { series: [], carga: '' };
                var all = true;
                var bx = '';
                for (var k = 0; k < e.s; k++) {
                    var c = !!E.series[k];
                    if (!c) all = false;
                    bx +=
                        '<label class="cb"><input type="checkbox" data-n="' +
                        n +
                        '" data-k="' +
                        k +
                        '"' +
                        (c ? ' checked' : '') +
                        '><span></span></label>';
                }
                h +=
                    '<article class="ex' +
                    (all ? ' done' : '') +
                    '" id="ex' +
                    n +
                    '"><div class="top"><span class="num">' +
                    n +
                    '</span><h4>' +
                    esc(e.n) +
                    '</h4></div><div class="meta"><span>' +
                    e.s +
                    ' × ' +
                    esc(e.r) +
                    '</span><span>Descanso ' +
                    esc(e.rest) +
                    '</span></div>' +
                    (e.note ? '<p class="note">' + esc(e.note) + '</p>' : '') +
                    '<div class="row"><div class="boxes">' +
                    bx +
                    '</div><a class="vid" href="' +
                    esc(e.l) +
                    '" target="_blank" rel="noopener">▶ Ver vídeo</a></div><input class="load" type="text" placeholder="Carga / goma" data-c="' +
                    n +
                    '" value="' +
                    esc(E.carga || '') +
                    '"></article>';
            });
        });
        var S = (data.semanas[wkey(year, weekNo)] || { sesiones: {} }).sesiones[s.id] || {
            observaciones: '',
        };
        h +=
            '<h3>Molestias / observaciones</h3><textarea id="obs" rows="3" placeholder="Anota molestias u observaciones para comentarlas con el fisio">' +
            esc(S.observaciones || '') +
            '</textarea>';
        $('main').innerHTML = h;
    }
    function refresh() {
        renderSel();
        renderTabs();
        renderProg();
    }
    function render() {
        renderSel();
        renderTabs();
        renderProg();
        renderSession();
    }
    $('main').addEventListener('change', function (e) {
        var t = e.target;
        if (t.type !== 'checkbox') return;
        var si = dayIdx,
            s = PLAN[si];
        var S = ensure(year, weekNo, s.id, si);
        var n = +t.getAttribute('data-n'),
            k = +t.getAttribute('data-k');
        S.ejercicios[n].series[k] = t.checked;
        var all = S.ejercicios[n].series.every(Boolean);
        var a = $('ex' + n);
        if (a) a.classList.toggle('done', all);
        scheduleSave();
        refresh();
    });
    $('main').addEventListener('input', function (e) {
        var t = e.target;
        var si = dayIdx,
            s = PLAN[si];
        if (t.id === 'obs') {
            ensure(year, weekNo, s.id, si).observaciones = t.value;
            scheduleSave();
        } else if (t.getAttribute('data-c')) {
            ensure(year, weekNo, s.id, si).ejercicios[+t.getAttribute('data-c')].carga = t.value;
            scheduleSave();
        }
    });
    $('tabs').addEventListener('click', function (e) {
        var b = e.target.closest('.tab');
        if (!b) return;
        dayIdx = +b.getAttribute('data-i');
        renderTabs();
        renderSession();
        window.scrollTo(0, 0);
    });
    function go(y, w) {
        year = y;
        weekNo = w;
        render();
    }
    $('ws').addEventListener('change', function () {
        go(year, +$('ws').value);
    });
    $('wp').addEventListener('click', function () {
        if (weekNo > 1) go(year, weekNo - 1);
        else go(year - 1, weeksIn(year - 1));
    });
    $('wn').addEventListener('click', function () {
        if (weekNo < weeksIn(year)) go(year, weekNo + 1);
        else go(year + 1, 1);
    });
    $('yp').addEventListener('click', function () {
        go(year - 1, Math.min(weekNo, weeksIn(year - 1)));
    });
    $('yn').addEventListener('click', function () {
        go(year + 1, Math.min(weekNo, weeksIn(year + 1)));
    });
    $('hoy').addEventListener('click', function () {
        var t = new Date();
        var r = isoOf(t);
        dayIdx = Math.min((t.getDay() + 6) % 7, 4);
        go(r[0], r[1]);
    });
    // ---------- vídeo embebido ----------
    function ytId(u) {
        var m =
            u.match(/[?&]v=([\w-]{11})/) ||
            u.match(/shorts\/([\w-]{11})/) ||
            u.match(/youtu\.be\/([\w-]{11})/) ||
            u.match(/embed\/([\w-]{11})/);
        return m ? m[1] : null;
    }
    function ytStart(u) {
        var m = u.match(/[?&]t=(\d+)/);
        return m ? m[1] : null;
    }
    function closeVid() {
        $('pf').src = 'about:blank';
        $('pl').hidden = true;
        document.body.classList.remove('pl-open');
        var p = document.querySelector('.ex.playing');
        if (p) p.classList.remove('playing');
    }
    function openVid(a) {
        var u = a.href,
            id = ytId(u);
        if (!id) return false;
        var ex = a.closest('.ex');
        var p = document.querySelector('.ex.playing');
        if (p) p.classList.remove('playing');
        if (ex) ex.classList.add('playing');
        var st = ytStart(u);
        var og =
            location.protocol === 'http:' || location.protocol === 'https:'
                ? '&origin=' + encodeURIComponent(location.origin)
                : '';
        $('pf').src =
            'https://www.youtube-nocookie.com/embed/' +
            id +
            '?autoplay=1&rel=0&playsinline=1' +
            og +
            (st ? '&start=' + st : '');
        $('pt').textContent = ex ? ex.querySelector('h4').textContent : 'Vídeo';
        $('po').href = u;
        $('po2').href = u;
        $('pw').textContent =
            location.protocol === 'file:'
                ? 'Abierto como archivo local: YouTube suele bloquear la incrustación sin una dirección web (error 153).'
                : '';
        $('pl').hidden = false;
        document.body.classList.add('pl-open');
        return true;
    }
    $('main').addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a.vid');
        if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (openVid(a)) e.preventDefault();
    });
    $('pc').addEventListener('click', closeVid);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !$('pl').hidden) closeVid();
    });
    // ---------- arranque ----------
    var loc = null;
    try {
        var ls = localStorage.getItem(LS);
        if (ls) loc = normalize(JSON.parse(ls));
    } catch (e) {}
    if (loc) data = loc;
    try {
        if (localStorage.getItem(DIRTYK)) dirty = true;
    } catch (e) {}
    try {
        var pc = localStorage.getItem(PK);
        if (pc) PLAN = parsePlan(pc);
    } catch (e) {
        PLAN = [];
    }
    var t = new Date(),
        r = isoOf(t);
    year = r[0];
    weekNo = r[1];
    dayIdx = Math.min((t.getDay() + 6) % 7, 4);
    if (dayIdx >= PLAN.length) dayIdx = 0;
    render();
    if (ghOk()) syncNow();
    else {
        statusLocal();
        openCfg();
    }
})();
