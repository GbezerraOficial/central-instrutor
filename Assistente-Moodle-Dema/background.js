importScripts('shared-config.js', 'faltas-parser.js');

(function () {
    'use strict';

    const cfg = self.DEMA_CONFIG;
    const fp = self.DEMA_FALTAS_PARSER;
    const CHAVE_CACHE = 'dema_cloud_cache';
    const CHAVE_CIDADES_CACHE = 'dema_cidades_uf_v1';
    const CHAVE_FERIADOS_CACHE = 'dema_feriados_cache_v1';
    const CHAVE_CONTEXTO_MOODLE = 'dema_faltas_contexto_moodle';
    const TTL_AUTO_MS = 3 * 60 * 1000;
    const TTL_CIDADES_MS = 7 * 24 * 60 * 60 * 1000;
    const TTL_FERIADOS_MS = 24 * 60 * 60 * 1000;
    const COOLDOWN_MANUAL_MS = 8 * 1000;
    let promessaSyncEmCurso = null;
    const promessasCidades = new Map();
    const promessasFeriados = new Map();
    let filaFeriados = Promise.resolve();

    async function lerCache() {
        const res = await chrome.storage.local.get(CHAVE_CACHE);
        return res && res[CHAVE_CACHE] ? res[CHAVE_CACHE] : null;
    }

    async function salvarCache(dados) {
        await chrome.storage.local.set({ [CHAVE_CACHE]: dados });
    }

    async function buscarJsonComTimeout(url, headersExtra = {}) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        try {
            const res = await fetch(url, {
                cache: 'no-store',
                redirect: 'error',
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                headers: headersExtra,
                signal: ctrl.signal
            });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const lenHeader = parseInt(res.headers.get('content-length') || '0', 10);
            if (lenHeader > cfg.LIMITE_BYTES_SYNC) {
                throw new Error('Arquivo remoto excede o tamanho máximo.');
            }
            const texto = await res.text();
            if (!texto || texto.length > cfg.LIMITE_BYTES_SYNC) {
                throw new Error('Conteúdo remoto inválido ou muito grande.');
            }
            return JSON.parse(texto);
        } finally {
            clearTimeout(timer);
        }
    }

    async function executarSync(forcarApi) {
        const atual = await lerCache();
        const agora = Date.now();

        if (!forcarApi && atual && atual.fetchedAt && (agora - atual.fetchedAt) < TTL_AUTO_MS) {
            return { ok: true, cache: atual, via: 'cache' };
        }
        if (forcarApi && atual && atual.fetchedAt && (agora - atual.fetchedAt) < COOLDOWN_MANUAL_MS && atual.fonte === 'api' && !atual.erro) {
            return { ok: true, cache: atual, via: 'cooldown' };
        }

        let raw = null;
        let fonte = 'raw';

        if (forcarApi) {
            try {
                raw = await buscarJsonComTimeout(cfg.URL_API_TURMAS, {
                    'Accept': 'application/vnd.github.raw+json'
                });
                fonte = 'api';
            } catch (e) {
                raw = await buscarJsonComTimeout(`${cfg.URL_RAW_TURMAS}?t=${agora}`);
                fonte = 'raw';
            }
        } else {
            raw = await buscarJsonComTimeout(`${cfg.URL_RAW_TURMAS}?t=${agora}`);
            fonte = 'raw';
        }

        const pacote = cfg.sanitizarPacoteNuvem(raw);
        if (!pacote) {
            const semVersao = raw && typeof raw === 'object' && !raw.versao;
            const novoEstado = {
                pacote: atual ? atual.pacote : null,
                fetchedAt: agora,
                fonte,
                erro: semVersao ? 'O turmas.json remoto ainda não possui o campo "versao". Publique pelo Painel Admin.' : 'Formato inválido no turmas.json remoto.'
            };
            await salvarCache(novoEstado);
            return { ok: false, cache: novoEstado, erro: novoEstado.erro };
        }

        const cmp = cfg.compararVersoes(pacote.versao, cfg.VERSAO_BANCO_BASE);
        if (cmp === null || cmp < 0) {
            const novoEstado = {
                pacote: atual ? atual.pacote : null,
                fetchedAt: agora,
                fonte,
                erro: `Versão remota (${pacote.versao}) anterior à base local (${cfg.VERSAO_BANCO_BASE}).`
            };
            await salvarCache(novoEstado);
            return { ok: false, cache: novoEstado, erro: novoEstado.erro };
        }

        const atualizado = {
            pacote,
            fetchedAt: agora,
            fonte,
            erro: null
        };
        await salvarCache(atualizado);
        return { ok: true, cache: atualizado, via: fonte };
    }

    function sincronizarNuvem(forcarApi = false) {
        if (!promessaSyncEmCurso) {
            promessaSyncEmCurso = executarSync(forcarApi).catch(async (err) => {
                const atual = await lerCache();
                const erroMsg = err && err.message ? err.message : 'Falha de conexão.';
                const fallback = {
                    pacote: atual ? atual.pacote : null,
                    fetchedAt: Date.now(),
                    fonte: 'erro',
                    erro: erroMsg
                };
                await salvarCache(fallback);
                return { ok: false, cache: fallback, erro: erroMsg };
            }).finally(() => {
                promessaSyncEmCurso = null;
            });
        }
        return promessaSyncEmCurso;
    }

    chrome.runtime.onInstalled.addListener(() => {
        sincronizarNuvem(false);
    });

    chrome.runtime.onStartup.addListener(() => {
        sincronizarNuvem(false);
    });

    let filaCidadesWrite = Promise.resolve();
    let filaFeriadosCacheWrite = Promise.resolve();

    function enfileirarEscritaStorage(tipo, fn) {
        if (tipo === 'cidades') {
            const p = filaCidadesWrite.then(fn, fn);
            filaCidadesWrite = p.catch(() => {});
            return p;
        }
        const p = filaFeriadosCacheWrite.then(fn, fn);
        filaFeriadosCacheWrite = p.catch(() => {});
        return p;
    }

    async function lerObjetoStorage(chave) {
        const res = await chrome.storage.local.get(chave);
        return res && res[chave] && typeof res[chave] === 'object' ? res[chave] : {};
    }

    function ehRemetenteAutorizadoExtensaoOuPortal(sender) {
        if (!sender || sender.id !== chrome.runtime.id) return false;
        const url = sender.url || '';
        const base = chrome.runtime.getURL('');
        if (url.startsWith(base)) return true;
        return /^https:\/\/(demadigital\.renapsi\.org\.br|portal\.rpa\.org\.br|redeproaprendiz-my\.sharepoint\.com)\//i.test(url);
    }

    async function abrirOuFocarAbaPorPrefixo(urlAlvo, padroesQuery) {
        try {
            const abas = await chrome.tabs.query({ url: padroesQuery });
            if (abas && abas.length > 0) {
                const aba = abas[0];
                await chrome.tabs.update(aba.id, { active: true });
                if (aba.windowId !== undefined) {
                    await chrome.windows.update(aba.windowId, { focused: true }).catch(() => {});
                }
                return aba;
            }
        } catch (e) {}
        return await chrome.tabs.create({ url: urlAlvo, active: true });
    }

    async function consultarCidadesUF(ufBruta) {
        const uf = String(ufBruta || '').replace(/[^A-Za-z]/g, '').toUpperCase();
        if (!fp.UFS_BRASIL.has(uf)) {
            return { ok: false, uf, cidades: [], erro: 'UF inválida.' };
        }

        if (promessasCidades.has(uf)) {
            return promessasCidades.get(uf);
        }

        const p = (async () => {
            const cache = await lerObjetoStorage(CHAVE_CIDADES_CACHE);
            const atual = cache[uf];
            const agora = Date.now();
            if (atual && Array.isArray(atual.cidades) && atual.cidades.length > 0 && (agora - atual.fetchedAt) < TTL_CIDADES_MS) {
                return { ok: true, uf, cidades: atual.cidades, via: 'cache' };
            }

            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 7000);
            try {
                const res = await fetch(`https://calendario.com.br/cidades.php?estado=${encodeURIComponent(uf)}&format=txt`, {
                    cache: 'no-store',
                    credentials: 'omit',
                    referrerPolicy: 'no-referrer',
                    signal: ctrl.signal
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const texto = await res.text();
                if (!texto || texto.length > 512 * 1024) {
                    throw new Error('Lista de cidades inválida ou grande demais.');
                }
                const cidades = texto
                    .split(/\r?\n/)
                    .map(l => l.trim())
                    .filter(l => l && !l.startsWith('<'));
                if (cidades.length === 0) throw new Error('Nenhuma cidade retornada.');

                await enfileirarEscritaStorage('cidades', async () => {
                    const novoCache = await lerObjetoStorage(CHAVE_CIDADES_CACHE);
                    novoCache[uf] = { fetchedAt: agora, cidades };
                    await chrome.storage.local.set({ [CHAVE_CIDADES_CACHE]: novoCache });
                });
                return { ok: true, uf, cidades, via: 'rede' };
            } finally {
                clearTimeout(timer);
            }
        })().catch(err => ({
            ok: false,
            uf,
            cidades: [],
            erro: err && err.message ? err.message : 'Falha ao consultar cidades.'
        })).finally(() => {
            promessasCidades.delete(uf);
        });

        promessasCidades.set(uf, p);
        return p;
    }

    function aguardarCarregamentoAba(tabId, timeoutMs = 12000) {
        return new Promise((resolve) => {
            let concluido = false;
            const finalizar = () => {
                if (concluido) return;
                concluido = true;
                clearTimeout(timer);
                chrome.tabs.onUpdated.removeListener(aoAtualizar);
                resolve();
            };
            const aoAtualizar = (id, changeInfo) => {
                if (id === tabId && changeInfo.status === 'complete') {
                    finalizar();
                }
            };
            const timer = setTimeout(finalizar, timeoutMs);
            chrome.tabs.onUpdated.addListener(aoAtualizar);
            chrome.tabs.get(tabId, (aba) => {
                if (!chrome.runtime.lastError && aba && aba.status === 'complete') {
                    finalizar();
                }
            });
        });
    }

    async function enviarMensagemParaAbaComRetry(tabId, payload, tentativas = 6) {
        for (let i = 0; i < tentativas; i++) {
            try {
                const resp = await chrome.tabs.sendMessage(tabId, payload);
                if (resp) return resp;
            } catch (e) {}
            await new Promise(r => setTimeout(r, 250));
        }
        return null;
    }

    function enfileirarConsultaFeriado(fn) {
        const prox = filaFeriados.then(fn, fn);
        filaFeriados = prox.catch(() => {});
        return prox;
    }

    async function consultarFeriadosCidade({ ano, uf: ufBruta, cidadeBruta }) {
        const anoNum = parseInt(ano, 10);
        const uf = String(ufBruta || '').replace(/[^A-Za-z]/g, '').toUpperCase();
        const cidadeLimpa = String(cidadeBruta || '').replace(/\s+/g, ' ').trim();

        if (!Number.isInteger(anoNum) || anoNum < 2000 || anoNum > 2100 || !fp.UFS_BRASIL.has(uf) || !cidadeLimpa) {
            return { ok: false, erro: 'Parâmetros inválidos para consulta de feriados.' };
        }

        const respCidades = await consultarCidadesUF(uf);
        const resolucao = respCidades.ok
            ? fp.resolverCidadeNaListaOficial(cidadeLimpa, respCidades.cidades)
            : { cidadeOficial: cidadeLimpa, confianca: 'nao_encontrada', score: 0 };

        const cidadeFinal = resolucao.cidadeOficial || cidadeLimpa;
        const chaveCache = `${anoNum}|${uf}|${fp.normalizarTexto(cidadeFinal)}`;

        if (promessasFeriados.has(chaveCache)) {
            const compartilhado = await promessasFeriados.get(chaveCache);
            return { ...compartilhado, resolucaoCidade: resolucao };
        }

        const p = (async () => {
            const cache = await lerObjetoStorage(CHAVE_FERIADOS_CACHE);
            const emCache = cache[chaveCache];
            const agora = Date.now();
            if (emCache && Array.isArray(emCache.feriados) && (agora - emCache.fetchedAt) < TTL_FERIADOS_MS) {
                return {
                    ok: true,
                    ano: anoNum,
                    uf,
                    cidadeOficial: cidadeFinal,
                    urlConsulta: emCache.urlConsulta,
                    feriados: emCache.feriados,
                    via: 'cache'
                };
            }

            return await enfileirarConsultaFeriado(async () => {
                // Re-check cache in case queued sibling resolved it
                const cacheRecente = await lerObjetoStorage(CHAVE_FERIADOS_CACHE);
                const salvo = cacheRecente[chaveCache];
                if (salvo && Array.isArray(salvo.feriados) && (Date.now() - salvo.fetchedAt) < TTL_FERIADOS_MS) {
                    return {
                        ok: true,
                        ano: anoNum,
                        uf,
                        cidadeOficial: cidadeFinal,
                        urlConsulta: salvo.urlConsulta,
                        feriados: salvo.feriados,
                        via: 'cache'
                    };
                }

                const urlConsulta = `https://feriados.com.br/${uf}/${encodeURIComponent(cidadeFinal)}`;
                let abaTemp = null;
                try {
                    abaTemp = await chrome.tabs.create({ url: urlConsulta, active: false });
                    await aguardarCarregamentoAba(abaTemp.id, 12000);
                    const resp = await enviarMensagemParaAbaComRetry(abaTemp.id, {
                        tipo: 'EXTRAIR_FERIADOS_PAGINA',
                        anoEsperado: anoNum,
                        ufEsperada: uf
                    });

                    if (!resp || !resp.ok || !Array.isArray(resp.feriados)) {
                        return {
                            ok: false,
                            bloqueado: Boolean(resp && resp.bloqueado),
                            ano: anoNum,
                            uf,
                            cidadeOficial: cidadeFinal,
                            urlConsulta,
                            erro: (resp && resp.erro) || 'Falha ao extrair feriados do navegador.'
                        };
                    }

                    const feriadosAno = resp.feriados.filter(f => f && f.ano === anoNum);
                    const listaFinal = feriadosAno.length > 0 ? feriadosAno : resp.feriados;
                    await enfileirarEscritaStorage('feriados', async () => {
                        const atualizado = await lerObjetoStorage(CHAVE_FERIADOS_CACHE);
                        const chaves = Object.keys(atualizado);
                        if (chaves.length >= 250) {
                            chaves.sort((a, b) => (atualizado[a]?.fetchedAt || 0) - (atualizado[b]?.fetchedAt || 0));
                            for (let i = 0; i < chaves.length - 200; i++) {
                                delete atualizado[chaves[i]];
                            }
                        }
                        atualizado[chaveCache] = {
                            fetchedAt: Date.now(),
                            urlConsulta,
                            feriados: listaFinal
                        };
                        await chrome.storage.local.set({ [CHAVE_FERIADOS_CACHE]: atualizado });
                    });

                    await new Promise(r => setTimeout(r, 200));
                    return {
                        ok: true,
                        ano: anoNum,
                        uf,
                        cidadeOficial: cidadeFinal,
                        urlConsulta,
                        feriados: listaFinal,
                        via: 'rede'
                    };
                } finally {
                    if (abaTemp && abaTemp.id !== undefined) {
                        await chrome.tabs.remove(abaTemp.id).catch(() => {});
                    }
                }
            });
        })().finally(() => {
            promessasFeriados.delete(chaveCache);
        });

        promessasFeriados.set(chaveCache, p);
        const resultado = await p;
        return { ...resultado, resolucaoCidade: resolucao };
    }

    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false;

        if (msg.tipo === 'OBTER_ESTADO_SYNC') {
            (async () => {
                const cache = await lerCache();
                sendResponse({ ok: true, cache });
                const stale = !cache || !cache.fetchedAt || (Date.now() - cache.fetchedAt) >= TTL_AUTO_MS;
                if (stale) sincronizarNuvem(false);
            })();
            return true;
        }

        if (msg.tipo === 'SYNC_AGORA') {
            sincronizarNuvem(true).then(res => sendResponse(res));
            return true;
        }

        if (msg.tipo === 'SALVAR_PUBLICACAO_LOCAL') {
            const urlOrigem = sender && sender.url ? sender.url : '';
            const urlBaseExt = chrome.runtime.getURL('');
            if (!sender || sender.id !== chrome.runtime.id || !urlOrigem.startsWith(urlBaseExt)) {
                sendResponse({ ok: false, erro: 'Origem não autorizada.' });
                return false;
            }
            const pacote = cfg.sanitizarPacoteNuvem(msg.pacote);
            if (!pacote) {
                sendResponse({ ok: false, erro: 'Pacote inválido.' });
                return false;
            }
            salvarCache({
                pacote,
                fetchedAt: Date.now(),
                fonte: 'admin_local',
                erro: null
            }).then(() => sendResponse({ ok: true }));
            return true;
        }

        if (msg.tipo === 'ABRIR_CENTRAL_FALTAS') {
            if (!ehRemetenteAutorizadoExtensaoOuPortal(sender)) {
                sendResponse({ ok: false, erro: 'Origem não autorizada.' });
                return false;
            }
            (async () => {
                if (msg.contexto && typeof msg.contexto === 'object') {
                    const ctx = {
                        codigoEncontro: String(msg.contexto.codigoEncontro || '').trim().slice(0, 120),
                        tituloEncontro: String(msg.contexto.tituloEncontro || '').trim().slice(0, 200),
                        dataAulaISO: String(msg.contexto.dataAulaISO || '').trim().slice(0, 20),
                        atualizadoEm: Date.now()
                    };
                    await chrome.storage.local.set({ [CHAVE_CONTEXTO_MOODLE]: ctx });
                }
                const urlCentral = chrome.runtime.getURL('faltas.html');
                await abrirOuFocarAbaPorPrefixo(urlCentral, [`${urlCentral}*`]);
                sendResponse({ ok: true });
            })().catch(err => sendResponse({ ok: false, erro: err?.message || 'Erro ao abrir Central.' }));
            return true;
        }

        if (msg.tipo === 'ABRIR_OU_FOCAR_PORTAL_PROFESSOR') {
            if (!ehRemetenteAutorizadoExtensaoOuPortal(sender)) {
                sendResponse({ ok: false, erro: 'Origem não autorizada.' });
                return false;
            }
            const urlPortal = 'https://portal.rpa.org.br/FrameHTML/web/app/edu/PortalDoProfessor/';
            abrirOuFocarAbaPorPrefixo(urlPortal, ['https://portal.rpa.org.br/FrameHTML/web/app/edu/PortalDoProfessor/*'])
                .then(() => sendResponse({ ok: true }))
                .catch(err => sendResponse({ ok: false, erro: err?.message || 'Erro ao focar Portal.' }));
            return true;
        }

        if (msg.tipo === 'CONSULTAR_CIDADES_UF') {
            if (!ehRemetenteAutorizadoExtensaoOuPortal(sender)) {
                sendResponse({ ok: false, erro: 'Origem não autorizada.' });
                return false;
            }
            consultarCidadesUF(msg.uf).then(res => sendResponse(res));
            return true;
        }

        if (msg.tipo === 'CONSULTAR_FERIADOS_CIDADE') {
            if (!ehRemetenteAutorizadoExtensaoOuPortal(sender)) {
                sendResponse({ ok: false, erro: 'Origem não autorizada.' });
                return false;
            }
            consultarFeriadosCidade({
                ano: msg.ano,
                uf: msg.uf,
                cidadeBruta: msg.cidadeBruta
            }).then(res => sendResponse(res));
            return true;
        }

        return false;
    });
})();
