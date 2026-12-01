(function (root) {
    'use strict';

    const MAX_ENTRY_BYTES = 15 * 1024 * 1024;
    const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
    const MAX_ENTRIES = 500;

    function lerUint16LE(bytes, pos) {
        return bytes[pos] | (bytes[pos + 1] << 8);
    }

    function lerUint32LE(bytes, pos) {
        return (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) >>> 0;
    }

    async function descompactarDeflateRaw(compressedBytes) {
        if (typeof DecompressionStream !== 'function') {
            throw new Error('Navegador sem suporte nativo a DecompressionStream.');
        }
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([compressedBytes]).stream().pipeThrough(ds);
        const resp = new Response(stream);
        const buf = await resp.arrayBuffer();
        return new Uint8Array(buf);
    }

    async function lerEntradasZip(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        if (bytes.length < 22) {
            throw new Error('Arquivo inválido ou vazio.');
        }

        // Localiza End of Central Directory (PK\x05\x06) de trás para frente
        const minPos = Math.max(0, bytes.length - 65557);
        let eocdPos = -1;
        for (let i = bytes.length - 22; i >= minPos; i--) {
            if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
                const commentLen = lerUint16LE(bytes, i + 20);
                if (i + 22 + commentLen <= bytes.length) {
                    eocdPos = i;
                    break;
                }
            }
        }
        if (eocdPos === -1) {
            throw new Error('Arquivo .xlsx inválido (estrutura ZIP não encontrada).');
        }

        const totalEntries = lerUint16LE(bytes, eocdPos + 10);
        const cdOffset = lerUint32LE(bytes, eocdPos + 16);
        if (totalEntries > MAX_ENTRIES || cdOffset >= bytes.length) {
            throw new Error('Estrutura ZIP excede os limites permitidos.');
        }

        const decoder = new TextDecoder('utf-8');
        const arquivos = new Map();
        let pos = cdOffset;
        let totalDescompactado = 0;

        for (let i = 0; i < totalEntries && pos + 46 <= eocdPos; i++) {
            const sig = lerUint32LE(bytes, pos);
            if (sig !== 0x02014b50) break;

            const metodo = lerUint16LE(bytes, pos + 10);
            const compSize = lerUint32LE(bytes, pos + 20);
            const uncompSize = lerUint32LE(bytes, pos + 24);
            const nameLen = lerUint16LE(bytes, pos + 28);
            const extraLen = lerUint16LE(bytes, pos + 30);
            const commentLen = lerUint16LE(bytes, pos + 32);
            const localOffset = lerUint32LE(bytes, pos + 42);

            const nome = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
            pos += 46 + nameLen + extraLen + commentLen;

            if (!nome || nome.endsWith('/')) continue;
            if (uncompSize > MAX_ENTRY_BYTES || totalDescompactado + uncompSize > MAX_TOTAL_BYTES) {
                throw new Error(`Entrada "${nome}" excede o tamanho seguro de leitura.`);
            }
            if (localOffset + 30 > bytes.length || lerUint32LE(bytes, localOffset) !== 0x04034b50) {
                continue;
            }

            const lNameLen = lerUint16LE(bytes, localOffset + 26);
            const lExtraLen = lerUint16LE(bytes, localOffset + 28);
            const dataStart = localOffset + 30 + lNameLen + lExtraLen;
            const dataEnd = dataStart + compSize;
            if (dataEnd > bytes.length) continue;

            const fatia = bytes.subarray(dataStart, dataEnd);
            let conteudoBytes;
            if (metodo === 0) {
                conteudoBytes = fatia;
            } else if (metodo === 8) {
                conteudoBytes = await descompactarDeflateRaw(fatia);
            } else {
                continue;
            }

            if (conteudoBytes.length > MAX_ENTRY_BYTES) {
                throw new Error(`Entrada "${nome}" excede o limite de memória após descompactação.`);
            }
            totalDescompactado += conteudoBytes.length;
            arquivos.set(nome.replace(/^\/+/, ''), decoder.decode(conteudoBytes));
        }

        return arquivos;
    }

    function elementosPorNomeLocal(pai, localName) {
        if (!pai) return [];
        const todos = pai.getElementsByTagName('*');
        const res = [];
        for (let i = 0; i < todos.length; i++) {
            if (todos[i].localName === localName) {
                res.push(todos[i]);
            }
        }
        return res;
    }

    function primeiroPorNomeLocal(pai, localName) {
        if (!pai) return null;
        const todos = pai.getElementsByTagName('*');
        for (let i = 0; i < todos.length; i++) {
            if (todos[i].localName === localName) return todos[i];
        }
        return null;
    }

    function coordColParaIndice(coord) {
        if (!coord) return -1;
        const m = String(coord).match(/^([A-Z]+)/i);
        if (!m) return -1;
        const letras = m[1].toUpperCase();
        let idx = 0;
        for (let i = 0; i < letras.length; i++) {
            idx = idx * 26 + (letras.charCodeAt(i) - 64);
        }
        return idx - 1;
    }

    function normalizarCaminhoRelativoXml(baseDir, target) {
        const limpo = String(target || '').replace(/\\/g, '/');
        if (limpo.startsWith('/')) return limpo.replace(/^\/+/, '');
        const partes = (baseDir ? baseDir.split('/') : []).concat(limpo.split('/'));
        const res = [];
        for (const p of partes) {
            if (!p || p === '.') continue;
            if (p === '..') res.pop();
            else res.push(p);
        }
        return res.join('/');
    }

    async function lerPlanilhaXlsx(arrayBuffer) {
        const arquivos = await lerEntradasZip(arrayBuffer);
        const xmlParser = new DOMParser();

        const wbXmlStr = arquivos.get('xl/workbook.xml');
        if (!wbXmlStr) {
            throw new Error('Arquivo .xlsx inválido (xl/workbook.xml ausente).');
        }

        // 1. Shared Strings
        const sharedStrings = [];
        const ssXmlStr = arquivos.get('xl/sharedStrings.xml');
        if (ssXmlStr) {
            const ssDoc = xmlParser.parseFromString(ssXmlStr, 'application/xml');
            const sis = elementosPorNomeLocal(ssDoc, 'si');
            for (const si of sis) {
                const ts = elementosPorNomeLocal(si, 't');
                let texto = '';
                for (const t of ts) {
                    if (!t.parentElement || t.parentElement.localName !== 'rPh') {
                        texto += t.textContent || '';
                    }
                }
                sharedStrings.push(texto);
            }
        }

        // 2. Relacionamentos do workbook
        const relsMap = new Map();
        const relsXmlStr = arquivos.get('xl/_rels/workbook.xml.rels');
        if (relsXmlStr) {
            const relsDoc = xmlParser.parseFromString(relsXmlStr, 'application/xml');
            const rels = elementosPorNomeLocal(relsDoc, 'Relationship');
            for (const rel of rels) {
                const id = rel.getAttribute('Id');
                const target = rel.getAttribute('Target');
                if (id && target) {
                    relsMap.set(id, normalizarCaminhoRelativoXml('xl', target));
                }
            }
        }

        // 3. Abas
        const wbDoc = xmlParser.parseFromString(wbXmlStr, 'application/xml');
        const sheetEls = elementosPorNomeLocal(wbDoc, 'sheet');
        const abas = [];

        for (let sIdx = 0; sIdx < sheetEls.length; sIdx++) {
            const sEl = sheetEls[sIdx];
            const nomeAba = sEl.getAttribute('name') || `Aba ${sIdx + 1}`;
            const rid = sEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
                sEl.getAttribute('r:id') ||
                sEl.getAttribute('id') || '';
            let caminhoSheet = relsMap.get(rid);
            if (!caminhoSheet || !arquivos.has(caminhoSheet)) {
                const fallback = `xl/worksheets/sheet${sIdx + 1}.xml`;
                if (arquivos.has(fallback)) caminhoSheet = fallback;
            }
            if (!caminhoSheet || !arquivos.has(caminhoSheet)) continue;

            const sheetDoc = xmlParser.parseFromString(arquivos.get(caminhoSheet), 'application/xml');
            const rowsEls = elementosPorNomeLocal(sheetDoc, 'row');
            const linhas = [];

            for (const rowEl of rowsEls) {
                const celulasEls = elementosPorNomeLocal(rowEl, 'c');
                const linhaArr = [];
                let proxCol = 0;

                for (const cEl of celulasEls) {
                    const coord = cEl.getAttribute('r');
                    let colIdx = coordColParaIndice(coord);
                    if (colIdx < 0) colIdx = proxCol;
                    proxCol = colIdx + 1;

                    const tipo = cEl.getAttribute('t') || '';
                    let valor = '';

                    if (tipo === 's') {
                        const vEl = primeiroPorNomeLocal(cEl, 'v');
                        const ssIdx = vEl ? parseInt(vEl.textContent, 10) : -1;
                        valor = (ssIdx >= 0 && ssIdx < sharedStrings.length) ? sharedStrings[ssIdx] : '';
                    } else if (tipo === 'inlineStr') {
                        const isEl = primeiroPorNomeLocal(cEl, 'is');
                        const ts = elementosPorNomeLocal(isEl || cEl, 't');
                        for (const t of ts) valor += t.textContent || '';
                    } else if (tipo === 'b') {
                        const vEl = primeiroPorNomeLocal(cEl, 'v');
                        valor = vEl && vEl.textContent === '1' ? 'TRUE' : 'FALSE';
                    } else {
                        const vEl = primeiroPorNomeLocal(cEl, 'v');
                        valor = vEl ? (vEl.textContent || '') : '';
                    }

                    while (linhaArr.length <= colIdx) linhaArr.push('');
                    linhaArr[colIdx] = String(valor || '').trim();
                }

                if (linhaArr.some(c => c !== '')) {
                    linhas.push(linhaArr);
                }
            }

            abas.push({ nome: nomeAba, linhas });
        }

        return abas;
    }

    function lerPlanilhaCsv(texto, nomeArquivo = 'Importado.csv') {
        const linhasBrutas = String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/);
        const amostra = linhasBrutas.slice(0, 10).join('\n');
        const qtdPv = (amostra.match(/;/g) || []).length;
        const qtdTab = (amostra.match(/\t/g) || []).length;
        const qtdVirg = (amostra.match(/,/g) || []).length;
        const delim = qtdTab >= qtdPv && qtdTab >= qtdVirg ? '\t' : (qtdPv >= qtdVirg ? ';' : ',');

        const linhas = [];
        for (const ln of linhasBrutas) {
            if (!ln.trim()) continue;
            const cols = [];
            let atual = '';
            let emAspas = false;
            for (let i = 0; i < ln.length; i++) {
                const ch = ln[i];
                if (ch === '"') {
                    if (emAspas && ln[i + 1] === '"') {
                        atual += '"';
                        i++;
                    } else {
                        emAspas = !emAspas;
                    }
                } else if (ch === delim && !emAspas) {
                    cols.push(atual.trim());
                    atual = '';
                } else {
                    atual += ch;
                }
            }
            cols.push(atual.trim());
            if (cols.some(c => c !== '')) linhas.push(cols);
        }

        return [{ nome: nomeArquivo, linhas }];
    }

    async function lerArquivoPlanilha(file) {
        const nome = (file && file.name ? file.name : '').toLowerCase();
        if (nome.endsWith('.csv') || nome.endsWith('.tsv') || nome.endsWith('.txt')) {
            const texto = await file.text();
            return lerPlanilhaCsv(texto, file.name);
        }
        const buf = await file.arrayBuffer();
        return lerPlanilhaXlsx(buf);
    }

    function normalizarTextoHeader(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
    }

    function limparNomeTutorPlanilha(bruto) {
        if (!bruto) return '';
        let s = String(bruto).replace(/\s+/g, ' ').trim();
        // Remove contadores ou prefixos comuns entre parênteses, ex: "Cleonice (45)" -> "Cleonice"
        s = s.replace(/\s*\(\d+.*?\)\s*$/, '').trim();
        if (!s || /^[-–—]+$/.test(s)) return '';
        const norm = normalizarTextoHeader(s);
        if (['n/a', 'na', 'sem tutor', 'sem instrutor', 'vago', 'definir', 'a definir', 'total', 'geral'].includes(norm)) {
            return '';
        }
        return s;
    }

    function interpretarDiaTexto(bruto) {
        if (!bruto) return null;
        const s = normalizarTextoHeader(bruto);
        if (/\b(2|2a|seg|segunda)\b/.test(s)) return 2;
        if (/\b(3|3a|ter|terca)\b/.test(s)) return 3;
        if (/\b(4|4a|qua|quarta)\b/.test(s)) return 4;
        if (/\b(5|5a|qui|quinta)\b/.test(s)) return 5;
        if (/\b(6|6a|sex|sexta)\b/.test(s)) return 6;
        if (/\b(0|diario)\b/.test(s)) return 0;
        return null;
    }

    function extrairAlocacoesDePlanilha(abas, opcoes = {}) {
        const cfg = root.DEMA_CONFIG;
        if (!cfg) throw new Error('DEMA_CONFIG indisponível.');

        const abasSelecionadas = Array.isArray(opcoes.abasSelecionadas) && opcoes.abasSelecionadas.length > 0
            ? new Set(opcoes.abasSelecionadas)
            : null;
        const filtroUnidade = opcoes.filtroUnidade ? normalizarTextoHeader(opcoes.filtroUnidade) : '';

        const mapaInstrutores = cfg.criarMapaNulo();
        const setsPorInstrutor = cfg.criarMapaNulo();
        const modulosMap = new Map();
        const diaEfetivoMap = cfg.criarMapaNulo();
        const unidadesEncontradas = new Set();
        const diagnostico = [];

        function adicionarTurma(tutor, cod, moduloNome, diaPlanilha) {
            if (!cfg.nomeInstrutorSeguro(tutor)) return;
            const norm = cfg.normalizarCodigoTurma(cod);
            if (!norm) return;

            if (!setsPorInstrutor[tutor]) {
                setsPorInstrutor[tutor] = new Set();
                mapaInstrutores[tutor] = [];
            }
            if (!setsPorInstrutor[tutor].has(norm)) {
                setsPorInstrutor[tutor].add(norm);
                mapaInstrutores[tutor].push(cod);
            }

            if (moduloNome) {
                if (!modulosMap.has(moduloNome)) {
                    modulosMap.set(moduloNome, { codigos: new Set(), porTutor: new Map() });
                }
                const mEntry = modulosMap.get(moduloNome);
                if (!mEntry.codigos.has(norm)) {
                    mEntry.codigos.add(norm);
                }
                if (!mEntry.porTutor.has(tutor)) mEntry.porTutor.set(tutor, new Set());
                mEntry.porTutor.get(tutor).add(norm);
            }

            if (diaPlanilha !== null && diaPlanilha >= 2 && diaPlanilha <= 6) {
                const mDig = norm.match(/\.(\d+)[MV]\./i);
                const digCod = mDig ? parseInt(mDig[1], 10) : 0;
                if (digCod >= 2 && digCod <= 6 && digCod !== diaPlanilha) {
                    diaEfetivoMap[norm] = diaPlanilha;
                }
            }
        }

        for (const aba of abas) {
            if (abasSelecionadas && !abasSelecionadas.has(aba.nome)) continue;
            const linhas = aba.linhas || [];
            if (linhas.length === 0) continue;

            // Detecta cabeçalho tabular nas primeiras 15 linhas, preservando colunas informadas manualmente
            let headerRowIdx = -1;
            const manualTurma = Number.isInteger(opcoes.colTurma) ? opcoes.colTurma : -1;
            const manualTutor = Number.isInteger(opcoes.colTutor) ? opcoes.colTutor : -1;
            const manualModulo = Number.isInteger(opcoes.colModulo) ? opcoes.colModulo : -1;
            const manualUnidade = Number.isInteger(opcoes.colUnidade) ? opcoes.colUnidade : -1;
            const manualDia = Number.isInteger(opcoes.colDia) ? opcoes.colDia : -1;

            let colTurma = manualTurma;
            let colTutor = manualTutor;
            let colModulo = manualModulo;
            let colUnidade = manualUnidade;
            let colDia = manualDia;

            if (colTurma === -1 || colTutor === -1 || colModulo === -1 || colUnidade === -1) {
                const limiteCab = Math.min(15, linhas.length);
                for (let r = 0; r < limiteCab; r++) {
                    const row = linhas[r];
                    let candTurma = -1, candTutor = -1, candMod = -1, candUni = -1, candDia = -1;
                    for (let c = 0; c < row.length; c++) {
                        const h = normalizarTextoHeader(row[c]);
                        if (!h) continue;
                        if (candTurma === -1 && /\b(turma|codigo|cod|grupo|sala)\b/.test(h)) candTurma = c;
                        if (candTutor === -1 && /\b(tutor|instrutor|educador|professor|docente)\b/.test(h)) candTutor = c;
                        if (candMod === -1 && /\b(modulo|disciplina|conteudo)\b/.test(h)) candMod = c;
                        if (candUni === -1 && /\b(unidade|polo|nucleo)\b/.test(h)) candUni = c;
                        if (candDia === -1 && /\b(dia|semana)\b/.test(h)) candDia = c;
                    }
                    if ((manualTurma !== -1 || candTurma !== -1) && (manualTutor !== -1 || candTutor !== -1)) {
                        headerRowIdx = r;
                        if (colTurma === -1) colTurma = candTurma;
                        if (colTutor === -1) colTutor = candTutor;
                        if (colModulo === -1) colModulo = candMod;
                        if (colUnidade === -1) colUnidade = candUni;
                        if (colDia === -1) colDia = candDia;
                        break;
                    }
                }
            }
            if (Number.isInteger(opcoes.headerRowIdx)) {
                headerRowIdx = opcoes.headerRowIdx;
            }

            if (colTurma !== -1 && colTutor !== -1) {
                // Modo Tabular (Linha = Alocação)
                let qtdAba = 0;
                for (let r = headerRowIdx + 1; r < linhas.length; r++) {
                    const row = linhas[r];
                    if (colUnidade !== -1 && row[colUnidade]) {
                        unidadesEncontradas.add(row[colUnidade].trim());
                        if (filtroUnidade && !normalizarTextoHeader(row[colUnidade]).includes(filtroUnidade)) {
                            continue;
                        }
                    }

                    const tutorRaw = row[colTutor] || '';
                    const tutor = limparNomeTutorPlanilha(tutorRaw);
                    const celTurma = row[colTurma] || '';
                    const cods = cfg.extrairCodigosDeTexto(celTurma);
                    if (!tutor || cods.length === 0) continue;

                    const modNome = colModulo !== -1 && row[colModulo] ? row[colModulo].trim() : aba.nome;
                    const diaPlan = colDia !== -1 ? interpretarDiaTexto(row[colDia]) : null;

                    for (const cod of cods) {
                        adicionarTurma(tutor, cod, modNome, diaPlan);
                        qtdAba++;
                    }
                }
                diagnostico.push({
                    aba: aba.nome,
                    modo: 'Tabular',
                    qtdCodigos: qtdAba,
                    colTurma,
                    colTutor,
                    colModulo,
                    colUnidade
                });
                continue;
            }

            // Fallback Matriz / Colunas por Tutor:
            // Se uma linha contiver vários nomes de tutores em colunas diferentes e códigos abaixo deles
            const tutoresPorColuna = new Map();
            let melhorLinhaTutores = -1;
            let melhorScoreTutores = 0;

            for (let r = 0; r < Math.min(10, linhas.length); r++) {
                const row = linhas[r];
                let score = 0;
                for (let c = 0; c < row.length; c++) {
                    const cand = limparNomeTutorPlanilha(row[c]);
                    if (cand && cfg.nomeInstrutorSeguro(cand) && cfg.extrairCodigosDeTexto(cand).length === 0) {
                        // Verifica se abaixo dessa coluna há códigos de turma
                        let temCodAbaixo = false;
                        for (let r2 = r + 1; r2 < Math.min(linhas.length, r + 60); r2++) {
                            if (cfg.extrairCodigosDeTexto((linhas[r2] && linhas[r2][c]) || '').length > 0) {
                                temCodAbaixo = true;
                                break;
                            }
                        }
                        if (temCodAbaixo) score++;
                    }
                }
                if (score > melhorScoreTutores) {
                    melhorScoreTutores = score;
                    melhorLinhaTutores = r;
                }
            }

            if (melhorLinhaTutores !== -1 && melhorScoreTutores >= 1) {
                const headerRow = linhas[melhorLinhaTutores];
                for (let c = 0; c < headerRow.length; c++) {
                    const cand = limparNomeTutorPlanilha(headerRow[c]);
                    if (cand && cfg.nomeInstrutorSeguro(cand) && cfg.extrairCodigosDeTexto(cand).length === 0) {
                        tutoresPorColuna.set(c, cand);
                    }
                }
                let qtdMatriz = 0;
                for (let r = melhorLinhaTutores + 1; r < linhas.length; r++) {
                    const row = linhas[r];
                    for (const [c, tutorNome] of tutoresPorColuna.entries()) {
                        const cods = cfg.extrairCodigosDeTexto((row && row[c]) || '');
                        for (const cod of cods) {
                            adicionarTurma(tutorNome, cod, aba.nome, null);
                            qtdMatriz++;
                        }
                    }
                }
                diagnostico.push({
                    aba: aba.nome,
                    modo: 'Colunas por Tutor',
                    qtdCodigos: qtdMatriz
                });
            } else {
                diagnostico.push({
                    aba: aba.nome,
                    modo: 'Não identificado (use mapeamento manual)',
                    qtdCodigos: 0
                });
            }
        }

        const resumoModulos = [];
        for (const [modNome, info] of modulosMap.entries()) {
            const listaTut = Array.from(info.porTutor.entries())
                .map(([t, s]) => `${t} (${s.size})`)
                .join(' • ');
            resumoModulos.push({
                modulo: modNome,
                total: info.codigos.size,
                tutores: listaTut,
                janela: 'Importado da planilha'
            });
        }

        return {
            instrutores: cfg.mapaParaObjetoSimples(mapaInstrutores),
            resumoModulos: resumoModulos.length > 0 ? resumoModulos : null,
            diaEfetivo: cfg.mapaParaObjetoSimples(diaEfetivoMap),
            unidadesEncontradas: Array.from(unidadesEncontradas),
            diagnostico
        };
    }

    root.DEMA_XLSX = Object.freeze({
        lerPlanilhaXlsx,
        lerPlanilhaCsv,
        lerArquivoPlanilha,
        extrairAlocacoesDePlanilha
    });
})(typeof globalThis !== 'undefined' ? globalThis : self);
