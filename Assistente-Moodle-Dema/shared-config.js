(function (root) {
    'use strict';

    const VERSAO_EXTENSAO = '5.4';
    const VERSAO_BANCO_BASE = '4.6.2';
    const REPO_OWNER = 'GbezerraOficial';
    const REPO_NAME = 'central-instrutor';
    const REPO_BRANCH = 'main';
    const REPO_FILE = 'turmas.json';
    const URL_RAW_TURMAS = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/${REPO_FILE}`;
    const URL_API_TURMAS = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${REPO_FILE}`;
    const URL_SHAREPOINT_BASE = 'https://redeproaprendiz.sharepoint.com/:x:/s/OPERAES-GESTO/IQAmMrZ9StKfRpxctpNjpRjMAXKJg5W_2k-xOalKCPRsEV0?e=vJydCC';

    const LIMITE_TUTORES_PERS = 80;
    const LIMITE_TURMAS_LISTA = 2000;
    const LIMITE_BYTES_SYNC = 512 * 1024;
    const LIMITE_MODULOS = 40;

    const REGEX_MANHA = /\.\d+M\./i;
    const REGEX_TARDE = /\.\d+V\./i;
    const REGEX_EXTRATOR_CODIGOS = /(?<![0-9])\d+(?:\.0)?\.APC\.?\d+\.[0-9]+[MV]\.\d+(?![0-9])/gi;
    const REGEX_VALIDADOR_CODIGO = /^\d+(?:\.0)?\.APC\.?\d+\.[0-9]+[MV]\.\d+$/i;
    const REGEX_VALIDADOR_CODIGO_GENERICO = /^\d+(?:\.[A-Z0-9-]+)*\.\d+[MV]\.\d+$/i;
    const REGEX_NOME_INSTRUTOR = /^[\p{L}\s.-]{2,40}$/u;
    const REGEX_VERSAO_SEGURA = /^\d{1,4}(?:\.\d{1,4}){0,3}$/;
    const CHAVES_PROIBIDAS = new Set([
        '__proto__', 'prototype', 'constructor', 'TODAS',
        'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf',
        'propertyIsEnumerable', 'toLocaleString'
    ]);

    function temChavePropria(obj, chave) {
        return Boolean(obj) && typeof chave === 'string' && Object.prototype.hasOwnProperty.call(obj, chave);
    }

    function criarMapaNulo(origem) {
        const mapa = Object.create(null);
        if (origem && typeof origem === 'object') {
            for (const k of Object.keys(origem)) {
                if (!CHAVES_PROIBIDAS.has(k) && !temChavePropria(Object.prototype, k)) {
                    mapa[k] = origem[k];
                }
            }
        }
        return mapa;
    }

    function mapaParaObjetoSimples(mapa) {
        const out = {};
        if (!mapa || typeof mapa !== 'object') return out;
        for (const k of Object.keys(mapa)) {
            if (!CHAVES_PROIBIDAS.has(k) && !temChavePropria(Object.prototype, k)) {
                out[k] = mapa[k];
            }
        }
        return out;
    }

    function nomeInstrutorSeguro(nome) {
        if (typeof nome !== 'string') return false;
        const limpo = nome.trim();
        if (!limpo || limpo !== nome) return false;
        if (CHAVES_PROIBIDAS.has(limpo) || CHAVES_PROIBIDAS.has(limpo.toUpperCase()) || temChavePropria(Object.prototype, limpo)) {
            return false;
        }
        return REGEX_NOME_INSTRUTOR.test(limpo);
    }

    function normalizarCodigoTurma(str) {
        return String(str || '')
            .toUpperCase()
            .trim()
            .replace(/^0+(\d)/, '$1')
            .replace(/^4\.0\.APC/, '4.APC')
            .replace(/\.APC\.(\d)/, '.APC$1')
            .replace(/\.0+(\d+[MV]\.)/, '.$1')
            .replace(/\.0+(\d+)$/, '.$1');
    }

    function extrairCodigosDeTexto(texto) {
        if (!texto) return [];
        const str = String(texto);
        const matches = str.match(REGEX_EXTRATOR_CODIGOS) || [];
        const vistos = new Set(matches);
        const tokens = str.split(/[\s,;()[\]|]+/);
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (tok && tok.length <= 64 && !tok.includes('@') && !tok.includes('/') && REGEX_VALIDADOR_CODIGO_GENERICO.test(tok) && !vistos.has(tok)) {
                vistos.add(tok);
                matches.push(tok);
            }
        }
        return matches;
    }

    function sanitizarListaTurmas(listaOuTexto) {
        if (!listaOuTexto) return [];
        let itens = [];
        if (Array.isArray(listaOuTexto)) {
            itens = listaOuTexto.slice(0, LIMITE_TURMAS_LISTA);
        } else if (typeof listaOuTexto === 'string') {
            itens = listaOuTexto.slice(0, 250000).split(/[\r\n,;]+/);
        } else {
            return [];
        }

        const resultado = [];
        const vistos = new Set();

        for (let i = 0; i < itens.length && resultado.length < LIMITE_TURMAS_LISTA; i++) {
            const item = typeof itens[i] === 'string' ? itens[i].trim() : '';
            if (!item) continue;

            const extraidos = extrairCodigosDeTexto(item);
            if (extraidos.length > 0) {
                for (let k = 0; k < extraidos.length && resultado.length < LIMITE_TURMAS_LISTA; k++) {
                    const cod = extraidos[k].trim();
                    const norm = normalizarCodigoTurma(cod);
                    if (norm && !vistos.has(norm)) {
                        vistos.add(norm);
                        resultado.push(cod);
                    }
                }
            } else if (item.length <= 64 && (REGEX_VALIDADOR_CODIGO.test(item) || (!item.includes('@') && !item.includes('/') && REGEX_VALIDADOR_CODIGO_GENERICO.test(item)))) {
                const norm = normalizarCodigoTurma(item);
                if (norm && !vistos.has(norm)) {
                    vistos.add(norm);
                    resultado.push(item);
                }
            }
        }
        return resultado;
    }

    function sanitizarMapaInstrutores(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        const novoMapa = Object.create(null);
        const chaves = Object.keys(obj);
        if (chaves.length === 0 || chaves.length > LIMITE_TUTORES_PERS) return null;
        for (const k of chaves) {
            if (!temChavePropria(obj, k)) continue;
            const nomeLimpo = typeof k === 'string' ? k.trim() : '';
            if (!nomeInstrutorSeguro(nomeLimpo)) continue;
            const listaLimpa = sanitizarListaTurmas(obj[k]);
            if (listaLimpa && listaLimpa.length > 0) {
                novoMapa[nomeLimpo] = listaLimpa;
            }
        }
        return Object.keys(novoMapa).length > 0 ? novoMapa : null;
    }

    function obterTutoresDaTurma(codTurma, mapaOpcional) {
        const alvoNorm = normalizarCodigoTurma(codTurma);
        if (!alvoNorm) return [];
        const base = mapaOpcional && typeof mapaOpcional === 'object' ? mapaOpcional : INSTRUTORES_PADRAO_BASE;
        const encontrados = [];
        for (const tutor of Object.keys(base)) {
            if (!temChavePropria(base, tutor) || !Array.isArray(base[tutor])) continue;
            if (base[tutor].some(t => normalizarCodigoTurma(t) === alvoNorm)) {
                encontrados.push(tutor);
            }
        }
        return encontrados;
    }

    function sanitizarResumoModulos(arr) {
        if (!Array.isArray(arr) || arr.length === 0) return null;
        const saida = [];
        for (let i = 0; i < arr.length && saida.length < LIMITE_MODULOS; i++) {
            const item = arr[i];
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            const modulo = typeof item.modulo === 'string' ? item.modulo.trim().slice(0, 80) : '';
            const total = Number.isFinite(Number(item.total)) ? Math.max(0, Math.round(Number(item.total))) : 0;
            const tutores = typeof item.tutores === 'string' ? item.tutores.trim().slice(0, 140) : '';
            const janela = typeof item.janela === 'string' ? item.janela.trim().slice(0, 140) : '';
            if (modulo) {
                saida.push({ modulo, total, tutores, janela });
            }
        }
        return saida.length > 0 ? saida : null;
    }

    function sanitizarDiaEfetivo(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        const saida = Object.create(null);
        const chaves = Object.keys(obj);
        for (let i = 0; i < chaves.length && i < LIMITE_TURMAS_LISTA; i++) {
            const k = chaves[i];
            if (!temChavePropria(obj, k)) continue;
            const norm = normalizarCodigoTurma(k);
            const dia = parseInt(obj[k], 10);
            if (norm && !CHAVES_PROIBIDAS.has(norm) && Number.isInteger(dia) && dia >= 0 && dia <= 6) {
                saida[norm] = dia;
            }
        }
        return saida;
    }

    function sanitizarSubstituicoes(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        const saida = Object.create(null);
        const chaves = Object.keys(obj);
        for (let i = 0; i < chaves.length && i < LIMITE_TUTORES_PERS; i++) {
            const k = chaves[i];
            if (!temChavePropria(obj, k)) continue;
            const nome = typeof k === 'string' ? k.trim() : '';
            if (!nomeInstrutorSeguro(nome) || !Array.isArray(obj[k])) continue;
            const lista = [];
            const vistos = new Set();
            for (let j = 0; j < obj[k].length && lista.length < LIMITE_TUTORES_PERS; j++) {
                const sub = typeof obj[k][j] === 'string' ? obj[k][j].trim() : '';
                if (nomeInstrutorSeguro(sub) && sub !== nome && !vistos.has(sub)) {
                    vistos.add(sub);
                    lista.push(sub);
                }
            }
            saida[nome] = lista;
        }
        return saida;
    }

    function compararVersoes(v1, v2) {
        if (typeof v1 !== 'string' || typeof v2 !== 'string') return null;
        if (!REGEX_VERSAO_SEGURA.test(v1.trim()) || !REGEX_VERSAO_SEGURA.test(v2.trim())) return null;
        const p1 = v1.trim().split('.').map(n => parseInt(n, 10));
        const p2 = v2.trim().split('.').map(n => parseInt(n, 10));
        const len = Math.max(p1.length, p2.length);
        for (let i = 0; i < len; i++) {
            const a = p1[i] || 0, b = p2[i] || 0;
            if (a > b) return 1;
            if (a < b) return -1;
        }
        return 0;
    }

    function incrementarVersao(versaoAtual, versaoBase = VERSAO_BANCO_BASE) {
        const base = (typeof versaoAtual === 'string' && REGEX_VERSAO_SEGURA.test(versaoAtual.trim()))
            ? versaoAtual.trim()
            : versaoBase;
        const cmp = compararVersoes(base, versaoBase);
        const efetiva = (cmp !== null && cmp >= 0) ? base : versaoBase;
        const partes = efetiva.split('.').map(n => parseInt(n, 10));
        while (partes.length < 3) partes.push(0);
        partes[2] += 1;
        return partes.slice(0, 3).join('.');
    }

    function sanitizarPacoteNuvem(dados) {
        if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null;
        const versao = typeof dados.versao === 'string' && REGEX_VERSAO_SEGURA.test(dados.versao.trim())
            ? dados.versao.trim()
            : null;
        if (!versao) return null;

        const instrutores = sanitizarMapaInstrutores(dados.instrutores);
        if (!instrutores) return null;

        const atualizadoEm = typeof dados.atualizado_em === 'string'
            ? dados.atualizado_em.trim().slice(0, 40)
            : '';

        const resumoModulos = sanitizarResumoModulos(dados.resumo_modulos);
        const diaEfetivo = sanitizarDiaEfetivo(dados.dia_efetivo);
        const substituicoes = sanitizarSubstituicoes(dados.substituicoes);

        return {
            versao,
            atualizado_em: atualizadoEm,
            instrutores: mapaParaObjetoSimples(instrutores),
            resumo_modulos: resumoModulos,
            dia_efetivo: diaEfetivo ? mapaParaObjetoSimples(diaEfetivo) : null,
            substituicoes: substituicoes ? mapaParaObjetoSimples(substituicoes) : null
        };
    }

    function sanitizarListaNomesInstrutores(arr) {
        if (!Array.isArray(arr)) return [];
        const vistos = new Set();
        const saida = [];
        for (let i = 0; i < arr.length && saida.length < LIMITE_TUTORES_PERS; i++) {
            const n = typeof arr[i] === 'string' ? arr[i].trim() : '';
            if (nomeInstrutorSeguro(n) && !vistos.has(n)) {
                vistos.add(n);
                saida.push(n);
            }
        }
        return saida;
    }

    function sanitizarPreferenciasManuais(raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        const updatedAt = (typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt >= 0)
            ? Math.floor(raw.updatedAt)
            : 0;

        const instRaw = typeof raw.instrutorAtivo === 'string' ? raw.instrutorAtivo.trim() : 'TODAS';
        const instrutorAtivo = (instRaw === 'TODAS' || nomeInstrutorSeguro(instRaw)) ? instRaw : 'TODAS';
        const painelMinimizado = Boolean(raw.painelMinimizado);

        const tutoresPersonalizados = sanitizarListaNomesInstrutores(raw.tutoresPersonalizados);
        const tutoresModificados = sanitizarListaNomesInstrutores(raw.tutoresModificados);

        const listas = criarMapaNulo();
        if (raw.listas && typeof raw.listas === 'object' && !Array.isArray(raw.listas)) {
            const chaves = Object.keys(raw.listas);
            for (let i = 0; i < chaves.length && i < LIMITE_TUTORES_PERS * 2; i++) {
                const k = chaves[i];
                if (!temChavePropria(raw.listas, k) || !nomeInstrutorSeguro(k)) continue;
                if (Array.isArray(raw.listas[k])) {
                    listas[k] = sanitizarListaTurmas(raw.listas[k]);
                }
            }
        }

        const deltas = criarMapaNulo();
        if (raw.deltas && typeof raw.deltas === 'object' && !Array.isArray(raw.deltas)) {
            const chaves = Object.keys(raw.deltas);
            for (let i = 0; i < chaves.length && i < LIMITE_TUTORES_PERS * 2; i++) {
                const k = chaves[i];
                if (!temChavePropria(raw.deltas, k) || !nomeInstrutorSeguro(k)) continue;
                const d = raw.deltas[k];
                if (d && typeof d === 'object' && !Array.isArray(d)) {
                    deltas[k] = {
                        adicionadas: sanitizarListaTurmas(Array.isArray(d.adicionadas) ? d.adicionadas : []),
                        removidas: sanitizarListaTurmas(Array.isArray(d.removidas) ? d.removidas : [])
                    };
                }
            }
        }

        return {
            updatedAt,
            instrutorAtivo,
            painelMinimizado,
            tutoresPersonalizados,
            tutoresModificados,
            listas: mapaParaObjetoSimples(listas),
            deltas: mapaParaObjetoSimples(deltas)
        };
    }

    const INSTRUTORES_PADRAO_BASE = {
        "Cleonice": [
            "3872.APC02.2M.100","3872.APC02.2M.103","3872.APC02.2M.108","3872.APC02.2M.113","3872.APC02.2M.52","3872.APC02.2M.54","3872.APC02.2M.71","3872.APC02.2M.85","3872.APC02.2M.89","3872.APC02.2M.91","3872.APC02.2M.96","3872.APC02.2M.98",
            "3872.APC02.2V.100","3872.APC02.2V.104","3872.APC02.2V.106","3872.APC02.2V.108","3872.APC02.2V.71","3872.APC02.2V.78","3872.APC02.2V.85","3872.APC02.2V.89","3872.APC02.2V.91","3872.APC02.2V.98",
            "3872.APC02.3M.104","3872.APC02.3M.96",
            "3872.APC02.3V.104","3872.APC02.3V.52","3872.APC02.3V.54","3872.APC02.3V.96",
            "3872.APC02.4M.100","3872.APC02.4M.113","3872.APC02.4M.52","3872.APC02.4M.54","3872.APC02.4M.57","3872.APC02.4M.85","3872.APC02.4M.94","3872.APC02.4M.96",
            "3872.APC02.4V.100","3872.APC02.4V.103","3872.APC02.4V.113","3872.APC02.4V.54","3872.APC02.4V.85","3872.APC02.4V.96","3872.APC02.4V.98",
            "3872.APC02.6M.106","3872.APC02.6V.106"
        ],
        "Fernanda": [
            "3872.APC00.0M.103","3872.APC00.0M.107","3872.APC00.0M.109","3872.APC00.0M.114","3872.APC00.0M.53","3872.APC00.0M.55","3872.APC00.0M.58","3872.APC00.0M.72","3872.APC00.0M.75","3872.APC00.0M.79","3872.APC00.0M.86","3872.APC00.0M.90","3872.APC00.0M.93","3872.APC00.0M.95","3872.APC00.0M.96","3872.APC00.0M.99",
            "3872.APC00.0V.103","3872.APC00.0V.107","3872.APC00.0V.109","3872.APC00.0V.113","3872.APC00.0V.53","3872.APC00.0V.55","3872.APC00.0V.58","3872.APC00.0V.72","3872.APC00.0V.75","3872.APC00.0V.79","3872.APC00.0V.86","3872.APC00.0V.90","3872.APC00.0V.93","3872.APC00.0V.96","3872.APC00.0V.99"
        ],
        "Glaucineia": [
            "3872.APC00.0M.105","3872.APC00.0M.106","3872.APC00.0M.52","3872.APC00.0M.57","3872.APC00.0M.73","3872.APC00.0M.74","3872.APC00.0M.76","3872.APC00.0M.78","3872.APC00.0M.89","3872.APC00.0M.91","3872.APC00.0M.97","3872.APC00.0M.98",
            "3872.APC00.0V.100","3872.APC00.0V.104","3872.APC00.0V.105","3872.APC00.0V.116","3872.APC00.0V.52","3872.APC00.0V.54","3872.APC00.0V.78","3872.APC00.0V.89","3872.APC00.0V.98"
        ],
        "Guilherme": [
            "03872.APC09.0M.54","3872.APC09.0M.100","3872.APC09.0M.104","3872.APC09.0M.105","3872.APC09.0M.106","3872.APC09.0M.108","3872.APC09.0M.115","3872.APC09.0M.52","3872.APC09.0M.55","3872.APC09.0M.57","3872.APC09.0M.71","3872.APC09.0M.74","3872.APC09.0M.76","3872.APC09.0M.78","3872.APC09.0M.85","3872.APC09.0M.89","3872.APC09.0M.91","3872.APC09.0M.92","3872.APC09.0M.94","3872.APC09.0M.96","3872.APC09.0M.97","3872.APC09.0M.98",
            "3872.APC09.0V.01","3872.APC09.0V.100","3872.APC09.0V.104","3872.APC09.0V.105","3872.APC09.0V.106","3872.APC09.0V.108","3872.APC09.0V.115","3872.APC09.0V.52","3872.APC09.0V.54","3872.APC09.0V.55","3872.APC09.0V.57","3872.APC09.0V.71","3872.APC09.0V.74","3872.APC09.0V.76","3872.APC09.0V.78","3872.APC09.0V.85","3872.APC09.0V.89","3872.APC09.0V.91","3872.APC09.0V.94","3872.APC09.0V.96","3872.APC09.0V.97","3872.APC09.0V.98",
            "3872.APC09.1M.71","4.0.APC09.0M.91","4.0.APC09.0V.91","4.APC09.0M.71","4.APC09.0V.78",
            "671.APC09.0M.105","671.APC09.0M.106","671.APC09.0M.54","671.APC09.0M.71","671.APC09.0M.74","671.APC09.0M.78","671.APC09.0M.85","671.APC09.0M.91","671.APC09.0M.97",
            "671.APC09.0V.106","671.APC09.0V.54","671.APC09.0V.71","671.APC09.0V.74","671.APC09.0V.78","671.APC09.0V.85","671.APC09.0V.91","671.APC09.0V.96",
            "4.0.APC02.2M.91","4.0.APC02.2V.91","4.0.APC02.3M.91","4.0.APC02.3V.91","4.0.APC02.4M.91","4.0.APC02.4V.91","4.0.APC02.5M.91","4.0.APC02.5V.91",
            "4.APC02.2M.54","4.APC02.2M.71","4.APC02.2M.85","4.APC02.2V.100","4.APC02.2V.71","4.APC02.2V.85","4.APC02.2V.94",
            "4.APC02.3M.100","4.APC02.3M.74","4.APC02.3M.78","4.APC02.3M.79","4.APC02.3M.89","4.APC02.3V.100","4.APC02.3V.103","4.APC02.3V.78",
            "4.APC02.4M.100","4.APC02.4M.103","4.APC02.4M.71","4.APC02.4M.98","4.APC02.4V.100","4.APC02.4V.103","4.APC02.4V.71","4.APC02.4V.74","4.APC02.4V.96",
            "4.APC02.5M.100"
        ],
        "Kleyton": [
            "3872.APC01.2M.108","3872.APC01.2V.108","3872.APC01.2M.71","3872.APC01.2V.71","3872.APC01.2M.85","3872.APC01.2V.85","3872.APC01.5M.85","3872.APC01.5V.85","3872.APC01.2V.78","3872.APC01.2M.94","3872.APC01.5M.98","3872.APC01.5V.98","3872.APC01.2M.57","3872.APC01.2V.89","3872.APC01.2M.54","3872.APC01.2V.54","3872.APC01.2M.107","3872.APC01.5V.106","671.APC01.2M.74","3872.APC01.2M.101","3872.APC01.2V.101","3872.APC01.5M.101","3872.APC01.5V.101","3872.APC01.2M.91","3872.APC01.2V.91","3872.APC01.2M.97","3872.APC01.2V.97","3872.APC01.2M.105","3872.APC01.2V.113",
            "3872.APC01.4M.110","3872.APC01.4M.113","3872.APC01.4M.55","3872.APC01.4M.86","3872.APC01.4V.108","3872.APC01.4V.110","3872.APC01.4V.113","3872.APC01.4V.55","3872.APC01.4V.86","671.APC01.4M.72"
        ],
        "Luciana": [
            "3872.APC01.2M.104","3872.APC01.2M.90","3872.APC01.2V.104","3872.APC01.2V.96","3872.APC01.4M.115","3872.APC01.4V.101","3872.APC01.4V.103",
            "3872.APC01.4M.104","3872.APC01.4M.106","3872.APC01.4M.109","3872.APC01.4M.72","3872.APC01.4M.76","3872.APC01.4M.85","3872.APC01.4M.89","3872.APC01.4M.92","3872.APC01.4M.94","3872.APC01.4M.97","671.APC01.4M.113","3872.APC01.2M.52","3872.APC01.2M.55","3872.APC01.4M.54",
            "3872.APC01.2V.106","3872.APC01.4V.104","3872.APC01.4V.109","3872.APC01.4V.85","3872.APC01.4V.89","3872.APC01.4V.92","3872.APC01.4V.96","671.APC01.4V.101"
        ],
        "Marla": [
            "3872.APC00.0M.100","3872.APC00.0M.108","3872.APC00.0M.114","3872.APC00.0M.115","3872.APC00.0M.116","3872.APC00.0M.54","3872.APC00.0M.85","3872.APC00.0M.94",
            "3872.APC00.0V.106","3872.APC00.0V.108","3872.APC00.0V.57","3872.APC00.0V.71","3872.APC00.0V.74","3872.APC00.0V.76","3872.APC00.0V.85","3872.APC00.0V.91","3872.APC00.0V.94","3872.APC00.0V.97"
        ],
        "Nibson": [
            "4.0.APC02.2M.91","4.0.APC02.2V.91","4.0.APC02.3M.91","4.0.APC02.3V.91","4.0.APC02.4M.91","4.0.APC02.4V.91",
            "4.APC02.2M.71","4.APC02.2M.85","4.APC02.2V.100","4.APC02.2V.85","4.APC02.2V.94","4.APC02.3V.78","4.APC02.4M.100","4.APC02.4M.103","4.APC02.4M.71","4.APC02.4V.100","4.APC02.4V.71","4.APC02.4V.96",
            "671.APC.02.4M.100","671.APC.02.4V.100",
            "671.APC02.2M.54","671.APC02.2M.71","671.APC02.2M.91","671.APC02.2M.96","671.APC02.2M.98",
            "671.APC02.2V.100","671.APC02.2V.104","671.APC02.2V.106","671.APC02.2V.71","671.APC02.2V.78","671.APC02.2V.91","671.APC02.2V.96","671.APC02.2V.98",
            "671.APC02.3M.100","671.APC02.3M.78","671.APC02.3V.106","671.APC02.3V.71","671.APC02.3V.78","671.APC02.3V.96",
            "671.APC02.4M.104","671.APC02.4M.106","671.APC02.4M.108","671.APC02.4M.54","671.APC02.4M.71","671.APC02.4M.74","671.APC02.4M.76","671.APC02.4M.85","671.APC02.4M.92","671.APC02.4M.97",
            "671.APC02.4V.104","671.APC02.4V.54","671.APC02.4V.71","671.APC02.4V.78","671.APC02.4V.85","671.APC02.4V.97","671.APC02.4V.98",
            "671.APC02.5V.71"
        ]
    };

    const RESUMO_MODULOS_BASE = [
        { modulo: "Integração 4h", total: 39, tutores: "Glaucineia (21) • Marla (18)", janela: "Glaucineia: 3ª (Kleyton) | Marla: 6ª (Luciana)" },
        { modulo: "Integração 6h", total: 31, tutores: "Fernanda (31)", janela: "Fernanda: 5ª (Nibson)" },
        { modulo: "Empregabilidade", total: 66, tutores: "Guilherme (66)", janela: "Guilherme: 3ª (Luciana)" },
        { modulo: "Profissionalizante 4.0", total: 33, tutores: "Guilherme (33)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Profissionalizante", total: 102, tutores: "Nibson (57) • Cleonice (45)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Específico ADM", total: 29, tutores: "Kleyton (29)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Bancário Adolescente", total: 22, tutores: "Luciana (22)", janela: "5ª feira (Módulo sem turma)" },
        { modulo: "Comércio e Varejo", total: 10, tutores: "Kleyton (10)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Bancário Jovem", total: 7, tutores: "Luciana (7)", janela: "5ª feira (Módulo sem turma)" }
    ];

    const DIA_EFETIVO_BASE = {
        "3872.APC01.4M.115": 2,
        "3872.APC01.4V.101": 2,
        "3872.APC01.4V.103": 2,
        "3872.APC01.2M.52": 4,
        "3872.APC01.2M.55": 4,
        "3872.APC01.2V.106": 4
    };

    const SUBSTITUICOES_BASE = {
        "Kleyton": ["Glaucineia", "Fernanda"],
        "Luciana": ["Marla", "Guilherme", "Fernanda", "Cleonice"],
        "Nibson": ["Fernanda", "Guilherme"],
        "Cleonice": ["Marla", "Kleyton", "Nibson"],
        "Fernanda": ["Guilherme", "Glaucineia", "Marla"],
        "Glaucineia": ["Luciana", "Kleyton", "Cleonice", "Marla", "Fernanda", "Guilherme"],
        "Guilherme": ["Marla", "Glaucineia", "Luciana", "Kleyton"],
        "Marla": ["Glaucineia", "Luciana"]
    };

    root.DEMA_CONFIG = Object.freeze({
        VERSAO_EXTENSAO,
        VERSAO_BANCO_BASE,
        REPO_OWNER,
        REPO_NAME,
        REPO_BRANCH,
        REPO_FILE,
        URL_RAW_TURMAS,
        URL_API_TURMAS,
        URL_SHAREPOINT_BASE,
        LIMITE_TUTORES_PERS,
        LIMITE_TURMAS_LISTA,
        LIMITE_BYTES_SYNC,
        REGEX_MANHA,
        REGEX_TARDE,
        REGEX_EXTRATOR_CODIGOS,
        REGEX_VALIDADOR_CODIGO,
        REGEX_VALIDADOR_CODIGO_GENERICO,
        REGEX_NOME_INSTRUTOR,
        REGEX_VERSAO_SEGURA,
        CHAVES_PROIBIDAS,
        temChavePropria,
        criarMapaNulo,
        mapaParaObjetoSimples,
        nomeInstrutorSeguro,
        normalizarCodigoTurma,
        obterTutoresDaTurma,
        extrairCodigosDeTexto,
        sanitizarListaTurmas,
        sanitizarMapaInstrutores,
        sanitizarResumoModulos,
        sanitizarDiaEfetivo,
        sanitizarSubstituicoes,
        compararVersoes,
        incrementarVersao,
        sanitizarPacoteNuvem,
        sanitizarPreferenciasManuais,
        INSTRUTORES_PADRAO_BASE,
        RESUMO_MODULOS_BASE,
        DIA_EFETIVO_BASE,
        SUBSTITUICOES_BASE
    });
})(typeof globalThis !== 'undefined' ? globalThis : self);
