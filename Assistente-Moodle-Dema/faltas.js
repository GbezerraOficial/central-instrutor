(function () {
    'use strict';

    const cfg = window.DEMA_CONFIG;
    const fp = window.DEMA_FALTAS_PARSER;
    const CHAVE_CONTEXTO_MOODLE = 'dema_faltas_contexto_moodle';
    const CHAVE_FILA_PORTAL = 'dema_portal_fila_v1';

    const elCodigo = document.getElementById('input-codigo-encontro');
    const elData = document.getElementById('input-data-aula');
    const elInfoCtx = document.getElementById('info-contexto-moodle');
    const btnCopiarCodigo = document.getElementById('btn-copiar-codigo');
    const btnVerificarFeriados = document.getElementById('btn-verificar-feriados');
    const btnFocarPortal = document.getElementById('btn-focar-portal');
    const btnLimparSessao = document.getElementById('btn-limpar-sessao');
    const btnEnviarPortal = document.getElementById('btn-enviar-portal');
    const dropzone = document.getElementById('dropzone-xls');
    const inputArquivos = document.getElementById('input-arquivos-xls');
    const listaArquivos = document.getElementById('lista-arquivos');
    const barraWrap = document.getElementById('barra-progresso-wrap');
    const barraProg = document.getElementById('barra-progresso');
    const elAlerta = document.getElementById('alerta-principal');
    const tbody = document.getElementById('tbody-ausentes');
    const gridFila = document.getElementById('grid-fila');
    const resumoCidades = document.getElementById('resumo-cidades');
    const filtroBusca = document.getElementById('filtro-busca-tabela');
    const filtroStatus = document.getElementById('filtro-status-tabela');
    const filtroTutor = document.getElementById('filtro-tutor-tabela');
    const btnMarcarTodos = document.getElementById('btn-marcar-todos');
    const btnDesmarcarTodos = document.getElementById('btn-desmarcar-todos');

    const kpiTotal = document.getElementById('kpi-total');
    const kpiFeriados = document.getElementById('kpi-feriados');
    const kpiLancar = document.getElementById('kpi-lancar');
    const kpiTurmas = document.getElementById('kpi-turmas');

    let arquivosCarregados = [];
    let registros = []; // { id, ra, nome, disciplina, cidadeRaw, cidade, uf, turma, turmaNormalizada, incluir, statusFeriado, detalheFeriado, cidadeOficial, confiancaCidade, urlFeriado }
    let verificacaoEmAndamento = false;
    let dataEditadaManual = false;

    function inicializarDataPadrao() {
        const agora = new Date();
        const yyyy = agora.getFullYear();
        const mm = String(agora.getMonth() + 1).padStart(2, '0');
        const dd = String(agora.getDate()).padStart(2, '0');
        if (!elData.value) elData.value = `${yyyy}-${mm}-${dd}`;
    }

    function mostrarAlerta(tipo, texto) {
        if (!texto) {
            elAlerta.className = 'alerta';
            elAlerta.textContent = '';
            return;
        }
        elAlerta.className = `alerta ${tipo}`;
        elAlerta.textContent = texto;
    }

    function atualizarProgresso(pct, visivel = true) {
        barraWrap.style.display = visivel ? 'block' : 'none';
        barraProg.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
    }

    function obterDataBRSelecionada() {
        return fp.formatarDataISOParaBR(elData.value);
    }

    function construirChaveCidade(uf, cidade) {
        return `${String(uf || '').toUpperCase()}|${fp.normalizarTexto(cidade)}`;
    }

    async function carregarContextoMoodle() {
        try {
            const res = await chrome.storage.local.get(CHAVE_CONTEXTO_MOODLE);
            const ctx = res && res[CHAVE_CONTEXTO_MOODLE];
            if (ctx && ctx.codigoEncontro) {
                if (!elCodigo.value) elCodigo.value = ctx.codigoEncontro;
                if (ctx.dataAulaISO && !dataEditadaManual && arquivosCarregados.length === 0) {
                    elData.value = ctx.dataAulaISO;
                }
                const titulo = ctx.tituloEncontro ? ` • ${ctx.tituloEncontro}` : '';
                elInfoCtx.textContent = `Código capturado do Moodle: ${ctx.codigoEncontro}${titulo}`;
            }
        } catch (e) {}
    }

    function calcularGruposFila() {
        const mapa = new Map();
        registros.forEach(reg => {
            if (!reg.incluir) return;
            const uf = reg.uf || 'SEM_UF';
            const turmaKey = reg.turmaNormalizada || reg.turma || 'SEM_TURMA';
            const chave = `${uf}::${turmaKey}`;
            if (!mapa.has(chave)) {
                const amb = fp.MAPA_AMBIENTES_UF[uf] || null;
                mapa.set(chave, {
                    id: chave,
                    uf,
                    codigoFilial: amb ? amb.codigoFilial : '',
                    nomeFilialEsperado: amb ? amb.nomeFilial : '',
                    turma: reg.turma || turmaKey,
                    turmaNormalizada: turmaKey,
                    disciplina: reg.disciplina || elCodigo.value.trim(),
                    tutoresBase: Array.isArray(reg.tutoresBase) ? reg.tutoresBase : [],
                    alunos: []
                });
            }
            const grupo = mapa.get(chave);
            if (!grupo.alunos.some(a => a.ra === reg.ra)) {
                grupo.alunos.push({
                    ra: reg.ra,
                    nome: reg.nome,
                    cidade: reg.cidadeOficial || reg.cidade,
                    uf: reg.uf
                });
            }
        });
        return Array.from(mapa.values()).sort((a, b) => {
            if (a.uf !== b.uf) return a.uf.localeCompare(b.uf);
            return a.turma.localeCompare(b.turma);
        });
    }

    function atualizarKpisEFila() {
        const total = registros.length;
        const feriados = registros.filter(r => r.statusFeriado === 'FERIADO').length;
        const lancar = registros.filter(r => r.incluir).length;
        const grupos = calcularGruposFila();

        kpiTotal.textContent = String(total);
        kpiFeriados.textContent = String(feriados);
        kpiLancar.textContent = String(lancar);
        kpiTurmas.textContent = String(grupos.length);

        btnVerificarFeriados.disabled = total === 0 || verificacaoEmAndamento;
        btnEnviarPortal.disabled = lancar === 0 || grupos.length === 0 || !obterDataBRSelecionada();

        gridFila.textContent = '';
        if (grupos.length === 0) {
            const p = document.createElement('div');
            p.className = 'muted';
            p.textContent = total > 0
                ? 'Nenhum aluno selecionado para lançamento (todos foram abonados por feriado ou desmarcados).'
                : 'Carregue um relatório .xls para gerar a fila por Estado e Turma.';
            gridFila.appendChild(p);
            return;
        }

        grupos.forEach(g => {
            const card = document.createElement('div');
            card.className = `card-turma${g.nomeFilialEsperado ? '' : ' sem-ambiente'}`;

            const titulo = document.createElement('strong');
            titulo.textContent = `${g.uf} • Turma ${g.turma}`;

            const sub = document.createElement('div');
            sub.className = 'muted';
            sub.textContent = g.nomeFilialEsperado
                ? `Ambiente: ${g.nomeFilialEsperado}`
                : `⚠️ UF "${g.uf}" não possui filial mapeada neste perfil (selecione manualmente no Portal).`;

            const tutorLinha = document.createElement('div');
            tutorLinha.className = 'muted';
            tutorLinha.textContent = (g.tutoresBase && g.tutoresBase.length > 0)
                ? `Tutor na base: ${g.tutoresBase.join(', ')}`
                : 'Tutor na base: Não mapeado (confira se pertence ao seu login)';

            const contagem = document.createElement('div');
            const sp = document.createElement('span');
            sp.className = 'badge badge-info';
            sp.textContent = `${g.alunos.length} falta(s) para marcar como A`;
            contagem.appendChild(sp);

            card.appendChild(titulo);
            card.appendChild(sub);
            card.appendChild(tutorLinha);
            card.appendChild(contagem);
            gridFila.appendChild(card);
        });
    }

    function atualizarOpcoesFiltroTutor() {
        if (!filtroTutor) return;
        const atual = filtroTutor.value || 'TODOS';
        const tutores = new Set();
        let temSemTutor = false;
        registros.forEach(r => {
            if (Array.isArray(r.tutoresBase) && r.tutoresBase.length > 0) {
                r.tutoresBase.forEach(t => tutores.add(t));
            } else {
                temSemTutor = true;
            }
        });

        filtroTutor.textContent = '';
        const opTodos = document.createElement('option');
        opTodos.value = 'TODOS';
        opTodos.textContent = 'Tutor (base): Todos';
        filtroTutor.appendChild(opTodos);

        Array.from(tutores).sort((a, b) => a.localeCompare(b)).forEach(t => {
            const op = document.createElement('option');
            op.value = t;
            op.textContent = `Tutor: ${t}`;
            filtroTutor.appendChild(op);
        });

        if (temSemTutor) {
            const opSem = document.createElement('option');
            opSem.value = '__SEM_TUTOR__';
            opSem.textContent = 'Tutor: Não mapeado na base';
            filtroTutor.appendChild(opSem);
        }

        const opExistente = Array.from(filtroTutor.options).some(o => o.value === atual);
        filtroTutor.value = opExistente ? atual : 'TODOS';
    }

    function obterRegistrosFiltrados() {
        const termo = fp.normalizarTexto(filtroBusca.value);
        const statusAlvo = filtroStatus.value;
        const tutorAlvo = filtroTutor ? filtroTutor.value : 'TODOS';

        return registros.filter(r => {
            if (statusAlvo === 'LANCAR' && !r.incluir) return false;
            if (statusAlvo === 'FERIADO' && r.statusFeriado !== 'FERIADO') return false;
            if (statusAlvo === 'ALERTA' && r.statusFeriado !== 'ERRO' && r.statusFeriado !== 'PENDENTE') return false;
            if (tutorAlvo === '__SEM_TUTOR__') {
                if (Array.isArray(r.tutoresBase) && r.tutoresBase.length > 0) return false;
            } else if (tutorAlvo !== 'TODOS') {
                if (!Array.isArray(r.tutoresBase) || !r.tutoresBase.includes(tutorAlvo)) return false;
            }
            if (!termo) return true;
            const hay = fp.normalizarTexto(`${r.ra} ${r.nome} ${r.turma} ${(r.tutoresBase || []).join(' ')} ${r.cidade} ${r.cidadeOficial || ''} ${r.uf} ${r.detalheFeriado || ''}`);
            return hay.includes(termo);
        });
    }

    function renderizarTabela() {
        const visiveis = obterRegistrosFiltrados();
        tbody.textContent = '';

        if (visiveis.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 7;
            td.className = 'muted';
            td.style.textAlign = 'center';
            td.style.padding = '22px';
            td.textContent = registros.length === 0
                ? 'Carregue um ou mais arquivos .xls acima para visualizar os jovens ausentes.'
                : 'Nenhum registro corresponde ao filtro atual.';
            tr.appendChild(td);
            tbody.appendChild(tr);
            atualizarKpisEFila();
            return;
        }

        const frag = document.createDocumentFragment();
        visiveis.forEach(reg => {
            const tr = document.createElement('tr');
            if (reg.statusFeriado === 'FERIADO') tr.className = 'linha-feriado';
            else if (reg.statusFeriado === 'ERRO') tr.className = 'linha-alerta';

            // 1. Checkbox
            const tdCb = document.createElement('td');
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = Boolean(reg.incluir);
            cb.addEventListener('change', () => {
                reg.incluir = cb.checked;
                atualizarKpisEFila();
            });
            tdCb.appendChild(cb);

            // 2. RA
            const tdRa = document.createElement('td');
            const stRa = document.createElement('strong');
            stRa.textContent = reg.ra || '—';
            tdRa.appendChild(stRa);

            // 3. Nome
            const tdNome = document.createElement('td');
            tdNome.textContent = reg.nome || '—';

            // 4. Turma
            const tdTurma = document.createElement('td');
            tdTurma.textContent = reg.turma || '—';

            // 5. Cidade / UF
            const tdCidade = document.createElement('td');
            const cidadeExibir = reg.cidadeOficial && fp.normalizarTexto(reg.cidadeOficial) !== fp.normalizarTexto(reg.cidade)
                ? `${reg.cidade} → ${reg.cidadeOficial} / ${reg.uf}`
                : `${reg.cidade || '—'} / ${reg.uf || '??'}`;
            tdCidade.textContent = cidadeExibir;

            // 6. Status Feriado
            const tdStatus = document.createElement('td');
            const badge = document.createElement('span');
            if (reg.statusFeriado === 'FERIADO') {
                badge.className = 'badge badge-feriado';
                badge.textContent = `🏖️ ${reg.detalheFeriado}`;
            } else if (reg.statusFeriado === 'DIA_LETIVO') {
                badge.className = 'badge badge-ok';
                badge.textContent = '✅ Dia letivo (sem feriado)';
            } else if (reg.statusFeriado === 'ERRO') {
                badge.className = 'badge badge-alerta';
                badge.textContent = `⚠️ ${reg.detalheFeriado || 'Verificar manual'}`;
            } else if (reg.statusFeriado === 'VERIFICANDO') {
                badge.className = 'badge badge-info';
                badge.textContent = '⏳ Consultando...';
            } else {
                badge.className = 'badge badge-info';
                badge.textContent = 'Aguardando checagem';
            }
            tdStatus.appendChild(badge);

            // 7. Ações (link para feriados.com.br)
            const tdAcoes = document.createElement('td');
            if (reg.uf && (reg.cidadeOficial || reg.cidade)) {
                const a = document.createElement('a');
                a.href = reg.urlFeriado || `https://feriados.com.br/${encodeURIComponent(reg.uf)}/${encodeURIComponent(reg.cidadeOficial || reg.cidade)}`;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.className = 'btn btn-light btn-sm';
                a.textContent = '🔎 Feriados';
                tdAcoes.appendChild(a);
            }

            tr.appendChild(tdCb);
            tr.appendChild(tdRa);
            tr.appendChild(tdNome);
            tr.appendChild(tdTurma);
            tr.appendChild(tdCidade);
            tr.appendChild(tdStatus);
            tr.appendChild(tdAcoes);
            frag.appendChild(tr);
        });

        tbody.appendChild(frag);
        atualizarKpisEFila();
    }

    function renderizarChipsArquivos() {
        listaArquivos.textContent = '';
        arquivosCarregados.forEach((arq, idx) => {
            const chip = document.createElement('div');
            chip.className = 'chip-arquivo';
            const txt = document.createElement('span');
            txt.textContent = `📄 ${arq.nome} (${arq.qtdRegistros} ausente${arq.qtdRegistros === 1 ? '' : 's'})`;
            const btnRm = document.createElement('button');
            btnRm.type = 'button';
            btnRm.className = 'btn btn-light btn-sm';
            btnRm.textContent = '✕';
            btnRm.title = 'Remover este arquivo';
            btnRm.addEventListener('click', () => {
                arquivosCarregados.splice(idx, 1);
                registros = registros.filter(r => r.origemArquivo !== arq.nome);
                atualizarOpcoesFiltroTutor();
                renderizarChipsArquivos();
                renderizarTabela();
            });
            chip.appendChild(txt);
            chip.appendChild(btnRm);
            listaArquivos.appendChild(chip);
        });
    }

    async function lerArquivoFaltasBinarioOuTexto(file) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const ehZipXlsx = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
        const ehOle2Bin = bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;

        if (ehZipXlsx) {
            if (!window.DEMA_XLSX || typeof window.DEMA_XLSX.lerPlanilhaXlsx !== 'function') {
                return { ok: false, erro: 'Leitor XLSX indisponível.', registros: [], avisos: [] };
            }
            const abas = await window.DEMA_XLSX.lerPlanilhaXlsx(buf);
            if (!abas || abas.length === 0) {
                return { ok: false, erro: 'Nenhuma aba encontrada no arquivo .xlsx.', registros: [], avisos: [] };
            }
            const todosRegistros = [];
            const todosAvisos = [];
            let ultimoRes = null;
            for (const aba of abas) {
                const resAba = fp.parsearMatrizLinhas(aba.linhas || [], file.name);
                if (resAba && resAba.ok) {
                    ultimoRes = resAba;
                    todosRegistros.push(...resAba.registros);
                    if (resAba.avisos) todosAvisos.push(...resAba.avisos);
                }
            }
            return {
                ok: true,
                nomeArquivo: file.name,
                metadados: ultimoRes ? ultimoRes.metadados : fp.extrairMetadadosNomeArquivo(file.name),
                totalDeclarado: todosRegistros.length,
                registros: todosRegistros,
                avisos: todosAvisos
            };
        }

        if (ehOle2Bin) {
            return {
                ok: false,
                erro: 'Arquivo no formato Excel binário legado (.xls OLE2). Converta para .xlsx ou baixe o .xls original do OneDrive.',
                registros: [],
                avisos: []
            };
        }

        let texto = new TextDecoder('utf-8').decode(bytes);
        if (texto.includes('\uFFFD')) {
            try {
                const win1252 = new TextDecoder('windows-1252').decode(bytes);
                if (!win1252.includes('\uFFFD')) texto = win1252;
            } catch (e) {}
        }
        return fp.parsearArquivoFaltas(texto, file.name);
    }

    async function processarArquivosSelecionados(fileList) {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;

        let novosAdicionados = 0;
        const avisosGlobais = [];

        for (const file of files) {
            if (file.size > fp.LIMITE_ARQUIVO_FALTAS_BYTES) {
                avisosGlobais.push(`${file.name}: excede 10 MB.`);
                continue;
            }
            let parsed;
            try {
                parsed = await lerArquivoFaltasBinarioOuTexto(file);
            } catch (err) {
                avisosGlobais.push(`${file.name}: ${err && err.message ? err.message : 'erro ao ler arquivo.'}`);
                continue;
            }
            if (!parsed.ok) {
                avisosGlobais.push(`${file.name}: ${parsed.erro}`);
                continue;
            }

            // Substitui caso o mesmo arquivo seja reenviado
            arquivosCarregados = arquivosCarregados.filter(a => a.nome !== file.name);
            registros = registros.filter(r => r.origemArquivo !== file.name);

            arquivosCarregados.push({
                nome: file.name,
                qtdRegistros: parsed.registros.length,
                metadados: parsed.metadados
            });

            if (parsed.metadados && parsed.metadados.codigoEncontro && !elCodigo.value.trim()) {
                elCodigo.value = parsed.metadados.codigoEncontro;
            }
            if (parsed.metadados && parsed.metadados.dataISO && !dataEditadaManual) {
                elData.value = parsed.metadados.dataISO;
            }

            const vistos = new Set(registros.map(r => `${r.ra}::${r.turmaNormalizada}`));
            parsed.registros.forEach((reg, idx) => {
                const chaveDup = `${reg.ra}::${reg.turmaNormalizada}`;
                if (vistos.has(chaveDup)) return;
                vistos.add(chaveDup);

                if (!elCodigo.value.trim() && reg.disciplina) {
                    elCodigo.value = reg.disciplina;
                }

                registros.push({
                    ...reg,
                    id: `${file.name}_${idx}_${reg.ra}`,
                    tutoresBase: (cfg && typeof cfg.obterTutoresDaTurma === 'function')
                        ? cfg.obterTutoresDaTurma(reg.turma)
                        : [],
                    incluir: true,
                    statusFeriado: 'PENDENTE',
                    detalheFeriado: '',
                    cidadeOficial: '',
                    confiancaCidade: '',
                    urlFeriado: ''
                });
                novosAdicionados++;
            });

            if (parsed.avisos && parsed.avisos.length > 0) {
                avisosGlobais.push(`${file.name}: ${parsed.avisos.join(' ')}`);
            }
        }

        atualizarOpcoesFiltroTutor();
        renderizarChipsArquivos();
        renderizarTabela();

        if (novosAdicionados > 0) {
            mostrarAlerta('info', `${novosAdicionados} aluno(s) carregado(s). Iniciando verificação automática de feriados...`);
            await verificarFeriadosTodos();
        } else if (avisosGlobais.length > 0) {
            mostrarAlerta('aviso', avisosGlobais.join(' | '));
        }
    }

    async function verificarFeriadosTodos() {
        if (verificacaoEmAndamento || registros.length === 0) return;
        const dataBR = obterDataBRSelecionada();
        if (!dataBR) {
            mostrarAlerta('erro', 'Selecione uma Data da Aula válida antes de verificar os feriados.');
            return;
        }
        const ano = parseInt(dataBR.split('/')[2], 10);

        verificacaoEmAndamento = true;
        btnVerificarFeriados.disabled = true;

        // Agrupa pares únicos (uf, cidade)
        const paresMap = new Map();
        registros.forEach(reg => {
            if (!reg.uf || !reg.cidade) {
                reg.statusFeriado = 'ERRO';
                reg.detalheFeriado = 'Cidade/UF ausente no .xls';
                return;
            }
            reg.statusFeriado = 'VERIFICANDO';
            const chave = construirChaveCidade(reg.uf, reg.cidade);
            if (!paresMap.has(chave)) {
                paresMap.set(chave, { uf: reg.uf, cidade: reg.cidade });
            }
        });
        renderizarTabela();

        const pares = Array.from(paresMap.entries());
        resumoCidades.textContent = `${pares.length} cidade(s) única(s) para ${dataBR}`;
        atualizarProgresso(0, true);

        let bloqueios = 0;
        let erros = 0;
        let feriadosAchados = 0;

        try {
            for (let i = 0; i < pares.length; i++) {
                const [chave, { uf, cidade }] = pares[i];
                mostrarAlerta('info', `Consultando feriados (${i + 1}/${pares.length}): ${cidade} / ${uf} para ${dataBR}...`);
                atualizarProgresso(((i + 0.3) / pares.length) * 100, true);

                let resp = null;
                try {
                    resp = await chrome.runtime.sendMessage({
                        tipo: 'CONSULTAR_FERIADOS_CIDADE',
                        ano,
                        uf,
                        cidadeBruta: cidade
                    });
                } catch (err) {
                    resp = { ok: false, erro: err?.message || 'Erro de comunicação com o background.' };
                }

                const corresps = registros.filter(r => r.uf && r.cidade && construirChaveCidade(r.uf, r.cidade) === chave);
                if (!resp || !resp.ok) {
                    if (resp && resp.bloqueado) bloqueios++;
                    else erros++;
                    corresps.forEach(r => {
                        r.statusFeriado = 'ERRO';
                        r.detalheFeriado = (resp && resp.bloqueado) ? 'CAPTCHA/Bloqueio — conferir manual' : ((resp && resp.erro) || 'Falha na consulta');
                        r.urlFeriado = (resp && resp.urlConsulta) || '';
                        r.cidadeOficial = (resp && resp.cidadeOficial) || r.cidade;
                    });
                } else {
                    const feriadoNoDia = (resp.feriados || []).find(f =>
                        f && f.data === dataBR && fp.TIPOS_FERIADO_CONSIDERADOS.includes(f.tipo)
                    );
                    if (feriadoNoDia) feriadosAchados++;

                    corresps.forEach(r => {
                        r.cidadeOficial = resp.cidadeOficial || r.cidade;
                        r.confiancaCidade = resp.resolucaoCidade ? resp.resolucaoCidade.confianca : '';
                        r.urlFeriado = resp.urlConsulta || '';
                        if (feriadoNoDia) {
                            r.statusFeriado = 'FERIADO';
                            r.detalheFeriado = `${feriadoNoDia.tipo}: ${feriadoNoDia.nome}`;
                            r.incluir = false;
                        } else {
                            r.statusFeriado = 'DIA_LETIVO';
                            r.detalheFeriado = '';
                            r.incluir = true;
                        }
                    });
                }

                atualizarProgresso(((i + 1) / pares.length) * 100, true);
                renderizarTabela();
            }

            if (bloqueios > 0 || erros > 0) {
                mostrarAlerta('aviso', `Verificação concluída com ${bloqueios + erros} cidade(s) pendente(s) de checagem manual. Clique em "🔎 Feriados" na linha destacada.`);
            } else {
                const totalAbonados = registros.filter(r => r.statusFeriado === 'FERIADO').length;
                mostrarAlerta('ok', `Feriados verificados em ${pares.length} cidade(s) para ${dataBR}: ${totalAbonados} aluno(s) abonado(s) em ${feriadosAchados} cidade(s) com feriado/facultativo/comemorativo.`);
            }
        } finally {
            verificacaoEmAndamento = false;
            atualizarProgresso(100, false);
            atualizarKpisEFila();
        }
    }

    // Eventos UI
    dropzone.addEventListener('click', () => inputArquivos.click());
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files) {
            processarArquivosSelecionados(e.dataTransfer.files);
        }
    });
    inputArquivos.addEventListener('change', () => {
        if (inputArquivos.files) {
            processarArquivosSelecionados(inputArquivos.files);
            inputArquivos.value = '';
        }
    });

    elData.addEventListener('change', () => {
        dataEditadaManual = true;
        if (registros.length > 0) {
            registros.forEach(r => {
                r.statusFeriado = 'PENDENTE';
                r.detalheFeriado = '';
            });
            renderizarTabela();
            mostrarAlerta('info', 'Data alterada. Clique em "📅 Verificar Feriados" para revalidar a nova data.');
        } else {
            atualizarKpisEFila();
        }
    });

    btnVerificarFeriados.addEventListener('click', () => verificarFeriadosTodos());

    btnCopiarCodigo.addEventListener('click', async () => {
        const cod = elCodigo.value.trim();
        if (!cod) return;
        try {
            await navigator.clipboard.writeText(cod);
            mostrarAlerta('ok', `Código "${cod}" copiado para a área de transferência!`);
        } catch (e) {
            mostrarAlerta('info', `Código atual: ${cod}`);
        }
    });

    filtroBusca.addEventListener('input', renderizarTabela);
    filtroStatus.addEventListener('change', renderizarTabela);
    if (filtroTutor) filtroTutor.addEventListener('change', renderizarTabela);

    btnMarcarTodos.addEventListener('click', () => {
        obterRegistrosFiltrados().forEach(r => { r.incluir = true; });
        renderizarTabela();
    });
    btnDesmarcarTodos.addEventListener('click', () => {
        obterRegistrosFiltrados().forEach(r => { r.incluir = false; });
        renderizarTabela();
    });

    btnEnviarPortal.addEventListener('click', async () => {
        const dataBR = obterDataBRSelecionada();
        const grupos = calcularGruposFila();
        if (!dataBR || grupos.length === 0) return;

        const mesNum = parseInt(dataBR.split('/')[1], 10);
        const fila = {
            criadaEm: Date.now(),
            dataAula: dataBR,
            dataISO: elData.value,
            etapaMes: Number.isInteger(mesNum) ? mesNum : null,
            codigoEncontro: elCodigo.value.trim(),
            turmas: grupos.map(g => ({
                ...g,
                status: 'pendente',
                marcados: 0,
                naoEncontrados: []
            }))
        };

        await chrome.storage.local.set({ [CHAVE_FILA_PORTAL]: fila });
        mostrarAlerta('ok', `Fila com ${fila.turmas.length} turma(s) enviada! Abrindo o Portal do Professor...`);
        await chrome.runtime.sendMessage({ tipo: 'ABRIR_OU_FOCAR_PORTAL_PROFESSOR' });
    });

    btnFocarPortal.addEventListener('click', () => {
        chrome.runtime.sendMessage({ tipo: 'ABRIR_OU_FOCAR_PORTAL_PROFESSOR' });
    });

    btnLimparSessao.addEventListener('click', async () => {
        arquivosCarregados = [];
        registros = [];
        elCodigo.value = '';
        dataEditadaManual = false;
        inicializarDataPadrao();
        await chrome.storage.local.remove([CHAVE_FILA_PORTAL, CHAVE_CONTEXTO_MOODLE]);
        elInfoCtx.textContent = 'Sessão limpa.';
        resumoCidades.textContent = '';
        atualizarOpcoesFiltroTutor();
        renderizarChipsArquivos();
        renderizarTabela();
        mostrarAlerta('info', 'Fila de lançamento e contexto local foram limpos.');
    });

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[CHAVE_CONTEXTO_MOODLE] && changes[CHAVE_CONTEXTO_MOODLE].newValue) {
            const ctx = changes[CHAVE_CONTEXTO_MOODLE].newValue;
            if (ctx.codigoEncontro) elCodigo.value = ctx.codigoEncontro;
            if (ctx.dataAulaISO && !dataEditadaManual && arquivosCarregados.length === 0) {
                elData.value = ctx.dataAulaISO;
            }
            elInfoCtx.textContent = `Código capturado do Moodle: ${ctx.codigoEncontro || '—'}`;
        }
    });

    inicializarDataPadrao();
    carregarContextoMoodle();
    renderizarTabela();
})();
