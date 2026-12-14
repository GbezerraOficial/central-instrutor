(function () {
    'use strict';

    const cfg = window.DEMA_CONFIG;
    const elOrigem = document.getElementById('origem-base');
    const elVersao = document.getElementById('versao-base');
    const elData = document.getElementById('data-base');
    const elContagem = document.getElementById('contagem-base');
    const elChecagem = document.getElementById('ultima-checagem');
    const elAlerta = document.getElementById('msg-alerta');
    const btnSync = document.getElementById('btn-sync');
    const btnFaltas = document.getElementById('btn-faltas');
    const btnAdmin = document.getElementById('btn-admin');

    function mostrarAlerta(tipo, texto) {
        if (!texto) {
            elAlerta.style.display = 'none';
            return;
        }
        elAlerta.className = `alerta ${tipo}`;
        elAlerta.textContent = texto;
        elAlerta.style.display = 'block';
    }

    function renderizarEstado(cache) {
        const pacote = cache && cache.pacote ? cache.pacote : null;
        const instrutores = pacote && pacote.instrutores ? pacote.instrutores : cfg.INSTRUTORES_PADRAO_BASE;
        const qtdTutores = Object.keys(instrutores).length;
        const qtdTurmas = Object.values(instrutores).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);

        elOrigem.textContent = pacote ? '☁️ Nuvem (GitHub)' : '📦 Base Embutida';
        elVersao.textContent = pacote ? `v${pacote.versao}` : `v${cfg.VERSAO_BANCO_BASE}`;
        elData.textContent = (pacote && pacote.atualizado_em) ? pacote.atualizado_em : 'Embutida';
        elContagem.textContent = `${qtdTutores} tutores • ${qtdTurmas} turmas`;

        if (cache && cache.fetchedAt) {
            elChecagem.textContent = new Date(cache.fetchedAt).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        } else {
            elChecagem.textContent = 'Ainda não checada';
        }

        if (cache && cache.erro) {
            mostrarAlerta('info', cache.erro);
        }
    }

    chrome.runtime.sendMessage({ tipo: 'OBTER_ESTADO_SYNC' }, (resp) => {
        if (chrome.runtime.lastError) {
            renderizarEstado(null);
            return;
        }
        renderizarEstado(resp ? resp.cache : null);
    });

    btnSync.addEventListener('click', () => {
        btnSync.disabled = true;
        btnSync.textContent = '⏳ Sincronizando...';
        mostrarAlerta('info', 'Consultando atualização no GitHub...');
        chrome.runtime.sendMessage({ tipo: 'SYNC_AGORA' }, (resp) => {
            btnSync.disabled = false;
            btnSync.textContent = '🔄 Sincronizar Base Agora';
            if (chrome.runtime.lastError) {
                mostrarAlerta('erro', 'Erro ao comunicar com o serviço em segundo plano.');
                return;
            }
            renderizarEstado(resp ? resp.cache : null);
            if (resp && resp.ok) {
                mostrarAlerta('ok', `Base sincronizada com sucesso! (${resp.via || 'github'})`);
            } else {
                mostrarAlerta('info', (resp && resp.erro) || 'Nenhuma versão mais recente encontrada.');
            }
        });
    });

    btnFaltas.addEventListener('click', () => {
        chrome.runtime.sendMessage({ tipo: 'ABRIR_CENTRAL_FALTAS' }, () => {
            if (chrome.runtime.lastError) {
                const url = chrome.runtime.getURL('faltas.html');
                chrome.tabs.create({ url });
            }
        });
    });

    btnAdmin.addEventListener('click', () => {
        const url = chrome.runtime.getURL('admin.html');
        chrome.tabs.create({ url });
    });
})();
