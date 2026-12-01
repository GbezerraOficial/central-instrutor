importScripts('shared-config.js');

(function () {
    'use strict';

    const cfg = self.DEMA_CONFIG;
    const CHAVE_CACHE = 'dema_cloud_cache';
    const TTL_AUTO_MS = 3 * 60 * 1000;
    const COOLDOWN_MANUAL_MS = 8 * 1000;
    let promessaSyncEmCurso = null;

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

        return false;
    });
})();
