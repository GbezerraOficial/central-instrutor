(function () {
    'use strict';

    const cfg = window.DEMA_CONFIG;
    const xlsx = window.DEMA_XLSX;
    const CHAVE_TOKEN = 'dema_admin_github_token';

    const elSubtitulo = document.getElementById('subtitulo-topo');
    const elBanner = document.getElementById('banner-global');
    const elLinkSharepoint = document.getElementById('link-sharepoint');
    const btnCarregarGithub = document.getElementById('btn-carregar-github');
    const btnCarregarPadrao = document.getElementById('btn-carregar-padrao');

    const dropzone = document.getElementById('dropzone');
    const inputArquivo = document.getElementById('input-arquivo');
    const painelConfigImport = document.getElementById('painel-config-import');
    const elNomeArquivo = document.getElementById('nome-arquivo-lido');
    const elResumoExtracao = document.getElementById('resumo-extracao');
    const elListaAbas = document.getElementById('lista-abas-check');
    const inputFiltroUnidade = document.getElementById('filtro-unidade');
    const selectModoImportacao = document.getElementById('modo-importacao');
    const inputColTurma = document.getElementById('col-turma');
    const inputColTutor = document.getElementById('col-tutor');
    const inputColModulo = document.getElementById('col-modulo');
    const inputColUnidade = document.getElementById('col-unidade');
    const elDiagAbas = document.getElementById('diagnostico-abas');
    const btnReprocessar = document.getElementById('btn-reprocessar');
    const btnAplicarImportacao = document.getElementById('btn-aplicar-importacao');

    const elResumoRascunho = document.getElementById('resumo-rascunho');
    const inputNovoTutor = document.getElementById('novo-tutor-nome');
    const btnAddTutor = document.getElementById('btn-add-tutor');
    const inputBuscaTutor = document.getElementById('busca-tutor');
    const gridTutores = document.getElementById('grid-tutores');

    const editorDiaEfetivo = document.getElementById('editor-dia-efetivo');
    const editorSubstituicoes = document.getElementById('editor-substituicoes');
    const btnSalvarRegras = document.getElementById('btn-salvar-regras');
    const editorModulos = document.getElementById('editor-modulos');
    const btnSalvarModulos = document.getElementById('btn-salvar-modulos');
    const previewJson = document.getElementById('preview-json');

    const inputVersaoPub = document.getElementById('input-versao-pub');
    const inputDataPub = document.getElementById('input-data-pub');
    const diffBox = document.getElementById('diff-box');
    const inputToken = document.getElementById('github-token');
    const chkLembrarToken = document.getElementById('chk-lembrar-token');
    const btnLimparToken = document.getElementById('btn-limpar-token');
    const btnPublicarGithub = document.getElementById('btn-publicar-github');
    const btnBaixarJson = document.getElementById('btn-baixar-json');
    const btnCopiarJson = document.getElementById('btn-copiar-json');
    const elResultadoPub = document.getElementById('resultado-publicacao');

    elLinkSharepoint.href = cfg.URL_SHAREPOINT_BASE;

    function formatarDataHojeAdmin() {
        const agora = new Date();
        return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
    }

    let dataHojeAutoAdmin = formatarDataHojeAdmin();
    let dataEditadaManualAdmin = false;
    inputDataPub.autocomplete = 'off';
    inputDataPub.value = dataHojeAutoAdmin;

    inputDataPub.addEventListener('change', (ev) => {
        const hoje = formatarDataHojeAdmin();
        if (!inputDataPub.value) {
            dataHojeAutoAdmin = hoje;
            inputDataPub.value = hoje;
            dataEditadaManualAdmin = false;
        } else {
            dataEditadaManualAdmin = (ev && ev.isTrusted) ? (inputDataPub.value !== hoje) : false;
        }
    });

    function sincronizarDataAdminComHoje() {
        const hoje = formatarDataHojeAdmin();
        if (hoje !== dataHojeAutoAdmin || (!dataEditadaManualAdmin && inputDataPub.value !== hoje)) {
            dataHojeAutoAdmin = hoje;
            dataEditadaManualAdmin = false;
            inputDataPub.value = hoje;
        }
    }

    window.addEventListener('focus', sincronizarDataAdminComHoje);
    window.addEventListener('pageshow', sincronizarDataAdminComHoje);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) sincronizarDataAdminComHoje();
    });

    let abasImportadas = [];
    let ultimaExtracao = null;
    let baseRemota = null;

    let rascunho = {
        instrutores: JSON.parse(JSON.stringify(cfg.INSTRUTORES_PADRAO_BASE)),
        resumo_modulos: JSON.parse(JSON.stringify(cfg.RESUMO_MODULOS_BASE)),
        dia_efetivo: JSON.parse(JSON.stringify(cfg.DIA_EFETIVO_BASE)),
        substituicoes: JSON.parse(JSON.stringify(cfg.SUBSTITUICOES_BASE))
    };

    function mostrarBanner(el, tipo, texto) {
        if (!texto) {
            el.className = 'banner';
            el.textContent = '';
            return;
        }
        el.className = `banner ${tipo}`;
        el.textContent = texto;
    }

    function paraBase64Utf8(texto) {
        const bytes = new TextEncoder().encode(texto);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) {
            bin += String.fromCharCode(bytes[i]);
        }
        return btoa(bin);
    }

    function temChromeStorage() {
        return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
    }

    async function carregarTokenSalvo() {
        if (!temChromeStorage()) return;
        try {
            const res = await chrome.storage.local.get(CHAVE_TOKEN);
            if (res && typeof res[CHAVE_TOKEN] === 'string' && res[CHAVE_TOKEN]) {
                inputToken.value = res[CHAVE_TOKEN];
                chkLembrarToken.checked = true;
            }
        } catch (e) {}
    }

    async function persistirTokenSeMarcado() {
        if (!temChromeStorage()) return;
        try {
            if (chkLembrarToken.checked && inputToken.value.trim()) {
                await chrome.storage.local.set({ [CHAVE_TOKEN]: inputToken.value.trim() });
            } else if (!chkLembrarToken.checked) {
                await chrome.storage.local.remove(CHAVE_TOKEN);
            }
        } catch (e) {}
    }

    btnLimparToken.addEventListener('click', async () => {
        inputToken.value = '';
        chkLembrarToken.checked = false;
        if (temChromeStorage()) {
            try { await chrome.storage.local.remove(CHAVE_TOKEN); } catch (e) {}
        }
        mostrarBanner(elResultadoPub, 'info', 'Token removido deste navegador.');
    });

    chkLembrarToken.addEventListener('change', persistirTokenSeMarcado);

    function construirPacoteFinal() {
        const versao = (inputVersaoPub.value || '').trim();
        const atualizadoEm = (inputDataPub.value || '').trim();
        const instrutoresOrdenados = {};
        Object.keys(rascunho.instrutores)
            .sort((a, b) => a.localeCompare(b, 'pt-BR'))
            .forEach(nome => {
                if (cfg.nomeInstrutorSeguro(nome)) {
                    const limpas = cfg.sanitizarListaTurmas(rascunho.instrutores[nome]);
                    if (limpas.length > 0) {
                        instrutoresOrdenados[nome] = limpas;
                    }
                }
            });

        return {
            versao,
            atualizado_em: atualizadoEm,
            instrutores: instrutoresOrdenados,
            resumo_modulos: rascunho.resumo_modulos,
            dia_efetivo: rascunho.dia_efetivo,
            substituicoes: rascunho.substituicoes
        };
    }

    function renderizarResumoEDiff() {
        const nomes = Object.keys(rascunho.instrutores);
        const totalTurmas = nomes.reduce((acc, k) => acc + (rascunho.instrutores[k] || []).length, 0);
        elResumoRascunho.textContent = `${nomes.length} tutores • ${totalTurmas} turmas`;

        previewJson.value = JSON.stringify(construirPacoteFinal(), null, 2);

        diffBox.replaceChildren();
        const refMapa = (baseRemota && baseRemota.instrutores) ? baseRemota.instrutores : cfg.INSTRUTORES_PADRAO_BASE;
        const labelRef = baseRemota ? `GitHub (${baseRemota.versao ? 'v' + baseRemota.versao : baseRemota.atualizado_em || 'sem versão'})` : 'Base Padrão v4.6';

        const tituloDiff = document.createElement('strong');
        tituloDiff.textContent = `Comparando rascunho atual com ${labelRef}:`;
        diffBox.appendChild(tituloDiff);

        const todosNomes = Array.from(new Set([...Object.keys(refMapa), ...nomes])).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        let algumaMudanca = false;

        todosNomes.forEach(nome => {
            const antesLista = Array.isArray(refMapa[nome]) ? refMapa[nome] : [];
            const depoisLista = Array.isArray(rascunho.instrutores[nome]) ? rascunho.instrutores[nome] : [];
            const setAntes = new Set(antesLista.map(cfg.normalizarCodigoTurma));
            const setDepois = new Set(depoisLista.map(cfg.normalizarCodigoTurma));

            let add = 0;
            let rem = 0;
            setDepois.forEach(c => { if (!setAntes.has(c)) add++; });
            setAntes.forEach(c => { if (!setDepois.has(c)) rem++; });

            if (!cfg.temChavePropria(refMapa, nome)) {
                algumaMudanca = true;
                const ln = document.createElement('div');
                ln.style.color = '#15803d';
                ln.textContent = `➕ Novo tutor: ${nome} (${depoisLista.length} turmas)`;
                diffBox.appendChild(ln);
            } else if (!cfg.temChavePropria(rascunho.instrutores, nome)) {
                algumaMudanca = true;
                const ln = document.createElement('div');
                ln.style.color = '#b91c1c';
                ln.textContent = `➖ Tutor removido: ${nome} (tinha ${antesLista.length} turmas)`;
                diffBox.appendChild(ln);
            } else if (add > 0 || rem > 0) {
                algumaMudanca = true;
                const ln = document.createElement('div');
                ln.style.color = '#1e40af';
                ln.textContent = `✏️ ${nome}: ${antesLista.length} → ${depoisLista.length} turmas (+${add} novas, -${rem} removidas)`;
                diffBox.appendChild(ln);
            }
        });

        if (!algumaMudanca) {
            const ln = document.createElement('div');
            ln.className = 'muted';
            ln.textContent = 'Nenhuma diferença na lista de turmas em relação à referência (publicar ainda atualizará metadados/versão se necessário).';
            diffBox.appendChild(ln);
        }
    }

    function renderizarRegrasEModulos() {
        const linhasDia = Object.entries(rascunho.dia_efetivo || {}).map(([cod, dia]) => `${cod} = ${dia}`);
        editorDiaEfetivo.value = linhasDia.join('\n');

        const linhasSub = Object.entries(rascunho.substituicoes || {}).map(([tit, subs]) => `${tit}: ${(subs || []).join(', ')}`);
        editorSubstituicoes.value = linhasSub.join('\n');

        const linhasMod = (rascunho.resumo_modulos || []).map(m => `${m.modulo} | ${m.total} | ${m.tutores} | ${m.janela}`);
        editorModulos.value = linhasMod.join('\n');
    }

    function renderizarGridTutores() {
        gridTutores.replaceChildren();
        const termo = (inputBuscaTutor.value || '').trim().toLowerCase();
        const nomes = Object.keys(rascunho.instrutores).sort((a, b) => a.localeCompare(b, 'pt-BR'));

        nomes.forEach(nome => {
            const lista = rascunho.instrutores[nome] || [];
            if (termo) {
                const bateNome = nome.toLowerCase().includes(termo);
                const bateCod = lista.some(c => c.toLowerCase().includes(termo));
                if (!bateNome && !bateCod) return;
            }

            let m = 0, v = 0;
            lista.forEach(c => {
                if (cfg.REGEX_MANHA.test(c)) m++;
                else if (cfg.REGEX_TARDE.test(c)) v++;
            });

            const card = document.createElement('div');
            card.className = 'tutor-card';

            const head = document.createElement('div');
            head.className = 'tutor-card-head';

            const leftHead = document.createElement('div');
            const tituloNome = document.createElement('div');
            tituloNome.className = 'tutor-nome';
            tituloNome.textContent = nome;
            const badges = document.createElement('div');
            badges.style.cssText = 'display:flex; gap:4px; margin-top:3px; flex-wrap:wrap;';

            const bTotal = document.createElement('span');
            bTotal.className = 'pill';
            bTotal.textContent = `${lista.length} total`;
            const bM = document.createElement('span');
            bM.className = 'pill pill-m';
            bM.textContent = `${m} M`;
            const bV = document.createElement('span');
            bV.className = 'pill pill-v';
            bV.textContent = `${v} V`;

            badges.appendChild(bTotal);
            badges.appendChild(bM);
            badges.appendChild(bV);
            leftHead.appendChild(tituloNome);
            leftHead.appendChild(badges);

            const btnRem = document.createElement('button');
            btnRem.type = 'button';
            btnRem.className = 'btn btn-danger btn-sm';
            btnRem.textContent = '🗑️';
            btnRem.title = `Remover tutor ${nome}`;
            btnRem.addEventListener('click', () => {
                if (confirm(`Remover "${nome}" deste rascunho?`)) {
                    delete rascunho.instrutores[nome];
                    renderizarGridTutores();
                    renderizarResumoEDiff();
                }
            });

            head.appendChild(leftHead);
            head.appendChild(btnRem);

            const ta = document.createElement('textarea');
            ta.rows = 6;
            ta.value = lista.join('\n');
            ta.placeholder = '1 código por linha...';
            ta.addEventListener('change', () => {
                const limpas = cfg.sanitizarListaTurmas(ta.value);
                rascunho.instrutores[nome] = limpas;
                ta.value = limpas.join('\n');
                renderizarGridTutores();
                renderizarResumoEDiff();
            });

            card.appendChild(head);
            card.appendChild(ta);
            gridTutores.appendChild(card);
        });
    }

    function renderizarTudo() {
        renderizarGridTutores();
        renderizarRegrasEModulos();
        renderizarResumoEDiff();
    }

    // Tabs do editor
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('ativo'));
            btn.classList.add('ativo');
            const alvo = btn.getAttribute('data-tab');
            ['tutores', 'regras', 'modulos', 'json'].forEach(id => {
                document.getElementById(`tab-${id}`).classList.toggle('hidden', id !== alvo);
            });
            if (alvo === 'json') renderizarResumoEDiff();
        });
    });

    inputBuscaTutor.addEventListener('input', renderizarGridTutores);

    btnAddTutor.addEventListener('click', () => {
        const nome = (inputNovoTutor.value || '').trim();
        if (!cfg.nomeInstrutorSeguro(nome)) {
            mostrarBanner(elBanner, 'erro', 'Nome de tutor inválido (use 2 a 40 caracteres com letras, espaços, ponto ou hífen).');
            return;
        }
        const existe = Object.keys(rascunho.instrutores).some(k => k.toLowerCase() === nome.toLowerCase());
        if (existe) {
            mostrarBanner(elBanner, 'erro', `O tutor "${nome}" já existe no rascunho.`);
            return;
        }
        rascunho.instrutores[nome] = [];
        inputNovoTutor.value = '';
        mostrarBanner(elBanner, 'ok', `Tutor "${nome}" adicionado ao editor. Cole suas turmas no card correspondente.`);
        renderizarTudo();
    });

    btnSalvarRegras.addEventListener('click', () => {
        const novoDia = cfg.criarMapaNulo();
        editorDiaEfetivo.value.split(/\r?\n/).forEach(ln => {
            const m = ln.match(/^\s*([^=\s]+)\s*=\s*(\d)\s*$/);
            if (m) {
                const norm = cfg.normalizarCodigoTurma(m[1]);
                const dia = parseInt(m[2], 10);
                if (norm && dia >= 0 && dia <= 6) novoDia[norm] = dia;
            }
        });

        const novasSubs = cfg.criarMapaNulo();
        editorSubstituicoes.value.split(/\r?\n/).forEach(ln => {
            const idx = ln.indexOf(':');
            if (idx > 0) {
                const tit = ln.slice(0, idx).trim();
                const subs = ln.slice(idx + 1).split(/[,;]+/).map(s => s.trim()).filter(s => cfg.nomeInstrutorSeguro(s) && s !== tit);
                if (cfg.nomeInstrutorSeguro(tit)) {
                    novasSubs[tit] = Array.from(new Set(subs));
                }
            }
        });

        rascunho.dia_efetivo = cfg.mapaParaObjetoSimples(novoDia);
        rascunho.substituicoes = cfg.mapaParaObjetoSimples(novasSubs);
        renderizarResumoEDiff();
        mostrarBanner(elBanner, 'ok', 'Regras de dia efetivo e substituições aplicadas ao rascunho.');
    });

    btnSalvarModulos.addEventListener('click', () => {
        const mods = [];
        editorModulos.value.split(/\r?\n/).forEach(ln => {
            const p = ln.split('|').map(x => x.trim());
            if (p[0]) {
                mods.push({
                    modulo: p[0].slice(0, 80),
                    total: Math.max(0, parseInt(p[1], 10) || 0),
                    tutores: (p[2] || '').slice(0, 140),
                    janela: (p[3] || '').slice(0, 140)
                });
            }
        });
        rascunho.resumo_modulos = mods;
        renderizarResumoEDiff();
        mostrarBanner(elBanner, 'ok', `${mods.length} módulos aplicados ao rascunho.`);
    });

    // =========================================================================
    // IMPORTAÇÃO DE .XLSX / .CSV DO SHAREPOINT
    // =========================================================================
    function processarPlanilhaComOpcoes() {
        if (!abasImportadas.length) return;
        const checks = Array.from(elListaAbas.querySelectorAll('input[type="checkbox"]:checked'));
        const abasSel = checks.map(c => c.value);

        const parseCol = (inp) => {
            const v = (inp.value || '').trim();
            if (!v) return undefined;
            const n = parseInt(v, 10);
            return Number.isInteger(n) && n >= 0 ? n : undefined;
        };

        const extracao = xlsx.extrairAlocacoesDePlanilha(abasImportadas, {
            abasSelecionadas: abasSel,
            filtroUnidade: (inputFiltroUnidade.value || '').trim(),
            colTurma: parseCol(inputColTurma),
            colTutor: parseCol(inputColTutor),
            colModulo: parseCol(inputColModulo),
            colUnidade: parseCol(inputColUnidade)
        });
        ultimaExtracao = extracao;

        const qtdTutores = Object.keys(extracao.instrutores).length;
        const qtdTurmas = Object.values(extracao.instrutores).reduce((acc, a) => acc + a.length, 0);
        elResumoExtracao.textContent = `Extraído: ${qtdTutores} tutores • ${qtdTurmas} turmas`;
        elResumoExtracao.className = qtdTurmas > 0 ? 'pill pill-ok' : 'pill pill-warn';

        elDiagAbas.replaceChildren();
        const diagTxt = extracao.diagnostico.map(d => `${d.aba}: ${d.modo} (${d.qtdCodigos} códigos)`).join(' | ');
        const uniTxt = extracao.unidadesEncontradas.length > 0 ? ` • Unidades detectadas: ${extracao.unidadesEncontradas.join(', ')}` : '';
        elDiagAbas.textContent = `Diagnóstico: ${diagTxt}${uniTxt}`;
    }

    async function carregarArquivoPlanilha(file) {
        if (!file) return;
        try {
            mostrarBanner(elBanner, 'info', `Lendo "${file.name}" localmente no navegador...`);
            abasImportadas = await xlsx.lerArquivoPlanilha(file);
            if (!abasImportadas || abasImportadas.length === 0) {
                mostrarBanner(elBanner, 'erro', 'Nenhuma aba encontrada nesta planilha.');
                return;
            }

            elNomeArquivo.textContent = `📄 ${file.name} (${abasImportadas.length} abas)`;
            elListaAbas.replaceChildren();
            abasImportadas.forEach(aba => {
                const lbl = document.createElement('label');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.value = aba.nome;
                // Pré-seleciona abas que contenham ao menos 1 código de turma
                const temCod = (aba.linhas || []).some(row => row.some(cell => cfg.extrairCodigosDeTexto(cell).length > 0));
                cb.checked = temCod;
                lbl.appendChild(cb);
                lbl.appendChild(document.createTextNode(`${aba.nome} (${aba.linhas.length} linhas)`));
                elListaAbas.appendChild(lbl);
            });

            painelConfigImport.classList.remove('hidden');
            processarPlanilhaComOpcoes();
            mostrarBanner(elBanner, 'ok', 'Planilha processada! Confira o resumo extraído e clique em "Aplicar Dados Extraídos no Editor".');
        } catch (err) {
            mostrarBanner(elBanner, 'erro', `Falha ao ler planilha: ${err.message || err}`);
        }
    }

    dropzone.addEventListener('click', () => inputArquivo.click());
    dropzone.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (ev) => {
        ev.preventDefault();
        dropzone.classList.remove('dragover');
        if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]) {
            carregarArquivoPlanilha(ev.dataTransfer.files[0]);
        }
    });
    inputArquivo.addEventListener('change', () => {
        if (inputArquivo.files && inputArquivo.files[0]) {
            carregarArquivoPlanilha(inputArquivo.files[0]);
        }
    });
    btnReprocessar.addEventListener('click', processarPlanilhaComOpcoes);

    btnAplicarImportacao.addEventListener('click', () => {
        if (!ultimaExtracao) return;
        const qtd = Object.keys(ultimaExtracao.instrutores).length;
        if (qtd === 0) {
            mostrarBanner(elBanner, 'erro', 'Nenhum tutor/turma foi extraído com os filtros atuais. Ajuste a Unidade ou o mapeamento manual de colunas.');
            return;
        }

        const modo = selectModoImportacao.value;
        if (modo === 'substituir') {
            rascunho.instrutores = JSON.parse(JSON.stringify(ultimaExtracao.instrutores));
        } else {
            const mesclado = { ...rascunho.instrutores };
            Object.entries(ultimaExtracao.instrutores).forEach(([nome, lista]) => {
                mesclado[nome] = cfg.sanitizarListaTurmas([...(mesclado[nome] || []), ...lista]);
            });
            rascunho.instrutores = mesclado;
        }

        if (ultimaExtracao.resumoModulos && modo === 'substituir') {
            rascunho.resumo_modulos = ultimaExtracao.resumoModulos;
        }
        if (ultimaExtracao.diaEfetivo && Object.keys(ultimaExtracao.diaEfetivo).length > 0) {
            rascunho.dia_efetivo = { ...rascunho.dia_efetivo, ...ultimaExtracao.diaEfetivo };
        }

        renderizarTudo();
        mostrarBanner(elBanner, 'ok', 'Dados da planilha aplicados no editor! Revise os cards abaixo e clique em "Publicar no GitHub".');
    });

    // =========================================================================
    // CARREGAMENTO INICIAL DO GITHUB & BOTÕES DE CARGA
    // =========================================================================
    async function buscarBaseGithub() {
        let res = null;
        try {
            res = await fetch(cfg.URL_API_TURMAS, {
                cache: 'no-store',
                headers: { 'Accept': 'application/vnd.github.raw+json' }
            });
        } catch (e) {}
        if (!res || !res.ok) {
            res = await fetch(`${cfg.URL_RAW_TURMAS}?t=${Date.now()}`, { cache: 'no-store' });
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }

    async function inicializarEstadoRemoto() {
        try {
            const dados = await buscarBaseGithub();
            baseRemota = dados;
            const pacoteValido = cfg.sanitizarPacoteNuvem(dados);

            if (pacoteValido && cfg.compararVersoes(pacoteValido.versao, cfg.VERSAO_BANCO_BASE) >= 0) {
                rascunho.instrutores = pacoteValido.instrutores;
                if (pacoteValido.resumo_modulos) rascunho.resumo_modulos = pacoteValido.resumo_modulos;
                if (pacoteValido.dia_efetivo) rascunho.dia_efetivo = pacoteValido.dia_efetivo;
                if (pacoteValido.substituicoes) rascunho.substituicoes = pacoteValido.substituicoes;
                inputVersaoPub.value = cfg.incrementarVersao(pacoteValido.versao);
                elSubtitulo.textContent = `GitHub ativo: v${pacoteValido.versao} (${pacoteValido.atualizado_em || 'sem data'})`;
            } else {
                inputVersaoPub.value = cfg.incrementarVersao(cfg.VERSAO_BANCO_BASE);
                elSubtitulo.textContent = `GitHub sem campo "versao" (${dados.atualizado_em || 'antigo'}) • Editor iniciado com Base Padrão v${cfg.VERSAO_BANCO_BASE}`;
                mostrarBanner(elBanner, 'info', 'Nota: o turmas.json atual no GitHub está sem o campo "versao" e desatualizado em relação à v4.6. Publique a partir deste painel para ativar a sincronização automática para todos os tutores.');
            }
        } catch (err) {
            inputVersaoPub.value = cfg.incrementarVersao(cfg.VERSAO_BANCO_BASE);
            if (err && String(err.message).includes('404')) {
                elSubtitulo.textContent = `${cfg.REPO_OWNER}/${cfg.REPO_NAME}: turmas.json ainda não publicado • Editor com Base Padrão v${cfg.VERSAO_BANCO_BASE}`;
                mostrarBanner(elBanner, 'info', `O arquivo turmas.json ainda não existe em ${cfg.REPO_OWNER}/${cfg.REPO_NAME}. Revise os dados ou importe sua planilha e clique em "Publicar no GitHub" para criá-lo automaticamente.`);
            } else {
                elSubtitulo.textContent = `Offline ou repositório não alcançado • Editor com Base Padrão v${cfg.VERSAO_BANCO_BASE}`;
            }
        }
        renderizarTudo();
    }

    btnCarregarGithub.addEventListener('click', async () => {
        try {
            const dados = await buscarBaseGithub();
            baseRemota = dados;
            const mapa = cfg.sanitizarMapaInstrutores(dados && dados.instrutores);
            if (!mapa) {
                mostrarBanner(elBanner, 'erro', 'O JSON no GitHub não possui mapa válido de instrutores.');
                return;
            }
            rascunho.instrutores = cfg.mapaParaObjetoSimples(mapa);
            const modVal = cfg.sanitizarResumoModulos(dados.resumo_modulos);
            if (modVal) rascunho.resumo_modulos = modVal;
            const diaVal = cfg.sanitizarDiaEfetivo(dados.dia_efetivo);
            if (diaVal) rascunho.dia_efetivo = cfg.mapaParaObjetoSimples(diaVal);
            const subVal = cfg.sanitizarSubstituicoes(dados.substituicoes);
            if (subVal) rascunho.substituicoes = cfg.mapaParaObjetoSimples(subVal);

            inputVersaoPub.value = cfg.incrementarVersao(dados.versao);
            renderizarTudo();
            mostrarBanner(elBanner, 'ok', 'Base atual do GitHub carregada no editor.');
        } catch (err) {
            mostrarBanner(elBanner, 'erro', `Erro ao consultar GitHub: ${err.message || err}`);
        }
    });

    btnCarregarPadrao.addEventListener('click', () => {
        rascunho = {
            instrutores: JSON.parse(JSON.stringify(cfg.INSTRUTORES_PADRAO_BASE)),
            resumo_modulos: JSON.parse(JSON.stringify(cfg.RESUMO_MODULOS_BASE)),
            dia_efetivo: JSON.parse(JSON.stringify(cfg.DIA_EFETIVO_BASE)),
            substituicoes: JSON.parse(JSON.stringify(cfg.SUBSTITUICOES_BASE))
        };
        renderizarTudo();
        mostrarBanner(elBanner, 'info', 'Base padrão v4.6 restaurada no editor.');
    });

    // =========================================================================
    // PUBLICAÇÃO NO GITHUB & EXPORTAÇÃO
    // =========================================================================
    btnBaixarJson.addEventListener('click', () => {
        const pacote = construirPacoteFinal();
        const blob = new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'turmas.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        mostrarBanner(elResultadoPub, 'ok', 'Arquivo turmas.json baixado! Suba-o na raiz do repositório GitHub se preferir publicar manualmente.');
    });

    btnCopiarJson.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(JSON.stringify(construirPacoteFinal(), null, 2));
            mostrarBanner(elResultadoPub, 'ok', 'JSON copiado para a área de transferência!');
        } catch (e) {
            mostrarBanner(elResultadoPub, 'erro', 'Não foi possível copiar automaticamente. Use a aba "Prévia do turmas.json".');
        }
    });

    btnPublicarGithub.addEventListener('click', async () => {
        const token = (inputToken.value || '').trim();
        if (!token) {
            mostrarBanner(elResultadoPub, 'erro', 'Informe seu Token do GitHub acima ou use "Baixar turmas.json" para publicar manualmente.');
            inputToken.focus();
            return;
        }

        const pacote = construirPacoteFinal();
        if (!cfg.REGEX_VERSAO_SEGURA.test(pacote.versao)) {
            mostrarBanner(elResultadoPub, 'erro', 'Versão inválida. Use formato numérico como 4.7.1');
            return;
        }
        const cmp = cfg.compararVersoes(pacote.versao, cfg.VERSAO_BANCO_BASE);
        if (cmp === null || cmp < 0) {
            mostrarBanner(elResultadoPub, 'erro', `A versão precisa ser igual ou maior que ${cfg.VERSAO_BANCO_BASE}.`);
            return;
        }
        if (Object.keys(pacote.instrutores).length === 0) {
            mostrarBanner(elResultadoPub, 'erro', 'Adicione ao menos 1 tutor com turmas antes de publicar.');
            return;
        }

        await persistirTokenSeMarcado();
        btnPublicarGithub.disabled = true;
        btnPublicarGithub.textContent = '⏳ Publicando no GitHub...';
        mostrarBanner(elResultadoPub, 'info', 'Enviando turmas.json para o repositório...');

        try {
            const headersBase = {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28'
            };

            let shaAtual = null;
            const getRes = await fetch(`${cfg.URL_API_TURMAS}?ref=${cfg.REPO_BRANCH}`, {
                cache: 'no-store',
                headers: headersBase
            });
            if (getRes.ok) {
                const infoAtual = await getRes.json();
                shaAtual = infoAtual && infoAtual.sha ? infoAtual.sha : null;
            } else if (getRes.status !== 404) {
                const errGet = await getRes.json().catch(() => ({}));
                throw new Error(errGet.message || `Falha ao ler arquivo no GitHub (HTTP ${getRes.status})`);
            }

            const bodyPayload = {
                message: `Atualiza turmas.json para v${pacote.versao} (${pacote.atualizado_em || 'Admin'})`,
                content: paraBase64Utf8(JSON.stringify(pacote, null, 2)),
                branch: cfg.REPO_BRANCH
            };
            if (shaAtual) bodyPayload.sha = shaAtual;

            const putRes = await fetch(cfg.URL_API_TURMAS, {
                method: 'PUT',
                headers: { ...headersBase, 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyPayload)
            });

            const putData = await putRes.json().catch(() => ({}));
            if (!putRes.ok) {
                throw new Error(putData.message || `Erro ao publicar no GitHub (HTTP ${putRes.status})`);
            }

            baseRemota = pacote;
            elSubtitulo.textContent = `GitHub ativo: v${pacote.versao} (${pacote.atualizado_em || 'agora'})`;
            inputVersaoPub.value = cfg.incrementarVersao(pacote.versao);
            renderizarResumoEDiff();

            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                chrome.runtime.sendMessage({ tipo: 'SALVAR_PUBLICACAO_LOCAL', pacote });
            }

            elResultadoPub.className = 'banner ok';
            elResultadoPub.replaceChildren();
            elResultadoPub.appendChild(document.createTextNode(`✅ Publicado com sucesso (v${pacote.versao})! Os demais tutores receberão automaticamente sem baixar a extensão de novo.`));
            if (putData && putData.commit && typeof putData.commit.html_url === 'string' && putData.commit.html_url.startsWith('https://github.com/')) {
                elResultadoPub.appendChild(document.createTextNode(' '));
                const link = document.createElement('a');
                link.href = putData.commit.html_url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = 'Ver commit no GitHub ↗';
                elResultadoPub.appendChild(link);
            }
        } catch (err) {
            mostrarBanner(elResultadoPub, 'erro', `❌ Falha ao publicar: ${err.message || err}`);
        } finally {
            btnPublicarGithub.disabled = false;
            btnPublicarGithub.textContent = '🚀 Publicar no GitHub (Atualizar Todos os Tutores)';
        }
    });

    carregarTokenSalvo();
    inicializarEstadoRemoto();
})();
