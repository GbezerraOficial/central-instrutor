(function () {
    'use strict';

    const MESES_INDICE = {
        janeiro: 1,
        fevereiro: 2,
        marco: 3,
        abril: 4,
        maio: 5,
        junho: 6,
        julho: 7,
        agosto: 8,
        setembro: 9,
        outubro: 10,
        novembro: 11,
        dezembro: 12
    };

    function normalizarSemAcento(txt) {
        return String(txt || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function detectarBloqueioAntiBot() {
        const titulo = normalizarSemAcento(document.title || '');
        if (titulo.includes('just a moment') || titulo.includes('attention required') || titulo.includes('um momento')) {
            return true;
        }
        return Boolean(
            document.querySelector('#challenge-running, #challenge-form, .cf-turnstile, iframe[src*="challenges.cloudflare.com"], iframe[src*="recaptcha"]')
        );
    }

    function classificarTipoFeriado(badgeEl) {
        if (!badgeEl) return 'Comemorativo';
        const cl = badgeEl.classList;
        if (cl.contains('holiday-national')) return 'Nacional';
        if (cl.contains('holiday-state')) return 'Estadual';
        if (cl.contains('holiday-municipal')) return 'Municipal';
        if (cl.contains('holiday-optional')) return 'Ponto Facultativo';
        if (cl.contains('holiday-commemorative')) return 'Comemorativo';

        const txt = normalizarSemAcento(badgeEl.textContent || '');
        if (txt.includes('nacional')) return 'Nacional';
        if (txt.includes('estadual')) return 'Estadual';
        if (txt.includes('municipal')) return 'Municipal';
        if (txt.includes('facultativo')) return 'Ponto Facultativo';
        return 'Comemorativo';
    }

    function extrairFeriadosDoDOM() {
        const cards = Array.from(document.querySelectorAll('main div.rounded-lg.border.bg-card'));
        const lista = [];
        const vistos = new Set();

        for (let c = 0; c < cards.length; c++) {
            const card = cards[c];
            const h3 = card.querySelector('h3');
            if (!h3) continue;
            const mMesAno = normalizarSemAcento(h3.textContent || '').match(/^([a-z]+)\s+(\d{4})$/);
            if (!mMesAno) continue;

            const mes = MESES_INDICE[mMesAno[1]];
            const ano = parseInt(mMesAno[2], 10);
            if (!mes || !Number.isInteger(ano)) continue;

            const itens = Array.from(card.querySelectorAll('div.flex.items-start.gap-2.text-xs'));
            for (let i = 0; i < itens.length; i++) {
                const item = itens[i];
                const diaEl = item.querySelector('span.font-medium.text-primary');
                const dia = diaEl ? parseInt((diaEl.textContent || '').trim(), 10) : NaN;
                if (!Number.isInteger(dia) || dia < 1 || dia > 31) continue;

                const linkEl = item.querySelector('div.flex-1 > a');
                let nome = linkEl ? (linkEl.textContent || '').trim() : '';
                const badgeEl = item.querySelector('div.inline-flex.items-center.rounded-full');

                if (!nome) {
                    const flex = item.querySelector('div.flex-1');
                    if (flex) {
                        const txtFull = (flex.textContent || '').trim();
                        const txtBadge = badgeEl ? (badgeEl.textContent || '').trim() : '';
                        nome = txtBadge ? txtFull.replace(txtBadge, '').trim() : txtFull;
                    }
                }

                const tipo = classificarTipoFeriado(badgeEl);
                const data = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
                const chave = `${data}|${nome}|${tipo}`;
                if (!vistos.has(chave)) {
                    vistos.add(chave);
                    lista.push({ data, dia, mes, ano, nome: nome || 'Feriado', tipo });
                }
            }
        }

        return lista;
    }

    async function aguardarEExtrairFeriados(anoEsperado, ufEsperada) {
        const inicio = Date.now();
        const timeoutMs = 9500;
        const anoStr = anoEsperado ? String(anoEsperado) : '';
        const ufStr = ufEsperada ? String(ufEsperada).toUpperCase() : '';

        while (Date.now() - inicio < timeoutMs) {
            if (detectarBloqueioAntiBot()) {
                return {
                    ok: false,
                    bloqueado: true,
                    erro: 'O site feriados.com.br exibiu uma verificação CAPTCHA/anti-bot. Verifique manualmente no navegador.'
                };
            }

            const h2 = document.querySelector('main h2');
            const h2Txt = h2 ? (h2.textContent || '').trim() : '';
            const cards = document.querySelectorAll('main div.rounded-lg.border.bg-card h3');
            const feriados = extrairFeriadosDoDOM();

            const h2Pronto = Boolean(h2Txt) && (!anoStr || h2Txt.includes(anoStr)) && (!ufStr || h2Txt.toUpperCase().includes(ufStr));
            const prontoCompleto = cards.length >= 12 && feriados.length > 0 && (h2Pronto || Date.now() - inicio > 2500);
            const prontoParcialEstavel = h2Pronto && cards.length > 0 && feriados.length > 0 && (Date.now() - inicio > 1200);
            if (prontoCompleto || prontoParcialEstavel) {
                return {
                    ok: true,
                    bloqueado: false,
                    tituloH2: h2Txt,
                    urlFinal: window.location.href,
                    feriados
                };
            }

            await new Promise(r => setTimeout(r, 200));
        }

        if (detectarBloqueioAntiBot()) {
            return {
                ok: false,
                bloqueado: true,
                erro: 'O site feriados.com.br exibiu uma verificação CAPTCHA/anti-bot.'
            };
        }

        const feriadosFinais = extrairFeriadosDoDOM();
        if (feriadosFinais.length > 0) {
            return {
                ok: true,
                bloqueado: false,
                tituloH2: (document.querySelector('main h2')?.textContent || '').trim(),
                urlFinal: window.location.href,
                feriados: feriadosFinais
            };
        }

        return {
            ok: false,
            bloqueado: false,
            erro: 'Não foi possível ler os feriados na página (tempo limite excedido ou cidade não encontrada).'
        };
    }

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false;
        if (msg.tipo === 'EXTRAIR_FERIADOS_PAGINA') {
            aguardarEExtrairFeriados(msg.anoEsperado, msg.ufEsperada)
                .then(res => sendResponse(res))
                .catch(err => sendResponse({
                    ok: false,
                    bloqueado: false,
                    erro: err && err.message ? err.message : 'Erro ao ler feriados.'
                }));
            return true;
        }
        return false;
    });
})();
