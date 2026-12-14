(function (root) {
    'use strict';

    const LIMITE_ARQUIVO_FALTAS_BYTES = 10 * 1024 * 1024;

    const UFS_BRASIL = new Set([
        'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
        'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
        'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
    ]);

    const MAPA_AMBIENTES_UF = Object.freeze({
        DF: { codigoFilial: '1', nomeFilial: '1 - RENAPSI/BRASILIA - DF' },
        TO: { codigoFilial: '2', nomeFilial: '2 - RENAPSI/PALMAS - TO' },
        RS: { codigoFilial: '3', nomeFilial: '3 - RENAPSI/PORTO ALEGRE - RS' },
        PE: { codigoFilial: '4', nomeFilial: '4 - RENAPSI/RECIFE - PE' },
        GO: { codigoFilial: '5', nomeFilial: '5 - RENAPSI/GOIANIA - GO' },
        AM: { codigoFilial: '8', nomeFilial: '8 - RENAPSI/MANAUS - AM' },
        SC: { codigoFilial: '9', nomeFilial: '9 - RENAPSI/FLORIANOPOLIS - SC' },
        MS: { codigoFilial: '10', nomeFilial: '10 - RENAPSI/CAMPO GRANDE - MS' },
        RO: { codigoFilial: '11', nomeFilial: '11 - RENAPSI/PORTO VELHO - RO' },
        PB: { codigoFilial: '12', nomeFilial: '12 - RENAPSI/JOAO PESSOA - PB' },
        MA: { codigoFilial: '13', nomeFilial: '13 - RENAPSI/SÃO LUIS - MA' },
        MT: { codigoFilial: '14', nomeFilial: '14 - RENAPSI/CUIABA - MT' },
        AL: { codigoFilial: '17', nomeFilial: '17 - RENAPSI/MACEIO - AL' },
        PR: { codigoFilial: '18', nomeFilial: '18 - RENAPSI/CURITIBA - PR' },
        BA: { codigoFilial: '19', nomeFilial: '19 - RENAPSI/SALVADOR - BA' },
        RJ: { codigoFilial: '20', nomeFilial: '20 - RENAPSI/RIO DE JANEIRO - RJ' },
        CE: { codigoFilial: '25', nomeFilial: '25 - RENAPSI/FORTALEZA - CE' },
        SE: { codigoFilial: '32', nomeFilial: '32 - RENAPSI/ARACAJU - SE' },
        PI: { codigoFilial: '40', nomeFilial: '40 - RENAPSI/TERESINA - PI' },
        AP: { codigoFilial: '57', nomeFilial: '57 - RENAPSI/MACAPÁ - AP' },
        ES: { codigoFilial: '68', nomeFilial: '68 - RENAPSI/VITORIA - ES' },
        AC: { codigoFilial: '84', nomeFilial: '84 - RENAPSI/RIO BRANCO - AC' },
        RR: { codigoFilial: '92', nomeFilial: '92 - RENAPSI/BOA VISTA - RR' },
        RN: { codigoFilial: '107', nomeFilial: '107 - RENAPSI/NATAL - RN' },
        PA: { codigoFilial: '109', nomeFilial: '109 - RENAPSI/BELEM - PA' }
    });

    const TIPOS_FERIADO_CONSIDERADOS = Object.freeze([
        'Nacional',
        'Estadual',
        'Municipal',
        'Ponto Facultativo',
        'Comemorativo'
    ]);

    const MESES_PT = Object.freeze([
        'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
        'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
    ]);

    function normalizarTexto(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/['"`´’]/g, '')
            .replace(/[-_./,;:()[\]]+/g, ' ')
            .toUpperCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function compactarSemEspacos(str) {
        return normalizarTexto(str).replace(/\s+/g, '');
    }

    function normalizarRA(ra) {
        return String(ra || '').replace(/\s+/g, '').trim();
    }

    function normalizarTurma(cod) {
        return String(cod || '')
            .toUpperCase()
            .replace(/\s+/g, '')
            .trim()
            .replace(/^0+(\d)/, '$1');
    }

    function ehSubsequenciaOrdenada(menor, maior) {
        if (!menor || !maior || menor.length > maior.length) return false;
        let i = 0;
        for (let j = 0; j < maior.length && i < menor.length; j++) {
            if (menor[i] === maior[j]) i++;
        }
        return i === menor.length;
    }

    function distanciaLevenshtein(a, b) {
        const s1 = String(a || '');
        const s2 = String(b || '');
        const m = s1.length;
        const n = s2.length;
        if (m === 0) return n;
        if (n === 0) return m;
        const dp = new Array(n + 1);
        for (let j = 0; j <= n; j++) dp[j] = j;
        for (let i = 1; i <= m; i++) {
            let prev = dp[0];
            dp[0] = i;
            for (let j = 1; j <= n; j++) {
                const temp = dp[j];
                const custo = s1[i - 1] === s2[j - 1] ? 0 : 1;
                dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + custo);
                prev = temp;
            }
        }
        return dp[n];
    }

    /**
     * Resolve city names from .xls against official IBGE/calendario.com.br city list,
     * handling missing-accent encoding bugs such as "SO JOS DE MIPIBU" -> "São José de Mipibu".
     */
    function resolverCidadeNaListaOficial(cidadeBruta, listaCidadesOficial) {
        const alvoNorm = normalizarTexto(cidadeBruta);
        if (!alvoNorm) {
            return { cidadeOficial: '', confianca: 'nao_encontrada', score: 0 };
        }
        if (!Array.isArray(listaCidadesOficial) || listaCidadesOficial.length === 0) {
            return { cidadeOficial: String(cidadeBruta || '').trim(), confianca: 'nao_encontrada', score: 0 };
        }

        const alvoCompacto = compactarSemEspacos(alvoNorm);
        const alvoTokens = alvoNorm.split(' ').filter(Boolean);

        // 1. Exact normalized or space-collapsed match (e.g., "DIAS DAVILA" -> "Dias d'Ávila")
        for (let i = 0; i < listaCidadesOficial.length; i++) {
            const cand = String(listaCidadesOficial[i] || '').trim();
            if (!cand) continue;
            const candNorm = normalizarTexto(cand);
            if (candNorm === alvoNorm || compactarSemEspacos(candNorm) === alvoCompacto) {
                return { cidadeOficial: cand, confianca: 'exata', score: 1 };
            }
        }

        // 2. Corrupted-accent token-by-token subsequence & similarity match
        let melhor = null;
        let melhorScore = 0;

        for (let i = 0; i < listaCidadesOficial.length; i++) {
            const cand = String(listaCidadesOficial[i] || '').trim();
            if (!cand) continue;
            const candNorm = normalizarTexto(cand);
            const candCompacto = compactarSemEspacos(candNorm);
            const candTokens = candNorm.split(' ').filter(Boolean);

            let score = 0;

            if (alvoTokens.length === candTokens.length) {
                let todosSubseq = true;
                let somaTokens = 0;
                for (let t = 0; t < alvoTokens.length; t++) {
                    const aTok = alvoTokens[t];
                    const cTok = candTokens[t];
                    if (aTok === cTok) {
                        somaTokens += 1;
                    } else if (ehSubsequenciaOrdenada(aTok, cTok) && cTok.length - aTok.length <= 3) {
                        somaTokens += 0.92;
                    } else {
                        todosSubseq = false;
                        break;
                    }
                }
                if (todosSubseq) {
                    score = 0.85 + (somaTokens / alvoTokens.length) * 0.14;
                }
            }

            if (score === 0 && ehSubsequenciaOrdenada(alvoCompacto, candCompacto)) {
                const diff = candCompacto.length - alvoCompacto.length;
                if (diff <= Math.max(4, Math.ceil(candCompacto.length * 0.25))) {
                    const maxLen = Math.max(alvoCompacto.length, candCompacto.length, 1);
                    const dist = distanciaLevenshtein(alvoCompacto, candCompacto);
                    score = Math.max(score, 1 - dist / maxLen);
                }
            }

            if (score === 0) {
                const maxLen = Math.max(alvoNorm.length, candNorm.length, 1);
                const dist = distanciaLevenshtein(alvoNorm, candNorm);
                const sim = 1 - dist / maxLen;
                if (sim >= 0.78) score = sim;
            }

            if (score > melhorScore) {
                melhorScore = score;
                melhor = cand;
            }
        }

        if (melhor && melhorScore >= 0.78) {
            return {
                cidadeOficial: melhor,
                confianca: 'aproximada',
                score: Number(melhorScore.toFixed(3))
            };
        }

        return {
            cidadeOficial: String(cidadeBruta || '').trim(),
            confianca: 'nao_encontrada',
            score: Number(melhorScore.toFixed(3))
        };
    }

    function parsearCidadeUF(textoBruto) {
        const bruto = String(textoBruto || '').replace(/\s+/g, ' ').trim();
        if (!bruto) return { cidade: '', uf: '', bruto: '' };

        const idxBarra = bruto.lastIndexOf('/');
        if (idxBarra > 0) {
            const cidade = bruto.slice(0, idxBarra).trim();
            const ufCand = bruto.slice(idxBarra + 1).replace(/[^A-Za-z]/g, '').toUpperCase();
            if (UFS_BRASIL.has(ufCand)) {
                return { cidade, uf: ufCand, bruto };
            }
        }

        const mTraco = bruto.match(/^(.+?)\s*[-–]\s*([A-Za-z]{2})$/);
        if (mTraco && UFS_BRASIL.has(mTraco[2].toUpperCase())) {
            return { cidade: mTraco[1].trim(), uf: mTraco[2].toUpperCase(), bruto };
        }

        return { cidade: bruto, uf: '', bruto };
    }

    function extrairMetadadosNomeArquivo(nomeArquivo) {
        const base = String(nomeArquivo || '').replace(/\.[^.]+$/, '').trim();
        const m = base.match(/^(.*?)\s*-\s*(\d{2})[-./](\d{2})[-./](\d{4})(?:[_-]([MV]))?$/i);
        if (m) {
            const dia = m[2], mes = m[3], ano = m[4];
            return {
                codigoEncontro: m[1].trim(),
                dataAula: `${dia}/${mes}/${ano}`,
                dataISO: `${ano}-${mes}-${dia}`,
                etapaMes: parseInt(mes, 10),
                turno: (m[5] || '').toUpperCase()
            };
        }
        const mData = base.match(/(\d{2})[-./](\d{2})[-./](\d{4})/);
        const mTurno = base.match(/[_-]([MV])$/i);
        return {
            codigoEncontro: base.split(/\s+-\s+/)[0].trim(),
            dataAula: mData ? `${mData[1]}/${mData[2]}/${mData[3]}` : '',
            dataISO: mData ? `${mData[3]}-${mData[2]}-${mData[1]}` : '',
            etapaMes: mData ? parseInt(mData[2], 10) : null,
            turno: mTurno ? mTurno[1].toUpperCase() : ''
        };
    }

    function formatarDataBRParaISO(dataBR) {
        const m = String(dataBR || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
    }

    function formatarDataISOParaBR(dataISO) {
        const m = String(dataISO || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
    }

    function identificarColunaCabecalho(rotuloBruto) {
        const norm = normalizarTexto(rotuloBruto);
        if (!norm) return null;
        if (norm === 'RA' || norm === 'MATRICULA') return 'ra';
        if (norm === 'NOME' || norm === 'NOME DO ALUNO' || norm === 'ALUNO' || norm === 'ESTUDANTE' || norm === 'JOVEM') return 'nome';
        if (norm === 'EMAIL' || norm === 'E MAIL') return 'email';
        if (norm === 'DISCIPLINA' || norm === 'CODIGO' || norm === 'MODULO') return 'disciplina';
        if (norm === 'UF' || norm === 'ESTADO') return 'uf';
        if (norm === 'CIDADE' || norm === 'MUNICIPIO' || norm.includes('CIDADE')) return 'cidade';
        if (norm === 'ENCONTRO') return 'encontro';
        if (norm === 'TURMA' || norm === 'COD TURMA' || norm === 'CODIGO TURMA' || norm === 'CODIGO DA TURMA') return 'turma';
        if (norm.includes('ULTIMO ACESSO') || norm === 'ACESSO') return 'ultimoAcesso';
        return null;
    }

    function mapearLinhaPorCabecalhos(celulas, mapaIndices, usarFallbackIndices = true) {
        const obter = (chave, fallbackIdx) => {
            const temChave = Object.prototype.hasOwnProperty.call(mapaIndices, chave);
            const idx = temChave ? mapaIndices[chave] : (usarFallbackIndices ? fallbackIdx : -1);
            if (idx === undefined || idx === null || idx < 0 || idx >= celulas.length) return '';
            return String(celulas[idx] || '').replace(/\s+/g, ' ').trim();
        };

        const ra = normalizarRA(obter('ra', 0));
        const nome = obter('nome', 1);
        const disciplina = obter('disciplina', 3);
        const cidadeRaw = obter('cidade', 5);
        const ufCol = obter('uf', -1).replace(/[^A-Za-z]/g, '').toUpperCase();
        const encontro = obter('encontro', 7);
        const turma = obter('turma', 9);
        const ultimoAcesso = obter('ultimoAcesso', 11);

        if (/^alunos\s*ausentes/i.test(`${ra} ${nome}`)) return null;
        if (!ra && !nome && !turma) return null;

        let { cidade, uf } = parsearCidadeUF(cidadeRaw);
        if (!uf && ufCol && UFS_BRASIL.has(ufCol)) {
            uf = ufCol;
        }
        return {
            ra,
            nome,
            disciplina,
            cidadeRaw: uf && cidade && !cidadeRaw.includes('/') ? `${cidade}/${uf}` : cidadeRaw,
            cidade,
            uf,
            encontro,
            turma,
            turmaNormalizada: normalizarTurma(turma),
            ultimoAcesso
        };
    }

    function parsearMatrizLinhas(todasLinhas, nomeArquivo = '', totalDeclarado = null) {
        const metadados = extrairMetadadosNomeArquivo(nomeArquivo);
        const avisos = [];
        const registros = [];

        if (!Array.isArray(todasLinhas) || todasLinhas.length === 0) {
            return {
                ok: true,
                nomeArquivo,
                metadados,
                totalDeclarado: totalDeclarado !== null ? totalDeclarado : 0,
                registros: [],
                avisos: ['Planilha vazia (0 alunos ausentes).']
            };
        }

        let idxLinhaCab = -1;
        const mapaIndices = Object.create(null);
        for (let r = 0; r < Math.min(todasLinhas.length, 15); r++) {
            const cels = Array.isArray(todasLinhas[r]) ? todasLinhas[r] : [];
            const achou = Object.create(null);
            let hits = 0;
            cels.forEach((cel, idx) => {
                const chave = identificarColunaCabecalho(cel);
                if (chave && !Object.prototype.hasOwnProperty.call(achou, chave)) {
                    achou[chave] = idx;
                    hits++;
                }
            });
            if (hits >= 3) {
                Object.assign(mapaIndices, achou);
                idxLinhaCab = r;
                break;
            }
        }

        const temCab = idxLinhaCab >= 0;
        const inicioDados = temCab ? idxLinhaCab + 1 : 0;

        for (let r = inicioDados; r < todasLinhas.length; r++) {
            const cels = Array.isArray(todasLinhas[r]) ? todasLinhas[r] : [];
            if (cels.length === 0) continue;
            const reg = mapearLinhaPorCabecalhos(cels, mapaIndices, !temCab);
            if (reg) {
                reg.origemArquivo = nomeArquivo;
                registros.push(reg);
            }
        }

        if (totalDeclarado !== null && totalDeclarado !== registros.length) {
            avisos.push(`Contagem no rodapé (${totalDeclarado}) difere das linhas lidas (${registros.length}).`);
        }
        if (registros.length === 0 && (totalDeclarado === 0 || temCab)) {
            avisos.push('0 alunos ausentes neste relatório.');
        }

        return {
            ok: true,
            nomeArquivo,
            metadados,
            totalDeclarado: totalDeclarado !== null ? totalDeclarado : registros.length,
            registros,
            avisos
        };
    }

    /**
     * Parses exported Moodle absence reports (.xls as HTML <table class="table-users"> or CSV fallback).
     * Never injects external HTML into the live document; uses inert DOMParser.
     */
    function parsearArquivoFaltas(conteudoTexto, nomeArquivo = '') {
        if (typeof conteudoTexto !== 'string') {
            return { ok: false, erro: 'Conteúdo inválido.', registros: [], avisos: [] };
        }
        if (conteudoTexto.length > LIMITE_ARQUIVO_FALTAS_BYTES) {
            return { ok: false, erro: 'Arquivo excede o limite de 10 MB.', registros: [], avisos: [] };
        }
        if (conteudoTexto.slice(0, 2) === 'PK') {
            return { ok: false, erro: 'Arquivo compactado (.xlsx). Use o leitor binário XLSX.', registros: [], avisos: [] };
        }

        const metadados = extrairMetadadosNomeArquivo(nomeArquivo);
        let totalDeclarado = null;

        const mAusentes = conteudoTexto.match(/Alunos\s+ausentes\s+(\d+)/i);
        if (mAusentes) {
            totalDeclarado = parseInt(mAusentes[1], 10);
        }

        const ehHtml = /<\s*(table|tr|th|td|meta|html|body)\b/i.test(conteudoTexto);

        if (ehHtml) {
            if (typeof DOMParser === 'undefined') {
                return { ok: false, erro: 'DOMParser indisponível neste contexto.', registros: [], avisos: [] };
            }
            const doc = new DOMParser().parseFromString(conteudoTexto, 'text/html');
            const tabela = doc.querySelector('table.table-users') || doc.querySelector('table');

            if (!tabela) {
                if (totalDeclarado === 0) {
                    return {
                        ok: true,
                        nomeArquivo,
                        metadados,
                        totalDeclarado: 0,
                        registros: [],
                        avisos: ['Arquivo indica 0 alunos ausentes.']
                    };
                }
                return { ok: false, erro: 'Nenhuma tabela encontrada no arquivo HTML/.xls.', registros: [], avisos: [] };
            }

            const matriz = Array.from(tabela.querySelectorAll('tr')).map(tr =>
                Array.from(tr.querySelectorAll('th, td')).map(el => el.textContent || '')
            );
            return parsearMatrizLinhas(matriz, nomeArquivo, totalDeclarado);
        }

        const linhasTexto = conteudoTexto.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (linhasTexto.length === 0) {
            return { ok: true, nomeArquivo, metadados, totalDeclarado: 0, registros: [], avisos: ['Arquivo vazio (0 ausências).'] };
        }
        const sep = linhasTexto[0].includes('\t') ? '\t' : (linhasTexto[0].includes(';') ? ';' : ',');
        const matrizCsv = linhasTexto.map(l => l.split(sep));
        return parsearMatrizLinhas(matrizCsv, nomeArquivo, totalDeclarado);
    }

    root.DEMA_FALTAS_PARSER = Object.freeze({
        LIMITE_ARQUIVO_FALTAS_BYTES,
        UFS_BRASIL,
        MAPA_AMBIENTES_UF,
        TIPOS_FERIADO_CONSIDERADOS,
        MESES_PT,
        normalizarTexto,
        compactarSemEspacos,
        normalizarRA,
        normalizarTurma,
        resolverCidadeNaListaOficial,
        parsearCidadeUF,
        extrairMetadadosNomeArquivo,
        formatarDataBRParaISO,
        formatarDataISOParaBR,
        parsearMatrizLinhas,
        parsearArquivoFaltas
    });
})(typeof globalThis !== 'undefined' ? globalThis : self);
