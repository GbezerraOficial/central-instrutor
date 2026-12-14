(function () {
    'use strict';

    if (window.__DEMA_PORTAL_PLANOS__) return;
    window.__DEMA_PORTAL_PLANOS__ = true;

    const fp = window.DEMA_FALTAS_PARSER;
    const CHAVE_PREF_TEXTO_PLANO = 'dema_portal_pref_texto_plano';
    const TEXTO_PLANO_PADRAO = 'Conteúdo Realizado';
    const API_PORTAL_RAIZ = 'https://portal.rpa.org.br/FrameHTML/web/app/edu/PortalDoProfessor/api/';

    function normalizarTexto(s) {
        return fp && fp.normalizarTexto ? fp.normalizarTexto(s) : String(s || '').toUpperCase().trim();
    }

    function criarElemento(tag, estilo, texto) {
        const el = document.createElement(tag);
        if (estilo) el.style.cssText = estilo;
        if (texto !== undefined && texto !== null) el.textContent = String(texto);
        return el;
    }

    function formatarDataBR(data) {
        const dd = String(data.getDate()).padStart(2, '0');
        const mm = String(data.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mm}/${data.getFullYear()}`;
    }

    function converterDataBR(dataBR) {
        const m = String(dataBR || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (!m) return null;
        const dia = Number(m[1]);
        const mes = Number(m[2]);
        const ano = Number(m[3]);
        const dt = new Date(ano, mes - 1, dia);
        if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) return null;
        return dt;
    }

    function obterTokenPortal() {
        try {
            return localStorage.getItem('user_access_token') || '';
        } catch (e) {
            return '';
        }
    }

    async function portalApiFetch(url, opcoes) {
        const cfg = opcoes || {};
        const token = obterTokenPortal();
        if (!token) throw new Error('Token do Portal não encontrado. Faça login novamente no Portal do Professor.');
        const headers = Object.assign({
            'Authorization': 'Bearer ' + token,
            'Accept': 'application/json, text/plain, */*',
            'X-No-Loader': 'true',
            'X-No_Message_401': 'true'
        }, cfg.headers || {});
        const init = {
            method: cfg.method || 'GET',
            headers,
            credentials: 'include',
            cache: 'no-store'
        };
        if (cfg.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(cfg.body);
        }
        let controle = null;
        let timer = null;
        try {
            controle = new AbortController();
            init.signal = controle.signal;
            timer = setTimeout(() => { try { controle.abort(); } catch (e) {} }, cfg.timeoutMs || 30000);
        } catch (e) {}
        let resp;
        try {
            resp = await fetch(url, init);
        } catch (err) {
            if (err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')))) {
                throw new Error('Tempo esgotado ao comunicar com o Portal. Tente novamente.');
            }
            throw err;
        } finally {
            if (timer) clearTimeout(timer);
        }
        const textoResp = await resp.text();
        let dados = null;
        try { dados = textoResp ? JSON.parse(textoResp) : null; } catch (e) {}
        if (!resp.ok) {
            const detalhe = (dados && (dados.message || dados.Message || dados.error || dados.title)) || String(textoResp || '').slice(0, 180);
            const err = new Error(resp.status === 401
                ? 'Sessão expirada (401). Recarregue o Portal (F5) e faça login novamente.'
                : `Erro HTTP ${resp.status}${detalhe ? ': ' + detalhe : ''}`);
            err.status = resp.status;
            throw err;
        }
        return dados;
    }

    function urlProfessorPortal(companyCode, branchCode, caminho) {
        const chave = `${companyCode || 2}|${branchCode}|1`;
        return `${API_PORTAL_RAIZ}educational/v1/professors/${encodeURIComponent(chave)}${caminho}`;
    }

    function extrairAmbienteDoBranch(branchTexto) {
        const txt = String(branchTexto || '').trim();
        const mUf = txt.match(/-\s*([A-Z]{2})\s*$/);
        const uf = mUf ? mUf[1] : '';
        let cidade = '';
        const barra = txt.indexOf('/');
        if (barra >= 0) {
            cidade = txt.slice(barra + 1).replace(/-\s*[A-Z]{2}\s*$/, '').trim();
        }
        return { uf, cidade, rotulo: uf ? `${uf} • ${cidade || txt}` : txt };
    }

    async function executarComLimite(itens, limite, fn) {
        const lista = Array.isArray(itens) ? itens : [];
        const resultados = new Array(lista.length);
        let proximo = 0;
        const qtd = Math.max(1, Math.min(Number(limite) || 1, lista.length || 1));
        const trabalhadores = [];
        for (let t = 0; t < qtd; t++) {
            trabalhadores.push((async () => {
                while (true) {
                    const i = proximo++;
                    if (i >= lista.length) break;
                    resultados[i] = await fn(lista[i], i);
                }
            })());
        }
        await Promise.all(trabalhadores);
        return resultados;
    }

    async function carregarPerfilTutorPortal() {
        const perfil = { nome: '', login: '' };
        try {
            const resp = await portalApiFetch(`${API_PORTAL_RAIZ}connect/getCurrentUser`, { timeoutMs: 12000 });
            if (resp) {
                perfil.nome = String(resp.name || '').trim();
                perfil.login = String(resp.login || '').trim();
            }
        } catch (e) {}
        if (!perfil.login) {
            try { perfil.login = String(localStorage.getItem('loggedUser') || '').trim(); } catch (e) {}
        }
        return perfil;
    }

    async function carregarTurmasDoTutorPortal(perfilConhecido) {
        const perfil = perfilConhecido || await carregarPerfilTutorPortal();
        const respCtx = await portalApiFetch(`${API_PORTAL_RAIZ}educational/v1/professorContexts?page=1&pageSize=1000`);
        const nomesContexto = new Set();
        const codigosProfessor = new Set();
        for (const c of ((respCtx && respCtx.items) || [])) {
            const nomeCtx = String(c.professorName || '').trim();
            if (nomeCtx) nomesContexto.add(nomeCtx);
            const codigoCtx = String(c.professorCode || '').trim();
            if (codigoCtx) codigosProfessor.add(codigoCtx);
        }
        const tutor = {
            nome: perfil.nome || Array.from(nomesContexto)[0] || '',
            login: perfil.login || '',
            nomesContexto: Array.from(nomesContexto),
            professorCodes: Array.from(codigosProfessor)
        };
        const avisos = [];
        if (tutor.nomesContexto.length > 1) {
            avisos.push(`O login retornou mais de um nome de professor: ${tutor.nomesContexto.join(', ')}.`);
        }
        const porBranch = new Map();
        for (const c of ((respCtx && respCtx.items) || [])) {
            const code = String(c.branchCode || '').trim();
            if (!code) continue;
            if (!porBranch.has(code)) {
                const info = extrairAmbienteDoBranch(c.branch || '');
                porBranch.set(code, {
                    companyCode: c.companyCode || 2,
                    branchCode: code,
                    branchName: c.branch || code,
                    uf: info.uf,
                    cidade: info.cidade,
                    ambiente: info.rotulo,
                    current: Boolean(c.current)
                });
            } else if (c.current) {
                porBranch.get(code).current = true;
            }
        }
        const ambientes = Array.from(porBranch.values()).sort((a, b) => Number(a.branchCode) - Number(b.branchCode));
        if (ambientes.length === 0) throw new Error('Nenhum ambiente encontrado para o tutor logado.');

        const erros = [];
        const porAmbiente = await executarComLimite(ambientes, 5, async (amb) => {
            try {
                const resp = await portalApiFetch(urlProfessorPortal(amb.companyCode, amb.branchCode, '/disciplineclasses?page=1&pageSize=1000&order=-termCode'));
                return { amb, itens: (resp && resp.items) || [] };
            } catch (err) {
                erros.push(`${amb.ambiente}: ${err && err.message ? err.message : 'erro ao carregar'}`);
                return { amb, itens: [] };
            }
        });

        const turmas = [];
        const vistos = new Set();
        for (const bloco of porAmbiente) {
            for (const it of (bloco.itens || [])) {
                const dcc = it.disciplineClassCode;
                const classCode = it.classCode || '';
                if (!dcc || !classCode) continue;
                const key = `${bloco.amb.companyCode}|${bloco.amb.branchCode}|${dcc}|${classCode}`;
                if (vistos.has(key)) continue;
                vistos.add(key);
                turmas.push({
                    key,
                    companyCode: bloco.amb.companyCode,
                    branchCode: bloco.amb.branchCode,
                    branchName: bloco.amb.branchName,
                    uf: bloco.amb.uf,
                    cidade: bloco.amb.cidade,
                    ambiente: bloco.amb.ambiente,
                    classCode,
                    dcc,
                    disciplina: it.disciplineDescription || it.disciplineCode || '',
                    termCode: it.termCode || '',
                    realizedContent: it.realizedContent || ''
                });
            }
        }
        turmas.sort((a, b) => {
            const cmpUf = String(a.uf || '').localeCompare(String(b.uf || ''), 'pt-BR');
            if (cmpUf !== 0) return cmpUf;
            const cmpTurma = String(a.classCode || '').localeCompare(String(b.classCode || ''), 'pt-BR');
            if (cmpTurma !== 0) return cmpTurma;
            return String(a.disciplina || '').localeCompare(String(b.disciplina || ''), 'pt-BR');
        });
        return { turmas, ambientes, erros, avisos, tutor };
    }

    async function listarAulasDaTurmaPortal(turma, dataInicioBR, dataFimBR) {
        const mesFim = Number(String(dataFimBR || '').slice(3, 5));
        const stepCode = (mesFim >= 1 && mesFim <= 12) ? mesFim : 12;
        const caminho = `/lessonPlans?DisciplineClassCode=${encodeURIComponent(turma.dcc)}&stepCode=${stepCode}&subClassCode=&startDate=${encodeURIComponent(dataInicioBR)}&endDate=${encodeURIComponent(dataFimBR)}&page=1&pageSize=1000`;
        const resp = await portalApiFetch(urlProfessorPortal(turma.companyCode, turma.branchCode, caminho));
        return (resp && Array.isArray(resp.items)) ? resp.items : [];
    }

    function analisarAulasParaLancamento(aulas, dataInicioBR, dataFimBR) {
        const inicio = converterDataBR(dataInicioBR);
        const fim = converterDataBR(dataFimBR);
        const hoje = new Date();
        const limiteHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59, 999);
        const noPeriodo = [];
        const emBranco = [];
        for (const aula of (aulas || [])) {
            const dt = converterDataBR(aula && aula.date);
            if (!dt) continue;
            if (inicio && dt < inicio) continue;
            if (fim && dt > fim) continue;
            noPeriodo.push(aula);
            if (dt > limiteHoje) continue;
            if (String(aula.effectiveContent || '').trim() !== '') continue;
            emBranco.push(aula);
        }
        return { noPeriodo, emBranco };
    }

    function montarPayloadPlanoRealizado(aula, texto) {
        return {
            internalId: aula.internalId,
            companyCode: aula.companyCode,
            branchCode: aula.branchCode,
            lessonPlanCode: aula.lessonPlanCode,
            disciplineClassCode: aula.disciplineClassCode,
            timeClassCode: aula.timeClassCode,
            lesson: aula.lesson,
            date: aula.date,
            timeCode: aula.timeCode,
            professorCode: aula.professorCode || '',
            startTime: aula.startTime || '',
            endTime: aula.endTime || '',
            lessonType: aula.lessonType || '',
            substitute: Boolean(aula.substitute),
            replacement: Boolean(aula.replacement),
            effectiveContent: texto,
            effectiveDate: aula.date,
            confirmed: Boolean(aula.confirmed),
            onlineLessonUrl: aula.onlineLessonUrl || '',
            homework: aula.homework || '',
            note: aula.note || '',
            content: aula.content || ''
        };
    }

    async function salvarConteudoRealizadoPortal(turma, aula, texto) {
        const payload = montarPayloadPlanoRealizado(aula, texto);
        return portalApiFetch(urlProfessorPortal(turma.companyCode, turma.branchCode, '/lessonPlans/1'), {
            method: 'PUT',
            body: payload
        });
    }

    function abrirTelaPlanos() {
        const existente = document.getElementById('dema-planos-overlay');
        if (existente) {
            const foco = existente.querySelector('[data-dema-focus="1"]');
            if (foco && typeof foco.focus === 'function') foco.focus();
            return;
        }

        let textoSalvo = TEXTO_PLANO_PADRAO;
        try { textoSalvo = localStorage.getItem(CHAVE_PREF_TEXTO_PLANO) || TEXTO_PLANO_PADRAO; } catch (e) {}
        const agora = new Date();
        const dataHoje = formatarDataBR(agora);
        const inicioAno = `01/01/${agora.getFullYear()}`;

        const estado = {
            turmas: [],
            ambientes: [],
            selecionadas: new Set(),
            pendencias: new Map(),
            linhas: new Map(),
            tutor: { nome: '', login: '' },
            ocupado: false,
            modo: '',
            cancelado: false,
            erroFatal: '',
            filtroAmbiente: '',
            filtroTexto: ''
        };

        const overlay = criarElemento('div', `
            position: fixed; inset: 0; z-index: 1000000; background: rgba(15,23,42,0.58);
            display: flex; align-items: center; justify-content: center; padding: 16px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        `);
        overlay.id = 'dema-planos-overlay';

        const janela = criarElemento('div', `
            width: min(1120px, 96vw); max-height: 93vh; background: #ffffff; color: #0f172a;
            border-radius: 14px; box-shadow: 0 24px 60px rgba(15,23,42,0.35);
            display: flex; flex-direction: column; overflow: hidden; border: 1px solid #cbd5e1;
        `);

        const cab = criarElemento('div', `
            background: linear-gradient(90deg, #4c1d95, #6d28d9); color: #fff;
            padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
        `);
        const cabTextos = criarElemento('div', 'display:flex; flex-direction:column; gap:2px;');
        const cabTitulo = criarElemento('div', 'font-weight:800; font-size:15px;', '📝 Lançar Conteúdo Realizado — Planos de Aula');
        const cabSub = criarElemento('div', 'font-size:11px; opacity:0.92;', '👤 Identificando o tutor logado e carregando as turmas do seu login...');
        cabTextos.appendChild(cabTitulo);
        cabTextos.appendChild(cabSub);
        const btnFechar = criarElemento('button', `
            background: rgba(255,255,255,0.18); border: none; color: #fff; border-radius: 6px;
            cursor: pointer; padding: 4px 10px; font-weight: 800; font-size: 14px;
        `, '✕');
        btnFechar.type = 'button';
        btnFechar.title = 'Fechar';
        cab.appendChild(cabTextos);
        cab.appendChild(btnFechar);

        const corpo = criarElemento('div', 'padding: 12px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; background: #f8fafc;');

        const cartaoCfg = criarElemento('div', 'background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; display:flex; flex-direction:column; gap:8px;');
        const linhaCfg = criarElemento('div', 'display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px;');

        function criarCampo(rotulo, tipo, valor, largura) {
            const lbl = criarElemento('label', 'display:flex; flex-direction:column; gap:3px; font-size:11px; font-weight:700; color:#475569;' + (largura ? ` width:${largura};` : ''));
            const span = criarElemento('span', '', rotulo);
            const inp = document.createElement('input');
            inp.type = tipo || 'text';
            inp.value = valor || '';
            inp.style.cssText = 'padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; color:#0f172a; background:#fff; font-weight:600; width:100%; box-sizing:border-box;';
            lbl.appendChild(span);
            lbl.appendChild(inp);
            return { lbl, inp };
        }

        const campoInicio = criarCampo('De (dd/mm/aaaa)', 'text', inicioAno, '115px');
        campoInicio.inp.placeholder = '01/01/2026';
        campoInicio.inp.title = 'Data inicial editável manualmente (dd/mm/aaaa)';
        campoInicio.inp.setAttribute('inputmode', 'numeric');
        campoInicio.inp.setAttribute('autocomplete', 'off');
        const campoFim = criarCampo('Até (dd/mm/aaaa)', 'text', dataHoje, '115px');
        campoFim.inp.placeholder = 'dd/mm/aaaa';
        campoFim.inp.title = 'Data final editável manualmente (dd/mm/aaaa)';
        campoFim.inp.setAttribute('inputmode', 'numeric');
        campoFim.inp.setAttribute('autocomplete', 'off');
        const campoTexto = criarCampo('Texto do "Conteúdo realizado" (editável)', 'text', textoSalvo, '');
        campoTexto.lbl.style.flex = '1 1 280px';
        campoTexto.inp.setAttribute('data-dema-focus', '1');
        linhaCfg.appendChild(campoInicio.lbl);
        linhaCfg.appendChild(campoFim.lbl);
        linhaCfg.appendChild(campoTexto.lbl);
        const avisoCfg = criarElemento('div', 'font-size:10.5px; color:#64748b; line-height:1.35;',
            'As datas "De" e "Até" são editáveis manualmente (dd/mm/aaaa). Preenche somente o campo "Conteúdo Realizado" (efetivo) das aulas em branco com data dentro do período e até hoje. "Conteúdo previsto" não é alterado. Aulas já preenchidas são preservadas.');
        cartaoCfg.appendChild(linhaCfg);
        cartaoCfg.appendChild(avisoCfg);

        const cartaoTurmas = criarElemento('div', 'background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; display:flex; flex-direction:column; gap:8px;');
        const barraTurmas = criarElemento('div', 'display:flex; flex-wrap:wrap; align-items:center; gap:6px;');
        const selAmbiente = document.createElement('select');
        selAmbiente.style.cssText = 'padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; background:#fff; color:#0f172a; max-width:230px;';
        const inpBusca = document.createElement('input');
        inpBusca.type = 'text';
        inpBusca.placeholder = 'Filtrar por turma ou disciplina...';
        inpBusca.style.cssText = 'padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; background:#fff; color:#0f172a; flex:1 1 180px; min-width:150px;';

        function criarBotaoAcao(txt, bg, cor) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = txt;
            b.style.cssText = `background:${bg || '#eef2ff'}; color:${cor || '#1e3a8a'}; border:1px solid ${cor ? 'transparent' : '#c7d2fe'}; border-radius:6px; cursor:pointer; padding:5px 8px; font-weight:700; font-size:11px;`;
            return b;
        }

        const btnCarregar = criarBotaoAcao('🔄 Carregar turmas', '#001ae6', '#fff');
        const btnVerificar = criarBotaoAcao('🔎 Verificar pendências', '#eef2ff', '#1e3a8a');
        const btnMarcarTodas = criarBotaoAcao('☑ Marcar todas', '#ecfdf5', '#047857');
        const btnDesmarcar = criarBotaoAcao('☐ Desmarcar', '#f1f5f9', '#475569');
        barraTurmas.appendChild(selAmbiente);
        barraTurmas.appendChild(inpBusca);
        barraTurmas.appendChild(btnCarregar);
        barraTurmas.appendChild(btnVerificar);
        barraTurmas.appendChild(btnMarcarTodas);
        barraTurmas.appendChild(btnDesmarcar);
        const contagemTurmas = criarElemento('div', 'font-size:11px; color:#475569; font-weight:700; width:100%;', 'Carregando turmas...');
        cartaoTurmas.appendChild(barraTurmas);
        cartaoTurmas.appendChild(contagemTurmas);

        const tabelaWrap = criarElemento('div', 'max-height: 36vh; overflow:auto; border:1px solid #e2e8f0; border-radius:8px; background:#fff;');
        const tabela = document.createElement('table');
        tabela.style.cssText = 'width:100%; border-collapse:collapse; font-size:11.5px;';
        const thead = document.createElement('thead');
        const trHead = document.createElement('tr');
        trHead.style.cssText = 'background:#eef2ff; position:sticky; top:0; z-index:1;';
        const colunas = ['', 'Ambiente', 'Turma', 'Disciplina', 'Situação', 'Ação'];
        colunas.forEach((txt, idx) => {
            const th = document.createElement('th');
            th.textContent = txt;
            th.style.cssText = 'text-align:left; padding:6px 7px; font-weight:800; color:#312e81; border-bottom:1px solid #c7d2fe; white-space:nowrap;' + (idx === 0 ? ' width:30px;' : '');
            trHead.appendChild(th);
        });
        thead.appendChild(trHead);
        const tbody = document.createElement('tbody');
        tabela.appendChild(thead);
        tabela.appendChild(tbody);
        tabelaWrap.appendChild(tabela);
        cartaoTurmas.appendChild(tabelaWrap);

        const cartaoProgresso = criarElemento('div', 'background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; display:flex; flex-direction:column; gap:6px;');
        const statusTit = criarElemento('div', 'font-size:12px; font-weight:800; color:#1e293b;', '🟣 Pronto');
        const statusDet = criarElemento('div', 'font-size:11px; color:#475569; line-height:1.35;', 'Carregando a lista de turmas associadas ao tutor...');
        const barraProg = criarElemento('div', 'height:6px; background:#e2e8f0; border-radius:999px; overflow:hidden;');
        const barraProgFill = criarElemento('div', 'height:100%; width:0%; background:linear-gradient(90deg,#6d28d9,#001ae6); transition:width 0.15s ease;');
        barraProg.appendChild(barraProgFill);
        const logBox = criarElemento('div', 'max-height:86px; overflow-y:auto; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:5px 7px; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:10.5px; color:#334155; line-height:1.4; white-space:pre-wrap;');
        cartaoProgresso.appendChild(statusTit);
        cartaoProgresso.appendChild(statusDet);
        cartaoProgresso.appendChild(barraProg);
        cartaoProgresso.appendChild(logBox);

        const rodape = criarElemento('div', 'padding:10px 16px; border-top:1px solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;');
        const rodapeInfo = criarElemento('div', 'font-size:11px; color:#64748b;', '0 turma(s) marcada(s)');
        const rodapeBotoes = criarElemento('div', 'display:flex; align-items:center; gap:8px; flex-wrap:wrap;');
        const btnLancarTodas = document.createElement('button');
        btnLancarTodas.type = 'button';
        btnLancarTodas.textContent = '📝 Lançar em TODAS (0)';
        btnLancarTodas.title = 'Lançar em todas as turmas exibidas no filtro atual';
        btnLancarTodas.style.cssText = 'background:#fff; color:#5b21b6; border:2px solid #7c3aed; border-radius:7px; padding:7px 11px; font-weight:800; font-size:12px; cursor:pointer;';
        const btnLancarMarcadas = document.createElement('button');
        btnLancarMarcadas.type = 'button';
        btnLancarMarcadas.textContent = '📝 Lançar nas marcadas (0)';
        btnLancarMarcadas.style.cssText = 'background:#6d28d9; color:#fff; border:none; border-radius:7px; padding:8px 12px; font-weight:800; font-size:12px; cursor:pointer;';
        const btnParar = document.createElement('button');
        btnParar.type = 'button';
        btnParar.textContent = '⏹️ Parar';
        btnParar.style.cssText = 'background:#dc2626; color:#fff; border:none; border-radius:7px; padding:8px 12px; font-weight:800; font-size:12px; cursor:pointer; display:none;';
        const btnFecharRodape = document.createElement('button');
        btnFecharRodape.type = 'button';
        btnFecharRodape.textContent = 'Fechar';
        btnFecharRodape.style.cssText = 'background:#e2e8f0; color:#334155; border:none; border-radius:7px; padding:8px 12px; font-weight:700; font-size:12px; cursor:pointer;';
        rodapeBotoes.appendChild(btnParar);
        rodapeBotoes.appendChild(btnLancarTodas);
        rodapeBotoes.appendChild(btnLancarMarcadas);
        rodapeBotoes.appendChild(btnFecharRodape);
        rodape.appendChild(rodapeInfo);
        rodape.appendChild(rodapeBotoes);

        corpo.appendChild(cartaoCfg);
        corpo.appendChild(cartaoTurmas);
        corpo.appendChild(cartaoProgresso);
        janela.appendChild(cab);
        janela.appendChild(corpo);
        janela.appendChild(rodape);
        overlay.appendChild(janela);
        document.body.appendChild(overlay);

        function registrarLog(msg) {
            const linha = document.createElement('div');
            linha.textContent = msg;
            logBox.appendChild(linha);
            while (logBox.children.length > 120) logBox.removeChild(logBox.firstChild);
            logBox.scrollTop = logBox.scrollHeight;
        }

        function definirStatus(titulo, detalhe, cor) {
            statusTit.textContent = titulo;
            if (cor) statusTit.style.color = cor;
            if (detalhe !== undefined) statusDet.textContent = detalhe;
        }

        function definirProgresso(percentual) {
            const p = Math.max(0, Math.min(100, Number(percentual) || 0));
            barraProgFill.style.width = p.toFixed(1) + '%';
        }

        function atualizarCabecalhoTutor(detalhe) {
            const nome = (estado.tutor && estado.tutor.nome) || '';
            const login = (estado.tutor && estado.tutor.login) || '';
            if (!nome) return;
            cabSub.textContent = `👤 ${nome}${login ? ' (' + login + ')' : ''} • ${detalhe || 'turmas do seu login'}`;
            cabSub.title = login ? `Login: ${login}` : '';
        }

        let perfilTutorPromise = null;
        function obterPerfilTutor() {
            if (!perfilTutorPromise) {
                perfilTutorPromise = carregarPerfilTutorPortal()
                    .then(p => {
                        const perfil = p || { nome: '', login: '' };
                        estado.tutor = {
                            nome: perfil.nome || estado.tutor.nome,
                            login: perfil.login || estado.tutor.login
                        };
                        atualizarCabecalhoTutor('turmas do seu login');
                        return perfil;
                    })
                    .catch(() => ({ nome: '', login: '' }));
            }
            return perfilTutorPromise;
        }

        function persistirTextoAtual() {
            try { localStorage.setItem(CHAVE_PREF_TEXTO_PLANO, campoTexto.inp.value); } catch (e) {}
        }
        campoTexto.inp.addEventListener('change', persistirTextoAtual);
        campoTexto.inp.addEventListener('blur', persistirTextoAtual);

        function obterConfiguracao() {
            const dataInicio = (campoInicio.inp.value || '').trim();
            const dataFim = (campoFim.inp.value || '').trim();
            const texto = (campoTexto.inp.value || '').trim();
            if (!converterDataBR(dataInicio)) throw new Error('Data inicial inválida. Use dd/mm/aaaa.');
            if (!converterDataBR(dataFim)) throw new Error('Data final inválida. Use dd/mm/aaaa.');
            if (converterDataBR(dataInicio) > converterDataBR(dataFim)) throw new Error('A data inicial deve ser menor ou igual à data final.');
            if (!texto) throw new Error('Informe o texto do "Conteúdo realizado".');
            persistirTextoAtual();
            return { dataInicio, dataFim, texto };
        }

        function turmasFiltradas() {
            const filtro = normalizarTexto(estado.filtroTexto || '');
            return estado.turmas.filter(t => {
                if (estado.filtroAmbiente && String(t.branchCode) !== String(estado.filtroAmbiente)) return false;
                if (!filtro) return true;
                const alvo = normalizarTexto(`${t.ambiente} ${t.classCode} ${t.disciplina} ${t.branchName}`);
                return alvo.includes(filtro);
            });
        }

        function rotuloSituacao(turma) {
            if (!estado.pendencias.has(turma.key)) return '—';
            const p = estado.pendencias.get(turma.key);
            if (!p) return '—';
            if (p.verificando) return '⏳ Verificando...';
            if (p.erro) return '⚠️ Erro';
            if (p.total === 0) return 'Sem aulas no período';
            if (p.emBranco === 0) return '✅ Em dia';
            if (p.emBranco > 0) return `📝 ${p.emBranco} em branco`;
            return '—';
        }

        function renderizarAmbientes() {
            const valorAtual = estado.filtroAmbiente;
            selAmbiente.textContent = '';
            const optTodos = document.createElement('option');
            optTodos.value = '';
            optTodos.textContent = `Todos os ambientes (${estado.turmas.length})`;
            selAmbiente.appendChild(optTodos);
            const contagem = new Map();
            estado.turmas.forEach(t => contagem.set(String(t.branchCode), (contagem.get(String(t.branchCode)) || 0) + 1));
            estado.ambientes.forEach(amb => {
                const opt = document.createElement('option');
                opt.value = String(amb.branchCode);
                opt.textContent = `${amb.ambiente} (${contagem.get(String(amb.branchCode)) || 0})`;
                selAmbiente.appendChild(opt);
            });
            selAmbiente.value = valorAtual || '';
            if (selAmbiente.value !== (valorAtual || '')) selAmbiente.value = '';
        }

        function atualizarSituacaoLinha(key) {
            const ref = estado.linhas.get(key);
            if (!ref) return;
            const turma = ref.turma;
            ref.celSituacao.textContent = rotuloSituacao(turma);
            const p = estado.pendencias.get(turma.key);
            if (p && p.erro) ref.celSituacao.style.color = '#dc2626';
            else if (p && p.emBranco > 0) ref.celSituacao.style.color = '#b45309';
            else if (p && p.total > 0 && p.emBranco === 0) ref.celSituacao.style.color = '#047857';
            else ref.celSituacao.style.color = '#475569';
        }

        function atualizarRodape() {
            const qtd = estado.selecionadas.size;
            const exibidas = turmasFiltradas().length;
            rodapeInfo.textContent = `${estado.turmas.length} turma(s) carregada(s) • ${qtd} marcada(s)`;
            btnLancarMarcadas.textContent = `📝 Lançar nas marcadas (${qtd})`;
            btnLancarMarcadas.disabled = estado.ocupado || qtd === 0;
            btnLancarMarcadas.style.opacity = btnLancarMarcadas.disabled ? '0.55' : '1';
            btnLancarMarcadas.style.cursor = btnLancarMarcadas.disabled ? 'not-allowed' : 'pointer';
            btnLancarTodas.textContent = `📝 Lançar em TODAS (${exibidas})`;
            btnLancarTodas.disabled = estado.ocupado || exibidas === 0;
            btnLancarTodas.style.opacity = btnLancarTodas.disabled ? '0.55' : '1';
            btnLancarTodas.style.cursor = btnLancarTodas.disabled ? 'not-allowed' : 'pointer';
            contagemTurmas.textContent = `${exibidas} turma(s) exibida(s) de ${estado.turmas.length} • ${qtd} marcada(s)`;
        }

        function atualizarBotoesOcupado() {
            const ocupado = estado.ocupado;
            [btnCarregar, btnVerificar, btnMarcarTodas, btnDesmarcar, btnFechar, btnFecharRodape].forEach(b => {
                if (!b) return;
                b.disabled = ocupado;
                b.style.opacity = ocupado ? '0.55' : '1';
                b.style.cursor = ocupado ? 'not-allowed' : 'pointer';
            });
            campoTexto.inp.disabled = ocupado;
            selAmbiente.disabled = ocupado;
            inpBusca.disabled = ocupado;
            const podeParar = ocupado && estado.modo !== 'carregar';
            btnParar.style.display = podeParar ? 'inline-block' : 'none';
            btnParar.disabled = !podeParar || estado.cancelado;
            btnParar.style.opacity = btnParar.disabled ? '0.55' : '1';
            btnLancarMarcadas.disabled = ocupado || estado.selecionadas.size === 0;
            btnLancarMarcadas.style.opacity = btnLancarMarcadas.disabled ? '0.55' : '1';
            btnLancarTodas.disabled = ocupado || turmasFiltradas().length === 0;
            btnLancarTodas.style.opacity = btnLancarTodas.disabled ? '0.55' : '1';
        }

        function renderizarTurmas() {
            const scrollTop = tabelaWrap.scrollTop;
            tbody.textContent = '';
            estado.linhas.clear();
            const lista = turmasFiltradas();
            if (lista.length === 0) {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = 6;
                td.textContent = estado.turmas.length === 0
                    ? (estado.ocupado ? 'Carregando turmas do tutor...' : 'Nenhuma turma carregada. Clique em "Carregar turmas".')
                    : 'Nenhuma turma corresponde ao filtro.';
                td.style.cssText = 'padding:14px; text-align:center; color:#64748b; font-size:11.5px;';
                tr.appendChild(td);
                tbody.appendChild(tr);
                atualizarRodape();
                atualizarBotoesOcupado();
                return;
            }
            lista.forEach(turma => {
                const tr = document.createElement('tr');
                const marcada = estado.selecionadas.has(turma.key);
                tr.style.cssText = `border-bottom:1px solid #f1f5f9; background:${marcada ? '#eef2ff' : '#fff'};`;
                const tdCheck = document.createElement('td');
                tdCheck.style.cssText = 'padding:5px 7px; vertical-align:middle;';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = marcada;
                cb.disabled = estado.ocupado;
                cb.style.cssText = 'cursor:pointer;';
                cb.addEventListener('click', (ev) => ev.stopPropagation());
                cb.addEventListener('change', () => {
                    if (cb.checked) estado.selecionadas.add(turma.key);
                    else estado.selecionadas.delete(turma.key);
                    tr.style.background = cb.checked ? '#eef2ff' : '#fff';
                    atualizarRodape();
                });
                tdCheck.appendChild(cb);

                const tdAmb = document.createElement('td');
                tdAmb.style.cssText = 'padding:5px 7px; color:#475569; white-space:nowrap;';
                tdAmb.textContent = turma.ambiente;
                const tdTurma = document.createElement('td');
                tdTurma.style.cssText = 'padding:5px 7px; font-weight:800; color:#0f172a; white-space:nowrap;';
                tdTurma.textContent = turma.classCode;
                const tdDisc = document.createElement('td');
                tdDisc.style.cssText = 'padding:5px 7px; color:#334155;';
                tdDisc.textContent = turma.disciplina;
                const tdSit = document.createElement('td');
                tdSit.style.cssText = 'padding:5px 7px; white-space:nowrap; font-weight:700; color:#475569;';
                tdSit.textContent = rotuloSituacao(turma);
                const p = estado.pendencias.get(turma.key);
                if (p && p.erro) tdSit.style.color = '#dc2626';
                else if (p && p.emBranco > 0) tdSit.style.color = '#b45309';
                else if (p && p.total > 0 && p.emBranco === 0) tdSit.style.color = '#047857';
                const tdAcao = document.createElement('td');
                tdAcao.style.cssText = 'padding:5px 7px; white-space:nowrap;';
                const btnLinha = document.createElement('button');
                btnLinha.type = 'button';
                btnLinha.textContent = 'Lançar';
                btnLinha.disabled = estado.ocupado;
                btnLinha.style.cssText = `background:#ede9fe; color:#5b21b6; border:1px solid #c4b5fd; border-radius:5px; padding:3px 7px; font-weight:800; font-size:10.5px; cursor:${estado.ocupado ? 'not-allowed' : 'pointer'}; opacity:${estado.ocupado ? '0.55' : '1'};`;
                btnLinha.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    if (estado.ocupado) return;
                    let cfg;
                    try { cfg = obterConfiguracao(); } catch (err) {
                        definirStatus('❌ Configuração inválida', err.message || String(err), '#dc2626');
                        return;
                    }
                    const msg = `Lançar "${cfg.texto}" na turma ${turma.classCode} (${turma.ambiente}) entre ${cfg.dataInicio} e ${cfg.dataFim}?\n\nSomente aulas em branco com data até hoje serão preenchidas. "Conteúdo previsto" não será alterado.`;
                    if (!window.confirm(msg)) return;
                    await executarLancamento([turma], cfg);
                });
                tdAcao.appendChild(btnLinha);
                tr.appendChild(tdCheck);
                tr.appendChild(tdAmb);
                tr.appendChild(tdTurma);
                tr.appendChild(tdDisc);
                tr.appendChild(tdSit);
                tr.appendChild(tdAcao);
                tr.addEventListener('click', (ev) => {
                    if (estado.ocupado) return;
                    if (ev.target && ev.target.closest && ev.target.closest('button, input, select, a, label')) return;
                    cb.checked = !cb.checked;
                    cb.dispatchEvent(new Event('change'));
                });
                tbody.appendChild(tr);
                estado.linhas.set(turma.key, { tr, cb, celSituacao: tdSit, turma });
            });
            tabelaWrap.scrollTop = scrollTop;
            atualizarRodape();
            atualizarBotoesOcupado();
        }

        async function carregarTurmas() {
            if (estado.ocupado) return;
            estado.ocupado = true;
            estado.modo = 'carregar';
            estado.cancelado = false;
            estado.erroFatal = '';
            atualizarBotoesOcupado();
            renderizarTurmas();
            definirStatus('⏳ Carregando turmas...', 'Buscando todos os ambientes e turmas associados ao tutor logado...', '#6d28d9');
            definirProgresso(10);
            logBox.textContent = '';
            registrarLog('Buscando ambientes e turmas do tutor...');
            try {
                const perfil = await obterPerfilTutor();
                const res = await carregarTurmasDoTutorPortal(perfil);
                estado.turmas = res.turmas;
                estado.ambientes = res.ambientes;
                estado.tutor = res.tutor || estado.tutor;
                estado.selecionadas.clear();
                estado.pendencias.clear();
                atualizarCabecalhoTutor(`${res.turmas.length} turma(s) em ${res.ambientes.length} ambiente(s) do seu login`);
                renderizarAmbientes();
                estado.ocupado = false;
                atualizarBotoesOcupado();
                renderizarTurmas();
                const nomeTutor = estado.tutor.nome || 'tutor logado';
                const codigosTutor = (res.tutor && Array.isArray(res.tutor.professorCodes)) ? res.tutor.professorCodes.join(', ') : '';
                definirStatus('✅ Turmas carregadas', `${res.turmas.length} turma(s) em ${res.ambientes.length} ambiente(s) do tutor ${nomeTutor}. Marque uma ou várias turmas e clique em lançar.`, '#16a34a');
                definirProgresso(100);
                registrarLog(`👤 Tutor: ${nomeTutor}${codigosTutor ? ' • código(s) ' + codigosTutor : ''}`);
                registrarLog(`Encontradas ${res.turmas.length} turma(s) em ${res.ambientes.length} ambiente(s).`);
                (res.avisos || []).forEach(a => registrarLog(`⚠️ ${a}`));
                if (res.erros && res.erros.length) {
                    res.erros.slice(0, 8).forEach(e => registrarLog(`⚠️ ${e}`));
                    if (res.erros.length > 8) registrarLog(`⚠️ ... e mais ${res.erros.length - 8} ambiente(s) com erro.`);
                }
            } catch (err) {
                estado.ocupado = false;
                atualizarBotoesOcupado();
                renderizarTurmas();
                definirStatus('❌ Falha ao carregar turmas', err && err.message ? err.message : String(err), '#dc2626');
                definirProgresso(0);
                registrarLog(`✗ ${err && err.message ? err.message : String(err)}`);
            }
        }

        async function verificarPendencias() {
            if (estado.ocupado) return;
            if (estado.turmas.length === 0) {
                definirStatus('⚠️ Nenhuma turma carregada', 'Clique em "Carregar turmas" primeiro.', '#b45309');
                return;
            }
            let cfg;
            try { cfg = obterConfiguracao(); } catch (err) {
                definirStatus('❌ Configuração inválida', err.message || String(err), '#dc2626');
                return;
            }
            const marcadas = estado.turmas.filter(t => estado.selecionadas.has(t.key));
            const alvos = marcadas.length > 0 ? marcadas : turmasFiltradas();
            if (alvos.length === 0) {
                definirStatus('⚠️ Nenhuma turma para verificar', 'Ajuste o filtro ou marque turmas.', '#b45309');
                return;
            }
            estado.ocupado = true;
            estado.modo = 'verificar';
            estado.cancelado = false;
            estado.erroFatal = '';
            atualizarBotoesOcupado();
            renderizarTurmas();
            definirStatus('🔎 Verificando pendências...', `${alvos.length} turma(s) entre ${cfg.dataInicio} e ${cfg.dataFim}...`, '#1d4ed8');
            definirProgresso(0);
            let feitos = 0;
            let totalEmBranco = 0;
            await executarComLimite(alvos, 4, async (turma) => {
                if (estado.cancelado) return;
                try {
                    const aulas = await listarAulasDaTurmaPortal(turma, cfg.dataInicio, cfg.dataFim);
                    const analise = analisarAulasParaLancamento(aulas, cfg.dataInicio, cfg.dataFim);
                    estado.pendencias.set(turma.key, { total: analise.noPeriodo.length, emBranco: analise.emBranco.length, erro: '' });
                    totalEmBranco += analise.emBranco.length;
                } catch (err) {
                    estado.pendencias.set(turma.key, { total: 0, emBranco: 0, erro: err && err.message ? err.message : 'erro' });
                    registrarLog(`✗ ${turma.classCode}: ${err && err.message ? err.message : 'erro'}`);
                }
                feitos++;
                if (!estado.cancelado) {
                    atualizarSituacaoLinha(turma.key);
                    definirStatus('🔎 Verificando pendências...', `${feitos}/${alvos.length} turma(s) verificada(s) • ${totalEmBranco} aula(s) em branco até agora`, '#1d4ed8');
                    definirProgresso((feitos / alvos.length) * 100);
                }
            });
            estado.ocupado = false;
            atualizarBotoesOcupado();
            renderizarTurmas();
            if (estado.cancelado) {
                definirStatus('⏹️ Verificação interrompida', `${feitos}/${alvos.length} turma(s) verificada(s).`, '#64748b');
            } else {
                definirStatus('✅ Verificação concluída', `${alvos.length} turma(s) verificada(s) • ${totalEmBranco} aula(s) em branco no período.`, '#16a34a');
                definirProgresso(100);
                registrarLog(`Verificação concluída: ${totalEmBranco} aula(s) em branco em ${alvos.length} turma(s).`);
            }
        }

        async function executarLancamento(turmasAlvo, cfg) {
            if (estado.ocupado) return;
            if (!turmasAlvo || turmasAlvo.length === 0) return;
            estado.ocupado = true;
            estado.modo = 'lancar';
            estado.cancelado = false;
            estado.erroFatal = '';
            atualizarBotoesOcupado();
            renderizarTurmas();
            const totalTurmas = turmasAlvo.length;
            let turmasProcessadas = 0;
            let totalSalvos = 0;
            let totalFalhas = 0;
            const falhas = [];
            definirProgresso(0);
            logBox.textContent = '';
            registrarLog(`Iniciando lançamento em ${totalTurmas} turma(s) — ${cfg.dataInicio} a ${cfg.dataFim} — texto "${cfg.texto}".`);
            definirStatus('📝 Lançando conteúdo realizado...', `0/${totalTurmas} turma(s) processada(s) • 0 aula(s) salva(s)`, '#6d28d9');

            await executarComLimite(turmasAlvo, 2, async (turma) => {
                if (estado.cancelado) return;
                registrarLog(`▶ ${turma.ambiente} • ${turma.classCode}`);
                try {
                    const aulas = await listarAulasDaTurmaPortal(turma, cfg.dataInicio, cfg.dataFim);
                    const analise = analisarAulasParaLancamento(aulas, cfg.dataInicio, cfg.dataFim);
                    if (analise.emBranco.length === 0) {
                        estado.pendencias.set(turma.key, { total: analise.noPeriodo.length, emBranco: 0, erro: '' });
                        registrarLog(`  ✓ ${turma.classCode}: nenhuma aula em branco (${analise.noPeriodo.length} aula(s) no período).`);
                        atualizarSituacaoLinha(turma.key);
                        return;
                    }
                    registrarLog(`  • ${turma.classCode}: ${analise.emBranco.length} aula(s) em branco de ${analise.noPeriodo.length} no período.`);
                    let salvosTurma = 0;
                    let falhasTurma = 0;
                    await executarComLimite(analise.emBranco, 3, async (aula) => {
                        if (estado.cancelado) return;
                        try {
                            await salvarConteudoRealizadoPortal(turma, aula, cfg.texto);
                            salvosTurma++;
                            totalSalvos++;
                        } catch (err) {
                            falhasTurma++;
                            totalFalhas++;
                            const msg = err && err.message ? err.message : String(err);
                            falhas.push(`${turma.classCode} ${aula.date}: ${msg}`);
                            registrarLog(`  ✗ ${turma.classCode} ${aula.date}: ${msg}`);
                            if (err && err.status === 401) {
                                estado.erroFatal = msg;
                                estado.cancelado = true;
                            }
                        }
                        if (!estado.cancelado) {
                            definirStatus('📝 Lançando conteúdo realizado...',
                                `${turmasProcessadas}/${totalTurmas} turma(s) concluída(s) • ${totalSalvos} aula(s) salva(s) • ${totalFalhas} falha(s)`,
                                '#6d28d9');
                        }
                    });
                    const restantes = Math.max(0, analise.emBranco.length - salvosTurma);
                    estado.pendencias.set(turma.key, { total: analise.noPeriodo.length, emBranco: restantes, erro: '' });
                    registrarLog(`  ✓ ${turma.classCode}: ${salvosTurma}/${analise.emBranco.length} aula(s) preenchida(s)${falhasTurma ? ` • ${falhasTurma} falha(s)` : ''}.`);
                    atualizarSituacaoLinha(turma.key);
                } catch (err) {
                    totalFalhas++;
                    const msg = err && err.message ? err.message : String(err);
                    falhas.push(`${turma.classCode}: ${msg}`);
                    registrarLog(`  ✗ ${turma.classCode}: ${msg}`);
                    if (err && err.status === 401) {
                        estado.erroFatal = msg;
                        estado.cancelado = true;
                    }
                } finally {
                    turmasProcessadas++;
                    if (!estado.cancelado) {
                        definirStatus('📝 Lançando conteúdo realizado...',
                            `${turmasProcessadas}/${totalTurmas} turma(s) concluída(s) • ${totalSalvos} aula(s) salva(s) • ${totalFalhas} falha(s)`,
                            '#6d28d9');
                        definirProgresso((turmasProcessadas / totalTurmas) * 100);
                    }
                }
            });

            estado.ocupado = false;
            atualizarBotoesOcupado();
            renderizarTurmas();
            if (totalSalvos > 0 || totalFalhas > 0) {
                definirProgresso(estado.cancelado ? Math.min(99, (turmasProcessadas / totalTurmas) * 100) : 100);
            }
            if (estado.cancelado) {
                const motivo = estado.erroFatal ? ` — ${estado.erroFatal}` : '';
                definirStatus('⏹️ Lançamento interrompido', `${turmasProcessadas}/${totalTurmas} turma(s) • ${totalSalvos} aula(s) salva(s) • ${totalFalhas} falha(s)${motivo}`, estado.erroFatal ? '#dc2626' : '#64748b');
                registrarLog(`Interrompido: ${totalSalvos} salva(s), ${totalFalhas} falha(s).`);
            } else if (totalFalhas > 0) {
                definirStatus('⚠️ Lançamento concluído com falhas', `${turmasProcessadas} turma(s) • ${totalSalvos} aula(s) salva(s) • ${totalFalhas} falha(s). Veja o log.`, '#b45309');
                registrarLog(`Concluído com falhas: ${totalSalvos} salva(s), ${totalFalhas} falha(s).`);
            } else {
                definirStatus('✅ Lançamento concluído', `${turmasProcessadas} turma(s) processada(s) • ${totalSalvos} aula(s) preenchida(s) e salva(s).`, '#16a34a');
                registrarLog(`Concluído: ${totalSalvos} aula(s) salva(s) em ${turmasProcessadas} turma(s).`);
            }
            atualizarRodape();
        }

        btnCarregar.addEventListener('click', carregarTurmas);
        btnVerificar.addEventListener('click', verificarPendencias);

        btnMarcarTodas.addEventListener('click', () => {
            if (estado.ocupado) return;
            turmasFiltradas().forEach(t => estado.selecionadas.add(t.key));
            renderizarTurmas();
        });

        btnDesmarcar.addEventListener('click', () => {
            if (estado.ocupado) return;
            estado.selecionadas.clear();
            renderizarTurmas();
        });

        selAmbiente.addEventListener('change', () => {
            estado.filtroAmbiente = selAmbiente.value;
            renderizarTurmas();
        });

        inpBusca.addEventListener('input', () => {
            estado.filtroTexto = inpBusca.value;
            renderizarTurmas();
        });

        [campoInicio.inp, campoFim.inp].forEach(inp => {
            inp.addEventListener('change', () => {
                estado.pendencias.clear();
                if (!estado.ocupado) renderizarTurmas();
            });
        });

        btnLancarTodas.addEventListener('click', async () => {
            if (estado.ocupado) return;
            const alvos = turmasFiltradas();
            if (alvos.length === 0) {
                definirStatus('⚠️ Nenhuma turma exibida', 'Ajuste o filtro ou carregue as turmas.', '#b45309');
                return;
            }
            let cfg;
            try { cfg = obterConfiguracao(); } catch (err) {
                definirStatus('❌ Configuração inválida', err.message || String(err), '#dc2626');
                return;
            }
            const msg = `ATENÇÃO: lançar "${cfg.texto}" em TODAS as ${alvos.length} turma(s) exibidas no filtro atual, entre ${cfg.dataInicio} e ${cfg.dataFim}?\n\nSomente aulas em branco com data até hoje serão preenchidas. "Conteúdo previsto" não será alterado.`;
            if (!window.confirm(msg)) return;
            await executarLancamento(alvos, cfg);
        });

        btnLancarMarcadas.addEventListener('click', async () => {
            if (estado.ocupado) return;
            const alvos = estado.turmas.filter(t => estado.selecionadas.has(t.key));
            if (alvos.length === 0) {
                definirStatus('⚠️ Nenhuma turma marcada', 'Marque ao menos uma turma para lançar.', '#b45309');
                return;
            }
            let cfg;
            try { cfg = obterConfiguracao(); } catch (err) {
                definirStatus('❌ Configuração inválida', err.message || String(err), '#dc2626');
                return;
            }
            const msg = `Lançar "${cfg.texto}" em ${alvos.length} turma(s) entre ${cfg.dataInicio} e ${cfg.dataFim}?\n\nSomente aulas em branco com data até hoje serão preenchidas. "Conteúdo previsto" não será alterado.`;
            if (!window.confirm(msg)) return;
            await executarLancamento(alvos, cfg);
        });

        btnParar.addEventListener('click', () => {
            if (!estado.ocupado) return;
            estado.cancelado = true;
            btnParar.disabled = true;
            definirStatus('⏹️ Interrompendo...', 'Aguardando a conclusão das requisições em andamento...', '#b45309');
        });

        function fecharTela() {
            if (estado.ocupado) return;
            document.removeEventListener('keydown', aoTeclar);
            overlay.remove();
        }

        function aoTeclar(ev) {
            if (ev.key === 'Escape') fecharTela();
        }

        btnFechar.addEventListener('click', fecharTela);
        btnFecharRodape.addEventListener('click', fecharTela);
        document.addEventListener('keydown', aoTeclar);
        overlay.addEventListener('click', (ev) => {
            if (ev.target === overlay) fecharTela();
        });

        atualizarBotoesOcupado();
        renderizarAmbientes();
        renderizarTurmas();
        carregarTurmas();
    }

    window.DEMA_PLANOS_UI = Object.freeze({
        abrirTelaPlanos,
        carregarPerfilTutorPortal,
        carregarTurmasDoTutorPortal,
        listarAulasDaTurmaPortal,
        analisarAulasParaLancamento,
        salvarConteudoRealizadoPortal
    });
})();
