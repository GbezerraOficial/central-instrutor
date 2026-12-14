(function () {
    'use strict';

    const cfg = window.DEMA_CONFIG;
    if (!cfg) return;

    const CHAVE_CACHE = 'dema_cloud_cache';
    const CHAVE_PREFS = 'dema_user_overrides';
    let ultimoSyncManual = 0;

    function enviarParaPagina(canal, payload) {
        try {
            const alvo = (window.location.origin && window.location.origin !== 'null' && window.location.protocol !== 'file:')
                ? window.location.origin
                : '*';
            window.postMessage({ canal, ...payload }, alvo);
        } catch (e) {}
    }

    function origemMensagemValida(ev) {
        if (ev.source !== window) return false;
        return ev.origin === window.location.origin || (window.location.protocol === 'file:' && ev.origin === 'null');
    }

    function enviarPacoteSeValido(cache) {
        if (!cache || !cache.pacote) return;
        const pacote = cfg.sanitizarPacoteNuvem(cache.pacote);
        if (pacote) {
            enviarParaPagina('DEMA_SYNC_TURMAS', {
                pacote,
                fetchedAt: cache.fetchedAt || 0,
                fonte: cache.fonte || 'cache'
            });
        }
    }

    function enviarPrefsSeValidas(rawPrefs) {
        const prefs = cfg.sanitizarPreferenciasManuais(rawPrefs);
        if (prefs) {
            enviarParaPagina('DEMA_CARREGAR_PREFS_MANUAIS', { prefs });
        }
    }

    function solicitarEstadoInicial() {
        try {
            chrome.storage.local.get(CHAVE_PREFS, (res) => {
                if (chrome.runtime.lastError) return;
                if (res && res[CHAVE_PREFS]) {
                    enviarPrefsSeValidas(res[CHAVE_PREFS]);
                } else {
                    enviarParaPagina('DEMA_CARREGAR_PREFS_MANUAIS', { prefs: null });
                }
            });
        } catch (e) {}
        try {
            chrome.runtime.sendMessage({ tipo: 'OBTER_ESTADO_SYNC' }, (resp) => {
                if (chrome.runtime.lastError) return;
                if (resp && resp.cache) {
                    enviarPacoteSeValido(resp.cache);
                }
            });
        } catch (e) {}
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        if (changes[CHAVE_CACHE] && changes[CHAVE_CACHE].newValue) {
            enviarPacoteSeValido(changes[CHAVE_CACHE].newValue);
        }
        if (changes[CHAVE_PREFS] && changes[CHAVE_PREFS].newValue) {
            enviarPrefsSeValidas(changes[CHAVE_PREFS].newValue);
        }
    });

    window.addEventListener('message', (ev) => {
        if (!origemMensagemValida(ev)) return;
        const data = ev.data;
        if (!data || typeof data !== 'object') return;

        if (data.canal === 'DEMA_SOLICITAR_ESTADO_BRIDGE') {
            solicitarEstadoInicial();
            return;
        }

        if (data.canal === 'DEMA_SALVAR_PREFS_MANUAIS') {
            const prefs = cfg.sanitizarPreferenciasManuais(data.prefs);
            if (!prefs) return;
            try {
                chrome.storage.local.set({ [CHAVE_PREFS]: prefs });
            } catch (e) {}
            return;
        }

        if (data.canal === 'DEMA_ABRIR_CENTRAL_FALTAS') {
            try {
                chrome.runtime.sendMessage({
                    tipo: 'ABRIR_CENTRAL_FALTAS',
                    contexto: data.contexto || null
                }, (resp) => {
                    if (chrome.runtime.lastError) {
                        enviarParaPagina('DEMA_CENTRAL_FALTAS_RESPOSTA', {
                            ok: false,
                            erro: 'Não foi possível comunicar com o serviço em segundo plano.'
                        });
                        return;
                    }
                    enviarParaPagina('DEMA_CENTRAL_FALTAS_RESPOSTA', {
                        ok: Boolean(resp && resp.ok),
                        erro: resp && resp.erro ? resp.erro : null
                    });
                });
            } catch (e) {
                enviarParaPagina('DEMA_CENTRAL_FALTAS_RESPOSTA', {
                    ok: false,
                    erro: 'Extensão recarregada. Atualize a página.'
                });
            }
            return;
        }

        if (data.canal === 'DEMA_SOLICITAR_SYNC') {
            const agora = Date.now();
            if (agora - ultimoSyncManual < 5000) {
                enviarParaPagina('DEMA_SYNC_RESPOSTA', {
                    ok: true,
                    mensagem: 'Aguarde alguns segundos antes de sincronizar novamente.'
                });
                return;
            }
            ultimoSyncManual = agora;
            try {
                chrome.runtime.sendMessage({ tipo: 'SYNC_AGORA' }, (resp) => {
                    if (chrome.runtime.lastError) {
                        enviarParaPagina('DEMA_SYNC_RESPOSTA', {
                            ok: false,
                            erro: 'Não foi possível comunicar com o serviço de sincronização.'
                        });
                        return;
                    }
                    if (resp && resp.cache && resp.cache.pacote) {
                        enviarPacoteSeValido(resp.cache);
                    }
                    enviarParaPagina('DEMA_SYNC_RESPOSTA', {
                        ok: Boolean(resp && resp.ok),
                        erro: resp && resp.erro ? resp.erro : null,
                        pacote: resp && resp.cache ? resp.cache.pacote : null
                    });
                });
            } catch (e) {
                enviarParaPagina('DEMA_SYNC_RESPOSTA', {
                    ok: false,
                    erro: 'Extensão recarregada. Atualize a página.'
                });
            }
        }
    });

    solicitarEstadoInicial();
})();
