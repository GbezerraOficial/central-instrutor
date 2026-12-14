(function () {
    'use strict';

    if (window.__DEMA_PORTAL_PROFESSOR__) return;
    window.__DEMA_PORTAL_PROFESSOR__ = true;

    const cfg = window.DEMA_CONFIG;
    const fp = window.DEMA_FALTAS_PARSER;
    const CHAVE_FILA_PORTAL = 'dema_portal_fila_v1';
    const CHAVE_AUTO_ESTADO = 'dema_portal_auto_estado_v1';
    const CHAVE_PAINEL_MIN = 'dema_portal_painel_minimizado';
    const TTL_AUTO_ESTADO_MS = 2 * 60 * 1000;

    let filaAtual = null;
    let indiceTurmaAtiva = 0;
    let operacaoAtiva = false;
    let cancelarSolicitado = false;
    let ultimoAmbienteUFConfirmado = '';
    let ultimoCodTurmaNaTela = '';

    const esperar = (ms) => new Promise(r => setTimeout(r, ms));

    function normalizarTexto(s) {
        return fp ? fp.normalizarTexto(s) : String(s || '').toUpperCase().trim();
    }

    function normalizarTurma(cod) {
        if (cfg && cfg.normalizarCodigoTurma) return cfg.normalizarCodigoTurma(cod);
        return fp ? fp.normalizarTurma(cod) : String(cod || '').toUpperCase().trim();
    }

    function normalizarRA(ra) {
        return fp ? fp.normalizarRA(ra) : String(ra || '').replace(/\s+/g, '').trim();
    }

    function estaVisivel(el) {
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function clicarCompleto(el) {
        if (!el) return;
        const opts = { bubbles: true, cancelable: true, view: window };
        try { el.dispatchEvent(new PointerEvent('pointerdown', { ...opts, button: 0, pointerId: 1 })); } catch (e) {}
        try { el.dispatchEvent(new MouseEvent('mousedown', { ...opts, button: 0, buttons: 1 })); } catch (e) {}
        try { el.dispatchEvent(new PointerEvent('pointerup', { ...opts, button: 0, pointerId: 1 })); } catch (e) {}
        try { el.dispatchEvent(new MouseEvent('mouseup', { ...opts, button: 0 })); } catch (e) {}
        try { el.click(); } catch (e) {}
    }

    function definirValorInputAngular(input, valor) {
        if (!input) return;
        const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
        input.focus();
        input.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
        if (desc && desc.set) {
            desc.set.call(input, valor);
        } else {
            input.value = valor;
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.dispatchEvent(new Event('blur', { bubbles: true }));
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }

    async function aguardarElemento(fnOuSeletor, timeoutMs = 8000, intervaloMs = 150) {
        const inicio = Date.now();
        while (Date.now() - inicio < timeoutMs) {
            if (cancelarSolicitado) return null;
            const achado = typeof fnOuSeletor === 'function'
                ? fnOuSeletor()
                : document.querySelector(fnOuSeletor);
            if (achado) return achado;
            await esperar(intervaloMs);
        }
        return null;
    }

    async function aguardarSemLoader(timeoutMs = 10000) {
        const inicio = Date.now();
        while (Date.now() - inicio < timeoutMs) {
            if (cancelarSolicitado) return false;
            const loader = document.querySelector('app-loader .po-loading-overlay, app-loader [class*="loading"]');
            if (!loader || !estaVisivel(loader)) return true;
            await esperar(150);
        }
        return false;
    }

    function detectarTelaAtual() {
        const hash = window.location.hash || '';
        const modalAmbiente = document.querySelector('edu-select-context po-modal mat-radio-group');
        if (modalAmbiente && estaVisivel(modalAmbiente)) {
            return { tipo: 'MODAL_AMBIENTE', rotulo: 'Modal: Selecione um ambiente' };
        }
        if (hash.includes('/class/frequency')) {
            const celTurma = document.querySelector('edu-discipline-class-info po-table tbody tr td[data-po-table-column-name*="class"], edu-discipline-class-info po-table tbody tr td:nth-child(4)');
            const textoBruto = celTurma
                ? (celTurma.textContent || '')
                : (document.querySelector('edu-discipline-class-info po-table tbody tr')?.textContent || '');
            const tokens = textoBruto.match(/[0-9A-Z]+(?:\.[0-9A-Z-]+)+/gi) || [];
            const codTurma = tokens[0] || textoBruto.replace(/\s+/g, ' ').trim();
            return { tipo: 'FREQUENCIA', rotulo: codTurma ? `Frequência • ${codTurma}` : 'Frequência', codTurma };
        }
        if (hash.includes('/class/diary')) {
            return { tipo: 'DIARIO', rotulo: 'Diário de Classe' };
        }
        if (hash.includes('/class/lessonPlan')) {
            return { tipo: 'PLANO', rotulo: 'Plano de aula' };
        }
        return { tipo: 'OUTRA', rotulo: hash || 'Portal do Professor' };
    }

    function obterBotaoSalvarNativo() {
        const acoes = Array.from(document.querySelectorAll('.po-page-header-actions po-button[p-kind="primary"] button.po-button, .po-page-header-actions button.po-button, po-page-default button.po-button'));
        const candidatos = acoes.filter(b => /^salvar$/i.test((b.textContent || '').replace(/\s+/g, ' ').trim()));
        return candidatos.find(estaVisivel) || candidatos[0] || null;
    }

    async function executarSalvarFrequencia(atualizarStatus) {
        const btnSalvar = await aguardarElemento(() => {
            const b = obterBotaoSalvarNativo();
            return (b && !b.disabled && !b.closest('po-button[p-disabled="true"]')) ? b : null;
        }, 2000, 120) || obterBotaoSalvarNativo();

        if (!btnSalvar) {
            return { ok: false, motivo: 'Botão "Salvar" não encontrado na tela.' };
        }
        if (btnSalvar.disabled || btnSalvar.closest('po-button[p-disabled="true"]')) {
            return { ok: false, motivo: 'Botão "Salvar" está desabilitado no Portal (verifique se "Aulas dadas" está preenchido).' };
        }

        atualizarStatus('executando', '💾 Salvando Frequência...', 'Enviando alterações ao Portal do Professor...');
        btnSalvar.click();
        await aguardarSemLoader(10000);
        await esperar(500);

        const toastErro = document.querySelector('.po-toaster-error .po-toaster-message, .po-toaster-warning .po-toaster-message');
        if (toastErro && estaVisivel(toastErro)) {
            const msgErro = (toastErro.textContent || '').trim();
            return { ok: false, motivo: msgErro || 'O Portal exibiu um alerta ao tentar salvar.' };
        }

        return { ok: true };
    }

    async function salvarEstadoAuto(estado) {
        try {
            if (!estado) {
                await chrome.storage.local.remove(CHAVE_AUTO_ESTADO);
            } else {
                await chrome.storage.local.set({ [CHAVE_AUTO_ESTADO]: estado });
            }
        } catch (e) {}
    }

    function popupPerfilContemUF(popupEl, uf) {
        if (!popupEl || !uf) return false;
        const regexExato = new RegExp(`-\\s*${uf}(?:\\s+Geral)?$`, 'i');
        const blocos = Array.from(popupEl.querySelectorAll('span, div, p, li'));
        for (const el of blocos) {
            if (el.children.length > 2) continue;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (txt && txt.length < 120 && regexExato.test(txt)) return true;
        }
        const linhas = (popupEl.innerText || popupEl.textContent || '')
            .split(/\r?\n/)
            .map(l => l.replace(/\s+/g, ' ').trim());
        return linhas.some(l => regexExato.test(l));
    }

    // =========================================================================
    // MOTOR DE AUTOMAÇÃO NO PORTAL DO PROFESSOR
    // =========================================================================
    async function garantirAmbienteUF(ufAlvo, atualizarStatus) {
        const uf = String(ufAlvo || '').toUpperCase().trim();
        if (!uf || uf === 'SEM_UF') return true;
        if (ultimoAmbienteUFConfirmado === uf && !document.querySelector('edu-select-context po-modal mat-radio-group')) {
            return true;
        }

        const regexUf = new RegExp(`-\\s*${uf}(?:\\s+Geral)?$`, 'i');
        let radioGroup = document.querySelector('edu-select-context po-modal mat-radio-group');

        if (!radioGroup || !estaVisivel(radioGroup)) {
            atualizarStatus('executando', `⏳ Conferindo Ambiente (${uf})...`, 'Verificando filial ativa no perfil...');
            const btnPerfil = document.querySelector('po-toolbar-profile .po-toolbar-profile.po-clickable, po-toolbar-profile .po-toolbar-profile');
            if (btnPerfil) {
                btnPerfil.click();
                const itemAlterar = await aguardarElemento('div.po-item-list[aria-label="Alterar ambiente"]', 2500);
                const popupEl = (itemAlterar && itemAlterar.closest('po-popup, .po-popup, .po-toolbar-profile-popup')) ||
                    document.querySelector('po-popup');
                if (popupPerfilContemUF(popupEl, uf)) {
                    ultimoAmbienteUFConfirmado = uf;
                    btnPerfil.click();
                    await esperar(150);
                    return true;
                }
                if (itemAlterar) {
                    itemAlterar.click();
                    radioGroup = await aguardarElemento('edu-select-context po-modal mat-radio-group', 4500);
                }
            }
        }

        if (!radioGroup) {
            throw new Error(`Não foi possível abrir "Selecione um ambiente" para trocar para ${uf}.`);
        }

        const radios = Array.from(radioGroup.querySelectorAll('mat-radio-button'));
        const alvoRadio = radios.find(r => {
            const txt = (r.textContent || '').replace(/\s+/g, ' ').trim();
            return regexUf.test(txt);
        });

        if (!alvoRadio) {
            throw new Error(`Ambiente para o estado "${uf}" não encontrado na lista deste usuário.`);
        }

        atualizarStatus('executando', `⏳ Selecionando Ambiente (${uf})...`, (alvoRadio.textContent || '').replace(/\s+/g, ' ').trim());
        const inputRadio = alvoRadio.querySelector('input[type="radio"]') || alvoRadio.querySelector('label') || alvoRadio;
        inputRadio.click();
        await esperar(200);

        const botoesModal = Array.from(document.querySelectorAll('edu-select-context po-modal button'));
        const btnConfirmar = botoesModal.find(b => /confirmar/i.test((b.textContent || '').trim()));
        if (!btnConfirmar) {
            throw new Error('Botão "Confirmar" do modal de ambiente não encontrado.');
        }

        // Persiste estado de retomada caso o Portal recarregue a página ao confirmar o ambiente
        await salvarEstadoAuto({
            ativo: true,
            indiceTurma: indiceTurmaAtiva,
            ufConfirmada: uf,
            etapa: 'APOS_AMBIENTE',
            startedAt: Date.now()
        });

        btnConfirmar.click();

        await aguardarElemento(() => !document.querySelector('edu-select-context po-modal mat-radio-group'), 8000);
        await aguardarSemLoader(10000);
        await esperar(1000);
        await aguardarSemLoader(6000);
        ultimoAmbienteUFConfirmado = uf;
        return true;
    }

    async function navegarParaDiarioDeClasse(atualizarStatus) {
        if (cancelarSolicitado) return;
        if (!window.location.hash.includes('/class/diary')) {
            atualizarStatus('executando', '⏳ Abrindo Diário de Classe...', 'Navegando para o Diário de Classe...');
            const linkDiario = document.querySelector('a.po-menu-item-link[aria-label="Diário de classe"], a.po-menu-item-link[href*="diary"]');
            if (linkDiario && estaVisivel(linkDiario)) {
                linkDiario.click();
            } else {
                const btnExpandir = document.querySelector('po-menu button.po-menu-collapse-button, button[aria-label*="Expandir"], po-toolbar button i.an-list')?.closest('button');
                if (btnExpandir) {
                    btnExpandir.click();
                    await esperar(300);
                }
                const linkApos = document.querySelector('a.po-menu-item-link[aria-label="Diário de classe"], a.po-menu-item-link[href*="diary"]');
                if (linkApos && estaVisivel(linkApos)) {
                    linkApos.click();
                } else {
                    window.location.hash = '#/portal/class/diary';
                }
            }
            await aguardarElemento(() => window.location.hash.includes('/class/diary') && document.querySelector('po-table'), 10000);
            await aguardarSemLoader(10000);
            await esperar(400);
        }
    }

    function normalizarCabecalhoData(texto) {
        const m = String(texto || '').match(/(\d{2}\/\d{2})(?:\/(\d{4}))?/);
        return m ? { ddmm: m[1], completa: m[2] ? `${m[1]}/${m[2]}` : '' } : null;
    }

    function obterProfessorLogado() {
        const el = document.querySelector('.po-toolbar-title');
        const txt = (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
        const m = txt.match(/>(.+)$/);
        return m ? m[1].trim() : '';
    }

    function listarTurmasVisiveisNoDiario(tabela) {
        if (!tabela) return { totalLinhas: 0, amostra: [] };
        const ths = Array.from(tabela.querySelectorAll('thead th'));
        const idxTurma = ths.findIndex(th => /turma/i.test(th.textContent || '') || /classcode/i.test(th.getAttribute('data-po-table-column-name') || ''));
        const linhas = Array.from(tabela.querySelectorAll('tbody tr'));
        const codigos = [];
        const vistos = new Set();
        for (const tr of linhas) {
            const tds = Array.from(tr.querySelectorAll('td'));
            if (tds.length === 0) continue;
            const txt = ((idxTurma >= 0 && tds[idxTurma]) ? tds[idxTurma].textContent : tr.textContent) || '';
            const limpo = txt.replace(/\u00A0/g, ' ');
            const tokens = limpo.match(/[0-9A-Z]+(?:\.[0-9A-Z-]+)+/gi) || [];
            for (const tok of tokens) {
                const k = normalizarTurma(tok);
                if (!vistos.has(k)) {
                    vistos.add(k);
                    codigos.push(tok.trim());
                }
            }
        }
        return { totalLinhas: linhas.length, amostra: codigos.slice(0, 12) };
    }

    function acharBotoesFiltro() {
        const botoes = Array.from(document.querySelectorAll('edu-filter po-button-group[data-cy="button-filters"] button, edu-filter .buttons-group button, edu-filter button'));
        const achar = (regex) => botoes.find(b => regex.test((b.textContent || '').trim()) && estaVisivel(b)) ||
            botoes.find(b => regex.test((b.textContent || '').trim())) || null;
        return {
            btnLimpar: achar(/limpar/i),
            btnPesq: achar(/pesquisar/i)
        };
    }

    function botaoDesabilitado(btn) {
        if (!btn) return true;
        if (btn.disabled) return true;
        const poBtn = btn.closest('po-button');
        return Boolean(poBtn && poBtn.getAttribute('p-disabled') === 'true');
    }

    async function garantirFiltrosAbertos(seletorPronto) {
        const localizarAlvo = () => document.querySelector(seletorPronto);
        const existente = localizarAlvo();
        if (existente && estaVisivel(existente)) {
            return existente;
        }

        const acharBotaoAcordeon = () =>
            document.querySelector('edu-filter po-accordion button.po-accordion-item-header-button[aria-label="Filtros"]') ||
            document.querySelector('edu-filter po-accordion button.po-accordion-item-header-button') ||
            document.querySelector('edu-filter .po-accordion-item-header button');

        for (let tentativa = 0; tentativa < 5; tentativa++) {
            if (cancelarSolicitado) return null;
            const btn = acharBotaoAcordeon();
            if (!btn) {
                await esperar(250);
                continue;
            }
            const expandido = btn.getAttribute('aria-expanded') === 'true';
            if (!expandido) {
                if (tentativa < 3) {
                    btn.click();
                } else {
                    const header = btn.querySelector('span, div') || btn.closest('.po-accordion-item-header') || btn;
                    clicarCompleto(header);
                }
            }
            const abriu = await aguardarElemento(() => {
                const b = acharBotaoAcordeon();
                const alvo = localizarAlvo();
                return (alvo && estaVisivel(alvo)) || (b && b.getAttribute('aria-expanded') === 'true' && Boolean(alvo));
            }, 900, 100);
            if (abriu) {
                return localizarAlvo();
            }
        }
        return localizarAlvo();
    }

    function encontrarLinhaNoDiario(turmaAlvo, dataBR) {
        const tabela = document.querySelector('po-table table');
        if (!tabela) return null;

        const ths = Array.from(tabela.querySelectorAll('thead th'));
        const idxTurma = ths.findIndex(th => /turma/i.test(th.textContent || '') || /classcode/i.test(th.getAttribute('data-po-table-column-name') || ''));
        const idxData = ths.findIndex(th => /data\s+da\s+aula/i.test(th.textContent || '') || /date/i.test(th.getAttribute('data-po-table-column-name') || ''));

        const alvoNorm = normalizarTurma(turmaAlvo);
        const linhas = Array.from(tabela.querySelectorAll('tbody tr'));
        let fallbackMatch = null;

        for (const tr of linhas) {
            const tds = Array.from(tr.querySelectorAll('td'));
            if (tds.length === 0) continue;

            const codLinha = ((idxTurma >= 0 && tds[idxTurma])
                ? (tds[idxTurma].textContent || '')
                : tds.map(td => td.textContent || '').join(' ')).replace(/\u00A0/g, ' ');

            let bateTurma = false;
            const tokens = codLinha.match(/[0-9A-Z]+(?:\.[0-9A-Z-]+)+/gi) || [];
            if (idxTurma >= 0) {
                const candidatos = tokens.length > 0 ? [...tokens, codLinha] : [codLinha];
                bateTurma = candidatos.some(tok => normalizarTurma(tok) === alvoNorm);
            } else {
                bateTurma = tokens.some(tok => normalizarTurma(tok) === alvoNorm);
            }

            if (!bateTurma) continue;

            if (dataBR && idxData >= 0 && tds[idxData] && (tds[idxData].textContent || '').includes(dataBR)) {
                return tr;
            }
            if (!fallbackMatch) fallbackMatch = tr;
        }

        return fallbackMatch;
    }

    async function abrirFrequenciaDaTurma(turmaItem, dataBR, atualizarStatus) {
        if (cancelarSolicitado) return;
        await navegarParaDiarioDeClasse(atualizarStatus);
        await aguardarSemLoader(6000);

        let linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);

        if (!linha && dataBR) {
            atualizarStatus('executando', `⏳ Buscando Turma ${turmaItem.turma}...`, `Filtrando Diário de Classe por ${dataBR}...`);
            await garantirFiltrosAbertos('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input');
            const inpData = document.querySelector('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input');
            const { btnPesq } = acharBotoesFiltro();
            if (inpData && btnPesq) {
                definirValorInputAngular(inpData, dataBR);
                await esperar(150);
                btnPesq.click();
                await esperar(400);
                await aguardarSemLoader(8000);
                await esperar(300);
                linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);
            }
        }

        if (!linha) {
            atualizarStatus('executando', `⏳ Varrendo páginas do Diário...`, `Limpando filtro de data e procurando ${turmaItem.turma}...`);
            await garantirFiltrosAbertos('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input, edu-filter po-button-group[data-cy="button-filters"]');
            const { btnLimpar } = acharBotoesFiltro();
            if (btnLimpar) {
                btnLimpar.click();
                await esperar(180);
            }
            // Garante limpeza mesmo quando o botão Limpar não zera o Angular datepicker imediatamente
            const poCleans = Array.from(document.querySelectorAll('edu-filter po-clean'));
            for (const pc of poCleans) {
                const alvoClean = pc.querySelector('span, i, button') || pc;
                if (estaVisivel(alvoClean)) {
                    alvoClean.click();
                    await esperar(80);
                }
            }
            const camposLimpar = Array.from(document.querySelectorAll('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input, edu-filter input[name="termCode"], edu-filter input[name="courseCode"]'));
            for (const inp of camposLimpar) {
                if ((inp.value || '').trim() !== '') {
                    definirValorInputAngular(inp, '');
                    await esperar(80);
                }
            }
            const { btnPesq: btnPesqLimpo } = acharBotoesFiltro();
            if (btnPesqLimpo) {
                btnPesqLimpo.click();
                await esperar(450);
                await aguardarSemLoader(8000);
                await esperar(250);
            }
            linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);

            for (let tentativa = 0; !linha && tentativa < 20 && !cancelarSolicitado; tentativa++) {
                const btnMais = Array.from(document.querySelectorAll('button'))
                    .find(b => /carregar mais resultados/i.test((b.textContent || '').trim()) && !botaoDesabilitado(b));
                if (!btnMais) break;
                const qtdAntes = document.querySelectorAll('po-table table tbody tr').length;
                try { btnMais.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) {}
                btnMais.click();
                const aumentou = await aguardarElemento(() =>
                    document.querySelectorAll('po-table table tbody tr').length > qtdAntes,
                2500, 120);
                if (!aumentou && !botaoDesabilitado(btnMais)) {
                    clicarCompleto(btnMais);
                }
                await aguardarSemLoader(6000);
                await esperar(250);
                linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);
            }
        }

        if (!linha) {
            const resumo = listarTurmasVisiveisNoDiario(document.querySelector('po-table table'));
            const tutoresBase = (cfg && typeof cfg.obterTutoresDaTurma === 'function')
                ? cfg.obterTutoresDaTurma(turmaItem.turma)
                : [];
            const prof = obterProfessorLogado();
            const infoTutor = tutoresBase.length > 0
                ? ` Na base consta com: ${tutoresBase.join(', ')} (o Portal exibe apenas turmas vinculadas ao login${prof ? ` "${prof}"` : ' atual'}).`
                : '';
            const sufixoTurmas = resumo.amostra.length > 0
                ? ` Visíveis (${resumo.totalLinhas} linha(s)): ${resumo.amostra.join(', ')}.`
                : ' Tabela vazia neste ambiente/professor.';
            throw new Error(`Turma "${turmaItem.turma}" não encontrada no Diário de Classe de ${turmaItem.uf || 'atual'}.${infoTutor}${sufixoTurmas}`);
        }

        atualizarStatus('executando', `⏳ Abrindo Frequência...`, `Turma ${turmaItem.turma} localizada.`);
        const tds = Array.from(linha.querySelectorAll('td'));
        const celAcoes = linha.querySelector('td.po-table-column-actions, td.po-table-column-single-action, td:last-child') || tds[tds.length - 1];
        if (!celAcoes) {
            throw new Error('Menu "..." da turma não encontrado.');
        }
        try { celAcoes.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'center' }); } catch (e) {}
        await esperar(200);

        const localizarOpcaoFreq = () => {
            const acharPorRotulo = (sel) => Array.from(document.querySelectorAll(sel))
                .filter(el => estaVisivel(el))
                .find(el => /^frequ[eê]ncia$/i.test((el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()));
            return acharPorRotulo('ul[role="listbox"] div.po-item-list[aria-label], .po-popup div.po-item-list[aria-label], [role="listbox"] span.po-item-list-label') ||
                acharPorRotulo('ul[role="listbox"] li[role="option"], [role="listbox"] [role="option"]');
        };

        const candidatosGatilho = [];
        [
            celAcoes.querySelector('i.an-dots-three, i'),
            celAcoes.querySelector('.po-clickable'),
            celAcoes.querySelector('po-icon, button, [role="button"], span'),
            celAcoes
        ].forEach(c => {
            if (c && !candidatosGatilho.includes(c)) candidatosGatilho.push(c);
        });

        // Prioriza .click() nativo (igual v188) para evitar fechamento prematuro do po-popup por pointerdown
        let opcaoFreq = null;
        for (const gatilho of candidatosGatilho) {
            if (cancelarSolicitado) return;
            gatilho.click();
            opcaoFreq = await aguardarElemento(localizarOpcaoFreq, 900, 100);
            if (opcaoFreq) break;
        }
        if (!opcaoFreq) {
            for (const gatilho of candidatosGatilho) {
                if (cancelarSolicitado) return;
                clicarCompleto(gatilho);
                opcaoFreq = await aguardarElemento(localizarOpcaoFreq, 900, 100);
                if (opcaoFreq) break;
            }
        }

        if (!opcaoFreq) {
            throw new Error('Opção "Frequência" não apareceu no menu da turma.');
        }
        try { opcaoFreq.scrollIntoView({ behavior: 'auto', block: 'nearest' }); } catch (e) {}
        opcaoFreq.click();

        const mudouParaFreq = () =>
            window.location.hash.includes('/class/frequency') &&
            Boolean(document.querySelector('edu-filter, edu-discipline-class-info, edu-table table'));

        let abriu = await aguardarElemento(mudouParaFreq, 1200, 120);
        if (!abriu && estaVisivel(opcaoFreq)) {
            clicarCompleto(opcaoFreq);
            abriu = await aguardarElemento(mudouParaFreq, 1200, 120);
        }
        if (!abriu) {
            const fallbackOpcao = opcaoFreq.closest('li[role="option"]') || opcaoFreq.querySelector('span.po-item-list-label');
            if (fallbackOpcao && fallbackOpcao !== opcaoFreq && estaVisivel(fallbackOpcao)) {
                fallbackOpcao.click();
            }
            abriu = await aguardarElemento(mudouParaFreq, 7600, 150);
        }
        await esperar(350);
        await aguardarSemLoader(8000);
        if (!abriu) {
            throw new Error('A tela de Frequência demorou para carregar.');
        }
        await esperar(400);
    }

    async function garantirFiltrosAbertosFrequencia() {
        return garantirFiltrosAbertos('edu-filter input[matstartdate], edu-filter input[testid="matStartDate"], edu-filter .mat-start-date');
    }

    async function aplicarFiltroDataNaFrequencia(dataBR, etapaMes, atualizarStatus) {
        if (!dataBR || cancelarSolicitado) return;
        const jaTemColunaData = Boolean(document.querySelector(`edu-table table td[data-cy^="x${dataBR}"]`));
        if (jaTemColunaData) {
            return;
        }

        atualizarStatus('executando', `⏳ Buscando Frequência (${dataBR})...`, 'Abrindo Filtros, ajustando Etapa/Data e pesquisando...');
        await aguardarSemLoader(8000);
        await garantirFiltrosAbertosFrequencia();

        const selEtapa = await aguardarElemento('edu-filter select[name="stepCode"]', 2500);
        if (selEtapa) {
            const mesNome = etapaMes && fp ? fp.MESES_PT[etapaMes - 1] : '';
            let op = etapaMes
                ? Array.from(selEtapa.options).find(o =>
                    o.value === String(etapaMes) ||
                    (mesNome && normalizarTexto(o.textContent).includes(mesNome.toUpperCase()))
                )
                : null;
            if (!op && (!selEtapa.value || selEtapa.value === '')) {
                op = Array.from(selEtapa.options).find(o => o.value && !o.disabled);
            }
            if (op && selEtapa.value !== op.value) {
                selEtapa.value = op.value;
                op.selected = true;
                selEtapa.dispatchEvent(new Event('input', { bubbles: true }));
                selEtapa.dispatchEvent(new Event('change', { bubbles: true }));
                await esperar(350);
                await aguardarSemLoader(6000);
                await garantirFiltrosAbertosFrequencia();
            }
        }

        const inpStart = await aguardarElemento('edu-filter input[matstartdate], edu-filter input[testid="matStartDate"], edu-filter .mat-start-date', 3500);
        const inpEnd = await aguardarElemento('edu-filter input[matenddate], edu-filter input[testid="matEndDate"], edu-filter .mat-end-date', 3500);
        if (!inpStart || !inpEnd) {
            throw new Error('Campos de Data (início/fim) não encontrados no filtro de Frequência.');
        }

        const dataISOAlvo = fp ? fp.formatarDataBRParaISO(dataBR) : '';
        if (dataISOAlvo && inpStart.min && inpStart.max && (dataISOAlvo < inpStart.min || dataISOAlvo > inpStart.max)) {
            throw new Error(`A data ${dataBR} está fora do intervalo permitido pela Etapa atual (${inpStart.min} a ${inpStart.max}).`);
        }

        if ((inpStart.value || '').trim() !== dataBR) {
            definirValorInputAngular(inpStart, dataBR);
            await esperar(120);
        }
        if ((inpEnd.value || '').trim() !== dataBR) {
            definirValorInputAngular(inpEnd, dataBR);
            await esperar(150);
        }

        const acharBtnPesq = () => acharBotoesFiltro().btnPesq;

        const btnPesq = await aguardarElemento(() => {
            const b = acharBtnPesq();
            return (b && !botaoDesabilitado(b)) ? b : null;
        }, 3000) || acharBtnPesq();

        if (!btnPesq) {
            throw new Error('Botão "Pesquisar" não encontrado no filtro de Frequência.');
        }
        btnPesq.click();
        await esperar(500);
        await aguardarSemLoader(9000);

        const tabelaCarregouData = () => {
            const linhas = document.querySelectorAll('edu-table table tbody tr').length;
            const col = document.querySelector(`edu-table table td[data-cy^="x${dataBR}"]`);
            if (linhas > 0 && col) return true;
            const ddmm = dataBR.slice(0, 5);
            const headers = Array.from(document.querySelectorAll('edu-table table thead th'));
            const temHeaderData = headers.some(th => (th.textContent || '').includes(ddmm));
            const temSwitch = Boolean(document.querySelector('edu-table table tbody po-switch, edu-table table tbody [role="switch"]'));
            return linhas > 0 && temHeaderData && temSwitch;
        };

        let okTabela = await aguardarElemento(tabelaCarregouData, 3500);

        if (!okTabela) {
            const btnRetry = acharBtnPesq();
            if (btnRetry && !botaoDesabilitado(btnRetry)) {
                clicarCompleto(btnRetry);
                await esperar(450);
                await aguardarSemLoader(9000);
            }
            okTabela = await aguardarElemento(tabelaCarregouData, 6000);
        }

        if (!okTabela) {
            const temLinhas = document.querySelectorAll('edu-table table tbody tr td[data-cy="ra"]').length > 0;
            if (!temLinhas) {
                throw new Error(`A pesquisa para ${dataBR} não retornou alunos/aulas nesta turma.`);
            }
            throw new Error(`Nenhuma coluna/aula encontrada para a data ${dataBR} nesta turma.`);
        }
        await esperar(250);
    }

    function estaSwitchAusente(poSwitch, switchDiv) {
        return Boolean(
            (switchDiv && switchDiv.getAttribute('aria-checked') === 'true') ||
            (poSwitch && poSwitch.classList.contains('switch-checked'))
        );
    }

    async function acionarSwitchPara(td, poSwitch, switchDiv, desejarAusente) {
        if (!switchDiv) return { alterado: false, invalido: true };
        if (switchDiv.getAttribute('aria-disabled') === 'true' || switchDiv.getAttribute('data-inactive-component') === 'true') {
            return { alterado: false, bloqueado: true };
        }
        if (estaSwitchAusente(poSwitch, switchDiv) === desejarAusente) {
            return { alterado: false, jaNoEstado: true };
        }

        const trackEl = td.querySelector('.po-switch-track');
        const toggleEl = td.querySelector('.po-switch-toggle');
        const alvoScroll = trackEl || toggleEl || switchDiv;
        try { alvoScroll.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'center' }); } catch (e) {}
        await esperar(60);

        // Prioriza .click() nativo igual v188 (.po-switch-toggle -> .po-switch-track -> switchDiv); só usa eventos extras como fallback
        const estrategias = [];
        [
            toggleEl ? () => toggleEl.click() : null,
            trackEl ? () => trackEl.click() : null,
            switchDiv ? () => switchDiv.click() : null,
            () => clicarCompleto(trackEl || toggleEl || switchDiv),
            () => {
                switchDiv.focus();
                switchDiv.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', keyCode: 32, which: 32, bubbles: true, cancelable: true }));
                switchDiv.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', keyCode: 32, which: 32, bubbles: true, cancelable: true }));
            }
        ].forEach(fn => {
            if (fn) estrategias.push(fn);
        });

        for (const acionar of estrategias) {
            if (estaSwitchAusente(poSwitch, switchDiv) === desejarAusente) {
                return { alterado: true };
            }
            try { acionar(); } catch (e) {}

            const virou = await aguardarElemento(() =>
                (estaSwitchAusente(poSwitch, switchDiv) === desejarAusente) ? true : null,
            240, 45);
            if (virou) {
                return { alterado: true };
            }
        }

        return {
            alterado: estaSwitchAusente(poSwitch, switchDiv) === desejarAusente,
            falhouToggle: estaSwitchAusente(poSwitch, switchDiv) !== desejarAusente
        };
    }

    function obterCelulasDataLinha(tr, dataBR, indicesHeaderData) {
        const porDataCy = Array.from(tr.querySelectorAll(`td[data-cy^="x${dataBR}"]`));
        if (porDataCy.length > 0) return porDataCy;

        if (indicesHeaderData.length > 0) {
            const tds = Array.from(tr.querySelectorAll('td'));
            const pelasColunas = indicesHeaderData
                .map(idx => tds[idx])
                .filter(td => td && td.querySelector('po-switch, [role="switch"]'));
            if (pelasColunas.length > 0) return pelasColunas;
        }

        const todasX = Array.from(tr.querySelectorAll('td[data-cy^="x"]'));
        if (todasX.length === 1) return todasX;

        const tdsComSwitch = Array.from(tr.querySelectorAll('td')).filter(td => td.querySelector('po-switch, [role="switch"]'));
        if (tdsComSwitch.length === 1) return tdsComSwitch;
        return [];
    }

    async function marcarFaltasNaTabela(turmaItem, dataBR, opcoes, atualizarStatus) {
        const tabela = document.querySelector('edu-table table');
        if (!tabela) throw new Error('Tabela de frequência não encontrada.');

        const ddmm = dataBR ? dataBR.slice(0, 5) : '';
        const indicesHeaderData = [];
        if (ddmm) {
            const firstHeadRow = tabela.querySelector('thead tr');
            if (firstHeadRow) {
                Array.from(firstHeadRow.querySelectorAll('th')).forEach((th, idx) => {
                    const info = normalizarCabecalhoData(th.textContent);
                    if (info && info.ddmm === ddmm) {
                        indicesHeaderData.push(idx);
                    }
                });
            }
        }

        const mapaAlunos = new Map();
        const mapaPorNomeSemRA = new Map();
        (turmaItem.alunos || []).forEach(a => {
            const ra = normalizarRA(a.ra);
            if (ra) {
                mapaAlunos.set(ra, a);
                const semZeros = ra.replace(/^0+/, '');
                if (semZeros && !mapaAlunos.has(semZeros)) {
                    mapaAlunos.set(semZeros, a);
                }
            } else if (a.nome) {
                const nKey = normalizarTexto(a.nome);
                if (nKey) mapaPorNomeSemRA.set(nKey, a);
            }
        });

        const linhas = Array.from(tabela.querySelectorAll('tbody tr'));
        const encontrados = new Set();
        const extrasJaAusentes = [];
        let marcados = 0;
        let jaAusentes = 0;
        let falhasToggle = 0;
        let bloqueados = 0;

        for (let i = 0; i < linhas.length; i++) {
            if (cancelarSolicitado) break;
            const tr = linhas[i];
            const raEl = tr.querySelector('td[data-cy="ra"]');
            const raTexto = normalizarRA(raEl ? raEl.textContent : '');
            const nomeEl = tr.querySelector('td[data-cy="name"]');
            const nomeLinha = nomeEl ? (nomeEl.textContent || '').replace(/\s+/g, ' ').trim() : raTexto;
            if (!raTexto && !nomeLinha) continue;

            let alunoMatch = raTexto ? (mapaAlunos.get(raTexto) || mapaAlunos.get(raTexto.replace(/^0+/, ''))) : null;
            if (!alunoMatch && mapaPorNomeSemRA.size > 0 && nomeLinha) {
                alunoMatch = mapaPorNomeSemRA.get(normalizarTexto(nomeLinha)) || null;
            }

            const celulasData = obterCelulasDataLinha(tr, dataBR, indicesHeaderData);
            if (celulasData.length === 0) continue;

            if (alunoMatch) {
                encontrados.add(normalizarRA(alunoMatch.ra) || normalizarTexto(alunoMatch.nome));
                for (let cIdx = 0; cIdx < celulasData.length; cIdx++) {
                    const td = celulasData[cIdx];
                    const poSwitch = td.querySelector('po-switch');
                    const switchDiv = td.querySelector('div[role="switch"].po-switch-container, [role="switch"]');
                    if (!switchDiv) continue;

                    // Se houver múltiplos horários geminados, aguarda um ciclo após o 1º clique antes de ler o estado do 2º
                    if (cIdx > 0) await esperar(80);

                    const resSw = await acionarSwitchPara(td, poSwitch, switchDiv, true);
                    if (resSw.bloqueado) {
                        bloqueados++;
                    } else if (resSw.jaNoEstado) {
                        jaAusentes++;
                    } else if (resSw.alterado) {
                        marcados++;
                    } else if (resSw.falhouToggle) {
                        falhasToggle++;
                    }
                }
            } else {
                for (let cIdx = 0; cIdx < celulasData.length; cIdx++) {
                    const td = celulasData[cIdx];
                    const poSwitch = td.querySelector('po-switch');
                    const switchDiv = td.querySelector('div[role="switch"].po-switch-container, [role="switch"]');
                    if (!switchDiv) continue;

                    if (estaSwitchAusente(poSwitch, switchDiv)) {
                        if (opcoes.forcarPresente) {
                            if (cIdx > 0) await esperar(80);
                            await acionarSwitchPara(td, poSwitch, switchDiv, false);
                        } else {
                            extrasJaAusentes.push(`${raTexto || 'S/RA'} (${nomeLinha})`);
                        }
                    }
                }
            }
        }

        const naoEncontrados = (turmaItem.alunos || [])
            .filter(a => !encontrados.has(normalizarRA(a.ra) || normalizarTexto(a.nome)))
            .map(a => `${a.ra || 'S/RA'} - ${a.nome}`);

        if (marcados === 0 && jaAusentes === 0 && (falhasToggle > 0 || bloqueados > 0)) {
            const motivo = bloqueados > 0
                ? 'As chaves de frequência estão desabilitadas neste Portal (verifique "Aulas dadas" ou limite da Etapa).'
                : 'O Portal não respondeu ao clique nas chaves (switches) desta tabela.';
            throw new Error(motivo);
        }

        if (filaAtual && Array.isArray(filaAtual.turmas) && filaAtual.turmas[indiceTurmaAtiva]) {
            filaAtual.turmas[indiceTurmaAtiva].marcados = marcados + jaAusentes;
            filaAtual.turmas[indiceTurmaAtiva].naoEncontrados = naoEncontrados;
            filaAtual.turmas[indiceTurmaAtiva].status = (naoEncontrados.length > 0 || falhasToggle > 0) ? 'atencao' : 'marcada';
            await chrome.storage.local.set({ [CHAVE_FILA_PORTAL]: filaAtual });
        }

        let salvoComSucesso = false;
        let erroAoSalvar = '';
        if (falhasToggle > 0) {
            erroAoSalvar = `${falhasToggle} chave(s) não responderam ao clique — revise manualmente antes de salvar.`;
        } else if (opcoes.autoSalvar && naoEncontrados.length === 0) {
            await esperar(200);
            const resSalvar = await executarSalvarFrequencia(atualizarStatus);
            if (resSalvar.ok) {
                salvoComSucesso = true;
                if (filaAtual && filaAtual.turmas[indiceTurmaAtiva]) {
                    filaAtual.turmas[indiceTurmaAtiva].status = 'concluida';
                    await chrome.storage.local.set({ [CHAVE_FILA_PORTAL]: filaAtual });
                }
            } else {
                erroAoSalvar = resSalvar.motivo || 'Falha ao acionar Salvar.';
            }
        }

        return { marcados, jaAusentes, naoEncontrados, extrasJaAusentes, salvoComSucesso, erroAoSalvar };
    }

    // =========================================================================
    // PLANOS DE AULA NO PORTAL DO PROFESSOR
    // =========================================================================
    function textoDe(el) {
        return (el && (el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim();
    }

    function definirValorTextareaAngular(area, valor) {
        if (!area) return;
        const desc = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value');
        area.focus();
        area.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
        if (desc && desc.set) {
            desc.set.call(area, valor);
        } else {
            area.value = valor;
        }
        area.dispatchEvent(new Event('input', { bubbles: true }));
        area.dispatchEvent(new Event('change', { bubbles: true }));
        area.dispatchEvent(new Event('blur', { bubbles: true }));
        area.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }

    function localizarAcaoVisivel(seletores, regexTexto) {
        for (const sel of seletores) {
            const achado = Array.from(document.querySelectorAll(sel))
                .filter(estaVisivel)
                .find(el => regexTexto.test(textoDe(el)));
            if (achado) return achado;
        }
        return null;
    }

    function acharAcordeaoFiltros() {
        return document.querySelector('edu-filter po-accordion button.po-accordion-item-header-button') ||
            Array.from(document.querySelectorAll('button.po-accordion-item-header-button'))
                .find(b => /filtros/i.test(textoDe(b)) && estaVisivel(b)) || null;
    }

    async function abrirFiltrosDoPlano() {
        const campoData = () => document.querySelector('edu-filter input[matstartdate], edu-filter input[testid="matStartDate"], edu-filter .mat-start-date');
        const visivel = campoData();
        if (visivel && estaVisivel(visivel)) return true;

        for (let tentativa = 0; tentativa < 6; tentativa++) {
            if (cancelarSolicitado) return false;
            const btn = acharAcordeaoFiltros();
            if (!btn) {
                await esperar(250);
                continue;
            }
            if (btn.getAttribute('aria-expanded') !== 'true') {
                btn.click();
            }
            const aberto = await aguardarElemento(() => {
                const c = campoData();
                return (c && estaVisivel(c)) ? c : null;
            }, 1200, 100);
            if (aberto) return true;
            await esperar(200);
        }
        return false;
    }

    async function garantirEtapaDoPlano(dataBR) {
        const combo = document.querySelector('edu-filter po-combo input[name="stepCode"]')
            ? document.querySelector('edu-filter po-combo input[name="stepCode"]').closest('po-combo')
            : document.querySelector('edu-filter po-combo');
        if (!combo) return false;
        const inp = combo.querySelector('input');
        if (!inp) return false;
        if ((inp.value || '').trim() !== '') return true;

        const mes = Number(String(dataBR || '').slice(3, 5));
        const nomeMes = mes >= 1 && mes <= 12 && fp && fp.MESES_PT ? fp.MESES_PT[mes - 1] : '';
        if (!nomeMes) return false;

        const seta = combo.querySelector('i.an-caret-down') || combo.querySelector('.po-combo-arrow') || combo.querySelector('.po-field-icon-container-right');
        if (seta) seta.click();

        const opcao = await aguardarElemento(() => {
            const opcoes = Array.from(document.querySelectorAll('li.cdk-option, .po-listbox-item'))
                .filter(estaVisivel)
                .filter(el => normalizarTexto(textoDe(el)).includes(normalizarTexto(nomeMes)));
            return opcoes.length > 0 ? opcoes[0] : null;
        }, 3500, 120);
        if (!opcao) return false;

        const alvo = opcao.querySelector('.po-item-list, .po-listbox-item-label, .po-item-list-label') || opcao;
        alvo.click();
        const aplicou = await aguardarElemento(() =>
            (inp.value || '').trim() !== '' ? true : null,
        2500, 120);
        return Boolean(aplicou);
    }

    async function localizarLinhaDoDiario(turmaItem, dataBR, atualizarStatus) {
        let linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);
        if (linha) return linha;

        atualizarStatus('executando', `⏳ Buscando Turma ${turmaItem.turma}...`, `Filtrando o Diário por ${dataBR}...`);
        await garantirFiltrosAbertos('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input');
        const inpData = document.querySelector('edu-filter input.po-datepicker[name="classDate"], edu-filter po-datepicker input');
        const { btnPesq } = acharBotoesFiltro();
        if (inpData && btnPesq) {
            definirValorInputAngular(inpData, dataBR);
            await esperar(150);
            btnPesq.click();
            await esperar(400);
            await aguardarSemLoader(8000);
            await esperar(250);
            linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);
        }

        for (let tentativa = 0; !linha && tentativa < 20 && !cancelarSolicitado; tentativa++) {
            const btnMais = Array.from(document.querySelectorAll('button'))
                .find(b => /carregar mais resultados/i.test(textoDe(b)) && !botaoDesabilitado(b));
            if (!btnMais) break;
            try { btnMais.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) {}
            btnMais.click();
            await aguardarSemLoader(6000);
            await esperar(250);
            linha = encontrarLinhaNoDiario(turmaItem.turma, dataBR);
        }

        if (!linha) {
            throw new Error(`Turma "${turmaItem.turma}" não encontrada no Diário de Classe.`);
        }
        return linha;
    }

    async function abrirPlanoDaTurma(turmaItem, dataBR, textoPlano, atualizarStatus) {
        if (cancelarSolicitado) return { ok: false, motivo: 'Cancelado.' };
        await navegarParaDiarioDeClasse(atualizarStatus);
        await aguardarSemLoader(6000);
        const linha = await localizarLinhaDoDiario(turmaItem, dataBR, atualizarStatus);

        atualizarStatus('executando', `📝 Abrindo Plano — ${turmaItem.turma}`, 'Abrindo o menu de ações do Diário...');
        const celAcoes = linha.querySelector('td.po-table-column-actions, td.po-table-column-single-action, td:last-child');
        if (!celAcoes) throw new Error('Menu de ações da turma não encontrado no Diário.');

        const candidatos = [];
        [celAcoes.querySelector('i.an-dots-three, i'), celAcoes.querySelector('.po-clickable'), celAcoes.querySelector('button, [role="button"], span'), celAcoes]
            .forEach(c => { if (c && !candidatos.includes(c)) candidatos.push(c); });

        const acharOpcaoPlano = () => Array.from(document.querySelectorAll('po-popup *, [role="listbox"] *'))
            .filter(estaVisivel)
            .filter(el => /^plano de aula$/i.test(textoDe(el)))
            .pop() || null;

        let opcao = null;
        for (const gatilho of candidatos) {
            if (cancelarSolicitado) return { ok: false, motivo: 'Cancelado.' };
            gatilho.click();
            opcao = await aguardarElemento(acharOpcaoPlano, 900, 100);
            if (opcao) break;
        }
        if (!opcao) throw new Error('Opção "Plano de aula" não apareceu no menu da turma.');
        try { opcao.scrollIntoView({ behavior: 'auto', block: 'nearest' }); } catch (e) {}
        opcao.click();

        const entrouNoPlano = () => window.location.hash.includes('/class/lessonPlan') && document.querySelector('edu-filter');
        const abriu = await aguardarElemento(entrouNoPlano, 8000, 150);
        if (!abriu) {
            const fallback = opcao.closest('li[role="option"]') || opcao.closest('.po-item-list');
            if (fallback && fallback !== opcao) fallback.click();
        }
        const carregou = abriu || await aguardarElemento(entrouNoPlano, 6000, 150);
        if (!carregou) throw new Error('A tela de Plano de aula não carregou.');

        await esperar(400);
        await aguardarSemLoader(8000);
        return preencherPlanoNaTelaAtual(dataBR, textoPlano, atualizarStatus);
    }

    async function preencherPlanoNaTelaAtual(dataBR, textoPlano, atualizarStatus) {
        if (cancelarSolicitado) return { ok: false, motivo: 'Cancelado.' };
        atualizarStatus('executando', '📝 Preparando Plano de Aula...', 'Abrindo Filtros e ajustando a data...');

        await abrirFiltrosDoPlano();
        await garantirEtapaDoPlano(dataBR);
        const inpStart = await aguardarElemento('edu-filter input[matstartdate], edu-filter input[testid="matStartDate"], edu-filter .mat-start-date', 5000);
        const inpEnd = await aguardarElemento('edu-filter input[matenddate], edu-filter input[testid="matEndDate"], edu-filter .mat-end-date', 3500);
        if (!inpStart || !inpEnd) {
            throw new Error('Campos de Data do filtro de Plano de aula não encontrados.');
        }
        if ((inpStart.value || '').trim() !== dataBR) {
            definirValorInputAngular(inpStart, dataBR);
            await esperar(120);
        }
        if ((inpEnd.value || '').trim() !== dataBR) {
            definirValorInputAngular(inpEnd, dataBR);
            await esperar(150);
        }

        const btnPesq = acharBotoesFiltro().btnPesq;
        if (!btnPesq) throw new Error('Botão "Pesquisar" não encontrado no filtro do Plano de aula.');
        btnPesq.click();
        await esperar(500);
        await aguardarSemLoader(9000);

        const linhasPlano = () => Array.from(document.querySelectorAll('po-table tbody tr.po-table-row'));
        let linhas = await aguardarElemento(() => {
            const l = linhasPlano();
            return l.length > 0 ? l : null;
        }, 6000);
        if (!linhas) {
            const btnRetry = acharBotoesFiltro().btnPesq;
            if (btnRetry && !botaoDesabilitado(btnRetry)) {
                btnRetry.click();
                await esperar(450);
                await aguardarSemLoader(9000);
            }
            linhas = await aguardarElemento(() => {
                const l = linhasPlano();
                return l.length > 0 ? l : null;
            }, 6000);
        }
        if (!linhas) {
            throw new Error(`Nenhum plano de aula gerado para esta turma em ${dataBR}.`);
        }

        let totalEditados = 0;
        const maxRodadas = linhas.length + 2;
        for (let rodada = 0; rodada < maxRodadas && !cancelarSolicitado; rodada++) {
            const pendente = linhasPlano().find(tr => !textoDe(tr).includes(textoPlano));
            if (!pendente) break;

            const acaoEditar = Array.from(pendente.querySelectorAll('.po-table-single-action, .po-clickable, button, a'))
                .filter(estaVisivel)
                .find(el => /^editar$/i.test(textoDe(el)));
            if (!acaoEditar) {
                throw new Error('Ação "Editar" do plano não encontrada.');
            }
            try { acaoEditar.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) {}
            acaoEditar.click();

            const area = await aguardarElemento(() => {
                return document.querySelector('edu-lesson-plan-edit po-textarea[formcontrolname="effectiveContent"] textarea, edu-lesson-plan-edit textarea[formcontrolname="effectiveContent"]');
            }, 6000);
            if (!area) throw new Error('O modal de edição do plano não abriu.');
            if (area.disabled) throw new Error('O campo "Conteúdo realizado" está bloqueado neste plano.');

            atualizarStatus('executando', '📝 Preenchendo "Conteúdo realizado"...', textoPlano);
            definirValorTextareaAngular(area, textoPlano);
            await esperar(300);

            const btnSalvarPlano = localizarAcaoVisivel(
                ['edu-lesson-plan-edit button.po-button', 'edu-lesson-plan-edit po-button button'],
                /^salvar$/i
            );
            if (!btnSalvarPlano || btnSalvarPlano.disabled) {
                throw new Error('Botão "Salvar" do plano não encontrado ou desabilitado.');
            }
            btnSalvarPlano.click();

            const modalFechou = await aguardarElemento(() => {
                const modal = document.querySelector('edu-lesson-plan-edit');
                return (modal && estaVisivel(modal)) ? null : true;
            }, 8000, 150);

            const toastErro = document.querySelector('.po-toaster-error .po-toaster-message, .po-toaster-warning .po-toaster-message');
            if (toastErro && estaVisivel(toastErro)) {
                throw new Error(textoDe(toastErro) || 'O Portal recusou o salvamento do plano.');
            }
            if (!modalFechou) {
                throw new Error('O modal do plano não fechou após salvar (verifique o preenchimento).');
            }
            await aguardarElemento(() =>
                linhasPlano().some(tr => textoDe(tr).includes(textoPlano)) ? true : null,
            3000, 120);
            totalEditados++;
            await esperar(300);
            await aguardarSemLoader(6000);
        }

        if (totalEditados === 0) {
            return { ok: true, editados: 0, jaPreenchido: true };
        }
        return { ok: true, editados: totalEditados };
    }

    async function carregarDiarioCompleto(atualizarStatus) {
        await navegarParaDiarioDeClasse(atualizarStatus);
        await aguardarSemLoader(6000);
        await esperar(350);
        for (let tentativa = 0; tentativa < 8 && !cancelarSolicitado; tentativa++) {
            const btnMais = Array.from(document.querySelectorAll('button'))
                .find(b => /carregar mais resultados/i.test(textoDe(b)) && !botaoDesabilitado(b));
            if (!btnMais) break;
            const qtdAntes = document.querySelectorAll('po-table table tbody tr').length;
            try { btnMais.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) {}
            btnMais.click();
            const aumentou = await aguardarElemento(() =>
                document.querySelectorAll('po-table table tbody tr').length > qtdAntes,
            3000, 120);
            if (!aumentou) break;
            await aguardarSemLoader(6000);
            await esperar(250);
        }
    }

    function snapshotLinhasDoDia(dataBR) {
        const tabela = document.querySelector('po-table table');
        if (!tabela) return [];
        const ths = Array.from(tabela.querySelectorAll('thead th'));
        const idxPorTexto = (regex) => ths.findIndex(th => regex.test(textoDe(th)));
        const idxTurma = idxPorTexto(/turma/i);
        const idxData = idxPorTexto(/data da aula/i);
        const idxConteudo = idxPorTexto(/conteúdo da aula lançado/i);
        const vistos = new Map();
        for (const tr of tabela.querySelectorAll('tbody tr.po-table-row')) {
            const tds = Array.from(tr.querySelectorAll('td'));
            if (tds.length === 0) continue;
            const dataTxt = idxData >= 0 && tds[idxData] ? textoDe(tds[idxData]) : '';
            if (dataTxt !== dataBR) continue;
            const turmaTxt = idxTurma >= 0 && tds[idxTurma] ? textoDe(tds[idxTurma]) : textoDe(tr);
            const tokens = turmaTxt.match(/[0-9A-Z]+(?:\.[0-9A-Z-]+)+/gi) || [];
            const codTurma = tokens[0] || '';
            if (!codTurma) continue;
            const conteudo = idxConteudo >= 0 && tds[idxConteudo] ? textoDe(tds[idxConteudo]) : '';
            const atual = vistos.get(codTurma);
            if (!atual) {
                vistos.set(codTurma, { turma: codTurma, uf: '', conteudo });
            } else if (conteudo !== 'Sim') {
                atual.conteudo = conteudo;
            }
        }
        return Array.from(vistos.values());
    }

    async function lancarPlanosDoDia(dataBR, textoPlano, atualizarStatus) {
        await carregarDiarioCompleto(atualizarStatus);
        const linhas = snapshotLinhasDoDia(dataBR);
        if (linhas.length === 0) {
            throw new Error(`Nenhuma aula encontrada no Diário para ${dataBR}.`);
        }
        const pendentes = linhas.filter(l => !/^sim$/i.test(l.conteudo));
        const jaLancados = linhas.length - pendentes.length;
        const falhas = [];
        let salvos = 0;

        for (let i = 0; i < pendentes.length && !cancelarSolicitado; i++) {
            const item = pendentes[i];
            atualizarStatus('executando', `📝 Plano ${i + 1}/${pendentes.length} — ${item.turma}`, 'Abrindo o plano e preenchendo "Conteúdo realizado"...');
            try {
                const res = await abrirPlanoDaTurma(item, dataBR, textoPlano, atualizarStatus);
                if (res && res.ok) salvos++;
                else falhas.push(`${item.turma}: ${(res && res.motivo) || 'não salvo'}`);
            } catch (err) {
                falhas.push(`${item.turma}: ${err && err.message ? err.message : 'erro'}`);
            }
        }

        let restantes = [];
        if (!cancelarSolicitado) {
            try {
                await carregarDiarioCompleto(atualizarStatus);
                const pend = () => snapshotLinhasDoDia(dataBR).filter(l => !/^sim$/i.test(l.conteudo)).map(l => l.turma);
                restantes = pend();
                if (restantes.length > 0) {
                    await esperar(1500);
                    restantes = pend();
                }
            } catch (e) {}
        }

        return { total: linhas.length, jaLancados, salvos, falhas, restantes, cancelado: cancelarSolicitado };
    }

    // =========================================================================
    // PAINEL FLUTUANTE NO PORTAL DO PROFESSOR
    // =========================================================================
    function montarPainelPortal() {
        if (document.getElementById('dema-portal-panel')) return null;

        const painel = document.createElement('div');
        painel.id = 'dema-portal-panel';
        painel.style.cssText = `
            position: fixed; bottom: 16px; right: 16px; z-index: 999999;
            width: 345px; max-height: 85vh; background: #ffffff;
            border: 1px solid #cbd5e1; border-radius: 12px;
            box-shadow: 0 10px 28px rgba(15, 23, 42, 0.22);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            color: #0f172a; overflow: hidden; display: flex; flex-direction: column;
        `;

        const header = document.createElement('div');
        header.style.cssText = `
            background: #001ae6; color: #ffffff; padding: 10px 12px;
            display: flex; justify-content: space-between; align-items: center; gap: 8px;
        `;
        const titulo = document.createElement('span');
        titulo.style.cssText = 'font-weight: 800; font-size: 12.5px;';
        titulo.textContent = '🎓 Assistente de Faltas • Portal';

        const headerAcoes = document.createElement('div');
        headerAcoes.style.cssText = 'display:flex; align-items:center; gap:5px;';

        const btnAtualizarFila = document.createElement('button');
        btnAtualizarFila.type = 'button';
        btnAtualizarFila.title = 'Recarregar fila da Central de Faltas e atualizar estado da tela';
        btnAtualizarFila.textContent = '🔄 Atualizar';
        btnAtualizarFila.style.cssText = 'background:rgba(255,255,255,0.2); border:none; color:#fff; border-radius:4px; cursor:pointer; padding:2px 7px; font-weight:700; font-size:11px;';

        const btnMin = document.createElement('button');
        btnMin.type = 'button';
        btnMin.style.cssText = 'background:rgba(255,255,255,0.2); border:none; color:#fff; border-radius:4px; cursor:pointer; padding:2px 8px; font-weight:bold;';
        headerAcoes.appendChild(btnAtualizarFila);
        headerAcoes.appendChild(btnMin);
        header.appendChild(titulo);
        header.appendChild(headerAcoes);

        const corpo = document.createElement('div');
        corpo.style.cssText = 'padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; overflow-y: auto;';

        const telaBadge = document.createElement('div');
        telaBadge.style.cssText = 'font-size: 11px; font-weight: 700; color: #1e40af; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 5px 8px;';

        const resumoFila = document.createElement('div');
        resumoFila.style.cssText = 'font-size: 11.5px; color: #334155;';

        const listaTurmas = document.createElement('div');
        listaTurmas.style.cssText = 'display: flex; flex-direction: column; gap: 4px; max-height: 170px; overflow-y: auto;';

        const criarBotao = (txt, bg) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = txt;
            b.style.cssText = `background:${bg}; color:#fff; border:none; border-radius:7px; padding:8px 10px; font-weight:700; font-size:12px; cursor:pointer; width:100%;`;
            return b;
        };

        const btnAutoTurma = criarBotao('▶️ Automatizar Turma Selecionada', '#001ae6');
        const btnPararAuto = criarBotao('⏹️ Parar Automação', '#dc2626');
        btnPararAuto.style.display = 'none';
        const btnMarcarTela = criarBotao('⚡ Marcar Faltas nesta Tela', '#15803d');
        const btnSalvarTela = criarBotao('💾 Salvar Frequência', '#e65100');
        const btnAbrirPlanos = criarBotao('📝 Lançar Conteúdo Realizado (Planos)', '#6d28d9');
        const btnCentral = criarBotao('📋 Abrir Central de Faltas', '#0f766e');

        const visor = document.createElement('div');
        visor.style.cssText = 'font-size: 11.5px; background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #64748b; border-radius: 6px; padding: 7px 8px; line-height: 1.35;';
        const visorTit = document.createElement('div');
        visorTit.style.fontWeight = '800';
        const visorDet = document.createElement('div');
        visorDet.style.color = '#475569';
        visor.appendChild(visorTit);
        visor.appendChild(visorDet);

        function atualizarStatus(tipo, tit, det = '') {
            const cores = { executando: '#001ae6', sucesso: '#16a34a', erro: '#dc2626', pronto: '#64748b' };
            visor.style.borderLeftColor = cores[tipo] || '#64748b';
            visorTit.textContent = tit;
            visorDet.textContent = det;
        }

        let controleArraste = null;

        function aplicarMinimizacao(min) {
            corpo.style.display = min ? 'none' : 'flex';
            btnMin.textContent = min ? '➕' : '—';
            try { localStorage.setItem(CHAVE_PAINEL_MIN, min ? '1' : '0'); } catch (e) {}
            if (controleArraste) controleArraste.ajustarLimites();
        }

        btnMin.addEventListener('click', () => {
            const atual = corpo.style.display === 'none';
            aplicarMinimizacao(!atual);
        });
        try {
            aplicarMinimizacao(localStorage.getItem(CHAVE_PAINEL_MIN) === '1');
        } catch (e) {
            aplicarMinimizacao(false);
        }

        function atualizarUI() {
            const tela = detectarTelaAtual();
            telaBadge.textContent = `📍 Tela: ${tela.rotulo}`;

            btnPararAuto.style.display = operacaoAtiva ? 'block' : 'none';
            listaTurmas.textContent = '';

            if (!filaAtual || !Array.isArray(filaAtual.turmas) || filaAtual.turmas.length === 0) {
                resumoFila.textContent = 'Nenhuma fila carregada. Importe o .xls na Central de Faltas.';
                btnAutoTurma.disabled = true;
                btnMarcarTela.disabled = true;
                btnAbrirPlanos.disabled = operacaoAtiva;
                btnAutoTurma.style.opacity = '0.55';
                btnMarcarTela.style.opacity = '0.55';
                btnAbrirPlanos.style.opacity = btnAbrirPlanos.disabled ? '0.55' : '1';
                btnSalvarTela.style.display = 'none';
                return;
            }

            if (indiceTurmaAtiva >= filaAtual.turmas.length) indiceTurmaAtiva = 0;

            if (tela.tipo === 'FREQUENCIA' && tela.codTurma) {
                const normTela = normalizarTurma(tela.codTurma);
                if (normTela !== ultimoCodTurmaNaTela) {
                    ultimoCodTurmaNaTela = normTela;
                    const idxMatch = filaAtual.turmas.findIndex(t => normalizarTurma(t.turma) === normTela);
                    if (idxMatch >= 0 && !operacaoAtiva) indiceTurmaAtiva = idxMatch;
                }
            } else if (tela.tipo !== 'FREQUENCIA') {
                ultimoCodTurmaNaTela = '';
            }

            const concluidas = filaAtual.turmas.filter(t => t.status === 'concluida').length;
            resumoFila.textContent = `📅 Data: ${filaAtual.dataAula} (Etapa ${filaAtual.etapaMes || '—'}) • ${concluidas}/${filaAtual.turmas.length} concluída(s)`;

            btnAutoTurma.disabled = operacaoAtiva;
            btnMarcarTela.disabled = operacaoAtiva || tela.tipo !== 'FREQUENCIA';
            btnAbrirPlanos.disabled = operacaoAtiva;
            btnAutoTurma.style.opacity = btnAutoTurma.disabled ? '0.55' : '1';
            btnMarcarTela.style.opacity = btnMarcarTela.disabled ? '0.55' : '1';
            btnAbrirPlanos.style.opacity = btnAbrirPlanos.disabled ? '0.55' : '1';

            const btnSalvarNativo = obterBotaoSalvarNativo();
            btnSalvarTela.style.display = (tela.tipo === 'FREQUENCIA' && btnSalvarNativo) ? 'block' : 'none';

            filaAtual.turmas.forEach((t, idx) => {
                const item = document.createElement('button');
                item.type = 'button';
                const ativo = idx === indiceTurmaAtiva;
                item.style.cssText = `
                    text-align: left; width: 100%; padding: 6px 8px; border-radius: 6px; cursor: pointer;
                    font-size: 11.5px; display: flex; justify-content: space-between; align-items: center; gap: 6px;
                    background: ${ativo ? '#eef2ff' : '#f8fafc'};
                    border: 1px solid ${ativo ? '#4f46e5' : '#cbd5e1'};
                    color: #0f172a;
                `;
                const esq = document.createElement('span');
                esq.style.fontWeight = ativo ? '800' : '600';
                esq.textContent = `${t.uf} • ${t.turma} (${t.alunos.length})`;

                const dir = document.createElement('span');
                const mapaStatus = {
                    pendente: '⏳ Pendente',
                    marcada: '📝 Marcada',
                    concluida: '✅ Salva',
                    atencao: '⚠️ Conferir'
                };
                dir.textContent = mapaStatus[t.status] || '⏳ Pendente';
                dir.style.fontSize = '10.5px';

                item.appendChild(esq);
                item.appendChild(dir);
                item.addEventListener('click', () => {
                    if (operacaoAtiva) return;
                    indiceTurmaAtiva = idx;
                    atualizarUI();
                });
                listaTurmas.appendChild(item);
            });
            if (controleArraste) controleArraste.ajustarLimites();
        }

        function exibirResumoMarcacao(res) {
            const partes = [`+${res.marcados} A`, `${res.jaAusentes} já em A`];
            if (res.naoEncontrados.length > 0) partes.push(`${res.naoEncontrados.length} não encontrado(s)`);
            if (res.extrasJaAusentes.length > 0) partes.push(`${res.extrasJaAusentes.length} extra(s) já em A`);

            if (res.naoEncontrados.length > 0) {
                atualizarStatus('erro', `⚠️ Atenção (${partes.join(' • ')})`, `RAs não encontrados: ${res.naoEncontrados.join(', ')} — confira e salve manualmente.`);
            } else if (res.erroAoSalvar) {
                atualizarStatus('erro', `⚠️ Marcado (${partes.join(' • ')}), mas não salvou`, res.erroAoSalvar);
            } else if (res.salvoComSucesso) {
                const proxIdx = filaAtual && Array.isArray(filaAtual.turmas)
                    ? filaAtual.turmas.findIndex((t, i) => i !== indiceTurmaAtiva && t.status !== 'concluida')
                    : -1;
                if (proxIdx >= 0) {
                    indiceTurmaAtiva = proxIdx;
                    atualizarStatus('sucesso', '✅ Marcado e Salvo!', `${partes.join(' • ')}. Próxima selecionada: ${filaAtual.turmas[proxIdx].uf} • ${filaAtual.turmas[proxIdx].turma}`);
                } else {
                    atualizarStatus('sucesso', '✅ Marcado e Salvo!', partes.join(' • '));
                }
            } else {
                atualizarStatus('sucesso', '✅ Faltas Marcadas (Revise e Salve)', `${partes.join(' • ')}. Clique em Salvar para confirmar.`);
            }
        }

        async function executarFluxoTurma(turmaItem, pularTrocaAmbiente = false) {
            if (!pularTrocaAmbiente) {
                await garantirAmbienteUF(turmaItem.uf, atualizarStatus);
            }
            if (cancelarSolicitado) return;

            const tela = detectarTelaAtual();
            const jaNaMesmaTurma = tela.tipo === 'FREQUENCIA' && tela.codTurma &&
                normalizarTurma(tela.codTurma) === normalizarTurma(turmaItem.turma);
            if (!jaNaMesmaTurma) {
                await abrirFrequenciaDaTurma(turmaItem, filaAtual.dataAula, atualizarStatus);
            }
            if (cancelarSolicitado) return;

            await aplicarFiltroDataNaFrequencia(filaAtual.dataAula, filaAtual.etapaMes, atualizarStatus);
            if (cancelarSolicitado) return;

            const res = await marcarFaltasNaTabela(turmaItem, filaAtual.dataAula, {
                autoSalvar: false,
                forcarPresente: false
            }, atualizarStatus);
            exibirResumoMarcacao(res);
        }

        async function executarComTrava(fn) {
            if (operacaoAtiva || !filaAtual || !filaAtual.turmas[indiceTurmaAtiva]) return;
            operacaoAtiva = true;
            cancelarSolicitado = false;
            atualizarUI();
            try {
                await fn(filaAtual.turmas[indiceTurmaAtiva]);
            } catch (err) {
                if (!cancelarSolicitado) {
                    atualizarStatus('erro', '❌ Falha na Execução', err && err.message ? err.message : 'Erro inesperado.');
                }
            } finally {
                await salvarEstadoAuto(null);
                operacaoAtiva = false;
                atualizarUI();
            }
        }

        async function executarComTravaLivre(fn) {
            if (operacaoAtiva) return;
            operacaoAtiva = true;
            cancelarSolicitado = false;
            atualizarUI();
            try {
                await fn();
            } catch (err) {
                if (!cancelarSolicitado) {
                    atualizarStatus('erro', '❌ Falha nos Planos', err && err.message ? err.message : 'Erro inesperado.');
                }
            } finally {
                await salvarEstadoAuto(null);
                operacaoAtiva = false;
                atualizarUI();
            }
        }

        btnAutoTurma.addEventListener('click', () => executarComTrava(async (turmaItem) => {
            await executarFluxoTurma(turmaItem, false);
        }));

        btnPararAuto.addEventListener('click', async () => {
            cancelarSolicitado = true;
            await salvarEstadoAuto(null);
            atualizarStatus('pronto', '⏹️ Automação Interrompida', 'Execução cancelada pelo usuário.');
        });

        btnMarcarTela.addEventListener('click', () => executarComTrava(async (turmaItem) => {
            const tela = detectarTelaAtual();
            if (tela.codTurma && normalizarTurma(tela.codTurma) !== normalizarTurma(turmaItem.turma)) {
                const prosseguir = window.confirm(`A turma aberta na tela (${tela.codTurma}) é diferente da selecionada na fila (${turmaItem.turma}).\n\nDeseja aplicar as faltas da turma "${turmaItem.turma}" mesmo assim?`);
                if (!prosseguir) {
                    atualizarStatus('pronto', '⏹️ Ação Cancelada', 'Selecione na fila a turma correspondente à tela aberta.');
                    return;
                }
            }
            await aplicarFiltroDataNaFrequencia(filaAtual.dataAula, filaAtual.etapaMes, atualizarStatus);
            if (cancelarSolicitado) return;
            const res = await marcarFaltasNaTabela(turmaItem, filaAtual.dataAula, {
                autoSalvar: false,
                forcarPresente: false
            }, atualizarStatus);
            exibirResumoMarcacao(res);
        }));

        btnSalvarTela.addEventListener('click', async () => {
            const res = await executarSalvarFrequencia(atualizarStatus);
            if (!res.ok) {
                atualizarStatus('erro', '❌ Não foi possível salvar', res.motivo || 'Erro ao salvar.');
                return;
            }
            if (filaAtual && filaAtual.turmas[indiceTurmaAtiva]) {
                filaAtual.turmas[indiceTurmaAtiva].status = 'concluida';
                await chrome.storage.local.set({ [CHAVE_FILA_PORTAL]: filaAtual });
                const turmaSalva = filaAtual.turmas[indiceTurmaAtiva].turma;
                const proxIdx = filaAtual.turmas.findIndex((t, i) => i !== indiceTurmaAtiva && t.status !== 'concluida');
                if (proxIdx >= 0) {
                    indiceTurmaAtiva = proxIdx;
                    atualizarStatus('sucesso', '✅ Salvo com sucesso!', `Turma ${turmaSalva} salva. Próxima selecionada: ${filaAtual.turmas[proxIdx].uf} • ${filaAtual.turmas[proxIdx].turma}`);
                } else {
                    atualizarStatus('sucesso', '✅ Salvo com sucesso!', `Turma ${turmaSalva} marcada como concluída.`);
                }
                atualizarUI();
            }
        });

        btnAbrirPlanos.addEventListener('click', () => {
            if (operacaoAtiva) {
                atualizarStatus('executando', '⏳ Aguarde a automação atual', 'Finalize ou pare a automação de faltas antes de abrir a tela de planos.');
                return;
            }
            if (window.DEMA_PLANOS_UI && typeof window.DEMA_PLANOS_UI.abrirTelaPlanos === 'function') {
                window.DEMA_PLANOS_UI.abrirTelaPlanos();
            } else {
                atualizarStatus('erro', '⚠️ Recarregue a página (F5)', 'A extensão foi atualizada no Chrome. Dê F5 nesta aba do Portal.');
            }
        });

        btnCentral.addEventListener('click', () => {
            chrome.runtime.sendMessage({ tipo: 'ABRIR_CENTRAL_FALTAS' });
        });

        async function recarregarFilaManual() {
            if (operacaoAtiva) return;
            const idAnterior = (filaAtual && Array.isArray(filaAtual.turmas) && filaAtual.turmas[indiceTurmaAtiva])
                ? filaAtual.turmas[indiceTurmaAtiva].id
                : '';
            btnAtualizarFila.disabled = true;
            btnAtualizarFila.style.opacity = '0.6';
            try {
                const res = await chrome.storage.local.get(CHAVE_FILA_PORTAL);
                filaAtual = res && res[CHAVE_FILA_PORTAL] ? res[CHAVE_FILA_PORTAL] : null;
                ultimoCodTurmaNaTela = '';
                ultimoAmbienteUFConfirmado = '';
                if (filaAtual && Array.isArray(filaAtual.turmas) && idAnterior) {
                    const idxPreservado = filaAtual.turmas.findIndex(t => t.id === idAnterior);
                    indiceTurmaAtiva = idxPreservado >= 0 ? idxPreservado : 0;
                } else {
                    indiceTurmaAtiva = 0;
                }
                atualizarUI();
                if (filaAtual && Array.isArray(filaAtual.turmas) && filaAtual.turmas.length > 0) {
                    atualizarStatus('sucesso', '🔄 Fila Atualizada', `${filaAtual.turmas.length} turma(s) carregada(s) para ${filaAtual.dataAula || '—'}.`);
                } else {
                    atualizarStatus('pronto', '🔄 Fila Atualizada', 'Nenhuma turma na fila. Importe o .xls na Central de Faltas.');
                }
            } catch (e) {
                atualizarStatus('erro', '⚠️ Recarregue a página (F5)', 'A extensão foi atualizada no Chrome. Dê F5 nesta aba do Portal.');
            } finally {
                btnAtualizarFila.disabled = false;
                btnAtualizarFila.style.opacity = '1';
            }
        }

        btnAtualizarFila.addEventListener('click', recarregarFilaManual);

        document.addEventListener('click', async (ev) => {
            const alvo = ev.target && ev.target.closest ? ev.target.closest('.po-page-header-actions button.po-button') : null;
            if (alvo && /salvar/i.test((alvo.textContent || '').trim()) && ev.isTrusted) {
                if (filaAtual && filaAtual.turmas[indiceTurmaAtiva] && filaAtual.turmas[indiceTurmaAtiva].status === 'marcada') {
                    filaAtual.turmas[indiceTurmaAtiva].status = 'concluida';
                    await chrome.storage.local.set({ [CHAVE_FILA_PORTAL]: filaAtual });
                    atualizarUI();
                }
            }
        }, true);

        corpo.appendChild(telaBadge);
        corpo.appendChild(resumoFila);
        corpo.appendChild(listaTurmas);
        corpo.appendChild(btnAutoTurma);
        corpo.appendChild(btnPararAuto);
        corpo.appendChild(btnMarcarTela);
        corpo.appendChild(btnSalvarTela);
        corpo.appendChild(btnAbrirPlanos);
        corpo.appendChild(btnCentral);
        corpo.appendChild(visor);

        painel.appendChild(header);
        painel.appendChild(corpo);
        document.body.appendChild(painel);
        if (window.DEMA_PANEL_DRAG && typeof window.DEMA_PANEL_DRAG.ativar === 'function') {
            controleArraste = window.DEMA_PANEL_DRAG.ativar(painel, header, 'dema_portal_painel_pos_v1');
        }

        atualizarStatus('pronto', '🟢 Pronto para Uso', 'Selecione uma turma da fila ou abra a Central de Faltas.');
        atualizarUI();

        window.addEventListener('hashchange', () => setTimeout(atualizarUI, 250));
        setInterval(() => {
            if (!operacaoAtiva && document.body.contains(painel)) atualizarUI();
        }, 1800);

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && changes[CHAVE_FILA_PORTAL]) {
                filaAtual = changes[CHAVE_FILA_PORTAL].newValue || null;
                if (!operacaoAtiva) indiceTurmaAtiva = 0;
                atualizarUI();
            }
        });

        return { atualizarStatus, atualizarUI, executarComTrava, executarFluxoTurma };
    }

    async function iniciar() {
        let autoEstado = null;
        try {
            const res = await chrome.storage.local.get([CHAVE_FILA_PORTAL, CHAVE_AUTO_ESTADO]);
            filaAtual = res && res[CHAVE_FILA_PORTAL] ? res[CHAVE_FILA_PORTAL] : null;
            autoEstado = res && res[CHAVE_AUTO_ESTADO] ? res[CHAVE_AUTO_ESTADO] : null;
        } catch (e) {}

        if (autoEstado && typeof autoEstado.indiceTurma === 'number') {
            indiceTurmaAtiva = autoEstado.indiceTurma;
        }

        const ctrl = montarPainelPortal();

        // Retoma fluxo caso a troca de ambiente tenha recarregado o Portal do Professor
        if (ctrl && autoEstado && autoEstado.ativo && (Date.now() - (autoEstado.startedAt || 0)) < TTL_AUTO_ESTADO_MS && filaAtual && filaAtual.turmas && filaAtual.turmas[indiceTurmaAtiva]) {
            if (autoEstado.ufConfirmada) {
                ultimoAmbienteUFConfirmado = autoEstado.ufConfirmada;
            }
            ctrl.atualizarStatus('executando', '⏳ Retomando após troca de ambiente...', 'Aguardando carregamento do Portal...');
            await aguardarElemento('po-menu a.po-menu-item-link, po-toolbar-profile', 10000);
            await aguardarSemLoader(10000);
            await esperar(500);
            ctrl.executarComTrava(async (turmaItem) => {
                await ctrl.executarFluxoTurma(turmaItem, true);
            });
        } else if (autoEstado) {
            await salvarEstadoAuto(null);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
