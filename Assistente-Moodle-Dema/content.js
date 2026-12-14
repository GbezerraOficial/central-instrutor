(async function() {
    'use strict';
    if (window.__DEMA_ASSISTENTE_INICIADO__) return;
    window.__DEMA_ASSISTENTE_INICIADO__ = true;

    const VERSAO_EXTENSAO = '5.13';
    const VERSAO_BANCO_TURMAS = '4.6.2';
    const LIMITE_TUTORES_PERS = 80;
    const LIMITE_TURMAS_LISTA = 2000;
    const LIMITE_MODULOS = 40;
    const LIMITE_BYTES_SYNC = 512 * 1024;
    const URL_SINCRONIZACAO_TURMAS = 'https://raw.githubusercontent.com/GbezerraOficial/central-instrutor/main/turmas.json';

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

    // Base oficial de turmas extraída integralmente da planilha da Unidade Bojador (v4.6 - 339 alocações em 9 módulos)
    let INSTRUTORES_PADRAO = criarMapaNulo({
        // MÓDULO: PROFISSIONALIZANTE (45 turmas)
        "Cleonice": [
            "3872.APC02.2M.100","3872.APC02.2M.103","3872.APC02.2M.108","3872.APC02.2M.113","3872.APC02.2M.52","3872.APC02.2M.54","3872.APC02.2M.71","3872.APC02.2M.85","3872.APC02.2M.89","3872.APC02.2M.91","3872.APC02.2M.96","3872.APC02.2M.98",
            "3872.APC02.2V.100","3872.APC02.2V.104","3872.APC02.2V.106","3872.APC02.2V.108","3872.APC02.2V.71","3872.APC02.2V.78","3872.APC02.2V.85","3872.APC02.2V.89","3872.APC02.2V.91","3872.APC02.2V.98",
            "3872.APC02.3M.104","3872.APC02.3M.96",
            "3872.APC02.3V.104","3872.APC02.3V.52","3872.APC02.3V.54","3872.APC02.3V.96",
            "3872.APC02.4M.100","3872.APC02.4M.113","3872.APC02.4M.52","3872.APC02.4M.54","3872.APC02.4M.57","3872.APC02.4M.85","3872.APC02.4M.94","3872.APC02.4M.96",
            "3872.APC02.4V.100","3872.APC02.4V.103","3872.APC02.4V.113","3872.APC02.4V.54","3872.APC02.4V.85","3872.APC02.4V.96","3872.APC02.4V.98",
            "3872.APC02.6M.106","3872.APC02.6V.106"
        ],
        // MÓDULO: INTEGRAÇÃO 6H (31 turmas)
        "Fernanda": [
            "3872.APC00.0M.103","3872.APC00.0M.107","3872.APC00.0M.109","3872.APC00.0M.114","3872.APC00.0M.53","3872.APC00.0M.55","3872.APC00.0M.58","3872.APC00.0M.72","3872.APC00.0M.75","3872.APC00.0M.79","3872.APC00.0M.86","3872.APC00.0M.90","3872.APC00.0M.93","3872.APC00.0M.95","3872.APC00.0M.96","3872.APC00.0M.99",
            "3872.APC00.0V.103","3872.APC00.0V.107","3872.APC00.0V.109","3872.APC00.0V.113","3872.APC00.0V.53","3872.APC00.0V.55","3872.APC00.0V.58","3872.APC00.0V.72","3872.APC00.0V.75","3872.APC00.0V.79","3872.APC00.0V.86","3872.APC00.0V.90","3872.APC00.0V.93","3872.APC00.0V.96","3872.APC00.0V.99"
        ],
        // MÓDULO: INTEGRAÇÃO 4H (21 turmas)
        "Glaucineia": [
            "3872.APC00.0M.105","3872.APC00.0M.106","3872.APC00.0M.52","3872.APC00.0M.57","3872.APC00.0M.73","3872.APC00.0M.74","3872.APC00.0M.76","3872.APC00.0M.78","3872.APC00.0M.89","3872.APC00.0M.91","3872.APC00.0M.97","3872.APC00.0M.98",
            "3872.APC00.0V.100","3872.APC00.0V.104","3872.APC00.0V.105","3872.APC00.0V.116","3872.APC00.0V.52","3872.APC00.0V.54","3872.APC00.0V.78","3872.APC00.0V.89","3872.APC00.0V.98"
        ],
        // MÓDULO: EMPREGABILIDADE (66 turmas) + MÓDULO: Profissionalizante 4.0 (33 turmas) = 99 turmas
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
        // MÓDULO: ESPECÍFICO ADMINISTRATIVO (29 turmas) + MÓDULO: COMÉRCIO E VAREJO (10 turmas) = 39 turmas
        "Kleyton": [
            "3872.APC01.2M.108","3872.APC01.2V.108","3872.APC01.2M.71","3872.APC01.2V.71","3872.APC01.2M.85","3872.APC01.2V.85","3872.APC01.5M.85","3872.APC01.5V.85","3872.APC01.2V.78","3872.APC01.2M.94","3872.APC01.5M.98","3872.APC01.5V.98","3872.APC01.2M.57","3872.APC01.2V.89","3872.APC01.2M.54","3872.APC01.2V.54","3872.APC01.2M.107","3872.APC01.5V.106","671.APC01.2M.74","3872.APC01.2M.101","3872.APC01.2V.101","3872.APC01.5M.101","3872.APC01.5V.101","3872.APC01.2M.91","3872.APC01.2V.91","3872.APC01.2M.97","3872.APC01.2V.97","3872.APC01.2M.105","3872.APC01.2V.113",
            "3872.APC01.4M.110","3872.APC01.4M.113","3872.APC01.4M.55","3872.APC01.4M.86","3872.APC01.4V.108","3872.APC01.4V.110","3872.APC01.4V.113","3872.APC01.4V.55","3872.APC01.4V.86","671.APC01.4M.72"
        ],
        // MÓDULO: ESPECÍFICO BANCÁRIO JOVEM (7 turmas) + MÓDULO: ESPECÍFICO BANCÁRIO ADOLESCENTE (22 turmas) = 29 turmas
        "Luciana": [
            "3872.APC01.2M.104","3872.APC01.2M.90","3872.APC01.2V.104","3872.APC01.2V.96","3872.APC01.4M.115","3872.APC01.4V.101","3872.APC01.4V.103",
            "3872.APC01.4M.104","3872.APC01.4M.106","3872.APC01.4M.109","3872.APC01.4M.72","3872.APC01.4M.76","3872.APC01.4M.85","3872.APC01.4M.89","3872.APC01.4M.92","3872.APC01.4M.94","3872.APC01.4M.97","671.APC01.4M.113","3872.APC01.2M.52","3872.APC01.2M.55","3872.APC01.4M.54",
            "3872.APC01.2V.106","3872.APC01.4V.104","3872.APC01.4V.109","3872.APC01.4V.85","3872.APC01.4V.89","3872.APC01.4V.92","3872.APC01.4V.96","671.APC01.4V.101"
        ],
        // MÓDULO: INTEGRAÇÃO 4H (18 turmas)
        "Marla": [
            "3872.APC00.0M.100","3872.APC00.0M.108","3872.APC00.0M.114","3872.APC00.0M.115","3872.APC00.0M.116","3872.APC00.0M.54","3872.APC00.0M.85","3872.APC00.0M.94",
            "3872.APC00.0V.106","3872.APC00.0V.108","3872.APC00.0V.57","3872.APC00.0V.71","3872.APC00.0V.74","3872.APC00.0V.76","3872.APC00.0V.85","3872.APC00.0V.91","3872.APC00.0V.94","3872.APC00.0V.97"
        ],
        // MÓDULO: PROFISSIONALIZANTE (57 turmas)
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
    });

    // Metadados dos 9 módulos da planilha para o Gráfico de Análise
    let RESUMO_MODULOS_PLANILHA = Object.freeze([
        { modulo: "Integração 4h", total: 39, tutores: "Glaucineia (21) • Marla (18)", janela: "Glaucineia: 3ª (Kleyton) | Marla: 6ª (Luciana)" },
        { modulo: "Integração 6h", total: 31, tutores: "Fernanda (31)", janela: "Fernanda: 5ª (Nibson)" },
        { modulo: "Empregabilidade", total: 66, tutores: "Guilherme (66)", janela: "Guilherme: 3ª (Luciana)" },
        { modulo: "Profissionalizante 4.0", total: 33, tutores: "Guilherme (33)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Profissionalizante", total: 102, tutores: "Nibson (57) • Cleonice (45)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Específico ADM", total: 29, tutores: "Kleyton (29)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Bancário Adolescente", total: 22, tutores: "Luciana (22)", janela: "5ª feira (Módulo sem turma)" },
        { modulo: "Comércio e Varejo", total: 10, tutores: "Kleyton (10)", janela: "6ª feira (Módulo sem turma)" },
        { modulo: "Bancário Jovem", total: 7, tutores: "Luciana (7)", janela: "5ª feira (Módulo sem turma)" }
    ]);

    // Mapeamento de dia efetivo na Grade Horária para turmas cujo dígito difere do dia do módulo na planilha
    let DIA_EFETIVO_POR_TURMA = Object.freeze(criarMapaNulo({
        "3872.APC01.4M.115": 2,
        "3872.APC01.4V.101": 2,
        "3872.APC01.4V.103": 2,
        "3872.APC01.2M.52": 4,
        "3872.APC01.2M.55": 4,
        "3872.APC01.2V.106": 4
    }));

    // Mapeamento de Janela Pedagógica e Substituições da planilha
    let SUBSTITUICOES_JANELA = Object.freeze(criarMapaNulo({
        "Kleyton": ["Glaucineia", "Fernanda"],
        "Luciana": ["Marla", "Guilherme", "Fernanda", "Cleonice"],
        "Nibson": ["Fernanda", "Guilherme"],
        "Cleonice": ["Marla", "Kleyton", "Nibson"],
        "Fernanda": ["Guilherme", "Glaucineia", "Marla"],
        "Glaucineia": ["Luciana", "Kleyton", "Cleonice", "Marla", "Fernanda", "Guilherme"],
        "Guilherme": ["Marla", "Glaucineia", "Luciana", "Kleyton"],
        "Marla": ["Glaucineia", "Luciana"]
    }));

    function lerStorageSeguro(chave) {
        try { return localStorage.getItem(chave); } catch (e) { return null; }
    }

    function salvarStorageSeguro(chave, valor) {
        try { localStorage.setItem(chave, valor); } catch (e) {}
    }

    function removerStorageSeguro(chave) {
        try { localStorage.removeItem(chave); } catch (e) {}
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

    // =========================================================================
    // GERENCIAMENTO INTELIGENTE DE TUTORES PERSONALIZADOS E PERSISTÊNCIA MANUAL
    // =========================================================================
    function obterTutoresPersonalizados() {
        const raw = lerStorageSeguro('dema_tutores_personalizados');
        if (!raw || raw.length > 20000) return [];
        try {
            const arr = JSON.parse(raw);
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
        } catch (e) {
            return [];
        }
    }

    function obterTutoresModificados() {
        const raw = lerStorageSeguro('dema_tutores_modificados');
        if (!raw || raw.length > 20000) return [];
        try {
            const arr = JSON.parse(raw);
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
        } catch (e) {
            return [];
        }
    }

    function ehTutorPersonalizado(nome) {
        return !temChavePropria(INSTRUTORES_PADRAO, nome) && obterTutoresPersonalizados().includes(nome);
    }

    function obterTodosNomesInstrutores() {
        const padrao = Object.keys(INSTRUTORES_PADRAO);
        const pers = obterTutoresPersonalizados();
        const unicos = new Set([...padrao, ...pers]);
        return Array.from(unicos);
    }

    function instrutorValido(nome) {
        if (typeof nome !== 'string') return false;
        const limpo = nome.trim();
        if (!nomeInstrutorSeguro(limpo)) return false;
        return temChavePropria(INSTRUTORES_PADRAO, limpo) || obterTutoresPersonalizados().includes(limpo);
    }

    // Sincroniza versão sem apagar as turmas manuais nem os tutores novos do usuário
    (function sincronizarVersaoStorage() {
        const versaoSalva = lerStorageSeguro('dema_versao_turmas');
        if (versaoSalva !== VERSAO_BANCO_TURMAS) {
            const modificados = new Set(obterTutoresModificados());
            const personalizados = new Set(obterTutoresPersonalizados());

            // Apenas atualiza o cache dos tutores padrão que NÃO foram editados manualmente pelo usuário
            Object.keys(INSTRUTORES_PADRAO).forEach(nome => {
                if (!modificados.has(nome) && !personalizados.has(nome)) {
                    removerStorageSeguro('dema_lista_' + nome);
                }
            });
            salvarStorageSeguro('dema_versao_turmas', VERSAO_BANCO_TURMAS);
        }
    })();

    // =========================================================================
    // FECHAMENTO GLOBAL E AUTOMÁTICO DA BARRA LATERAL ESQUERDA EM TODO O MOODLE
    // =========================================================================
    let usuarioAbriuLateralManualmente = false;
    let preferenciaLateralSincronizada = false;

    // Detecta se o próprio usuário clicou manualmente no botão de abrir a barra lateral esquerda
    document.addEventListener('click', (ev) => {
        const alvo = ev.target && typeof ev.target.closest === 'function'
            ? ev.target.closest('[data-action="opendrawer"], [data-action="toggle-drawer"], .drawer-left-toggle button')
            : null;
        if (alvo && ev.isTrusted) {
            const targetAttr = (alvo.getAttribute('data-target') || alvo.getAttribute('data-side') || '').toLowerCase();
            if (targetAttr.includes('courseindex') || targetAttr.includes('left') || targetAttr.includes('nav-drawer') || !targetAttr) {
                usuarioAbriuLateralManualmente = true;
            }
        }
    }, true);

    function fecharBarraLateralEsquerdaMoodle(forcarMesmoSeManual = false) {
        if (usuarioAbriuLateralManualmente && !forcarMesmoSeManual) return false;
        if (forcarMesmoSeManual) usuarioAbriuLateralManualmente = false;

        let fechouAlguma = false;
        try {
            // 1. Clica no botão nativo de fechar drawer esquerdo do Moodle 4.x
            const botoesFecharMoodle4 = document.querySelectorAll(
                '#theme_boost-drawers-courseindex.show button[data-action="closedrawer"], ' +
                '#theme_boost-drawers-courseindex.show .drawerheader button, ' +
                '.drawer-left.show button[data-action="closedrawer"], ' +
                '.drawer-left.show .drawertoggle, ' +
                '.drawer.drawer-left.show .drawerheader button, ' +
                'button[data-toggler="drawers"][data-action="closedrawer"][data-target*="courseindex"]'
            );
            botoesFecharMoodle4.forEach(btn => {
                if (btn) {
                    try { btn.click(); } catch (e) {}
                    fechouAlguma = true;
                }
            });

            // 2. Remove classe .show dos drawers à esquerda (Moodle 4.x)
            const drawersEsquerdaM4 = document.querySelectorAll(
                '#theme_boost-drawers-courseindex.show, .drawer-left.show, [data-region="fixed-drawer"].drawer-left.show'
            );
            drawersEsquerdaM4.forEach(drw => {
                drw.classList.remove('show');
                drw.setAttribute('aria-hidden', 'true');
                fechouAlguma = true;
            });

            // 3. Remove classe .show-drawer-left do #page / .drawers
            const containersComMargemEsquerda = document.querySelectorAll(
                '#page.show-drawer-left, .drawers.show-drawer-left, #topofscroll.show-drawer-left'
            );
            containersComMargemEsquerda.forEach(el => {
                el.classList.remove('show-drawer-left');
                fechouAlguma = true;
            });

            // 4. Moodle 3.x (Boost Nav Drawer - #nav-drawer)
            const navDrawerM3 = document.getElementById('nav-drawer');
            if (navDrawerM3 && !navDrawerM3.classList.contains('closed')) {
                const btnToggleM3 = document.querySelector(
                    'button[data-action="toggle-drawer"][data-side="left"], ' +
                    '[data-region="drawer-toggle"] button[aria-expanded="true"], ' +
                    '#nav-drawer-toggle'
                );
                if (btnToggleM3) {
                    try { btnToggleM3.click(); } catch (e) {}
                }
                navDrawerM3.classList.add('closed');
                navDrawerM3.classList.remove('show');
                navDrawerM3.setAttribute('aria-hidden', 'true');
                fechouAlguma = true;
            }

            // 5. Limpeza de classes no body e atualização sob demanda de preferência do Moodle
            if (document.body) {
                if (
                    document.body.classList.contains('drawer-open-left') ||
                    document.body.classList.contains('drawer-open-index')
                ) {
                    document.body.classList.remove('drawer-open-left', 'drawer-open-index');
                    fechouAlguma = true;
                }
            }

            if ((fechouAlguma || forcarMesmoSeManual) && (!preferenciaLateralSincronizada || forcarMesmoSeManual)) {
                if (window.M && M.util && typeof M.util.set_user_preference === 'function') {
                    try {
                        M.util.set_user_preference('drawer-open-index', '0');
                        M.util.set_user_preference('drawer-open-nav', 'false');
                        preferenciaLateralSincronizada = true;
                    } catch (e) {}
                }
            }
        } catch (e) {}
        return fechouAlguma;
    }

    fecharBarraLateralEsquerdaMoodle();
    [150, 400, 900, 1600, 2800].forEach(atraso => {
        setTimeout(() => fecharBarraLateralEsquerdaMoodle(), atraso);
    });

    // Observer com debounce leve para não sobrecarregar a CPU da página
    let timerObsLateral = null;
    const obsLateralGlobal = new MutationObserver(() => {
        if (usuarioAbriuLateralManualmente) return;
        if (timerObsLateral) return;
        timerObsLateral = setTimeout(() => {
            timerObsLateral = null;
            if (!usuarioAbriuLateralManualmente) {
                const abriuSozinho = document.querySelector(
                    '#theme_boost-drawers-courseindex.show, .drawer-left.show, #page.show-drawer-left, #nav-drawer:not(.closed), body.drawer-open-left, body.drawer-open-index'
                );
                if (abriuSozinho) {
                    fecharBarraLateralEsquerdaMoodle();
                }
            }
        }, 120);
    });

    if (document.documentElement) {
        obsLateralGlobal.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class'],
            subtree: true
        });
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

    // Sanitiza e extrai códigos com inteligência e tolerância a quebras e espaços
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
            if (modulo) saida.push({ modulo, total, tutores, janela });
        }
        return saida.length > 0 ? Object.freeze(saida) : null;
    }

    function sanitizarDiaEfetivo(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        const saida = criarMapaNulo();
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
        return Object.freeze(saida);
    }

    function sanitizarSubstituicoes(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        const saida = criarMapaNulo();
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
        return Object.freeze(saida);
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

    const getInstrutorAtivo = () => {
        const salvo = lerStorageSeguro('dema_instrutor_ativo');
        return (salvo && instrutorValido(salvo)) ? salvo : 'TODAS';
    };

    const CHAVE_PAINEL_MINIMIZADO = 'dema_painel_minimizado';

    function obterEstadoPainelMinimizado() {
        return lerStorageSeguro(CHAVE_PAINEL_MINIMIZADO) === '1';
    }

    function salvarEstadoPainelMinimizado(minimizado) {
        salvarStorageSeguro(CHAVE_PAINEL_MINIMIZADO, minimizado ? '1' : '0');
    }

    const NOMES_DIAS = Object.freeze(criarMapaNulo({
        2: '2ª Feira (.2M/.2V)',
        3: '3ª Feira (.3M/.3V)',
        4: '4ª Feira (.4M/.4V)',
        5: '5ª Feira (.5M/.5V)',
        6: '6ª Feira (.6M/.6V)'
    }));

    function obterCodigoDiaDeData(dataObj) {
        if (!(dataObj instanceof Date) || Number.isNaN(dataObj.getTime())) return 2;
        const diaSem = dataObj.getDay();
        if (diaSem >= 1 && diaSem <= 5) return diaSem + 1;
        return 2;
    }

    function validarDataCalendarioMoodle(ano, mes, dia) {
        if (!Number.isInteger(ano) || !Number.isInteger(mes) || !Number.isInteger(dia)) return null;
        if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
        const obj = new Date(ano, mes - 1, dia);
        if (obj.getFullYear() !== ano || obj.getMonth() !== mes - 1 || obj.getDate() !== dia) return null;
        return { ano, mes, dia, obj };
    }

    function formatarDataLocalYYYYMMDD(dataObj = new Date()) {
        const dt = (dataObj instanceof Date && !Number.isNaN(dataObj.getTime())) ? dataObj : new Date();
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    let aoAlterarPreferenciasManuais = null;

    function marcarPrefsAlteradas() {
        salvarStorageSeguro('dema_prefs_updated_at', String(Date.now()));
        if (typeof aoAlterarPreferenciasManuais === 'function') {
            try { aoAlterarPreferenciasManuais(); } catch (e) {}
        }
    }

    function lerDeltasSalvos(nome) {
        if (!nomeInstrutorSeguro(nome)) return null;
        const raw = lerStorageSeguro('dema_deltas_' + nome);
        if (!raw || raw.length > 100000) return null;
        try {
            const obj = JSON.parse(raw);
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
            return {
                adicionadas: sanitizarListaTurmas(Array.isArray(obj.adicionadas) ? obj.adicionadas : []),
                removidas: sanitizarListaTurmas(Array.isArray(obj.removidas) ? obj.removidas : [])
            };
        } catch (e) {
            return null;
        }
    }

    function gravarDeltas(nome, adicionadas, removidas) {
        salvarStorageSeguro('dema_deltas_' + nome, JSON.stringify({
            adicionadas: sanitizarListaTurmas(adicionadas),
            removidas: sanitizarListaTurmas(removidas)
        }));
    }

    function recalcularComBaseEDeltas(base, deltas) {
        const listaBase = Array.isArray(base) ? base : [];
        if (!deltas) return listaBase.slice();
        const setRem = new Set((deltas.removidas || []).map(normalizarCodigoTurma));
        const resultado = [];
        const vistos = new Set();

        for (let i = 0; i < listaBase.length; i++) {
            const cod = listaBase[i];
            const norm = normalizarCodigoTurma(cod);
            if (norm && !setRem.has(norm) && !vistos.has(norm)) {
                vistos.add(norm);
                resultado.push(cod);
            }
        }
        const adds = Array.isArray(deltas.adicionadas) ? deltas.adicionadas : [];
        for (let i = 0; i < adds.length; i++) {
            const cod = adds[i];
            const norm = normalizarCodigoTurma(cod);
            if (norm && !vistos.has(norm)) {
                vistos.add(norm);
                resultado.push(cod);
            }
        }
        return resultado;
    }

    function garantirDeltasInicializadosParaPadrao(nome) {
        const existente = lerDeltasSalvos(nome);
        if (existente) return existente;

        const base = temChavePropria(INSTRUTORES_PADRAO, nome) ? INSTRUTORES_PADRAO[nome] : [];
        const salvas = lerStorageSeguro('dema_lista_' + nome);
        if (salvas !== null) {
            try {
                const parsedJson = JSON.parse(salvas);
                if (Array.isArray(parsedJson)) {
                    const listaAtual = sanitizarListaTurmas(parsedJson);
                    const setBase = new Set(base.map(normalizarCodigoTurma));
                    const setAtual = new Set(listaAtual.map(normalizarCodigoTurma));
                    return {
                        adicionadas: listaAtual.filter(c => !setBase.has(normalizarCodigoTurma(c))),
                        removidas: base.filter(c => !setAtual.has(normalizarCodigoTurma(c)))
                    };
                }
            } catch (e) {}
        }
        return { adicionadas: [], removidas: [] };
    }

    function obterTurmasDoInstrutor(chave) {
        if (!instrutorValido(chave)) return [];
        if (temChavePropria(INSTRUTORES_PADRAO, chave)) {
            const deltas = lerDeltasSalvos(chave);
            if (deltas) {
                return recalcularComBaseEDeltas(INSTRUTORES_PADRAO[chave], deltas);
            }
        }
        const salvas = lerStorageSeguro('dema_lista_' + chave);
        if (salvas !== null) {
            try {
                const parsedJson = JSON.parse(salvas);
                if (Array.isArray(parsedJson)) {
                    return sanitizarListaTurmas(parsedJson);
                }
            } catch (e) {}
        }
        return temChavePropria(INSTRUTORES_PADRAO, chave) ? INSTRUTORES_PADRAO[chave] : [];
    }

    function adicionarTurmasAoInstrutor(nome, textoOuLista) {
        if (!instrutorValido(nome)) return { sucesso: false, erro: 'Tutor inválido.' };
        const novas = sanitizarListaTurmas(textoOuLista);
        if (novas.length === 0) {
            return { sucesso: false, erro: 'Nenhum código de turma válido encontrado.' };
        }

        if (temChavePropria(INSTRUTORES_PADRAO, nome)) {
            const deltas = garantirDeltasInicializadosParaPadrao(nome);
            const base = INSTRUTORES_PADRAO[nome];
            const setBase = new Set(base.map(normalizarCodigoTurma));
            const setAdd = new Set(deltas.adicionadas.map(normalizarCodigoTurma));
            let qtdAdicionadas = 0;

            for (let i = 0; i < novas.length; i++) {
                const cod = novas[i];
                const norm = normalizarCodigoTurma(cod);
                const idxRem = deltas.removidas.findIndex(r => normalizarCodigoTurma(r) === norm);
                if (idxRem !== -1) {
                    deltas.removidas.splice(idxRem, 1);
                    qtdAdicionadas++;
                } else if (!setBase.has(norm) && !setAdd.has(norm)) {
                    deltas.adicionadas.push(cod);
                    setAdd.add(norm);
                    qtdAdicionadas++;
                }
            }

            gravarDeltas(nome, deltas.adicionadas, deltas.removidas);
            const efetivas = recalcularComBaseEDeltas(base, deltas);
            salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(efetivas));
            const modificados = new Set(obterTutoresModificados());
            modificados.add(nome);
            salvarStorageSeguro('dema_tutores_modificados', JSON.stringify(Array.from(modificados)));
            marcarPrefsAlteradas();
            return { sucesso: true, qtdAdicionadas, total: efetivas.length };
        }

        const atuais = obterTurmasDoInstrutor(nome);
        const vistos = new Set(atuais.map(normalizarCodigoTurma));
        let qtdAdicionadas = 0;
        for (let i = 0; i < novas.length; i++) {
            const cod = novas[i];
            const norm = normalizarCodigoTurma(cod);
            if (!vistos.has(norm)) {
                vistos.add(norm);
                atuais.push(cod);
                qtdAdicionadas++;
            }
        }
        salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(atuais));
        marcarPrefsAlteradas();
        return { sucesso: true, qtdAdicionadas, total: atuais.length };
    }

    function removerTurmaDoInstrutor(nome, codigoAlvo) {
        if (!instrutorValido(nome)) return { sucesso: false };
        const normAlvo = normalizarCodigoTurma(codigoAlvo);
        if (!normAlvo) return { sucesso: false };

        if (temChavePropria(INSTRUTORES_PADRAO, nome)) {
            const deltas = garantirDeltasInicializadosParaPadrao(nome);
            const base = INSTRUTORES_PADRAO[nome];
            const setBase = new Set(base.map(normalizarCodigoTurma));

            deltas.adicionadas = deltas.adicionadas.filter(c => normalizarCodigoTurma(c) !== normAlvo);
            if (setBase.has(normAlvo) && !deltas.removidas.some(c => normalizarCodigoTurma(c) === normAlvo)) {
                deltas.removidas.push(codigoAlvo);
            }

            gravarDeltas(nome, deltas.adicionadas, deltas.removidas);
            const efetivas = recalcularComBaseEDeltas(base, deltas);
            salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(efetivas));
            const modificados = new Set(obterTutoresModificados());
            modificados.add(nome);
            salvarStorageSeguro('dema_tutores_modificados', JSON.stringify(Array.from(modificados)));
            marcarPrefsAlteradas();
            return { sucesso: true, total: efetivas.length };
        }

        const filtradas = obterTurmasDoInstrutor(nome).filter(c => normalizarCodigoTurma(c) !== normAlvo);
        salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(filtradas));
        marcarPrefsAlteradas();
        return { sucesso: true, total: filtradas.length };
    }

    function salvarTurmasDoInstrutor(nome, listaTurmas) {
        if (!instrutorValido(nome)) return false;
        const limpas = sanitizarListaTurmas(listaTurmas) || [];
        salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(limpas));

        if (temChavePropria(INSTRUTORES_PADRAO, nome)) {
            const base = INSTRUTORES_PADRAO[nome] || [];
            const setBase = new Set(base.map(normalizarCodigoTurma));
            const setLimpas = new Set(limpas.map(normalizarCodigoTurma));
            const adicionadas = limpas.filter(c => !setBase.has(normalizarCodigoTurma(c)));
            const removidas = base.filter(c => !setLimpas.has(normalizarCodigoTurma(c)));
            gravarDeltas(nome, adicionadas, removidas);

            const modificados = new Set(obterTutoresModificados());
            modificados.add(nome);
            salvarStorageSeguro('dema_tutores_modificados', JSON.stringify(Array.from(modificados)));
        }
        marcarPrefsAlteradas();
        return true;
    }

    function restaurarPadraoInstrutor(nome) {
        if (!temChavePropria(INSTRUTORES_PADRAO, nome)) return false;
        removerStorageSeguro('dema_lista_' + nome);
        removerStorageSeguro('dema_deltas_' + nome);
        const modificados = new Set(obterTutoresModificados());
        modificados.delete(nome);
        salvarStorageSeguro('dema_tutores_modificados', JSON.stringify(Array.from(modificados)));
        marcarPrefsAlteradas();
        return true;
    }

    function cadastrarNovoTutor(nomeBruto, listaTurmas) {
        if (typeof nomeBruto !== 'string') return { sucesso: false, erro: 'Nome inválido.' };
        const nome = nomeBruto.trim();
        if (!nomeInstrutorSeguro(nome)) {
            return { sucesso: false, erro: 'Nome inválido. Use apenas letras, espaços, pontos ou hífens (2 a 40 caracteres).' };
        }
        const nomeLower = nome.toLowerCase();
        if (Object.keys(INSTRUTORES_PADRAO).some(k => k.toLowerCase() === nomeLower)) {
            return { sucesso: false, erro: `O tutor "${nome}" já existe na lista padrão.` };
        }
        const personalizados = obterTutoresPersonalizados();
        if (personalizados.some(k => k.toLowerCase() === nomeLower)) {
            return { sucesso: false, erro: `O tutor "${nome}" já está cadastrado.` };
        }
        if (personalizados.length >= LIMITE_TUTORES_PERS) {
            return { sucesso: false, erro: `Limite máximo de ${LIMITE_TUTORES_PERS} tutores personalizados atingido.` };
        }

        const textoBruto = typeof listaTurmas === 'string' ? listaTurmas.trim() : '';
        const limpas = sanitizarListaTurmas(listaTurmas) || [];
        if (textoBruto.length > 0 && limpas.length === 0) {
            return { sucesso: false, erro: 'Nenhum código de turma válido encontrado no texto informado.' };
        }
        personalizados.push(nome);
        salvarStorageSeguro('dema_tutores_personalizados', JSON.stringify(personalizados));
        salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(limpas));
        marcarPrefsAlteradas();
        return { sucesso: true, nome, qtdTurmas: limpas.length };
    }

    function excluirTutorPersonalizado(nome) {
        const personalizados = obterTutoresPersonalizados();
        const idx = personalizados.indexOf(nome);
        if (idx === -1) return false;
        personalizados.splice(idx, 1);
        salvarStorageSeguro('dema_tutores_personalizados', JSON.stringify(personalizados));
        removerStorageSeguro('dema_lista_' + nome);
        removerStorageSeguro('dema_deltas_' + nome);

        if (getInstrutorAtivo() === nome) {
            salvarStorageSeguro('dema_instrutor_ativo', 'TODAS');
        }
        marcarPrefsAlteradas();
        return true;
    }

    function exportarPreferenciasManuais() {
        const updatedAt = parseInt(lerStorageSeguro('dema_prefs_updated_at') || '0', 10) || Date.now();
        const instrutorAtivo = getInstrutorAtivo();
        const tutoresPersonalizados = obterTutoresPersonalizados();
        const tutoresModificados = obterTutoresModificados();
        const listas = Object.create(null);
        const deltas = Object.create(null);

        const todos = new Set([...tutoresPersonalizados, ...tutoresModificados, ...Object.keys(INSTRUTORES_PADRAO)]);
        todos.forEach(nome => {
            if (!nomeInstrutorSeguro(nome)) return;
            const rawLista = lerStorageSeguro('dema_lista_' + nome);
            if (rawLista !== null) {
                try {
                    const p = JSON.parse(rawLista);
                    if (Array.isArray(p)) listas[nome] = sanitizarListaTurmas(p);
                } catch (e) {}
            }
            const d = lerDeltasSalvos(nome);
            if (d) deltas[nome] = d;
        });

        return {
            updatedAt,
            instrutorAtivo,
            painelMinimizado: obterEstadoPainelMinimizado(),
            tutoresPersonalizados,
            tutoresModificados,
            listas,
            deltas
        };
    }

    function aplicarPreferenciasManuaisRecebidas(prefs) {
        if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return false;
        const remotoTs = (typeof prefs.updatedAt === 'number' && Number.isFinite(prefs.updatedAt)) ? prefs.updatedAt : 0;
        const localTs = parseInt(lerStorageSeguro('dema_prefs_updated_at') || '0', 10) || 0;

        const persLocais = obterTutoresPersonalizados();
        const modLocais = obterTutoresModificados();
        const temDadosLocais = persLocais.length > 0 || modLocais.length > 0 || localTs > 0;

        if (temDadosLocais && localTs >= remotoTs) {
            return false;
        }

        // Limpa chaves de listas/deltas antigas antes de restaurar estado autoritativo
        try {
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && (k.startsWith('dema_lista_') || k.startsWith('dema_deltas_'))) {
                    removerStorageSeguro(k);
                }
            }
        } catch (e) {}

        if (Array.isArray(prefs.tutoresPersonalizados)) {
            const limpos = prefs.tutoresPersonalizados.filter(nomeInstrutorSeguro).slice(0, LIMITE_TUTORES_PERS);
            salvarStorageSeguro('dema_tutores_personalizados', JSON.stringify(Array.from(new Set(limpos))));
        }
        if (Array.isArray(prefs.tutoresModificados)) {
            const limpos = prefs.tutoresModificados.filter(nomeInstrutorSeguro).slice(0, LIMITE_TUTORES_PERS);
            salvarStorageSeguro('dema_tutores_modificados', JSON.stringify(Array.from(new Set(limpos))));
        }
        if (prefs.listas && typeof prefs.listas === 'object') {
            Object.keys(prefs.listas).forEach(nome => {
                if (temChavePropria(prefs.listas, nome) && nomeInstrutorSeguro(nome) && Array.isArray(prefs.listas[nome])) {
                    salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(sanitizarListaTurmas(prefs.listas[nome])));
                }
            });
        }
        if (prefs.deltas && typeof prefs.deltas === 'object') {
            Object.keys(prefs.deltas).forEach(nome => {
                if (temChavePropria(prefs.deltas, nome) && nomeInstrutorSeguro(nome)) {
                    const d = prefs.deltas[nome];
                    if (d && typeof d === 'object') {
                        gravarDeltas(
                            nome,
                            Array.isArray(d.adicionadas) ? d.adicionadas : [],
                            Array.isArray(d.removidas) ? d.removidas : []
                        );
                    }
                }
            });
        }
        if (typeof prefs.instrutorAtivo === 'string' && (prefs.instrutorAtivo === 'TODAS' || instrutorValido(prefs.instrutorAtivo))) {
            salvarStorageSeguro('dema_instrutor_ativo', prefs.instrutorAtivo);
        }
        if (typeof prefs.painelMinimizado === 'boolean') {
            salvarEstadoPainelMinimizado(prefs.painelMinimizado);
        }
        salvarStorageSeguro('dema_prefs_updated_at', String(remotoTs || Date.now()));
        return true;
    }

    function obterSetNormalizadoDoInstrutor(chave) {
        const lista = obterTurmasDoInstrutor(chave);
        return new Set(lista.map(normalizarCodigoTurma));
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

    function obterTextoLinhaParticipante(tr) {
        if (!tr) return '';
        const celulas = tr.querySelectorAll('th, td');
        if (celulas.length > 0) {
            return Array.from(celulas)
                .map(c => (c.textContent || '').trim())
                .filter(Boolean)
                .join(' | ');
        }
        return (tr.innerText || tr.textContent || '');
    }

    function obterDiaEfetivoDaTurma(codNorm) {
        if (temChavePropria(DIA_EFETIVO_POR_TURMA, codNorm)) {
            return DIA_EFETIVO_POR_TURMA[codNorm];
        }
        const matchDig = codNorm.match(/\.(\d+)[MV]\./i);
        if (matchDig) {
            return parseInt(matchDig[1], 10);
        }
        return 0;
    }

    // Resolve o conjunto de turmas aplicável à sala atual (titular ou substituição)
    function resolverContextoInstrutorNaSala(textosDisponiveis) {
        const instrutor = getInstrutorAtivo();
        if (instrutor === 'TODAS') {
            return { setAtivo: null, instrutorEfetivo: 'TODAS', substitutoDe: null };
        }
        const setTitular = obterSetNormalizadoDoInstrutor(instrutor);
        if (!Array.isArray(textosDisponiveis) || textosDisponiveis.length === 0) {
            return { setAtivo: setTitular, instrutorEfetivo: instrutor, substitutoDe: null };
        }

        const codigosNaSala = new Set();
        for (let i = 0; i < textosDisponiveis.length; i++) {
            const extraidos = extrairCodigosDeTexto(textosDisponiveis[i]);
            for (let j = 0; j < extraidos.length; j++) {
                codigosNaSala.add(normalizarCodigoTurma(extraidos[j]));
            }
        }

        // Se o instrutor possui ao menos uma turma na sala atual, usa estritamente suas turmas
        for (const cod of codigosNaSala) {
            if (setTitular.has(cod)) {
                return { setAtivo: setTitular, instrutorEfetivo: instrutor, substitutoDe: null };
            }
        }

        // Caso não possua nenhuma turma titular na sala, verifica substituição de janela se houver mapeamento
        const candidatosSubst = temChavePropria(SUBSTITUICOES_JANELA, instrutor) ? SUBSTITUICOES_JANELA[instrutor] : [];
        for (const titularSubstituido of candidatosSubst) {
            const setCandidato = obterSetNormalizadoDoInstrutor(titularSubstituido);
            for (const cod of codigosNaSala) {
                if (setCandidato.has(cod)) {
                    return { setAtivo: setCandidato, instrutorEfetivo: titularSubstituido, substitutoDe: titularSubstituido };
                }
            }
        }

        return { setAtivo: setTitular, instrutorEfetivo: instrutor, substitutoDe: null };
    }

    function correspondeAoFiltro(texto, regexTurno, codigoDiaAlvo = null, considerarDiaSemana = true, setInstrutorOverride = undefined) {
        const codigosNaLinha = extrairCodigosDeTexto(texto);
        if (codigosNaLinha.length === 0) return false;

        let setInstrutor = setInstrutorOverride;
        if (setInstrutor === undefined) {
            const instrutor = getInstrutorAtivo();
            setInstrutor = instrutor !== 'TODAS' ? obterSetNormalizadoDoInstrutor(instrutor) : null;
        }

        return codigosNaLinha.some(codBruto => {
            if (!regexTurno.test(codBruto)) return false;

            const codNorm = normalizarCodigoTurma(codBruto);
            if (setInstrutor !== null && !setInstrutor.has(codNorm)) {
                return false;
            }

            if (considerarDiaSemana && typeof codigoDiaAlvo === 'number' && codigoDiaAlvo >= 2 && codigoDiaAlvo <= 6) {
                const digitoTurma = obterDiaEfetivoDaTurma(codNorm);
                if (digitoTurma >= 2 && digitoTurma <= 6 && digitoTurma !== codigoDiaAlvo) {
                    return false;
                }
            }

            return true;
        });
    }

    function verificarSeEhPeNaEstrada() {
        let texto = '';
        const camposNome = ['#id_name_value', '#id_name', 'input[name="name"]', 'input[name="name[value]"]'];
        for (const sel of camposNome) {
            const el = document.querySelector(sel);
            if (el && typeof el.value === 'string' && el.value.trim()) {
                texto += ' ' + el.value.trim();
            } else if (el && typeof el.textContent === 'string' && el.textContent.trim()) {
                texto += ' ' + el.textContent.trim();
            }
        }
        const trilha = Array.from(document.querySelectorAll('.breadcrumb li, #page-navbar a, .breadcrumb-item, h2, .page-header-headings h1'))
            .map(el => (el && el.textContent ? el.textContent.trim() : '')).join(' | ');
        return /p[eé]\s+na\s+estrada/i.test(`${texto} | ${trilha}`);
    }

    // =========================================================================
    // MOTOR DE DADOS DO GRÁFICO DE ANÁLISE AUTOMÁTICO (SALA ATUAL + EQUIPE)
    // =========================================================================
    function coletarDadosAnalise() {
        const textosFonte = [];
        let tipoFonte = 'Geral (Planilha Bojador)';

        const linhasPart = document.querySelectorAll('table#participants tbody tr');
        if (linhasPart.length > 0) {
            const linhasComParticipante = Array.from(linhasPart).filter(tr => !tr.classList.contains('emptyrow') && tr.querySelector('input[type="checkbox"]'));
            const linhasAlvo = linhasComParticipante.length > 0 ? linhasComParticipante : Array.from(linhasPart);
            tipoFonte = `Participantes da Sala (${linhasAlvo.length} linhas)`;
            linhasAlvo.forEach(tr => {
                const txt = obterTextoLinhaParticipante(tr);
                if (txt.trim()) textosFonte.push(txt);
            });
        } else {
            const selGrupo = document.querySelector('.availability_group select');
            if (selGrupo && selGrupo.options.length > 0) {
                tipoFonte = 'Grupos Disponíveis na Sala';
                Array.from(selGrupo.options).forEach(op => {
                    if (op.value && op.value !== 'choose' && op.text) textosFonte.push(op.text);
                });
            }
        }

        let manhaSala = 0, tardeSala = 0;
        const porDiaSala = criarMapaNulo({ 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });
        const porInstrutorSala = Object.create(null);
        const setsPorInstrutor = Object.create(null);
        const todosInstrutores = obterTodosNomesInstrutores();

        todosInstrutores.forEach(nome => {
            porInstrutorSala[nome] = { total: 0, m: 0, v: 0 };
            setsPorInstrutor[nome] = obterSetNormalizadoDoInstrutor(nome);
        });

        textosFonte.forEach(txt => {
            const cods = extrairCodigosDeTexto(txt);
            if (cods.length === 0) return;

            const codsUnicosNorm = [];
            const vistosLinha = new Set();
            for (const c of cods) {
                const norm = normalizarCodigoTurma(c);
                if (norm && !vistosLinha.has(norm)) {
                    vistosLinha.add(norm);
                    codsUnicosNorm.push(norm);
                }
            }
            if (codsUnicosNorm.length === 0) return;

            const temM = codsUnicosNorm.some(c => REGEX_MANHA.test(c));
            const temV = codsUnicosNorm.some(c => REGEX_TARDE.test(c));
            if (temM) manhaSala++;
            if (temV) tardeSala++;

            const diasLinha = new Set();
            codsUnicosNorm.forEach(cNorm => {
                const diaEf = obterDiaEfetivoDaTurma(cNorm);
                if (diaEf >= 2 && diaEf <= 6) diasLinha.add(diaEf);
                else if (diaEf === 0) diasLinha.add(0);
                else diasLinha.add(1);
            });
            diasLinha.forEach(d => { porDiaSala[d]++; });

            todosInstrutores.forEach(nome => {
                const setInst = setsPorInstrutor[nome];
                const codsDoInstrutor = codsUnicosNorm.filter(c => setInst.has(c));
                if (codsDoInstrutor.length > 0) {
                    porInstrutorSala[nome].total++;
                    if (codsDoInstrutor.some(c => REGEX_MANHA.test(c))) porInstrutorSala[nome].m++;
                    if (codsDoInstrutor.some(c => REGEX_TARDE.test(c))) porInstrutorSala[nome].v++;
                }
            });
        });

        const resumoInstrutoresPlanilha = todosInstrutores.map(nome => {
            const lista = obterTurmasDoInstrutor(nome);
            const ehPers = ehTutorPersonalizado(nome);
            let m = 0, v = 0;
            lista.forEach(c => {
                if (REGEX_MANHA.test(c)) m++;
                else if (REGEX_TARDE.test(c)) v++;
            });
            return {
                nome,
                ehPersonalizado: ehPers,
                total: lista.length,
                m,
                v,
                naSala: porInstrutorSala[nome] ? porInstrutorSala[nome].total : 0,
                naSalaM: porInstrutorSala[nome] ? porInstrutorSala[nome].m : 0,
                naSalaV: porInstrutorSala[nome] ? porInstrutorSala[nome].v : 0
            };
        });

        return {
            tipoFonte,
            temDadosSala: (manhaSala + tardeSala) > 0,
            manhaSala,
            tardeSala,
            totalSala: manhaSala + tardeSala,
            porDiaSala,
            resumoInstrutoresPlanilha
        };
    }


    // =========================================================================
    // MOTOR DE AUDITORIA AUTOMÁTICA — ENCONTROS 100% PANDA vs. NÃO 100% PANDA
    // Escopo: Todos os blocos do Encontro | Ignora áudios puros (conta apenas formato de vídeo)
    // =========================================================================
    const CHAVE_STORAGE_AUDITORIA_PANDA = 'dema_auditoria_sem_panda_v5';
    const REGEX_TEXTO_LINK_GENERICO = /^(acessar|entrar|abrir|ver|ver\s+mais|ir|iniciar|clique\s+aqui|saiba\s+mais|assistir|continuar|curso|encontro|atividade|\s*)$/i;
    const REGEX_EXTENSAO_AUDIO_PURO = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|wma|amr|mid|midi|mpeg|mpga|weba|aiff|caf)(\?|#|$)/i;
    const REGEX_EXTENSAO_FORMATO_VIDEO = /\.(mp4|m3u8|webm|mov|m4v|ogv|avi|mkv)(\?|#|$)/i;

    // Limpa caches antigos de versões anteriores para nunca misturar resultados antigos
    ['dema_auditoria_panda_v1', 'dema_auditoria_panda_v2', 'dema_auditoria_panda_v3', 'dema_auditoria_sem_panda_v4'].forEach(k => removerStorageSeguro(k));

    function carregarHistoricoAuditoriaPanda() {
        const raw = lerStorageSeguro(CHAVE_STORAGE_AUDITORIA_PANDA);
        if (!raw) return [];
        try {
            const arr = JSON.parse(raw);
            return Array.isArray(arr) ? arr : [];
        } catch (e) {
            return [];
        }
    }

    function salvarHistoricoAuditoriaPanda(lista) {
        if (!Array.isArray(lista)) return;
        salvarStorageSeguro(CHAVE_STORAGE_AUDITORIA_PANDA, JSON.stringify(lista.slice(0, 2500)));
    }

    function limparTextoMoodle(el) {
        if (!el) return '';
        const clone = el.cloneNode(true);
        clone.querySelectorAll('.accesshide, .sr-only, .visually-hidden, script, style').forEach(n => n.remove());
        return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function obterTituloElementoComFallback(el) {
        if (!el) return '';
        let txt = limparTextoMoodle(el);
        if (!txt || REGEX_TEXTO_LINK_GENERICO.test(txt)) {
            const attrTitle = (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('data-sectionname') || '').trim();
            if (attrTitle && !REGEX_TEXTO_LINK_GENERICO.test(attrTitle)) txt = attrTitle;
        }
        if (!txt || REGEX_TEXTO_LINK_GENERICO.test(txt)) {
            const img = el.querySelector('img[alt], img[title]');
            if (img) {
                const alt = (img.getAttribute('alt') || img.getAttribute('title') || '').trim();
                if (alt && !REGEX_TEXTO_LINK_GENERICO.test(alt)) txt = alt;
            }
        }
        if (!txt || REGEX_TEXTO_LINK_GENERICO.test(txt)) {
            const cardPai = el.closest('.coursebox, .card, .dashboard-card, .tile, .grid-section, li.activity, .activity-item, .course-section, li.section, tr, .accordion-item');
            if (cardPai) {
                const h = cardPai.querySelector('.coursename, .card-title, .sectionname, .section-title, .instancename, .tile-title, h1, h2, h3, h4, h5, strong');
                if (h && h !== el) {
                    const hTxt = limparTextoMoodle(h);
                    if (hTxt && !REGEX_TEXTO_LINK_GENERICO.test(hTxt)) txt = hTxt;
                }
            }
        }
        return txt.replace(/\s+/g, ' ').trim();
    }

    function obterTituloDocumentoMoodle(doc) {
        if (!doc) return '';
        const seletores = [
            '.page-header-headings h1',
            '#page-header h1',
            'header h1',
            '#region-main h1',
            '#region-main h2'
        ];
        for (const sel of seletores) {
            const el = doc.querySelector(sel);
            if (el) {
                const t = limparTextoMoodle(el);
                if (t) return t;
            }
        }
        return (doc.title || '')
            .replace(/\s*[|–—-]\s*Dem[aà]\s*Digital.*$/i, '')
            .replace(/^Curso:\s*/i, '')
            .trim();
    }

    function extrairTrilhaBreadcrumb(doc) {
        if (!doc) return [];
        const itens = Array.from(doc.querySelectorAll('.breadcrumb li, #page-navbar a, .breadcrumb-item'));
        const saida = [];
        const vistos = new Set();
        itens.forEach(el => {
            const t = limparTextoMoodle(el);
            if (t && !/^(p[aá]gina\s+inicial|painel|meus\s+cursos|cursos|home|dashboard)$/i.test(t) && !vistos.has(t)) {
                vistos.add(t);
                saida.push(t);
            }
        });
        return saida;
    }

    function normalizarUrlMoodle(href, baseUrl) {
        if (!href) return '';
        const limpo = String(href).trim();
        if (!limpo || limpo.startsWith('javascript:') || limpo.startsWith('mailto:') || limpo.startsWith('tel:') || limpo === '#') {
            return '';
        }
        try {
            const u = new URL(limpo, baseUrl || window.location.href);
            if (u.origin !== window.location.origin) return '';
            u.hash = '';
            return u.href;
        } catch (e) {
            return '';
        }
    }

    function ehUrlPanda(urlLower) {
        return (
            urlLower.includes('pandavideo.com') ||
            urlLower.includes('tv.pandavideo.com') ||
            urlLower.includes('player-vz-') ||
            urlLower.includes('b-vz-') ||
            /vz-[a-z0-9-]+\.b-cdn\.net/i.test(urlLower) ||
            urlLower.includes('b-cdn.net')
        );
    }

    function gerarChaveUnicaVideo(v) {
        if (!v) return '';
        const idGenerico = !v.videoId || v.videoId === v.plataforma || v.videoId === 'Panda-Embed' || v.videoId === 'MP4' || v.videoId === 'Drive' || v.videoId === 'Stream';
        return `${v.plataforma}:${idGenerico ? v.url : v.videoId}`;
    }

    // Verifica se um elemento ou atividade do Moodle está realmente oculto para estudantes
    // (atividades com "Restringir acesso" também usam `.dimmed`, mas possuem `.availabilityinfo` e não devem ser ignoradas)
    function elementoEstaOcultoNoMoodle(el) {
        if (!el || typeof el.closest !== 'function') return false;
        const ancestralOculto = el.closest(
            'li.section.hidden, .course-section.hidden, li.tile.hidden, ' +
            'li.activity.ishidden, .activity-item.hiddenactivity, [data-visible="0"]'
        );
        if (ancestralOculto) return true;

        const itemAtiv = el.closest('li.activity, .activity-item');
        if (itemAtiv) {
            const badges = itemAtiv.querySelectorAll('.badge, [data-region="visibility"]');
            for (const b of badges) {
                const txt = (b.textContent || '').toLowerCase();
                if (txt.includes('oculto para estudantes') || txt.includes('hidden from students')) {
                    return true;
                }
            }
            const estaEsmaecido = itemAtiv.classList.contains('dimmed') ||
                itemAtiv.classList.contains('stealth') ||
                Boolean(el.closest('.dimmed_text'));
            if (estaEsmaecido && !itemAtiv.querySelector('.availabilityinfo, .section_availability')) {
                return true;
            }
        } else {
            const sec = el.closest('li.section, .course-section, li.tile');
            const secEsmaecida = Boolean(el.closest('.dimmed_text')) || (sec && sec.classList.contains('dimmed'));
            if (secEsmaecida && (!sec || !sec.querySelector('.section_availability, .availabilityinfo'))) {
                return true;
            }
        }
        return false;
    }

    // Classifica mídias em formato de vídeo (Panda e Fora do Panda) e descarta áudios puros (.mp3, .wav, etc.)
    // Formato oficial Panda: https://player-vz-985fb68b-fc9.tv.pandavideo.com.br/embed/?v=UUID
    function classificarUrlMidiaVideo(urlBruta, origemTag = '', mimeType = '') {
        if (!urlBruta || typeof urlBruta !== 'string') return null;
        const urlLimpa = urlBruta
            .replace(/&amp;/g, '&')
            .replace(/[\\"'}\])>,;]+$/g, '')
            .trim();
        if (!urlLimpa || urlLimpa === 'about:blank' || urlLimpa.startsWith('javascript:') || urlLimpa.startsWith('data:')) {
            return null;
        }

        const lower = urlLimpa.toLowerCase();
        const mimeLower = String(mimeType || '').toLowerCase().trim();
        const temExtensaoVideo = REGEX_EXTENSAO_FORMATO_VIDEO.test(lower) || /\.(mp4|m3u8|webm|mov|m4v|ogv)(\b|[?&#]|$)/i.test(lower);

        // 1. BLOQUEIO ESTRITO DE ÁUDIOS PUROS (.mp3, .wav, .ogg, .m4a, etc.), TRACKERS E ARQUIVOS NÃO-VÍDEO (CSS, JS, Imagens, PDF, etc.)
        if (
            REGEX_EXTENSAO_AUDIO_PURO.test(lower) ||
            lower.includes('soundcloud.com') ||
            lower.includes('open.spotify.com') ||
            lower.includes('anchor.fm') ||
            lower.includes('vocaroo.com') ||
            lower.includes('podbean.com') ||
            lower.includes('spreaker.com') ||
            lower.includes('googletagmanager.com') ||
            lower.includes('recaptcha') ||
            lower.includes('doubleclick.net') ||
            lower.includes('facebook.com/tr') ||
            /\.(pdf|png|jpe?g|gif|svg|webp|docx?|xlsx?|pptx?|zip|rar|css|js|json|xml|vtt|srt|html?)(\?|#|$)/i.test(lower) ||
            (/\.(php)(\?|#|$)/i.test(lower) && !temExtensaoVideo && !mimeLower.startsWith('video/') && !(origemTag === 'iframe' && ehUrlPanda(lower)))
        ) {
            return null;
        }
        // Se o MIME type for audio/* e a URL não tiver extensão explícita de formato de vídeo (.mp4, .webm, .mov), é áudio puro -> ignora!
        if (mimeLower.startsWith('audio/') && !temExtensaoVideo) {
            return null;
        }

        // 2. PANDA VIDEO (ex: https://player-vz-985fb68b-fc9.tv.pandavideo.com.br/embed/?v=b395b6f9-f813-4777-847b-da91bf694cb1)
        if (ehUrlPanda(lower)) {
            if (origemTag === 'script' && !/embed|playlist\.m3u8|\.mp4|\?v=[a-f0-9-]{12,}/i.test(lower)) {
                return null;
            }
            let pandaId = '';
            const mParamV = urlLimpa.match(/[?&]v=([a-f0-9-]{12,64})/i);
            if (mParamV) {
                pandaId = mParamV[1];
            } else {
                const mUuid = urlLimpa.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
                if (mUuid) pandaId = mUuid[1];
            }
            return {
                ehPanda: true,
                plataforma: 'Panda Video',
                url: urlLimpa,
                videoId: pandaId || 'Panda-Embed'
            };
        }

        // 3. YOUTUBE (Vídeo fora do modelo Panda)
        if (lower.includes('youtube.com/embed/') || lower.includes('youtube.com/watch') || lower.includes('youtu.be/') || lower.includes('youtube-nocookie.com/')) {
            let ytId = '';
            const mYt = urlLimpa.match(/(?:embed\/|v=|youtu\.be\/)([a-zA-Z0-9_-]{6,15})/);
            if (mYt) ytId = mYt[1];
            return {
                ehPanda: false,
                plataforma: 'YouTube',
                url: urlLimpa,
                videoId: ytId || 'YouTube'
            };
        }

        // 4. VIMEO (Vídeo fora do modelo Panda)
        if (lower.includes('vimeo.com/')) {
            const mVim = urlLimpa.match(/vimeo\.com\/(?:video\/)?(\d+)/);
            return {
                ehPanda: false,
                plataforma: 'Vimeo',
                url: urlLimpa,
                videoId: mVim ? mVim[1] : 'Vimeo'
            };
        }

        // 5. GOOGLE DRIVE (Embed de vídeo)
        if (origemTag === 'iframe' && lower.includes('drive.google.com/file/') && lower.includes('/preview')) {
            return {
                ehPanda: false,
                plataforma: 'Google Drive',
                url: urlLimpa,
                videoId: 'Drive'
            };
        }

        // 6. MICROSOFT STREAM / SHAREPOINT VIDEO EMBED
        if (lower.includes('microsoftstream.com') || (origemTag === 'iframe' && lower.includes('sharepoint.com') && lower.includes('embed'))) {
            return {
                ehPanda: false,
                plataforma: 'Microsoft Stream',
                url: urlLimpa,
                videoId: 'Stream'
            };
        }

        // 7. LOOM / DAILYMOTION / WISTIA / CANVA VÍDEO
        if (lower.includes('loom.com/')) {
            return { ehPanda: false, plataforma: 'Loom', url: urlLimpa, videoId: 'Loom' };
        }
        if (lower.includes('dailymotion.com/') || lower.includes('dai.ly/')) {
            return { ehPanda: false, plataforma: 'Dailymotion', url: urlLimpa, videoId: 'Dailymotion' };
        }
        if (lower.includes('wistia.com/') || lower.includes('wistia.net/')) {
            return { ehPanda: false, plataforma: 'Wistia', url: urlLimpa, videoId: 'Wistia' };
        }
        if (origemTag === 'iframe' && lower.includes('canva.com/') && lower.includes('watch')) {
            return { ehPanda: false, plataforma: 'Canva Vídeo', url: urlLimpa, videoId: 'Canva' };
        }

        // 8. ARQUIVO EM FORMATO DE VÍDEO (.mp4, .m3u8, .webm, .mov, .m4v, .ogv) — inclui vídeo nativo ou áudio que esteja em formato de vídeo!
        if (REGEX_EXTENSAO_FORMATO_VIDEO.test(lower) || (mimeLower.startsWith('video/') && (origemTag === 'video' || origemTag === 'videojs'))) {
            return {
                ehPanda: false,
                plataforma: origemTag === 'audio-em-video' ? 'Áudio em Formato de Vídeo (MP4)' : 'Vídeo Nativo (MP4/Moodle)',
                url: urlLimpa,
                videoId: 'MP4'
            };
        }

        return null;
    }

    function extrairVideosDeContainer(containerEl, baseUrl, nomeBlocoPadrao = '') {
        if (!containerEl) return [];
        const encontrados = [];
        const chavesVistas = new Set();

        function obterBlocoDoElemento(el) {
            if (el && typeof el.closest === 'function') {
                const sec = el.closest('li.section, .course-section, .delegated-section, .modtype_subsection, li.tile, [data-region="section"]');
                if (sec) {
                    const t = obterTituloProprioDaSecao(sec);
                    if (t) return t;
                }
            }
            return nomeBlocoPadrao || 'Bloco Geral';
        }

        function registrarUrlCandidata(urlCand, origemTag, mimeType = '', blocoNome = '', elOrigem = null) {
            if (!urlCand) return false;
            if (elOrigem && elementoEstaOcultoNoMoodle(elOrigem)) return false;
            let resolvida = urlCand;
            try {
                resolvida = new URL(urlCand, baseUrl || window.location.href).href;
            } catch (e) {}
            const info = classificarUrlMidiaVideo(resolvida, origemTag, mimeType);
            if (!info) return false;
            const chave = gerarChaveUnicaVideo(info);
            if (!chavesVistas.has(chave)) {
                chavesVistas.add(chave);
                encontrados.push({
                    ...info,
                    origemTag,
                    bloco: (blocoNome || nomeBlocoPadrao || 'Bloco Geral').trim()
                });
                return true;
            }
            return false;
        }

        // 1. Iframes, embeds e objects (captura players Panda tv.pandavideo.com.br e players fora do Panda)
        containerEl.querySelectorAll('iframe, embed, object').forEach(el => {
            if (elementoEstaOcultoNoMoodle(el)) return;
            const blocoEl = obterBlocoDoElemento(el);
            const candidatos = [
                el.getAttribute('src'),
                el.getAttribute('data-src'),
                el.getAttribute('data-lazy-src'),
                el.getAttribute('data-url'),
                el.getAttribute('data')
            ];
            candidatos.forEach(c => registrarUrlCandidata(c, 'iframe', '', blocoEl, el));
        });

        // 2. Tags <video> (1 registro por player <video>, ignorando animações mudas decorativas e players de áudio puro)
        containerEl.querySelectorAll('video').forEach(videoEl => {
            if (elementoEstaOcultoNoMoodle(videoEl)) return;
            if (videoEl.hasAttribute('loop') && (videoEl.hasAttribute('muted') || videoEl.muted)) return;

            const blocoEl = obterBlocoDoElemento(videoEl);
            const wrapperMidia = videoEl.closest('.mediaplugin, .video-js');
            const ehWrapperAudioPuro = Boolean(
                videoEl.classList.contains('vjs-audio') ||
                (wrapperMidia && (
                    wrapperMidia.classList.contains('mediaplugin_mp3') ||
                    wrapperMidia.classList.contains('mediaplugin_ogg') ||
                    wrapperMidia.classList.contains('mediaplugin_wav') ||
                    wrapperMidia.classList.contains('mediaplugin_audio') ||
                    wrapperMidia.classList.contains('vjs-audio')
                ))
            );

            const setupJson = videoEl.getAttribute('data-setup') || videoEl.getAttribute('data-setup-lazy') || '';
            let registrouDoSetup = false;
            if (setupJson) {
                try {
                    const objSetup = JSON.parse(setupJson);
                    if (objSetup && Array.isArray(objSetup.sources)) {
                        for (const srcObj of objSetup.sources) {
                            if (!srcObj || !srcObj.src) continue;
                            const tipoSrc = String(srcObj.type || '').toLowerCase();
                            if ((tipoSrc.startsWith('audio/') || ehWrapperAudioPuro) && !REGEX_EXTENSAO_FORMATO_VIDEO.test(srcObj.src)) {
                                continue;
                            }
                            if (registrarUrlCandidata(srcObj.src, 'videojs', tipoSrc, blocoEl, videoEl)) {
                                registrouDoSetup = true;
                                break;
                            }
                        }
                    }
                } catch (e) {
                    const desescapado = setupJson.replace(/\\\//g, '/');
                    if (!/"type"\s*:\s*"audio\//i.test(desescapado) && !ehWrapperAudioPuro) {
                        const urlsNoSetup = desescapado.match(/https?:\/\/[^\s"'<>\\]+/gi) || [];
                        for (const u of urlsNoSetup) {
                            if (registrarUrlCandidata(u, 'videojs', '', blocoEl, videoEl)) {
                                registrouDoSetup = true;
                                break;
                            }
                        }
                    }
                }
            }
            if (registrouDoSetup) return;

            const srcDireta = videoEl.getAttribute('src') || videoEl.getAttribute('data-src') || '';
            if (srcDireta && (!ehWrapperAudioPuro || REGEX_EXTENSAO_FORMATO_VIDEO.test(srcDireta))) {
                if (registrarUrlCandidata(srcDireta, 'video', '', blocoEl, videoEl)) return;
            }

            const sources = Array.from(videoEl.querySelectorAll('source'));
            for (const sEl of sources) {
                const sUrl = sEl.getAttribute('src') || sEl.getAttribute('data-src') || '';
                const sType = (sEl.getAttribute('type') || '').toLowerCase();
                if (!sUrl) continue;
                if ((sType.startsWith('audio/') || ehWrapperAudioPuro) && !REGEX_EXTENSAO_FORMATO_VIDEO.test(sUrl)) continue;
                if (registrarUrlCandidata(sUrl, 'video', sType, blocoEl, videoEl)) break;
            }
        });

        // 3. Tags <audio>: IGNORADAS por completo, EXCETO se a mídia dentro do <audio> estiver explicitamente em formato de vídeo (.mp4, .webm, .mov)
        containerEl.querySelectorAll('audio, audio source').forEach(aEl => {
            if (elementoEstaOcultoNoMoodle(aEl)) return;
            const sUrl = aEl.getAttribute('src') || aEl.getAttribute('data-src') || '';
            const sType = (aEl.getAttribute('type') || '').toLowerCase();
            if (sUrl && (REGEX_EXTENSAO_FORMATO_VIDEO.test(sUrl) || sType.startsWith('video/'))) {
                registrarUrlCandidata(sUrl, 'audio-em-video', sType || 'video/mp4', obterBlocoDoElemento(aEl), aEl);
            }
        });

        // 4. Links de mídia em texto, páginas, rótulos e fallbacks (.mediafallbacklink, .urlworkaround, conteúdo da atividade)
        containerEl.querySelectorAll('a[href]').forEach(a => {
            if (a.closest('audio, video') || elementoEstaOcultoNoMoodle(a)) return;
            const href = (a.getAttribute('href') || '').trim();
            if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
            if (!a.classList.contains('mediafallbacklink') && !a.closest('.urlworkaround')) {
                // Só verifica links externos ou de arquivo de mídia fora de botões de edição/navegação do Moodle
                try {
                    const uObj = new URL(href, baseUrl || window.location.href);
                    if (uObj.origin === window.location.origin && !REGEX_EXTENSAO_FORMATO_VIDEO.test(uObj.href)) {
                        return;
                    }
                } catch (e) {
                    return;
                }
            }
            registrarUrlCandidata(href, 'link', '', obterBlocoDoElemento(a), a);
        });

        // 5. Fallback de URLs em <script> (Panda embed ou H5PIntegration com YouTube/Vimeo/MP4/Panda), ignorando scripts dentro de atividades ocultas
        containerEl.querySelectorAll('script').forEach(sc => {
            if (elementoEstaOcultoNoMoodle(sc)) return;
            const txtSc = (sc.textContent || '').replace(/\\\//g, '/');
            if (!txtSc) return;
            const matchesPanda = txtSc.match(/https?:\/\/(?:player-vz-[a-z0-9-]+\.tv\.pandavideo\.com(?:\.br)?|[^\s"'<>\\]*pandavideo\.com(?:\.br)?)\/[^\s"'<>\\]+/gi) || [];
            matchesPanda.forEach(u => registrarUrlCandidata(u, 'script', '', obterBlocoDoElemento(sc), sc));

            if (/H5PIntegration/i.test(txtSc)) {
                const matchesH5p = txtSc.match(/https?:\/\/[^\s"'<>\\]+/gi) || [];
                matchesH5p.forEach(u => registrarUrlCandidata(u, 'script', '', obterBlocoDoElemento(sc), sc));
            }
        });

        return encontrados;
    }

    function mesclarVideoNaLista(listaDestino, mapaChaves, v) {
        if (!v) return;
        const chave = gerarChaveUnicaVideo(v);
        if (!chave) return;
        const existente = mapaChaves.get(chave);
        if (!existente) {
            mapaChaves.set(chave, v);
            listaDestino.push(v);
        } else if (v.bloco && (!existente.bloco || existente.bloco === 'Bloco Geral' || /^Bloco \d+$/i.test(existente.bloco))) {
            existente.bloco = v.bloco;
        }
    }

    async function buscarDocumentoHtmlMoodle(url, sinalAbort) {
        let urlFetch = url;
        if (/\/mod\/url\/view\.php/i.test(urlFetch) && !/[?&]redirect=0/i.test(urlFetch)) {
            urlFetch += (urlFetch.includes('?') ? '&' : '?') + 'redirect=0';
        }
        const res = await fetch(urlFetch, {
            credentials: 'include',
            cache: 'no-store',
            signal: sinalAbort
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const urlFinal = res.url || url;
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
            return { doc: null, urlFinal, contentType, htmlTexto: '' };
        }
        const html = await res.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        return { doc, urlFinal, contentType, htmlTexto: html };
    }

    function obterSesskeyMoodle(docOpcional) {
        const tentarEmDoc = (d) => {
            if (!d) return '';
            const inp = d.querySelector('input[name="sesskey"]');
            if (inp && inp.value) return inp.value;
            const linkSess = d.querySelector('a[href*="sesskey="]');
            if (linkSess) {
                const m = (linkSess.getAttribute('href') || '').match(/[?&]sesskey=([^&#]+)/);
                if (m) return m[1];
            }
            const scripts = d.querySelectorAll('script');
            for (const sc of scripts) {
                const txt = sc.textContent || '';
                if (!txt.includes('sesskey')) continue;
                const mJson = txt.match(/"sesskey"\s*:\s*"([^"]+)"/);
                if (mJson) return mJson[1];
            }
            return '';
        };

        if (docOpcional && docOpcional !== document) {
            const doDoc = tentarEmDoc(docOpcional);
            if (doDoc) return doDoc;
        }
        if (window.M && window.M.cfg && window.M.cfg.sesskey) {
            return window.M.cfg.sesskey;
        }
        return tentarEmDoc(docOpcional || document);
    }

    function extrairContextIdDeDoc(doc) {
        if (!doc) return null;
        if (doc.body && doc.body.className) {
            const mBody = doc.body.className.match(/\bcontext-(\d+)\b/);
            if (mBody) return parseInt(mBody[1], 10);
        }
        const scripts = doc.querySelectorAll('script');
        for (const sc of scripts) {
            const txt = sc.textContent || '';
            const mCtx = txt.match(/"contextid"\s*:\s*(\d+)/) || txt.match(/courseContextId\D{1,12}(\d+)/);
            if (mCtx) return parseInt(mCtx[1], 10);
        }
        return null;
    }

    async function buscarHtmlSecaoFormatTilesAjax(courseId, sectionNum, sesskey, sinalAbort, { contextId = null, trueSectionId = null } = {}) {
        if (!courseId || (!sectionNum && !trueSectionId)) return null;
        const parser = new DOMParser();

        // 1. Endpoint oficial do format_tiles no Moodle 4.x: core_get_fragment (format_tiles / get_cm_list)
        if (sesskey && contextId && trueSectionId) {
            try {
                const urlFrag = `${window.location.origin}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=core_get_fragment`;
                const payloadFrag = [{
                    index: 0,
                    methodname: 'core_get_fragment',
                    args: {
                        component: 'format_tiles',
                        callback: 'get_cm_list',
                        contextid: Number(contextId),
                        args: [{ name: 'sectionid', value: String(trueSectionId) }]
                    }
                }];
                const resFrag = await fetch(urlFrag, {
                    method: 'POST',
                    credentials: 'include',
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payloadFrag),
                    signal: sinalAbort
                });
                if (resFrag.ok) {
                    const jsonFrag = await resFrag.json();
                    if (Array.isArray(jsonFrag) && jsonFrag[0] && !jsonFrag[0].error && jsonFrag[0].data && typeof jsonFrag[0].data.html === 'string' && jsonFrag[0].data.html.trim()) {
                        return parser.parseFromString(jsonFrag[0].data.html, 'text/html');
                    }
                }
            } catch (e) {}
        }

        // 2. Fallback para versões antigas do format_tiles
        if (sesskey) {
            try {
                const urlAjax = `${window.location.origin}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=format_tiles_get_single_section_page_html`;
                const payload = [{
                    index: 0,
                    methodname: 'format_tiles_get_single_section_page_html',
                    args: {
                        courseid: Number(courseId),
                        sectionid: Number(trueSectionId || sectionNum),
                        setjsused: true
                    }
                }];
                const res = await fetch(urlAjax, {
                    method: 'POST',
                    credentials: 'include',
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    signal: sinalAbort
                });
                if (res.ok) {
                    const json = await res.json();
                    if (Array.isArray(json) && json[0] && !json[0].error && json[0].data && typeof json[0].data.html === 'string' && json[0].data.html.trim()) {
                        return parser.parseFromString(json[0].data.html, 'text/html');
                    }
                }
            } catch (e) {}
        }

        // 3. Fallback direto para a página da seção isolando apenas o elemento da seção solicitada
        if (!sectionNum) return null;
        try {
            const urlSecao = `${window.location.origin}/course/view.php?id=${courseId}&section=${sectionNum}`;
            const { doc } = await buscarDocumentoHtmlMoodle(urlSecao, sinalAbort);
            if (!doc) return null;
            const secIsolada = doc.getElementById(`section-${sectionNum}`) ||
                doc.querySelector(`li.section[data-section="${sectionNum}"], .course-section[data-section="${sectionNum}"], .course-section[data-number="${sectionNum}"]`);
            if (secIsolada) {
                return parser.parseFromString(secIsolada.outerHTML, 'text/html');
            }
            return null;
        } catch (e) {
            return null;
        }
    }

    function obterAreaPrincipalMoodle(doc) {
        if (!doc) return null;
        return doc.querySelector('#region-main, #page-content, .course-content, [role="main"]') || doc.body;
    }

    function obterTituloProprioDaSecao(secEl) {
        if (!secEl) return '';
        const seletoresTitulo = [
            ':scope > .course-section-header .sectionname',
            ':scope > .course-section-header .section-title',
            ':scope > .course-section-header h2',
            ':scope > .course-section-header h3',
            ':scope > .content > .sectionname',
            ':scope > .sectionname',
            '.tile-text h3',
            '.tile-text h4',
            '.tile-title',
            '.sectionname',
            '.section-title',
            '[data-for="section_title"]',
            'h2',
            'h3',
            'h4'
        ];
        for (const sel of seletoresTitulo) {
            let candidatos = [];
            try {
                candidatos = Array.from(secEl.querySelectorAll(sel));
            } catch (e) {
                continue;
            }
            const proprio = candidatos.find(el => el.closest('li.tile, li.section, .course-section, .delegated-section, .modtype_subsection, [data-region="section"]') === secEl);
            if (proprio) {
                const t = limparTextoMoodle(proprio);
                if (t) return t;
            }
        }
        return (secEl.getAttribute('aria-label') || secEl.getAttribute('data-sectionname') || secEl.getAttribute('title') || '').trim();
    }

    function coletarLinksAtividadesVideoDeBloco(blocoEl, baseUrl) {
        if (!blocoEl || elementoEstaOcultoNoMoodle(blocoEl)) return [];
        const links = [];
        const vistos = new Set();

        function tentarAdicionarLink(aEl) {
            if (elementoEstaOcultoNoMoodle(aEl)) return;
            const href = aEl.getAttribute('href') || '';
            const u = normalizarUrlMoodle(href, baseUrl);
            if (!u || vistos.has(u)) return;
            if (!/\/(mod\/(page|book|lesson|url|hvp|h5pactivity|scorm)\/view\.php|course\/section\.php)/i.test(u)) {
                return;
            }
            if (/[?&](sesskey|delete|edit|hide|show|move|duplicate|action=)/i.test(u)) return;
            vistos.add(u);
            links.push({
                url: u,
                titulo: obterTituloElementoComFallback(aEl) || 'Atividade do Encontro'
            });
        }

        if (blocoEl.tagName === 'A' && blocoEl.getAttribute('href')) {
            tentarAdicionarLink(blocoEl);
        }
        blocoEl.querySelectorAll('a[href]').forEach(tentarAdicionarLink);
        return links;
    }

    function extrairCourseIdDeUrlOuDoc(url, doc) {
        const mUrl = String(url || '').match(/\/course\/view\.php\?[^#]*\bid=(\d+)/i);
        if (mUrl) return parseInt(mUrl[1], 10);
        if (doc && doc.body && doc.body.className) {
            const mBody = doc.body.className.match(/\bcourse-(\d+)\b/);
            if (mBody && parseInt(mBody[1], 10) > 1) return parseInt(mBody[1], 10);
        }
        return null;
    }

    // Audita TODOS OS BLOCOS de um único Encontro (course/view.php?id=...)
    async function auditarEncontroUnico({
        urlEncontro,
        tituloEncontro,
        nomeModulo,
        docJaCarregado = null,
        sinalAbort = null,
        onProgresso = null
    }) {
        const relatar = (mensagem) => {
            try {
                if (typeof onProgresso === 'function') onProgresso(mensagem);
            } catch (e) {}
        };

        let doc = docJaCarregado;
        let urlFinal = urlEncontro;

        if (!doc) {
            const resFetch = await buscarDocumentoHtmlMoodle(urlEncontro, sinalAbort);
            doc = resFetch.doc;
            urlFinal = resFetch.urlFinal || urlEncontro;
        }
        if (!doc) {
            throw new Error('Não foi possível carregar a página do encontro.');
        }

        relatar('📄 Página do encontro carregada. Lendo seções e blocos...');

        const area = obterAreaPrincipalMoodle(doc);
        const courseId = extrairCourseIdDeUrlOuDoc(urlFinal, doc);
        const courseContextId = extrairContextIdDeDoc(doc);
        const sesskey = obterSesskeyMoodle(doc);
        const tituloRealEncontro = tituloEncontro || obterTituloDocumentoMoodle(doc) || 'Encontro';

        const todosVideos = [];
        const mapaVideos = new Map();

        function acumularVideos(lista) {
            (lista || []).forEach(v => mesclarVideoNaLista(todosVideos, mapaVideos, v));
        }

        const linksAtividadesVideo = [];
        const urlsAtivVistas = new Set();

        function registrarAtividadesDeBloco(containerBloco, nomeBloco) {
            coletarLinksAtividadesVideoDeBloco(containerBloco, urlFinal).forEach(l => {
                if (!urlsAtivVistas.has(l.url)) {
                    urlsAtivVistas.add(l.url);
                    linksAtividadesVideo.push({ ...l, bloco: nomeBloco });
                }
            });
        }

        // 1. Coleta todas as seções / blocos / subseções visíveis
        const seletoresSecoes = [
            'li.section',
            '.course-section',
            '.delegated-section',
            '.modtype_subsection',
            '[data-region="section"]'
        ];

        const secoesInline = Array.from(area.querySelectorAll(seletoresSecoes.join(', ')))
            .filter(secEl => {
                if (elementoEstaOcultoNoMoodle(secEl)) return false;
                const paiSec = secEl.parentElement ? secEl.parentElement.closest('li.section, .course-section, .delegated-section, .modtype_subsection') : null;
                return !paiSec;
            });
        const secNumsJaComConteudoInline = new Set();

        secoesInline.forEach((secEl, idx) => {
            const secAttr = secEl.getAttribute('data-section') || secEl.getAttribute('data-number') || '';
            const mId = (secEl.id || '').match(/^section-(\d+)$/i);
            const secNum = secAttr ? parseInt(secAttr, 10) : (mId ? parseInt(mId[1], 10) : idx);
            const nomeBloco = obterTituloProprioDaSecao(secEl) || (secNum === 0 ? 'Introdução / Geral' : `Bloco ${secNum}`);
            relatar(`📚 Lendo seção ${idx + 1} de ${secoesInline.length}: ${nomeBloco}`);

            const vidsNoBloco = extrairVideosDeContainer(secEl, urlFinal, nomeBloco);
            if (vidsNoBloco.length > 0 || secEl.querySelectorAll('li.activity, .activity-item, iframe, video').length > 0) {
                if (Number.isInteger(secNum) && secNum > 0) {
                    secNumsJaComConteudoInline.add(secNum);
                }
            }
            acumularVideos(vidsNoBloco);
            registrarAtividadesDeBloco(secEl, nomeBloco);
        });

        // 2. Verifica Tiles (format_tiles) cujo conteúdo não estava carregado inline no HTML inicial
        const tiles = Array.from(area.querySelectorAll('li.tile, .tile[data-section]'))
            .filter(el => !elementoEstaOcultoNoMoodle(el) && !(el.parentElement && el.parentElement.closest('li.tile')));

        for (let idxTile = 0; idxTile < tiles.length; idxTile++) {
            const tileEl = tiles[idxTile];
            if (sinalAbort && sinalAbort.aborted) break;
            const secAttr = tileEl.getAttribute('data-section') || '';
            const mIdTile = (tileEl.id || '').match(/^tile-(\d+)$/i);
            const secNum = secAttr ? parseInt(secAttr, 10) : (mIdTile ? parseInt(mIdTile[1], 10) : null);
            const trueSectionId = tileEl.getAttribute('data-true-sectionid') || tileEl.getAttribute('data-sectionid') || '';
            const nomeBloco = obterTituloProprioDaSecao(tileEl) || (secNum ? `Bloco ${secNum}` : 'Bloco do Encontro');
            relatar(`🧩 Lendo bloco Tiles ${idxTile + 1} de ${tiles.length}: ${nomeBloco}`);

            if (((secNum && secNum > 0 && !secNumsJaComConteudoInline.has(secNum)) || (!secNum && trueSectionId)) && courseId) {
                const docTile = await buscarHtmlSecaoFormatTilesAjax(courseId, secNum, sesskey, sinalAbort, {
                    contextId: courseContextId,
                    trueSectionId
                });
                if (docTile) {
                    if (secNum) secNumsJaComConteudoInline.add(secNum);
                    const areaTile = obterAreaPrincipalMoodle(docTile) || docTile.body;
                    acumularVideos(extrairVideosDeContainer(areaTile, urlFinal, nomeBloco));
                    registrarAtividadesDeBloco(areaTile, nomeBloco);
                }
            }
        }

        // 3. Caso a página não use seções padrão, varre a área principal diretamente
        if (secoesInline.length === 0 && tiles.length === 0) {
            acumularVideos(extrairVideosDeContainer(area, urlFinal, 'Encontro Geral'));
            registrarAtividadesDeBloco(area, 'Encontro Geral');
        }

        // 4. Inspeciona sub-atividades (Página, URL, H5P, Livro + capítulos, Lição — ignorando atividades ocultas e PDFs)
        if (linksAtividadesVideo.length > 0) {
            relatar(`🔎 Verificando ${linksAtividadesVideo.length} atividade(s) do encontro...`);
        }
        for (let idxAtiv = 0; idxAtiv < linksAtividadesVideo.length && idxAtiv < 40; idxAtiv++) {
            const linkAtiv = linksAtividadesVideo[idxAtiv];
            if (sinalAbort && sinalAbort.aborted) break;
            relatar(`🔎 Atividade ${idxAtiv + 1} de ${linksAtividadesVideo.length}: ${linkAtiv.titulo || 'Atividade'}`);
            try {
                const { doc: docAtiv, urlFinal: uAtiv } = await buscarDocumentoHtmlMoodle(linkAtiv.url, sinalAbort);
                const rotuloBlocoAtiv = linkAtiv.bloco || linkAtiv.titulo || 'Atividade';
                const infoRedir = classificarUrlMidiaVideo(uAtiv, 'link', '');
                if (infoRedir) acumularVideos([{ ...infoRedir, bloco: rotuloBlocoAtiv }]);
                if (docAtiv) {
                    const areaAtiv = obterAreaPrincipalMoodle(docAtiv);
                    acumularVideos(extrairVideosDeContainer(areaAtiv, uAtiv, rotuloBlocoAtiv));
                    if (/\/mod\/book\/view\.php/i.test(uAtiv) && areaAtiv) {
                        docAtiv.querySelectorAll('a[href*="/mod/book/view.php"][href*="chapterid="]').forEach(capA => {
                            const uCap = normalizarUrlMoodle(capA.getAttribute('href'), uAtiv);
                            if (uCap && !urlsAtivVistas.has(uCap) && linksAtividadesVideo.length < 40) {
                                urlsAtivVistas.add(uCap);
                                linksAtividadesVideo.push({ url: uCap, titulo: linkAtiv.titulo, bloco: rotuloBlocoAtiv });
                            }
                        });
                    }
                }
            } catch (e) {}
        }

        relatar(`📊 Consolidando ${todosVideos.length} vídeo(s) encontrado(s)...`);

        const videosSemPanda = todosVideos.filter(v => !v.ehPanda);
        const blocosComPendencia = Array.from(new Set(videosSemPanda.map(v => v.bloco).filter(Boolean)));
        const resumoBloco = blocosComPendencia.length > 0
            ? blocosComPendencia.join(' | ')
            : (todosVideos.length > 0 ? 'Todos os Blocos 100% Panda' : 'Sem vídeos');

        return montarRegistroResultadoAuditoria({
            modulo: nomeModulo,
            encontro: tituloRealEncontro,
            blocoNome: resumoBloco,
            urlEncontro: urlFinal,
            urlAtividade: urlFinal,
            videos: todosVideos
        });
    }

    function montarRegistroResultadoAuditoria({
        modulo,
        encontro,
        blocoNome,
        urlEncontro,
        urlAtividade,
        videos,
        statusInicial = null
    }) {
        const listaVideos = Array.isArray(videos) ? videos : [];
        const videosPanda = listaVideos.filter(v => v && v.ehPanda);
        const videosSemPanda = listaVideos.filter(v => v && !v.ehPanda);

        let status = statusInicial || 'SEM_VIDEOS';
        let statusTexto = '⚪ Sem Vídeos no Encontro';
        let esta100PorcentoPanda = false;

        if (statusInicial === 'AGUARDANDO') {
            status = 'AGUARDANDO';
            statusTexto = '⏳ Aguardando Auditoria';
            esta100PorcentoPanda = false;
        } else if (videosSemPanda.length > 0) {
            const platOutras = Array.from(new Set(videosSemPanda.map(v => v.plataforma))).join(' + ');
            status = videosPanda.length > 0 ? 'PARCIAL_PANDA' : 'SEM_PANDA';
            statusTexto = videosPanda.length > 0
                ? `⚠️ Não 100% Panda (${videosPanda.length} Panda / ${videosSemPanda.length} Fora: ${platOutras})`
                : `⚠️ 0% Panda (${videosSemPanda.length} Fora: ${platOutras})`;
            esta100PorcentoPanda = false;
        } else if (videosPanda.length > 0) {
            status = 'COM_PANDA';
            statusTexto = `✅ 100% Modelo Panda (${videosPanda.length} no Panda)`;
            esta100PorcentoPanda = true;
        } else {
            status = 'SEM_VIDEOS';
            statusTexto = '⚪ Sem Vídeos no Encontro';
            esta100PorcentoPanda = true;
        }

        const plataformas = status === 'AGUARDANDO'
            ? '—'
            : (videosSemPanda.length > 0
                ? videosSemPanda.map((v, i) => `Fora do Panda ${i + 1} [${v.bloco || 'Bloco'}]: ${v.plataforma}`).join(' | ')
                : (videosPanda.length > 0 ? `100% Panda (${videosPanda.length} item(ns) no Panda)` : 'Sem vídeos'));

        const videoPrincipal = videosSemPanda[0] || videosPanda[0] || null;
        const urlBaseEncontro = normalizarUrlMoodle(urlEncontro || urlAtividade || window.location.href, window.location.href);
        const chaveUnica = `enc::${urlBaseEncontro}`;

        return {
            chave: chaveUnica,
            modulo: (modulo || 'Módulo Atual').trim(),
            encontro: (encontro || 'Encontro').trim(),
            blocoNome: (blocoNome || 'Todos os Blocos').trim(),
            status,
            statusTexto,
            possuiVersaoPanda: esta100PorcentoPanda,
            plataformas,
            qtdPanda: videosPanda.length,
            qtdOutros: videosSemPanda.length,
            videos: listaVideos,
            urlVideoPrincipal: videoPrincipal ? videoPrincipal.url : '',
            videoIdPrincipal: videoPrincipal ? videoPrincipal.videoId : '',
            urlEncontro: urlBaseEncontro,
            urlAtividade: urlAtividade || urlBaseEncontro,
            validadoManual: null,
            observacao: '',
            auditadoEm: status === 'AGUARDANDO' ? '' : new Date().toLocaleString('pt-BR')
        };
    }

    function extrairEncontrosDeDocModulo(doc, baseUrl) {
        const area = obterAreaPrincipalMoodle(doc);
        if (!area) return [];
        const encontros = [];
        const vistos = new Set();

        const linksCurso = Array.from(area.querySelectorAll(
            '.coursebox .coursename a[href*="/course/view.php"], ' +
            '.dashboard-card a.coursename[href*="/course/view.php"], ' +
            '.courses a.aalink[href*="/course/view.php"], ' +
            'a[href*="/course/view.php?id="]'
        ));
        linksCurso.forEach(a => {
            if (a.classList.contains('btn') && !a.closest('.coursename')) return;
            if (a.closest('nav.breadcrumb, #page-navbar, .course-content')) return;
            const u = normalizarUrlMoodle(a.getAttribute('href'), baseUrl);
            if (!u || vistos.has(u)) return;
            const uCanon = u.replace(/&section=\d+.*$/i, '');
            if (vistos.has(uCanon)) return;
            const tit = obterTituloElementoComFallback(a);
            if (!tit || /^(i|info|resumo)$/i.test(tit)) return;
            vistos.add(u);
            vistos.add(uCanon);
            encontros.push({ url: uCanon, titulo: tit });
        });

        return encontros;
    }

    function extrairCategoriasContextoDeDoc(doc, baseUrl) {
        if (!doc) return { categorias: [], nomeModuloSugerido: '' };
        const categorias = [];
        const vistas = new Set();
        const origin = (() => {
            try { return new URL(baseUrl || window.location.href).origin; } catch (e) { return window.location.origin; }
        })();

        // Categoria folha do <body class="... category-15 ...">
        if (doc.body && doc.body.className) {
            const mCat = doc.body.className.match(/\bcategory-(\d+)\b/);
            if (mCat) {
                const urlFolha = `${origin}/course/index.php?categoryid=${mCat[1]}`;
                vistas.add(urlFolha);
                categorias.push({ url: urlFolha, titulo: 'Módulo deste Encontro', ehFolha: true });
            }
        }

        // Trilhas do breadcrumb (pula drawers/navegação lateral)
        const breadLinks = Array.from(doc.querySelectorAll('nav[aria-label] .breadcrumb a[href*="categoryid="], .breadcrumb a[href*="categoryid="], #page-navbar a[href*="categoryid="]'));
        for (let i = breadLinks.length - 1; i >= 0; i--) {
            const a = breadLinks[i];
            const u = normalizarUrlMoodle(a.getAttribute('href'), baseUrl);
            const t = limparTextoMoodle(a);
            if (u && t && !vistas.has(u)) {
                vistas.add(u);
                categorias.push({ url: u, titulo: t, ehFolha: false });
            }
        }

        const breadSpans = Array.from(doc.querySelectorAll('nav[aria-label] .breadcrumb li, .breadcrumb li, #page-navbar li'))
            .map(li => limparTextoMoodle(li))
            .filter(t => t && !/^(p[aá]gina\s+inicial|painel|meus\s+cursos|cursos|home|dashboard)$/i.test(t));

        const tituloCurso = obterTituloDocumentoMoodle(doc);
        let nomeModuloSugerido = '';
        for (let i = breadSpans.length - 1; i >= 0; i--) {
            if (breadSpans[i] && breadSpans[i] !== tituloCurso) {
                nomeModuloSugerido = breadSpans[i];
                break;
            }
        }

        if (categorias[0] && categorias[0].ehFolha && nomeModuloSugerido) {
            categorias[0].titulo = `Módulo deste Encontro (${nomeModuloSugerido})`;
        }

        return { categorias, nomeModuloSugerido };
    }

    async function buscarTodosEncontrosDoModulo(urlModulo, docInicial = null, sinalAbort = null) {
        let doc = docInicial;
        let urlFinal = urlModulo;
        if (!doc) {
            const res = await buscarDocumentoHtmlMoodle(urlModulo, sinalAbort);
            doc = res.doc;
            urlFinal = res.urlFinal || urlModulo;
        }
        if (!doc) return { nomeModulo: 'Módulo', encontros: [], subModulos: [] };

        const nomeModulo = obterNomeModuloDeDocCategoria(doc) || obterTituloDocumentoMoodle(doc) || 'Módulo';
        const encontrosMap = new Map();

        extrairEncontrosDeDocModulo(doc, urlFinal).forEach(e => {
            if (!encontrosMap.has(e.url)) encontrosMap.set(e.url, e);
        });

        const area = obterAreaPrincipalMoodle(doc);
        if (area) {
            const linksPaginacao = Array.from(area.querySelectorAll('.pagination a[href*="page="], .paging a[href*="page="]'))
                .map(a => normalizarUrlMoodle(a.getAttribute('href'), urlFinal))
                .filter(Boolean);
            const paginasUnicas = Array.from(new Set(linksPaginacao)).filter(u => u !== normalizarUrlMoodle(urlFinal, urlFinal)).slice(0, 10);

            for (const urlPag of paginasUnicas) {
                if (sinalAbort && sinalAbort.aborted) break;
                try {
                    const { doc: docPag, urlFinal: uPag } = await buscarDocumentoHtmlMoodle(urlPag, sinalAbort);
                    if (docPag) {
                        extrairEncontrosDeDocModulo(docPag, uPag).forEach(e => {
                            if (!encontrosMap.has(e.url)) encontrosMap.set(e.url, e);
                        });
                    }
                } catch (e) {}
            }
        }

        const subModulos = extrairSubcategoriasModulosDeDoc(doc, urlFinal);

        return {
            nomeModulo,
            encontros: Array.from(encontrosMap.values()),
            subModulos
        };
    }

    function obterNomeModuloDeDocCategoria(doc) {
        if (!doc) return '';
        const selCat = doc.querySelector(
            'select.urlselect[name="jump"] option[selected], ' +
            'select[name="jump"] option[selected], ' +
            '.coursecat-management select option[selected], ' +
            '.jumpmenu select option[selected], ' +
            'select[name="categoryid"] option[selected], ' +
            '#region-main .urlselect select option[selected]'
        );
        if (selCat) {
            const partes = (selCat.textContent || '').split('/').map(s => s.trim()).filter(Boolean);
            if (partes.length > 0) return partes[partes.length - 1];
        }
        return obterTituloDocumentoMoodle(doc);
    }

    function extrairSubcategoriasModulosDeDoc(doc, baseUrl) {
        const area = obterAreaPrincipalMoodle(doc);
        if (!area) return [];
        const modulos = [];
        const vistos = new Set();

        area.querySelectorAll('.category .categoryname a[href*="categoryid="], .subcategories a[href*="categoryid="]').forEach(a => {
            const u = normalizarUrlMoodle(a.getAttribute('href'), baseUrl);
            if (!u || vistos.has(u)) return;
            const tit = limparTextoMoodle(a);
            if (!tit) return;
            vistos.add(u);
            modulos.push({ url: u, titulo: tit });
        });

        const selectCat = area.querySelector('select[name="jump"], select[name="categoryid"], .urlselect select, .jumpmenu select');
        if (selectCat && selectCat.options) {
            Array.from(selectCat.options).forEach(op => {
                const val = (op.value || '').trim();
                let urlCat = '';
                if (/^\d+$/.test(val)) {
                    urlCat = `${window.location.origin}/course/index.php?categoryid=${val}`;
                } else if (val.includes('categoryid=')) {
                    urlCat = normalizarUrlMoodle(val, baseUrl);
                }
                if (!urlCat || vistos.has(urlCat)) return;
                const textoOp = (op.textContent || '').replace(/\s+/g, ' ').trim();
                if (!textoOp || /^escolher/i.test(textoOp)) return;
                const partes = textoOp.split('/').map(s => s.trim()).filter(Boolean);
                const nomeCurto = partes.length > 1 ? partes.slice(1).join(' › ') : textoOp;
                vistos.add(urlCat);
                modulos.push({ url: urlCat, titulo: nomeCurto });
            });
        }

        return modulos;
    }

    // =========================================================================
    // MODAL INTERATIVO DO AUDITOR — SOMENTE VÍDEOS FORA DO MODELO PANDA
    // =========================================================================
    let modalAuditorPandaEl = null;
    let ctrlAbortAuditoria = null;
    let acionarAuditoriaEncontroExterno = null;

    function abrirModalAuditorPanda(encontroUnicoInicial = null) {
        if (modalAuditorPandaEl && document.body.contains(modalAuditorPandaEl)) {
            modalAuditorPandaEl.style.display = 'flex';
            if (encontroUnicoInicial && typeof acionarAuditoriaEncontroExterno === 'function') {
                acionarAuditoriaEncontroExterno(encontroUnicoInicial);
            }
            return;
        }

        let registrosAuditoria = carregarHistoricoAuditoriaPanda();
        let filtroStatusAtivo = 'TODOS';
        let termoBuscaTabela = '';
        let filtroModuloAtivo = 'TODOS';
        let auditoriaRodando = false;
        let nomeModuloAtualCarregado = obterNomeModuloDeDocCategoria(document) || obterTituloDocumentoMoodle(document) || 'Módulo Atual';

        if (!document.getElementById('dema-estilo-auditor-panda')) {
            const st = document.createElement('style');
            st.id = 'dema-estilo-auditor-panda';
            st.textContent = `
                #dema-modal-auditor-panda .dema-corpo-modal {
                    display: block !important;
                    flex: 1 1 auto !important;
                    min-height: 0 !important;
                    overflow-y: auto !important;
                    max-height: calc(92vh - 68px) !important;
                    padding: 16px 18px !important;
                }
                #dema-modal-auditor-panda tr.dema-linha-auditando {
                    background: #dbeafe !important;
                    box-shadow: inset 3px 0 0 #2563eb;
                }
                #dema-modal-auditor-panda tr.dema-linha-auditando td {
                    border-top-color: #93c5fd !important;
                    border-bottom-color: #93c5fd !important;
                }
                #dema-modal-auditor-panda .dema-corpo-modal > * {
                    margin-bottom: 12px !important;
                }
                #dema-modal-auditor-panda .dema-wrapper-tabela {
                    display: block !important;
                    max-height: 44vh !important;
                    min-height: 220px !important;
                    overflow-y: auto !important;
                    overflow-x: auto !important;
                    border: 1px solid #94a3b8 !important;
                    border-radius: 10px !important;
                    background: #ffffff !important;
                }
                #dema-modal-auditor-panda .dema-celula-videos {
                    max-height: 230px !important;
                    overflow-y: auto !important;
                    padding-right: 6px !important;
                }
                #dema-modal-auditor-panda .dema-wrapper-tabela::-webkit-scrollbar,
                #dema-modal-auditor-panda .dema-corpo-modal::-webkit-scrollbar,
                #dema-modal-auditor-panda .dema-celula-videos::-webkit-scrollbar {
                    width: 12px !important;
                    height: 12px !important;
                    display: block !important;
                }
                #dema-modal-auditor-panda .dema-wrapper-tabela::-webkit-scrollbar-track,
                #dema-modal-auditor-panda .dema-corpo-modal::-webkit-scrollbar-track,
                #dema-modal-auditor-panda .dema-celula-videos::-webkit-scrollbar-track {
                    background: #e2e8f0 !important;
                    border-radius: 6px !important;
                }
                #dema-modal-auditor-panda .dema-wrapper-tabela::-webkit-scrollbar-thumb,
                #dema-modal-auditor-panda .dema-corpo-modal::-webkit-scrollbar-thumb,
                #dema-modal-auditor-panda .dema-celula-videos::-webkit-scrollbar-thumb {
                    background: #64748b !important;
                    border-radius: 6px !important;
                    border: 2px solid #e2e8f0 !important;
                }
                #dema-modal-auditor-panda .dema-wrapper-tabela::-webkit-scrollbar-thumb:hover,
                #dema-modal-auditor-panda .dema-corpo-modal::-webkit-scrollbar-thumb:hover,
                #dema-modal-auditor-panda .dema-celula-videos::-webkit-scrollbar-thumb:hover {
                    background: #334155 !important;
                }
            `;
            (document.head || document.documentElement).appendChild(st);
        }

        const overlay = document.createElement('div');
        overlay.id = 'dema-modal-auditor-panda';
        overlay.style.cssText = `
            position: fixed; inset: 0; z-index: 100000;
            background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(2px);
            display: flex; align-items: center; justify-content: center;
            padding: 16px; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        `;
        modalAuditorPandaEl = overlay;

        const janela = document.createElement('div');
        janela.style.cssText = `
            background: #ffffff; width: 1180px; max-width: 100%; height: 90vh; max-height: 92vh;
            border-radius: 14px; border: 2px solid #001ae6;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
            display: flex; flex-direction: column; overflow: hidden; color: #0f172a;
        `;
        overlay.appendChild(janela);

        const topo = document.createElement('div');
        topo.style.cssText = 'background:#001ae6; color:#fff; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px;';

        const topoEsq = document.createElement('div');
        const titModal = document.createElement('div');
        titModal.style.cssText = 'font-size:16px; font-weight:700; display:flex; align-items:center; gap:8px;';
        titModal.textContent = '🐼 Auditor de Vídeos Panda e Fora do Modelo Panda (Todos os Blocos do Encontro)';
        const subModal = document.createElement('div');
        subModal.style.cssText = 'font-size:12px; opacity:0.92; margin-top:2px;';
        subModal.textContent = 'Mostra os vídeos que JÁ estão no modelo Panda e os que ainda estão fora (YouTube, Vimeo, Drive, MP4). Áudios puros são ignorados; áudio em formato de vídeo é contado.';
        topoEsq.appendChild(titModal);
        topoEsq.appendChild(subModal);

        const btnFecharModal = document.createElement('button');
        btnFecharModal.type = 'button';
        btnFecharModal.textContent = '✖ Fechar';
        btnFecharModal.style.cssText = 'background:rgba(255,255,255,0.18); color:#fff; border:1px solid rgba(255,255,255,0.35); border-radius:8px; padding:6px 12px; font-weight:700; font-size:12px; cursor:pointer;';
        btnFecharModal.addEventListener('click', () => {
            overlay.style.display = 'none';
        });

        topo.appendChild(topoEsq);
        topo.appendChild(btnFecharModal);
        janela.appendChild(topo);

        const onKeyEscPanda = (ev) => {
            if (ev.key === 'Escape' && overlay.style.display !== 'none') {
                overlay.style.display = 'none';
            }
        };
        document.addEventListener('keydown', onKeyEscPanda);

        const corpoModal = document.createElement('div');
        corpoModal.className = 'dema-corpo-modal';
        janela.appendChild(corpoModal);

        const cardEscopo = document.createElement('div');
        cardEscopo.style.cssText = 'background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px 14px; display:flex; flex-direction:column; gap:10px;';

        const linhaSeletorModulo = document.createElement('div');
        linhaSeletorModulo.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between;';

        const lblModulo = document.createElement('strong');
        lblModulo.style.cssText = 'font-size:13px; color:#1e293b;';
        lblModulo.textContent = '📦 1. Módulo para auditar:';

        const selectModuloAlvo = document.createElement('select');
        selectModuloAlvo.style.cssText = 'flex:1; min-width:260px; padding:7px 10px; border:1px solid #93c5fd; border-radius:7px; font-size:12.5px; font-weight:700; color:#1e3a8a; background:#fff;';

        const btnCarregarEncontrosModulo = document.createElement('button');
        btnCarregarEncontrosModulo.type = 'button';
        btnCarregarEncontrosModulo.textContent = '📂 Carregar Encontros Deste Módulo';
        btnCarregarEncontrosModulo.style.cssText = 'background:#1e293b; color:#fff; border:none; border-radius:7px; padding:8px 13px; font-size:12px; font-weight:700; cursor:pointer;';

        const encontrosNaPaginaAtual = extrairEncontrosDeDocModulo(document, window.location.href);
        const subModulosNaPaginaAtual = extrairSubcategoriasModulosDeDoc(document, window.location.href);
        const { categorias: categoriasContextoAtual, nomeModuloSugerido: modSugeridoAtual } = extrairCategoriasContextoDeDoc(document, window.location.href);
        const ehPaginaDeEncontroUnico = /\/course\/view\.php\?[^#]*\bid=\d+/i.test(window.location.href);
        const opcoesSelectVistas = new Set();

        function adicionarOpcaoModulo(urlOp, textoOp) {
            const norm = normalizarUrlMoodle(urlOp, window.location.href);
            if (!norm || opcoesSelectVistas.has(norm)) return;
            opcoesSelectVistas.add(norm);
            const op = document.createElement('option');
            op.value = norm;
            op.textContent = textoOp;
            selectModuloAlvo.appendChild(op);
        }

        if (encontrosNaPaginaAtual.length > 0) {
            adicionarOpcaoModulo(window.location.href, `📍 Módulo Atual na Tela: ${nomeModuloAtualCarregado} (${encontrosNaPaginaAtual.length}+ encontros)`);
        }

        subModulosNaPaginaAtual.forEach(m => {
            adicionarOpcaoModulo(m.url, `📦 ${m.titulo}`);
        });

        categoriasContextoAtual.forEach(cat => {
            adicionarOpcaoModulo(cat.url, `📦 ${cat.titulo}`);
        });

        if (selectModuloAlvo.options.length === 0) {
            adicionarOpcaoModulo(window.location.href, `📍 Página Atual: ${nomeModuloAtualCarregado}`);
        }

        linhaSeletorModulo.appendChild(lblModulo);
        linhaSeletorModulo.appendChild(selectModuloAlvo);
        linhaSeletorModulo.appendChild(btnCarregarEncontrosModulo);
        cardEscopo.appendChild(linhaSeletorModulo);

        const linhaExecucao = document.createElement('div');
        linhaExecucao.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding-top:6px; border-top:1px dashed #cbd5e1;';

        const btnAuditarModuloInteiro = document.createElement('button');
        btnAuditarModuloInteiro.type = 'button';
        btnAuditarModuloInteiro.textContent = '🚀 Auditar Todos os Encontros Deste Módulo';
        btnAuditarModuloInteiro.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:8px; padding:9px 16px; font-size:12.5px; font-weight:700; cursor:pointer;';

        const btnPararAuditoria = document.createElement('button');
        btnPararAuditoria.type = 'button';
        btnPararAuditoria.textContent = '⏸️ Pausar / Parar';
        btnPararAuditoria.style.cssText = 'display:none; background:#dc2626; color:#fff; border:none; border-radius:8px; padding:9px 14px; font-size:12px; font-weight:700; cursor:pointer;';

        linhaExecucao.appendChild(btnAuditarModuloInteiro);
        if (ehPaginaDeEncontroUnico) {
            const btnAuditarEncontroAberto = document.createElement('button');
            btnAuditarEncontroAberto.type = 'button';
            btnAuditarEncontroAberto.textContent = '🔍 Auditar Este Encontro Aberto na Tela';
            btnAuditarEncontroAberto.style.cssText = 'background:#0f172a; color:#fff; border:none; border-radius:8px; padding:9px 14px; font-size:12px; font-weight:700; cursor:pointer;';
            btnAuditarEncontroAberto.addEventListener('click', () => auditarUmEncontroEspecifico({
                url: window.location.href,
                titulo: obterTituloDocumentoMoodle(document),
                modulo: modSugeridoAtual || extrairTrilhaBreadcrumb(document).slice(-2, -1)[0] || 'Módulo Atual',
                docLocal: document
            }));
            linhaExecucao.appendChild(btnAuditarEncontroAberto);
        }
        linhaExecucao.appendChild(btnPararAuditoria);
        cardEscopo.appendChild(linhaExecucao);

        // PAINEL DE PROGRESSO — fixo no topo do modal, fora da área que rola
        const boxProgressoAuditoria = document.createElement('div');
        boxProgressoAuditoria.id = 'dema-progresso-auditoria-panda';
        boxProgressoAuditoria.setAttribute('role', 'status');
        boxProgressoAuditoria.setAttribute('aria-live', 'polite');
        boxProgressoAuditoria.style.cssText = 'display:none; flex:0 0 auto; flex-direction:column; gap:6px; background:#eff6ff; border-top:1px solid #bfdbfe; border-bottom:1px solid #bfdbfe; padding:9px 18px;';

        const linhaTextoProgresso = document.createElement('div');
        linhaTextoProgresso.style.cssText = 'display:flex; align-items:center; gap:10px;';

        const iconeProgressoAud = document.createElement('span');
        iconeProgressoAud.textContent = '⏳';
        iconeProgressoAud.style.cssText = 'font-size:14px; line-height:1;';

        const txtProgressoAuditoria = document.createElement('div');
        txtProgressoAuditoria.style.cssText = 'flex:1; font-size:12px; font-weight:700; color:#1e3a8a; line-height:1.35;';

        const badgeProgressoPct = document.createElement('span');
        badgeProgressoPct.textContent = '0%';
        badgeProgressoPct.style.cssText = 'min-width:46px; text-align:right; font-size:12px; font-weight:800; color:#001ae6; font-variant-numeric:tabular-nums;';

        linhaTextoProgresso.appendChild(iconeProgressoAud);
        linhaTextoProgresso.appendChild(txtProgressoAuditoria);
        linhaTextoProgresso.appendChild(badgeProgressoPct);

        const trilhaProgressoAud = document.createElement('div');
        trilhaProgressoAud.style.cssText = 'width:100%; height:8px; background:#dbeafe; border-radius:999px; overflow:hidden;';
        const barraProgressoAud = document.createElement('div');
        barraProgressoAud.style.cssText = 'width:0%; height:100%; background:linear-gradient(90deg,#001ae6,#2563eb); border-radius:999px; transition:width 0.25s ease;';

        const detalheProgressoAud = document.createElement('div');
        detalheProgressoAud.style.cssText = 'font-size:11px; color:#475569; line-height:1.4; display:flex; flex-wrap:wrap; gap:4px 12px;';

        trilhaProgressoAud.appendChild(barraProgressoAud);
        boxProgressoAuditoria.appendChild(linhaTextoProgresso);
        boxProgressoAuditoria.appendChild(trilhaProgressoAud);
        boxProgressoAuditoria.appendChild(detalheProgressoAud);
        janela.insertBefore(boxProgressoAuditoria, corpoModal);

        let progressoAud = { total: 0, concluidos: 0, falhas: 0, inicio: 0, ativo: false, etapa: '' };
        let timerProgressoAud = null;
        let chaveEncontroEmAuditoria = null;

        function pararTimerProgresso() {
            if (timerProgressoAud) {
                clearInterval(timerProgressoAud);
                timerProgressoAud = null;
            }
        }

        function atualizarDetalheProgresso() {
            const partes = [];
            if (progressoAud.total > 0) {
                const feitos = progressoAud.concluidos + progressoAud.falhas;
                partes.push(`📚 ${feitos}/${progressoAud.total} encontros`);
                partes.push(`✅ ${progressoAud.concluidos} concluído(s)`);
                if (progressoAud.falhas > 0) partes.push(`❌ ${progressoAud.falhas} falha(s)`);
                partes.push(`⏳ ${Math.max(0, progressoAud.total - feitos)} restante(s)`);
            }
            if (progressoAud.etapa) partes.push(progressoAud.etapa);
            if (progressoAud.inicio > 0) {
                const seg = Math.floor((Date.now() - progressoAud.inicio) / 1000);
                partes.push(`⏱ ${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`);
            }
            detalheProgressoAud.textContent = partes.join('  •  ');
        }

        function exibirProgressoAuditoria({ mensagem = '', pct = 0, detalhe = null, ativo = true, estado = null } = {}) {
            const p = Math.max(0, Math.min(100, Number(pct) || 0));
            const modo = estado || (ativo ? 'ativo' : 'ok');
            const paleta = {
                ativo: { fundo: '#eff6ff', texto: '#1e3a8a', icone: '⏳' },
                ok: { fundo: '#f0fdf4', texto: '#166534', icone: '✅' },
                erro: { fundo: '#fef2f2', texto: '#991b1b', icone: '❌' },
                pausa: { fundo: '#fffbeb', texto: '#92400e', icone: '⏸️' }
            };
            const cor = paleta[modo] || paleta.ativo;
            boxProgressoAuditoria.style.display = 'flex';
            boxProgressoAuditoria.style.background = cor.fundo;
            iconeProgressoAud.textContent = cor.icone;
            txtProgressoAuditoria.style.color = cor.texto;
            txtProgressoAuditoria.textContent = mensagem;
            badgeProgressoPct.textContent = `${Math.round(p)}%`;
            barraProgressoAud.style.width = `${p}%`;
            if (detalhe !== null) detalheProgressoAud.textContent = detalhe;
            else atualizarDetalheProgresso();
        }

        function iniciarProgressoAuditoria(total) {
            pararTimerProgresso();
            progressoAud = {
                total: Math.max(0, Number(total) || 0),
                concluidos: 0,
                falhas: 0,
                inicio: Date.now(),
                ativo: true,
                etapa: 'Preparando o primeiro encontro...'
            };
            timerProgressoAud = setInterval(atualizarDetalheProgresso, 1000);
            exibirProgressoAuditoria({
                mensagem: `⏳ Preparando auditoria de ${progressoAud.total} encontro(s)...`,
                pct: 0,
                ativo: true
            });
        }

        function finalizarProgressoAuditoria(mensagem, pct = 100, estado = 'ok') {
            progressoAud.ativo = false;
            progressoAud.etapa = '';
            pararTimerProgresso();
            atualizarDetalheProgresso();
            exibirProgressoAuditoria({ mensagem, pct, ativo: false, estado });
        }

        function marcarLinhaEmAuditoria(chave) {
            chaveEncontroEmAuditoria = chave || null;
            tbody.querySelectorAll('tr[data-chave]').forEach(tr => {
                const ativo = Boolean(chave) && tr.getAttribute('data-chave') === chave;
                tr.classList.toggle('dema-linha-auditando', ativo);
                const pill = tr.querySelector('.dema-pill-status');
                if (!pill) return;
                if (ativo) {
                    if (!pill.dataset.textoOriginal) {
                        pill.dataset.textoOriginal = pill.textContent;
                        pill.dataset.bgOriginal = pill.style.background;
                        pill.dataset.corOriginal = pill.style.color;
                    }
                    pill.textContent = '⏳ Auditando agora...';
                    pill.style.background = '#bfdbfe';
                    pill.style.color = '#1d4ed8';
                    const wrapRect = wrapperTabela.getBoundingClientRect();
                    const trRect = tr.getBoundingClientRect();
                    if (trRect.top < wrapRect.top + 30 || trRect.bottom > wrapRect.bottom) {
                        wrapperTabela.scrollTop += (trRect.top - wrapRect.top) - 40;
                    }
                } else if (pill.dataset.textoOriginal) {
                    pill.textContent = pill.dataset.textoOriginal;
                    pill.style.background = pill.dataset.bgOriginal || '';
                    pill.style.color = pill.dataset.corOriginal || '';
                    delete pill.dataset.textoOriginal;
                    delete pill.dataset.bgOriginal;
                    delete pill.dataset.corOriginal;
                }
            });
        }

        corpoModal.appendChild(cardEscopo);

        // PLAYER DE PRÉ-VISUALIZAÇÃO RÁPIDA (SOMENTE VÍDEOS SEM PANDA)
        const boxPlayerPreview = document.createElement('div');
        boxPlayerPreview.style.cssText = 'display:none; flex-direction:column; gap:8px; background:#0f172a; color:#fff; border-radius:10px; padding:12px 14px;';
        const topoPlayerPreview = document.createElement('div');
        topoPlayerPreview.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';
        const titPlayerPreview = document.createElement('strong');
        titPlayerPreview.style.cssText = 'font-size:13px; color:#f8fafc;';
        const acoesPlayerPreview = document.createElement('div');
        acoesPlayerPreview.style.cssText = 'display:flex; gap:6px; align-items:center;';
        const linkAbrirVideoNovaAba = document.createElement('a');
        linkAbrirVideoNovaAba.target = '_blank';
        linkAbrirVideoNovaAba.rel = 'noopener noreferrer';
        linkAbrirVideoNovaAba.textContent = '↗ Abrir em Nova Aba';
        linkAbrirVideoNovaAba.style.cssText = 'display:none; background:#1d4ed8; color:#fff; border-radius:6px; padding:5px 10px; font-size:11.5px; font-weight:700; text-decoration:none;';
        const btnFecharPlayer = document.createElement('button');
        btnFecharPlayer.type = 'button';
        btnFecharPlayer.textContent = '✖ Fechar Player';
        btnFecharPlayer.style.cssText = 'background:#334155; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:11.5px; font-weight:700; cursor:pointer;';
        const containerIframePreview = document.createElement('div');
        containerIframePreview.style.cssText = 'width:100%; max-width:740px; height:390px; margin:0 auto; background:#000; border-radius:8px; overflow:hidden; display:flex; align-items:center; justify-content:center;';
        btnFecharPlayer.addEventListener('click', () => {
            containerIframePreview.replaceChildren();
            boxPlayerPreview.style.display = 'none';
        });
        acoesPlayerPreview.appendChild(linkAbrirVideoNovaAba);
        acoesPlayerPreview.appendChild(btnFecharPlayer);
        topoPlayerPreview.appendChild(titPlayerPreview);
        topoPlayerPreview.appendChild(acoesPlayerPreview);
        boxPlayerPreview.appendChild(topoPlayerPreview);
        boxPlayerPreview.appendChild(containerIframePreview);
        corpoModal.appendChild(boxPlayerPreview);

        // =====================================================================
        // ATUALIZAÇÃO AUTOMÁTICA VIMEO → PANDA (com mapa verificado)
        // =====================================================================
        const CHAVE_MAPA_PANDA_VIMEO = 'dema_mapa_panda_vimeo_v1';
        const MAPA_PANDA_VIMEO_PADRAO = Object.freeze({
            '760019089': { pandaId: '20070f6f-633a-4f48-a9fb-64bb23c89767', titulo: 'Treino Laboral - Total Pass' },
            '1067825416': { pandaId: '20070f6f-633a-4f48-a9fb-64bb23c89767', titulo: 'Treino Laboral - Total Pass' },
            '832277584': { pandaId: '6666d84a-ae8e-4b9b-889c-497587357724', titulo: 'Você sabe o que é o RH 4.0' },
            '720653841': { pandaId: '75723bfb-0e35-4ea3-b4fc-1b08570aba60', titulo: 'Alongamento de mãos, punhos e antebraços 2 - GL Ginástica Laboral para Escritório' },
            '746889225': { pandaId: '75723bfb-0e35-4ea3-b4fc-1b08570aba60', titulo: 'Alongamento de mãos, punhos e antebraços 2 - GL Ginástica Laboral para Escritório' },
            '754896182': { pandaId: '75723bfb-0e35-4ea3-b4fc-1b08570aba60', titulo: 'Alongamento de mãos, punhos e antebraços 2 - GL Ginástica Laboral para Escritório' },
            '719904794': { pandaId: 'd47cbdb7-41df-481c-9a28-eb37ff1e156c', titulo: 'Yoga Dia 01 Respira e vai! - Pri Leite' },
            '1060115350': { pandaId: 'f1c4f60b-9784-4354-8f2d-fadcb8d970d7', titulo: 'MEDITAÇÃO GUIADA _ Para Calma e Equilíbrio' },
            '1075420986': { pandaId: 'eaaf9ab2-dc3e-4b9a-ac0d-16e1cfb17e9f', titulo: 'Pensamento critico como desenvolver' },
            '833792678': { pandaId: '0bb4aa9d-890f-4a9c-8061-566a995b9e93', titulo: 'A Evolução do Consumidor - NeoAssist' },
            '757188012': { pandaId: '8daf07c2-5088-424d-aac5-f4515d7baa47', titulo: 'GINÁSTICA AERÓBICA Junior Scaranelo' },
            '667385349': { pandaId: '4cba8302-1b59-4208-9ebd-b75a6aea8dfa', titulo: 'Desconecte-se Filmes e séries' },
            '1048669426': { pandaId: 'a6aab28a-6bbf-4953-804e-3c94c3efdc97', titulo: '#28 Como Atender Bem Clientes_ Show de Atendimento ao Cliente - Palestra de Vendas André Ortiz' },
            '1040399194': { pandaId: '078fa4e5-8b89-4f8b-8004-992d1240714f', titulo: 'Segurança digital é importante!' },
            '1040401489': { pandaId: '498a9ff9-a7e0-4f71-a799-a4d5e7ef0de9', titulo: 'O QUE É PIX COMO FUNCIONA' },
            '721475166': { pandaId: '1df9d35d-cdd5-4845-bf9f-838019c8d401', titulo: 'Se liga, consumidor! - Origens do Código de Defesa do Consumidor' },
            '721475703': { pandaId: 'e1fe82fc-5f55-449d-9083-f08b57f86b0a', titulo: '9 direitos do consumidor que você precisa conhecer para não perder dinheiro! (CDC)' },
            '758814690': { pandaId: '36d503fd-d4ce-4e27-8119-1ca96274da5b', titulo: 'Frases de atendimento para encantar o cliente' },
            '758811539': { pandaId: '5a9ffc66-5123-44a2-b09e-db0fd18b845b', titulo: 'Como anda o atendimento ao cliente no Brasil - NeoAssist' },
            '1057512944': { pandaId: 'f54ba3e5-ae7e-416a-8740-9249bef32be7', titulo: 'Impostos, taxas, contribuições e tributos - o que são e para que servem' }
        });

        function normalizarMapaPandaVimeo(entradaBruta) {
            const saida = {};
            if (!entradaBruta) return saida;
            let entrada = entradaBruta;
            if (Array.isArray(entrada)) {
                const obj = {};
                entrada.forEach(item => {
                    if (!item || typeof item !== 'object') return;
                    const chave = String(item.vimeo_id || item.vimeoId || item.id || '').trim();
                    if (chave) obj[chave] = item;
                });
                entrada = obj;
            }
            if (typeof entrada !== 'object' || Array.isArray(entrada)) return saida;
            Object.keys(entrada).forEach(chave => {
                const vid = (String(chave).match(/(\d{5,})/) || [])[1];
                const item = entrada[chave];
                if (!vid || !item || typeof item !== 'object') return;
                const pandaId = String(item.pandaId || item.panda_id || item.panda || '').trim().toLowerCase();
                if (!/^[a-f0-9-]{30,}$/.test(pandaId)) return;
                saida[vid] = {
                    pandaId,
                    titulo: String(item.titulo || item.panda_titulo || item.pandaTitle || item.title || '').trim()
                };
            });
            return saida;
        }

        function carregarMapaPandaVimeo() {
            const mapa = {};
            Object.keys(MAPA_PANDA_VIMEO_PADRAO).forEach(chave => {
                mapa[chave] = Object.assign({}, MAPA_PANDA_VIMEO_PADRAO[chave]);
            });
            try {
                const extra = normalizarMapaPandaVimeo(JSON.parse(localStorage.getItem(CHAVE_MAPA_PANDA_VIMEO) || '{}'));
                Object.keys(extra).forEach(chave => {
                    mapa[chave] = extra[chave];
                });
            } catch (e) {}
            return mapa;
        }

        let mapaPandaVimeoAtual = carregarMapaPandaVimeo();

        function obterVimeoIdDoVideo(vObj) {
            const m = String((vObj && vObj.url) || '').match(/vimeo\.com\/(?:video\/)?(\d+)/i);
            return m ? m[1] : '';
        }

        function obterMapeamentoPandaDoVideo(vObj) {
            if (!vObj || vObj.ehPanda) return null;
            const vid = obterVimeoIdDoVideo(vObj);
            return vid ? (mapaPandaVimeoAtual[vid] || null) : null;
        }

        function construirIframePanda(pandaId, iframeAntigo) {
            const largura = (String(iframeAntigo || '').match(/\bwidth\s*=\s*["']?(\d+)/i) || [])[1] || '550';
            const altura = (String(iframeAntigo || '').match(/\bheight\s*=\s*["']?(\d+)/i) || [])[1] || '309';
            const src = `https://player-vz-985fb68b-fc9.tv.pandavideo.com.br/embed/?v=${pandaId}`;
            return `<iframe id="panda-${pandaId}" src="${src}" style="border:none;" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture" allowfullscreen=true width="${largura}" height="${altura}"></iframe>`;
        }

        function extrairCmIdDoElementoVideo(el) {
            if (!el) return '';
            const ativ = el.closest('li.activity, .activity-item, [id^="module-"]');
            if (ativ) {
                const comData = ativ.querySelector('[data-cmid]');
                if (comData) return String(comData.getAttribute('data-cmid') || '').trim();
                const idMod = String(ativ.id || '').match(/^module-(\d+)/i);
                if (idMod) return idMod[1];
                const chk = ativ.querySelector('input[id^="cmCheckbox"], input[data-action="toggleSelectionCm"][data-id]');
                if (chk) {
                    return String(chk.getAttribute('data-id') || (String(chk.id).match(/(\d+)$/) || [])[1] || '').trim();
                }
            }
            const paiComData = el.parentElement ? el.parentElement.closest('[data-cmid]') : null;
            if (paiComData) return String(paiComData.getAttribute('data-cmid') || '').trim();
            return '';
        }

        function encontrarVideoVimeoEmDocumento(doc, vimeoId) {
            if (!doc || !vimeoId) return null;
            const reId = new RegExp(`vimeo\\.com\\/(?:video\\/)?${vimeoId}(?:[?&"'\\s<]|$)`, 'i');
            const candidatos = Array.from(doc.querySelectorAll('iframe, embed, object, a[href]'));
            const el = candidatos.find(item => {
                const alvo = item.getAttribute('src') || item.getAttribute('data-src') || item.getAttribute('href') || '';
                return reId.test(alvo);
            });
            if (!el) return null;
            return { elemento: el, cmid: extrairCmIdDoElementoVideo(el) };
        }

        async function abrirFormularioEdicaoDoCmid(cmid, vimeoId, nomeAtividade) {
            if (!cmid) return null;
            const urlEdicao = new URL('/course/modedit.php', window.location.origin);
            urlEdicao.searchParams.set('update', String(cmid));
            urlEdicao.searchParams.set('return', '0');
            const resp = await fetch(urlEdicao.href, { credentials: 'include', cache: 'no-store' });
            if (!resp.ok) return null;
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const form = doc.querySelector('form#mform1, form.mform');
            if (!form) return null;
            const campos = Array.from(form.querySelectorAll('textarea, input[type="text"], input[type="hidden"]'));
            const reVimeo = new RegExp(`vimeo\\.com\\/(?:video\\/)?${vimeoId}`, 'i');
            const campo = campos.find(c => reVimeo.test(String(c.value || '')));
            if (!campo) return null;
            const modulename = (form.querySelector('input[name="modulename"]') || {}).value || '';
            return {
                cmid: String(cmid),
                editUrl: urlEdicao.href,
                docEdicao: doc,
                form,
                campo,
                modulename,
                nomeAtividade: nomeAtividade || ''
            };
        }

        async function localizarAtividadeDoVideoNoMoodle(reg, vObj, relatar) {
            const vimeoId = obterVimeoIdDoVideo(vObj);
            if (!vimeoId) throw new Error('Este vídeo não é um link Vimeo reconhecido.');
            const avisar = (msg) => {
                try {
                    if (typeof relatar === 'function') relatar(msg);
                } catch (e) {}
            };

            avisar('🔎 Abrindo a página do encontro...');
            const { doc, urlFinal } = await buscarDocumentoHtmlMoodle(reg.urlEncontro);
            if (!doc) throw new Error('Não foi possível abrir a página do encontro.');

            avisar('🔎 Procurando o vídeo na página...');
            let achado = encontrarVideoVimeoEmDocumento(doc, vimeoId);
            if (achado && achado.cmid) {
                const formInfo = await abrirFormularioEdicaoDoCmid(achado.cmid, vimeoId, reg.encontro);
                if (formInfo) return formInfo;
            }

            const area = obterAreaPrincipalMoodle(doc) || doc.body;
            const courseId = extrairCourseIdDeUrlOuDoc(urlFinal, doc);
            const contextId = extrairContextIdDeDoc(doc);
            const sesskey = obterSesskeyMoodle(doc);

            const tiles = Array.from(area.querySelectorAll('li.tile[data-section], .tile[data-section], li.tile[data-true-sectionid], .tile[data-true-sectionid]'))
                .filter(el => !elementoEstaOcultoNoMoodle(el));
            for (let i = 0; i < tiles.length; i++) {
                const tile = tiles[i];
                const secNum = parseInt(tile.getAttribute('data-section') || '', 10);
                const trueSectionId = tile.getAttribute('data-true-sectionid') || tile.getAttribute('data-sectionid') || '';
                if (!courseId || (!Number.isInteger(secNum) && !trueSectionId)) continue;
                avisar(`🧩 Procurando no bloco ${i + 1} de ${tiles.length}...`);
                try {
                    const docSecao = await buscarHtmlSecaoFormatTilesAjax(courseId, Number.isInteger(secNum) ? secNum : null, sesskey, null, {
                        contextId,
                        trueSectionId
                    });
                    if (!docSecao) continue;
                    achado = encontrarVideoVimeoEmDocumento(docSecao, vimeoId);
                    if (achado && achado.cmid) {
                        const formInfo = await abrirFormularioEdicaoDoCmid(achado.cmid, vimeoId, reg.encontro);
                        if (formInfo) return formInfo;
                    }
                } catch (e) {}
            }

            avisar('🔎 Procurando em páginas e atividades do encontro...');
            const linksAtividades = [];
            const vistos = new Set();
            area.querySelectorAll('a[href*="/mod/"]').forEach(a => {
                const href = normalizarUrlMoodle(a.getAttribute('href'), urlFinal);
                if (!href || vistos.has(href)) return;
                if (!/\/mod\/[a-z0-9_]+\/view\.php\?/i.test(href)) return;
                vistos.add(href);
                linksAtividades.push({ url: href, titulo: (a.textContent || '').trim() });
            });

            for (let i = 0; i < linksAtividades.length && i < 40; i++) {
                const link = linksAtividades[i];
                avisar(`🔎 Atividade ${i + 1} de ${Math.min(linksAtividades.length, 40)}: ${link.titulo || 'atividade'}`);
                try {
                    const { doc: docAtiv } = await buscarDocumentoHtmlMoodle(link.url);
                    if (!docAtiv) continue;
                    achado = encontrarVideoVimeoEmDocumento(docAtiv, vimeoId);
                    if (!achado || !achado.cmid) continue;
                    const formInfo = await abrirFormularioEdicaoDoCmid(achado.cmid, vimeoId, link.titulo || reg.encontro);
                    if (formInfo) return formInfo;
                } catch (e) {}
            }

            throw new Error('Não encontrei uma atividade editável com este vídeo. Ele pode estar no resumo da seção, em um H5P/Livro ou em uma atividade sem formulário padrão.');
        }

        async function aplicarVersaoPandaNoMoodle(reg, vObj, mapaP, opcoes = {}) {
            const vimeoId = obterVimeoIdDoVideo(vObj);
            if (!vimeoId) throw new Error('Vídeo Vimeo inválido.');
            if (!mapaP || !mapaP.pandaId) throw new Error('Versão Panda não mapeada para este vídeo.');

            const alvo = await localizarAtividadeDoVideoNoMoodle(reg, vObj, opcoes.relatar);
            const oldHtml = String(alvo.campo.value || '');
            const reIframe = new RegExp(
                `<iframe\\b[^>]*\\bsrc\\s*=\\s*(['"])[^'"]*vimeo\\.com\\/(?:video\\/)?${vimeoId}[^'"]*\\1[^>]*>(?:[\\s\\S]*?<\\/iframe>)?`,
                'ig'
            );
            const iframeAntigo = (oldHtml.match(reIframe) || [])[0];
            if (!iframeAntigo) {
                throw new Error('O formulário da atividade foi encontrado, mas o iframe Vimeo não está em um campo editável.');
            }
            const pandaUrl = `https://player-vz-985fb68b-fc9.tv.pandavideo.com.br/embed/?v=${mapaP.pandaId}`;
            const iframePanda = construirIframePanda(mapaP.pandaId, iframeAntigo);
            const novoHtml = oldHtml.replace(reIframe, iframePanda);
            if (novoHtml === oldHtml) {
                throw new Error('Não foi possível montar o novo embed Panda.');
            }

            const formData = new FormData(alvo.form);
            formData.set(alvo.campo.name, novoHtml);
            const btnSubmit = Array.from(alvo.form.querySelectorAll('input[type="submit"], button[type="submit"]'))
                .find(b => b.name && !/cancel/i.test(b.name));
            if (btnSubmit) formData.append(btnSubmit.name, btnSubmit.value || '1');

            const acaoForm = new URL(alvo.form.getAttribute('action') || '', alvo.editUrl).href;
            const resp = await fetch(acaoForm, {
                method: 'POST',
                body: formData,
                credentials: 'include',
                redirect: 'follow'
            });
            const textoResp = await resp.text();
            if (/\/login\//i.test(resp.url || '') || /loginindex_form|id="login"/i.test(textoResp)) {
                throw new Error('A sessão do Moodle expirou. Entre novamente e repita a operação.');
            }
            const voltouParaEdicao = /\/course\/modedit\.php/i.test(resp.url || '');
            if (!resp.ok || voltouParaEdicao) {
                let msg = '';
                const mErro = textoResp.match(/<div[^>]*class="[^"]*(?:alert-danger|error)[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
                if (mErro) {
                    msg = mErro[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
                }
                throw new Error(msg || 'O Moodle não confirmou o salvamento da atividade (HTTP ' + resp.status + ').');
            }

            return {
                pandaId: mapaP.pandaId,
                pandaUrl,
                cmid: alvo.cmid,
                modulename: alvo.modulename,
                iframePanda
            };
        }

        function atualizarRegistroAposTrocaPanda(reg, vObj, resultado) {
            const alvo = (reg.videos || []).find(v => v === vObj || (v && v.url === vObj.url));
            if (alvo) {
                alvo.ehPanda = true;
                alvo.plataforma = 'Panda Video';
                alvo.url = resultado.pandaUrl;
                alvo.videoId = resultado.pandaId;
                alvo.origemTag = 'iframe';
            }
            const novoReg = montarRegistroResultadoAuditoria({
                modulo: reg.modulo,
                encontro: reg.encontro,
                blocoNome: reg.blocoNome,
                urlEncontro: reg.urlEncontro,
                urlAtividade: reg.urlAtividade,
                videos: reg.videos
            });
            novoReg.validadoManual = reg.validadoManual;
            novoReg.observacao = reg.observacao;
            const pos = registrosAuditoria.findIndex(r => r.chave === reg.chave);
            if (pos >= 0) registrosAuditoria[pos] = novoReg;
            else registrosAuditoria.push(novoReg);
            salvarHistoricoAuditoriaPanda(registrosAuditoria);
            renderizarFiltrosETabela();
            return novoReg;
        }

        async function executarAtualizacaoPandaDoVideo(reg, vObj, mapaP, btn, silencioso = false) {
            const jaTemEssePanda = (reg.videos || []).some(v => {
                if (!v || !v.ehPanda) return false;
                return v.videoId === mapaP.pandaId || String(v.url || '').includes(mapaP.pandaId);
            });
            if (jaTemEssePanda) {
                mostrarFeedbackRapido('ℹ️ Este encontro já tem essa versão Panda.', '#0369a1');
                if (!silencioso) alert('Este encontro já possui essa mesma versão Panda. A troca não foi repetida.');
                return false;
            }
            const tituloPanda = mapaP.titulo || 'vídeo no modelo Panda';
            if (!silencioso) {
                const ok = confirm(
                    'Substituir no Moodle o vídeo Vimeo por esta versão Panda?\n\n' +
                    'Encontro: ' + reg.encontro + '\n' +
                    'Versão Panda: ' + tituloPanda + '\n\n' +
                    'A atividade será editada e salva automaticamente.'
                );
                if (!ok) return false;
            }
            const textoAntes = btn ? btn.textContent : '';
            if (btn) {
                btn.disabled = true;
                btn.textContent = '⏳ Localizando atividade...';
            }
            try {
                const resultado = await aplicarVersaoPandaNoMoodle(reg, vObj, mapaP, {
                    relatar: (msg) => {
                        if (btn) btn.textContent = '⏳ ' + String(msg).replace(/^[^\wÀ-ÿ]+/, '').slice(0, 46);
                    }
                });
                atualizarRegistroAposTrocaPanda(reg, vObj, resultado);
                mostrarFeedbackRapido(`✅ "${reg.encontro}" atualizado para o modelo Panda!`);
                return true;
            } catch (e) {
                const msg = e && e.message ? e.message : String(e);
                mostrarFeedbackRapido('❌ ' + msg, '#dc2626');
                if (!silencioso) alert('Não foi possível atualizar automaticamente:\n\n' + msg);
                return false;
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = textoAntes;
                }
            }
        }

        function contarAtualizacoesPandaDisponiveis(registros) {
            let encontros = 0;
            let videos = 0;
            (registros || []).forEach(reg => {
                let tem = false;
                (reg.videos || []).forEach(v => {
                    if (obterMapeamentoPandaDoVideo(v)) {
                        videos++;
                        tem = true;
                    }
                });
                if (tem) encontros++;
            });
            return { encontros, videos };
        }

        function abrirPreviewVideoNoModal(reg, videoObj, idxVideo = 0) {
            containerIframePreview.replaceChildren();
            const urlVid = (videoObj && videoObj.url) ? videoObj.url : (reg ? reg.urlVideoPrincipal : '');
            if (!urlVid) return;
            linkAbrirVideoNovaAba.href = urlVid;
            linkAbrirVideoNovaAba.style.display = 'inline-block';
            const platTxt = (videoObj && videoObj.plataforma) ? videoObj.plataforma : (reg ? reg.plataformas : '');
            const blocoTxt = (videoObj && videoObj.bloco) ? ` [${videoObj.bloco}]` : '';
            const tipoVideo = (videoObj && videoObj.ehPanda) ? 'Vídeo no Panda' : 'Vídeo Fora do Panda';
            titPlayerPreview.textContent = `🎬 ${tipoVideo} ${idxVideo + 1}${blocoTxt} (${platTxt}): [${reg.modulo}] ${reg.encontro}`;
            boxPlayerPreview.style.display = 'flex';

            if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(urlVid)) {
                const vid = document.createElement('video');
                vid.src = urlVid;
                vid.controls = true;
                vid.autoplay = true;
                vid.style.cssText = 'width:100%; height:100%;';
                containerIframePreview.appendChild(vid);
            } else {
                let urlEmbed = urlVid;
                const mYtWatch = urlEmbed.match(/youtube\.com\/watch\?[^#]*v=([a-zA-Z0-9_-]+)/);
                const mYtCurto = urlEmbed.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
                const mVimeo = urlEmbed.match(/^https?:\/\/(?:www\.)?vimeo\.com\/(\d+)/);
                if (mYtWatch) urlEmbed = `https://www.youtube.com/embed/${mYtWatch[1]}`;
                else if (mYtCurto) urlEmbed = `https://www.youtube.com/embed/${mYtCurto[1]}`;
                else if (mVimeo) urlEmbed = `https://player.vimeo.com/video/${mVimeo[1]}`;

                const ifr = document.createElement('iframe');
                ifr.setAttribute('allow', 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen');
                ifr.style.cssText = 'width:100%; height:100%; border:none;';
                ifr.src = urlEmbed;
                containerIframePreview.appendChild(ifr);
            }
            boxPlayerPreview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        // RESUMO KPI + FILTROS + EXPORTAÇÃO
        const barraKpiExport = document.createElement('div');
        barraKpiExport.style.cssText = 'display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:10px; padding:10px 12px;';

        const grupoFiltrosStatus = document.createElement('div');
        grupoFiltrosStatus.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;';

        const grupoExportacao = document.createElement('div');
        grupoExportacao.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; align-items:center;';

        const btnCopiarCompleta = document.createElement('button');
        btnCopiarCompleta.type = 'button';
        btnCopiarCompleta.textContent = '📋 Copiar Lista Completa (Panda + Fora)';
        btnCopiarCompleta.style.cssText = 'background:#1d4ed8; color:#fff; border:none; border-radius:7px; padding:7px 12px; font-size:12px; font-weight:700; cursor:pointer;';

        const btnCopiarSemPanda = document.createElement('button');
        btnCopiarSemPanda.type = 'button';
        btnCopiarSemPanda.textContent = '📋 Copiar Lista dos "Sem Panda"';
        btnCopiarSemPanda.style.cssText = 'background:#e65100; color:#fff; border:none; border-radius:7px; padding:7px 12px; font-size:12px; font-weight:700; cursor:pointer;';

        const btnBaixarCsv = document.createElement('button');
        btnBaixarCsv.type = 'button';
        btnBaixarCsv.textContent = '📊 Baixar Planilha Completa (.CSV)';
        btnBaixarCsv.style.cssText = 'background:#16a34a; color:#fff; border:none; border-radius:7px; padding:7px 12px; font-size:12px; font-weight:700; cursor:pointer;';

        const btnAtualizarPandaLote = document.createElement('button');
        btnAtualizarPandaLote.type = 'button';
        btnAtualizarPandaLote.textContent = '🐼 Atualizar Vimeo → Panda';
        btnAtualizarPandaLote.title = 'Substitui no Moodle todos os vídeos Vimeo que já têm versão Panda mapeada';
        btnAtualizarPandaLote.style.cssText = 'background:#0f766e; color:#fff; border:none; border-radius:7px; padding:7px 12px; font-size:12px; font-weight:800; cursor:pointer;';

        const btnImportarMapaPanda = document.createElement('button');
        btnImportarMapaPanda.type = 'button';
        btnImportarMapaPanda.textContent = '📥 Importar mapa Panda';
        btnImportarMapaPanda.title = 'Importar um JSON com o mapa Vimeo ID → Panda UUID para habilitar novas substituições';
        btnImportarMapaPanda.style.cssText = 'background:#eef2ff; color:#1e40af; border:1px solid #c7d2fe; border-radius:7px; padding:7px 10px; font-size:11.5px; font-weight:800; cursor:pointer;';

        const inputImportarMapaPanda = document.createElement('input');
        inputImportarMapaPanda.type = 'file';
        inputImportarMapaPanda.accept = '.json,application/json';
        inputImportarMapaPanda.style.display = 'none';

        const btnLimparHistorico = document.createElement('button');
        btnLimparHistorico.type = 'button';
        btnLimparHistorico.textContent = '🗑️ Limpar Tabela';
        btnLimparHistorico.style.cssText = 'background:#e2e8f0; color:#334155; border:none; border-radius:7px; padding:7px 10px; font-size:11.5px; font-weight:700; cursor:pointer;';

        grupoExportacao.appendChild(btnCopiarCompleta);
        grupoExportacao.appendChild(btnCopiarSemPanda);
        grupoExportacao.appendChild(btnBaixarCsv);
        grupoExportacao.appendChild(btnAtualizarPandaLote);
        grupoExportacao.appendChild(btnImportarMapaPanda);
        grupoExportacao.appendChild(inputImportarMapaPanda);
        grupoExportacao.appendChild(btnLimparHistorico);

        barraKpiExport.appendChild(grupoFiltrosStatus);
        barraKpiExport.appendChild(grupoExportacao);
        corpoModal.appendChild(barraKpiExport);

        const linhaBuscaEFeedback = document.createElement('div');
        linhaBuscaEFeedback.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;';

        const selectFiltroModuloTabela = document.createElement('select');
        selectFiltroModuloTabela.style.cssText = 'padding:7px 10px; border:1px solid #cbd5e1; border-radius:7px; font-size:12px; font-weight:700; color:#1e293b; background:#fff;';

        const inputBuscaTabela = document.createElement('input');
        inputBuscaTabela.type = 'text';
        inputBuscaTabela.placeholder = '🔎 Filtrar encontro por nome, módulo, bloco, player ou observação...';
        inputBuscaTabela.style.cssText = 'flex:1; min-width:240px; padding:7px 10px; border:1px solid #cbd5e1; border-radius:7px; font-size:12px;';

        const badgeFeedbackExport = document.createElement('span');
        badgeFeedbackExport.style.cssText = 'font-size:12px; font-weight:700; color:#15803d; display:none;';

        linhaBuscaEFeedback.appendChild(selectFiltroModuloTabela);
        linhaBuscaEFeedback.appendChild(inputBuscaTabela);
        linhaBuscaEFeedback.appendChild(badgeFeedbackExport);
        corpoModal.appendChild(linhaBuscaEFeedback);

        function mostrarFeedbackRapido(msg, cor = '#15803d') {
            badgeFeedbackExport.textContent = msg;
            badgeFeedbackExport.style.color = cor;
            badgeFeedbackExport.style.display = 'inline';
            setTimeout(() => { badgeFeedbackExport.style.display = 'none'; }, 4500);
        }

        function atualizarRotuloAtualizacaoPanda() {
            if (!btnAtualizarPandaLote) return;
            const base = typeof obterBasePorModuloAtivo === 'function' ? obterBasePorModuloAtivo() : registrosAuditoria;
            const { videos } = contarAtualizacoesPandaDisponiveis(base);
            btnAtualizarPandaLote.textContent = videos > 0
                ? `🐼 Atualizar Vimeo → Panda (${videos})`
                : '🐼 Atualizar Vimeo → Panda';
            btnAtualizarPandaLote.disabled = videos === 0;
            btnAtualizarPandaLote.style.opacity = videos === 0 ? '0.55' : '1';
            btnAtualizarPandaLote.style.cursor = videos === 0 ? 'not-allowed' : 'pointer';
            btnAtualizarPandaLote.title = videos > 0
                ? `Substituir no Moodle ${videos} vídeo(s) Vimeo que já têm versão Panda mapeada`
                : 'Nenhum vídeo Vimeo com versão Panda mapeada neste módulo. Importe um mapa Panda para habilitar.';
        }

        btnImportarMapaPanda.addEventListener('click', () => inputImportarMapaPanda.click());
        inputImportarMapaPanda.addEventListener('change', async () => {
            const arquivo = inputImportarMapaPanda.files && inputImportarMapaPanda.files[0];
            inputImportarMapaPanda.value = '';
            if (!arquivo) return;
            try {
                const texto = await arquivo.text();
                const dados = normalizarMapaPandaVimeo(JSON.parse(texto));
                const qtd = Object.keys(dados).length;
                if (!qtd) throw new Error('Nenhum par Vimeo ID → Panda UUID válido foi encontrado no arquivo.');
                let atuais = {};
                try {
                    atuais = JSON.parse(localStorage.getItem(CHAVE_MAPA_PANDA_VIMEO) || '{}') || {};
                } catch (e) {}
                Object.keys(dados).forEach(chave => {
                    atuais[chave] = { pandaId: dados[chave].pandaId, titulo: dados[chave].titulo };
                });
                localStorage.setItem(CHAVE_MAPA_PANDA_VIMEO, JSON.stringify(atuais));
                mapaPandaVimeoAtual = carregarMapaPandaVimeo();
                renderizarFiltrosETabela();
                mostrarFeedbackRapido(`✅ Mapa Panda importado: ${qtd} vídeo(s).`);
            } catch (e) {
                mostrarFeedbackRapido('❌ ' + (e.message || 'Arquivo de mapa inválido.'), '#dc2626');
            }
        });

        btnAtualizarPandaLote.addEventListener('click', async () => {
            const base = obterBasePorModuloAtivo();
            const { encontros, videos } = contarAtualizacoesPandaDisponiveis(base);
            if (!videos) {
                mostrarFeedbackRapido('ℹ️ Nenhum vídeo Vimeo com versão Panda mapeada neste módulo.', '#0369a1');
                return;
            }
            const ok = confirm(
                `Atualizar automaticamente ${videos} vídeo(s) Vimeo para a versão Panda em ${encontros} encontro(s)?\n\n` +
                'Cada atividade será editada e salva no Moodle. O progresso aparece no botão.'
            );
            if (!ok) return;

            btnAtualizarPandaLote.disabled = true;
            btnAtualizarPandaLote.style.opacity = '0.7';
            let sucessos = 0;
            let falhas = 0;
            let processados = 0;
            const feitos = new Set();
            for (const reg of base) {
                const copia = (reg.videos || []).slice();
                for (const vObj of copia) {
                    if (!vObj || vObj.ehPanda) continue;
                    const mapaP = obterMapeamentoPandaDoVideo(vObj);
                    if (!mapaP) continue;
                    const chaveUnica = reg.chave + '|' + obterVimeoIdDoVideo(vObj);
                    if (feitos.has(chaveUnica)) continue;
                    feitos.add(chaveUnica);
                    processados++;
                    btnAtualizarPandaLote.textContent = `⏳ Atualizando ${processados}/${videos}...`;
                    const deuCerto = await executarAtualizacaoPandaDoVideo(reg, vObj, mapaP, null, true);
                    if (deuCerto) sucessos++;
                    else falhas++;
                    await new Promise(r => setTimeout(r, 250));
                }
            }
            atualizarRotuloAtualizacaoPanda();
            const resumo = `🐼 ${sucessos} vídeo(s) atualizado(s)${falhas ? ` • ❌ ${falhas} falha(s)` : ''}.`;
            mostrarFeedbackRapido(resumo, falhas ? '#d97706' : '#15803d');
            alert(resumo);
        });

        const wrapperTabela = document.createElement('div');
        wrapperTabela.className = 'dema-wrapper-tabela';

        const tabela = document.createElement('table');
        tabela.style.cssText = 'width:100%; border-collapse:collapse; font-size:12px; text-align:left;';

        const thead = document.createElement('thead');
        thead.style.cssText = 'position:sticky; top:0; z-index:5; background:#f8fafc; border-bottom:2px solid #cbd5e1; color:#334155; box-shadow:0 1px 2px rgba(0,0,0,0.06);';
        const trHead = document.createElement('tr');
        ['#', 'Módulo', 'Tema do Encontro', 'Status da Auditoria', 'Vídeos do Encontro (🐼 no Panda e ⚠️ fora do Panda)', 'Anotação / Observação'].forEach(col => {
            const th = document.createElement('th');
            th.style.cssText = 'padding:9px 10px; font-weight:700; font-size:11.5px;';
            th.textContent = col;
            trHead.appendChild(th);
        });
        thead.appendChild(trHead);
        tabela.appendChild(thead);

        const tbody = document.createElement('tbody');
        tabela.appendChild(tbody);
        wrapperTabela.appendChild(tabela);
        corpoModal.appendChild(wrapperTabela);

        function ehItemSemVersaoPanda(r) {
            if (!r || r.status === 'AGUARDANDO') return false;
            if (r.validadoManual === 'PROBLEMA') return true;
            if (r.validadoManual === 'OK') return false;
            const vidsNaoPanda = (Array.isArray(r.videos) ? r.videos : []).filter(v => v && !v.ehPanda);
            return r.status === 'SEM_PANDA' || r.status === 'PARCIAL_PANDA' || vidsNaoPanda.length > 0;
        }

        function obterQtdPanda(r) {
            if (!r) return 0;
            if (typeof r.qtdPanda === 'number') return r.qtdPanda;
            return (Array.isArray(r.videos) ? r.videos : []).filter(v => v && v.ehPanda).length;
        }

        function obterQtdForaPanda(r) {
            if (!r) return 0;
            if (typeof r.qtdOutros === 'number') return r.qtdOutros;
            return (Array.isArray(r.videos) ? r.videos : []).filter(v => v && !v.ehPanda).length;
        }

        function atualizarSelectFiltroModuloTabela() {
            const modulosUnicos = Array.from(new Set(registrosAuditoria.map(r => r.modulo))).filter(Boolean);
            const valorAntes = filtroModuloAtivo;
            selectFiltroModuloTabela.replaceChildren();

            const opTodos = document.createElement('option');
            opTodos.value = 'TODOS';
            opTodos.textContent = `📦 Todos os Módulos na Tabela (${modulosUnicos.length})`;
            selectFiltroModuloTabela.appendChild(opTodos);

            modulosUnicos.forEach(m => {
                const qtdM = registrosAuditoria.filter(r => r.modulo === m).length;
                const op = document.createElement('option');
                op.value = m;
                op.textContent = `📦 Somente: ${m} (${qtdM} encontros)`;
                selectFiltroModuloTabela.appendChild(op);
            });

            if (modulosUnicos.includes(valorAntes)) {
                selectFiltroModuloTabela.value = valorAntes;
            } else {
                filtroModuloAtivo = 'TODOS';
                selectFiltroModuloTabela.value = 'TODOS';
            }
        }

        selectFiltroModuloTabela.addEventListener('change', () => {
            filtroModuloAtivo = selectFiltroModuloTabela.value;
            renderizarFiltrosETabela();
        });

        function obterBasePorModuloAtivo() {
            if (filtroModuloAtivo === 'TODOS') return registrosAuditoria;
            return registrosAuditoria.filter(r => r.modulo === filtroModuloAtivo);
        }

        function obterRegistrosFiltrados() {
            const base = obterBasePorModuloAtivo();
            const termo = termoBuscaTabela.trim().toLowerCase();
            return base.filter(r => {
                if (filtroStatusAtivo === 'SEM_PANDA' && !ehItemSemVersaoPanda(r)) return false;
                if (filtroStatusAtivo === 'COM_PANDA' && (r.status !== 'COM_PANDA' || ehItemSemVersaoPanda(r))) return false;
                if (filtroStatusAtivo === 'COM_ALGUM_PANDA' && obterQtdPanda(r) <= 0) return false;
                if (filtroStatusAtivo === 'AGUARDANDO' && r.status !== 'AGUARDANDO') return false;
                if (filtroStatusAtivo === 'SEM_VIDEOS' && r.status !== 'SEM_VIDEOS') return false;

                if (termo) {
                    const videosBusca = (Array.isArray(r.videos) ? r.videos : [])
                        .map(v => `${v.bloco || ''} ${v.plataforma || ''} ${v.url || ''}`)
                        .join(' ');
                    const alvoBusca = `${r.modulo} ${r.encontro} ${r.blocoNome} ${r.statusTexto} ${r.plataformas} ${r.observacao || ''} ${videosBusca}`.toLowerCase();
                    if (!alvoBusca.includes(termo)) return false;
                }
                return true;
            });
        }

        function renderizarFiltrosETabela() {
            atualizarSelectFiltroModuloTabela();
            const base = obterBasePorModuloAtivo();
            const qtdTotal = base.length;
            const qtdAguardando = base.filter(r => r.status === 'AGUARDANDO').length;
            const qtdSemPandaTotal = base.filter(ehItemSemVersaoPanda).length;
            const qtdComPanda = base.filter(r => obterQtdPanda(r) > 0).length;
            const qtd100Panda = base.filter(r => r.status === 'COM_PANDA' && !ehItemSemVersaoPanda(r)).length;
            const qtdSemVideos = base.filter(r => r.status === 'SEM_VIDEOS' && !ehItemSemVersaoPanda(r)).length;
            const totalVideosPandaNoModulo = base.reduce((acc, r) => acc + obterQtdPanda(r), 0);
            const totalVideosForaNoModulo = base.reduce((acc, r) => acc + obterQtdForaPanda(r), 0);

            grupoFiltrosStatus.replaceChildren();
            const opcoesFiltro = [
                { id: 'TODOS', txt: `📋 Todos (${qtdTotal})`, corAtiva: '#001ae6' },
                { id: 'SEM_PANDA', txt: `⚠️ Não 100% Panda (${qtdSemPandaTotal} enc. / ${totalVideosForaNoModulo} víd. fora)`, corAtiva: '#e65100' },
                { id: 'COM_ALGUM_PANDA', txt: `🐼 Com Vídeo Panda (${qtdComPanda} enc. / ${totalVideosPandaNoModulo} víd. Panda)`, corAtiva: '#1d4ed8' },
                { id: 'COM_PANDA', txt: `✅ 100% Modelo Panda (${qtd100Panda} enc.)`, corAtiva: '#16a34a' },
                { id: 'AGUARDANDO', txt: `⏳ Aguardando (${qtdAguardando})`, corAtiva: '#0284c7' },
                { id: 'SEM_VIDEOS', txt: `⚪ Sem Vídeos (${qtdSemVideos})`, corAtiva: '#64748b' }
            ];

            opcoesFiltro.forEach(op => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = op.txt;
                const ativo = filtroStatusAtivo === op.id;
                btn.style.cssText = `
                    border: 1px solid ${ativo ? op.corAtiva : '#cbd5e1'};
                    background: ${ativo ? op.corAtiva : '#ffffff'};
                    color: ${ativo ? '#ffffff' : '#334155'};
                    border-radius: 999px; padding: 5px 11px; font-size: 11.5px; font-weight: 700; cursor: pointer;
                `;
                btn.addEventListener('click', () => {
                    filtroStatusAtivo = op.id;
                    renderizarFiltrosETabela();
                });
                grupoFiltrosStatus.appendChild(btn);
            });

            const scrollTopAnterior = wrapperTabela.scrollTop;
            tbody.replaceChildren();
            const filtrados = obterRegistrosFiltrados();
            atualizarRotuloAtualizacaoPanda();

            if (filtrados.length === 0) {
                const trVazio = document.createElement('tr');
                const tdVazio = document.createElement('td');
                tdVazio.colSpan = 6;
                tdVazio.style.cssText = 'padding:22px; text-align:center; color:#64748b; font-size:12.5px;';
                tdVazio.textContent = qtdTotal === 0
                    ? 'Escolha o Módulo acima e clique em "📂 Carregar Encontros Deste Módulo" para listar os encontros e auditar encontro por encontro.'
                    : (filtroStatusAtivo === 'SEM_PANDA'
                        ? '🎉 Todos os encontros auditados estão 100% no modelo Panda!'
                        : 'Nenhum encontro corresponde ao filtro selecionado.');
                trVazio.appendChild(tdVazio);
                tbody.appendChild(trVazio);
                wrapperTabela.scrollTop = scrollTopAnterior;
                return;
            }

            filtrados.forEach((reg, idxLinha) => {
                const tr = document.createElement('tr');
                const pendente = ehItemSemVersaoPanda(reg);
                const emAuditoria = Boolean(chaveEncontroEmAuditoria) && reg.chave === chaveEncontroEmAuditoria;
                tr.dataset.chave = reg.chave;
                if (emAuditoria) tr.classList.add('dema-linha-auditando');
                tr.style.cssText = `border-bottom:1px solid #e2e8f0; background:${pendente ? '#fffbeb' : (reg.status === 'COM_PANDA' ? '#f0fdf4' : '#ffffff')};`;

                const tdNum = document.createElement('td');
                tdNum.style.cssText = 'padding:8px 8px; font-weight:700; color:#64748b; width:32px; text-align:center;';
                tdNum.textContent = String(idxLinha + 1);
                tr.appendChild(tdNum);

                const tdMod = document.createElement('td');
                tdMod.style.cssText = 'padding:8px 10px; font-weight:700; color:#1e293b; max-width:170px;';
                tdMod.textContent = reg.modulo;
                tr.appendChild(tdMod);

                const tdEnc = document.createElement('td');
                tdEnc.style.cssText = 'padding:8px 10px; max-width:250px;';
                const linkEnc = document.createElement('a');
                linkEnc.href = reg.urlEncontro;
                linkEnc.target = '_blank';
                linkEnc.rel = 'noopener noreferrer';
                linkEnc.style.cssText = 'color:#001ae6; font-weight:700; text-decoration:none;';
                linkEnc.textContent = `${reg.encontro} ↗`;
                tdEnc.appendChild(linkEnc);
                tr.appendChild(tdEnc);

                const tdStatus = document.createElement('td');
                tdStatus.style.cssText = 'padding:8px 10px; white-space:nowrap;';
                const pill = document.createElement('span');
                let bgPill = '#e2e8f0', corPill = '#334155';
                if (reg.status === 'AGUARDANDO') {
                    bgPill = '#e0f2fe'; corPill = '#0369a1';
                    pill.textContent = '⏳ Aguardando Auditoria';
                } else if (reg.validadoManual === 'PROBLEMA') {
                    bgPill = '#fee2e2'; corPill = '#991b1b';
                    pill.textContent = '🚨 Marcado c/ Pendência';
                } else if (pendente) {
                    bgPill = '#ffedd5'; corPill = '#c2410c';
                    pill.textContent = reg.statusTexto;
                } else if (reg.status === 'COM_PANDA') {
                    bgPill = '#dcfce7'; corPill = '#166534';
                    pill.textContent = reg.statusTexto;
                } else {
                    pill.textContent = reg.statusTexto;
                }
                if (emAuditoria) {
                    pill.textContent = '⏳ Auditando agora...';
                    bgPill = '#bfdbfe';
                    corPill = '#1d4ed8';
                }
                pill.className = 'dema-pill-status';
                pill.style.cssText = `display:inline-block; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700; background:${bgPill}; color:${corPill};`;
                tdStatus.appendChild(pill);
                tr.appendChild(tdStatus);

                const tdAcoes = document.createElement('td');
                tdAcoes.style.cssText = 'padding:8px 10px;';
                const divAcoes = document.createElement('div');
                divAcoes.className = 'dema-celula-videos';
                divAcoes.style.cssText = 'display:flex; flex-direction:column; gap:5px; align-items:flex-start;';

                const linhaBotoesTopoCel = document.createElement('div');
                linhaBotoesTopoCel.style.cssText = 'display:flex; gap:5px; align-items:center; flex-wrap:wrap;';

                const btnAuditarLinha = document.createElement('button');
                btnAuditarLinha.type = 'button';
                btnAuditarLinha.textContent = reg.status === 'AGUARDANDO' ? '🔍 Auditar Encontro' : '🔄 Reauditar';
                btnAuditarLinha.style.cssText = `background:${reg.status === 'AGUARDANDO' ? '#0284c7' : '#f1f5f9'}; color:${reg.status === 'AGUARDANDO' ? '#fff' : '#334155'}; border:1px solid ${reg.status === 'AGUARDANDO' ? '#0284c7' : '#cbd5e1'}; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer;`;
                btnAuditarLinha.addEventListener('click', () => {
                    if (auditoriaRodando) return;
                    auditarUmEncontroEspecifico({
                        url: reg.urlEncontro,
                        titulo: reg.encontro,
                        modulo: reg.modulo
                    }, btnAuditarLinha);
                });
                linhaBotoesTopoCel.appendChild(btnAuditarLinha);

                if (reg.status !== 'AGUARDANDO') {
                    const btnOk = document.createElement('button');
                    btnOk.type = 'button';
                    btnOk.textContent = '✓';
                    btnOk.title = 'Marcar como Resolvido / Sem Pendência';
                    btnOk.style.cssText = `background:${reg.validadoManual === 'OK' ? '#16a34a' : '#e2e8f0'}; color:${reg.validadoManual === 'OK' ? '#fff' : '#334155'}; border:none; border-radius:5px; padding:4px 7px; font-size:11px; font-weight:700; cursor:pointer;`;
                    btnOk.addEventListener('click', () => {
                        reg.validadoManual = reg.validadoManual === 'OK' ? null : 'OK';
                        salvarHistoricoAuditoriaPanda(registrosAuditoria);
                        renderizarFiltrosETabela();
                    });

                    const btnFlag = document.createElement('button');
                    btnFlag.type = 'button';
                    btnFlag.textContent = '⚠️';
                    btnFlag.title = 'Marcar manualmente como Pendente / Fora do Panda';
                    btnFlag.style.cssText = `background:${reg.validadoManual === 'PROBLEMA' ? '#dc2626' : '#e2e8f0'}; color:${reg.validadoManual === 'PROBLEMA' ? '#fff' : '#334155'}; border:none; border-radius:5px; padding:4px 7px; font-size:11px; font-weight:700; cursor:pointer;`;
                    btnFlag.addEventListener('click', () => {
                        reg.validadoManual = reg.validadoManual === 'PROBLEMA' ? null : 'PROBLEMA';
                        salvarHistoricoAuditoriaPanda(registrosAuditoria);
                        renderizarFiltrosETabela();
                    });

                    linhaBotoesTopoCel.appendChild(btnOk);
                    linhaBotoesTopoCel.appendChild(btnFlag);
                }

                divAcoes.appendChild(linhaBotoesTopoCel);

                const listaVids = Array.isArray(reg.videos) ? reg.videos : [];
                const vidsSemPanda = listaVids.filter(v => v && !v.ehPanda);
                const vidsJaPanda = listaVids.filter(v => v && v.ehPanda);

                // Resumo visual: quantos estão no Panda e quantos estão fora
                if (vidsJaPanda.length > 0 || vidsSemPanda.length > 0) {
                    const resumoVideos = document.createElement('div');
                    resumoVideos.style.cssText = 'display:flex; gap:5px; flex-wrap:wrap; font-size:10.5px; font-weight:800;';
                    const badgePanda = document.createElement('span');
                    badgePanda.textContent = `🐼 ${vidsJaPanda.length} no Panda`;
                    badgePanda.style.cssText = 'background:#dbeafe; color:#1e40af; border-radius:999px; padding:2px 8px;';
                    const badgeFora = document.createElement('span');
                    badgeFora.textContent = `⚠️ ${vidsSemPanda.length} fora`;
                    badgeFora.style.cssText = `background:${vidsSemPanda.length ? '#ffedd5' : '#dcfce7'}; color:${vidsSemPanda.length ? '#c2410c' : '#166534'}; border-radius:999px; padding:2px 8px;`;
                    resumoVideos.appendChild(badgePanda);
                    resumoVideos.appendChild(badgeFora);
                    divAcoes.appendChild(resumoVideos);
                }

                // Vídeos que JÁ estão no modelo Panda — sempre visíveis
                if (vidsJaPanda.length > 0) {
                    const grupoPanda = document.createElement('div');
                    grupoPanda.style.cssText = 'display:flex; flex-direction:column; gap:4px; width:100%;';
                    const tituloPanda = document.createElement('div');
                    tituloPanda.textContent = `🐼 No modelo Panda (${vidsJaPanda.length})`;
                    tituloPanda.style.cssText = 'font-size:10.5px; font-weight:800; color:#1e40af; border-bottom:1px solid #bfdbfe; padding-bottom:2px;';
                    grupoPanda.appendChild(tituloPanda);

                    vidsJaPanda.forEach((vObj, idxP) => {
                        const btnPlayP = document.createElement('button');
                        btnPlayP.type = 'button';
                        const nomeBlocoCurto = (vObj.bloco || 'Bloco').slice(0, 32);
                        btnPlayP.textContent = `🐼 Panda ${idxP + 1}: [${nomeBlocoCurto}] — ${vObj.plataforma || 'Panda Video'}`;
                        btnPlayP.title = `Bloco: ${vObj.bloco || 'Geral'}\nPlataforma: ${vObj.plataforma || 'Panda Video'}\nURL: ${vObj.url}`;
                        btnPlayP.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer; text-align:left;';
                        btnPlayP.addEventListener('click', () => abrirPreviewVideoNoModal(reg, vObj, idxP));
                        grupoPanda.appendChild(btnPlayP);
                    });
                    divAcoes.appendChild(grupoPanda);
                }

                // Vídeos que NÃO estão no modelo Panda — continuam visíveis
                if (vidsSemPanda.length > 0) {
                    const grupoFora = document.createElement('div');
                    grupoFora.style.cssText = 'display:flex; flex-direction:column; gap:4px; width:100%; margin-top:3px;';
                    const tituloFora = document.createElement('div');
                    tituloFora.textContent = `⚠️ Fora do modelo Panda (${vidsSemPanda.length})`;
                    tituloFora.style.cssText = 'font-size:10.5px; font-weight:800; color:#c2410c; border-bottom:1px solid #fed7aa; padding-bottom:2px;';
                    grupoFora.appendChild(tituloFora);

                    vidsSemPanda.forEach((vObj, idxSem) => {
                        const btnPlayV = document.createElement('button');
                        btnPlayV.type = 'button';
                        const nomeBlocoCurto = (vObj.bloco || 'Bloco').slice(0, 32);
                        btnPlayV.textContent = `▶️ Fora ${idxSem + 1}: [${nomeBlocoCurto}] — ⚠️ ${vObj.plataforma}`;
                        btnPlayV.title = `Bloco: ${vObj.bloco || 'Geral'}\nPlataforma: ${vObj.plataforma}\nURL: ${vObj.url}`;
                        btnPlayV.style.cssText = 'background:#d97706; color:#fff; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer; text-align:left;';
                        btnPlayV.addEventListener('click', () => abrirPreviewVideoNoModal(reg, vObj, idxSem));
                        grupoFora.appendChild(btnPlayV);

                        const mapaP = obterMapeamentoPandaDoVideo(vObj);
                        if (mapaP) {
                            const btnAtualizarPanda = document.createElement('button');
                            btnAtualizarPanda.type = 'button';
                            btnAtualizarPanda.textContent = '🐼 Atualizar para versão Panda';
                            btnAtualizarPanda.title = `Substituir no Moodle por: ${mapaP.titulo || mapaP.pandaId}`;
                            btnAtualizarPanda.style.cssText = 'background:#0f766e; color:#fff; border:none; border-radius:5px; padding:4px 8px; font-size:10.5px; font-weight:800; cursor:pointer; text-align:left;';
                            btnAtualizarPanda.addEventListener('click', () => {
                                executarAtualizacaoPandaDoVideo(reg, vObj, mapaP, btnAtualizarPanda);
                            });
                            grupoFora.appendChild(btnAtualizarPanda);
                        } else {
                            const semPanda = document.createElement('span');
                            semPanda.textContent = '🐼 sem versão Panda mapeada';
                            semPanda.title = 'Importe um mapa Vimeo → Panda para habilitar a troca automática deste vídeo.';
                            semPanda.style.cssText = 'font-size:10px; color:#94a3b8; font-weight:700; padding:2px 0;';
                            grupoFora.appendChild(semPanda);
                        }
                    });
                    divAcoes.appendChild(grupoFora);
                }

                if (vidsJaPanda.length === 0 && vidsSemPanda.length === 0) {
                    const semVideos = document.createElement('span');
                    semVideos.textContent = '⚪ Sem vídeos detectados';
                    semVideos.style.cssText = 'font-size:11px; color:#64748b; font-weight:700;';
                    divAcoes.appendChild(semVideos);
                } else if (vidsJaPanda.length === 0) {
                    const nenhumPanda = document.createElement('span');
                    nenhumPanda.textContent = '— Nenhum vídeo no Panda';
                    nenhumPanda.style.cssText = 'font-size:10.5px; color:#9a3412; font-weight:700;';
                    divAcoes.appendChild(nenhumPanda);
                } else if (vidsSemPanda.length === 0) {
                    const tudoPanda = document.createElement('span');
                    tudoPanda.textContent = '✅ Nenhum vídeo fora do Panda';
                    tudoPanda.style.cssText = 'font-size:10.5px; color:#166534; font-weight:700;';
                    divAcoes.appendChild(tudoPanda);
                }

                tdAcoes.appendChild(divAcoes);
                tr.appendChild(tdAcoes);

                const tdObs = document.createElement('td');
                tdObs.style.cssText = 'padding:8px 10px; min-width:165px;';
                const inpObs = document.createElement('input');
                inpObs.type = 'text';
                inpObs.value = reg.observacao || '';
                inpObs.placeholder = 'Anotar pendência...';
                inpObs.style.cssText = 'width:100%; padding:4px 6px; border:1px solid #cbd5e1; border-radius:5px; font-size:11.5px; box-sizing:border-box;';
                inpObs.addEventListener('change', () => {
                    reg.observacao = inpObs.value.trim();
                    salvarHistoricoAuditoriaPanda(registrosAuditoria);
                });
                tdObs.appendChild(inpObs);
                tr.appendChild(tdObs);

                tbody.appendChild(tr);
            });
            wrapperTabela.scrollTop = scrollTopAnterior;
        }

        function inserirOuAtualizarRegistro(novoReg, pularRender = false) {
            if (!novoReg) return;
            const idx = registrosAuditoria.findIndex(r => r.chave === novoReg.chave);
            if (idx !== -1) {
                if (novoReg.status === 'AGUARDANDO' && registrosAuditoria[idx].status !== 'AGUARDANDO') {
                    return;
                }
                novoReg.validadoManual = registrosAuditoria[idx].validadoManual;
                novoReg.observacao = registrosAuditoria[idx].observacao || novoReg.observacao;
                registrosAuditoria[idx] = novoReg;
            } else {
                registrosAuditoria.push(novoReg);
            }
            if (!pularRender) {
                salvarHistoricoAuditoriaPanda(registrosAuditoria);
                renderizarFiltrosETabela();
            }
        }

        async function carregarEncontrosDoModuloSelecionado() {
            const urlAlvo = selectModuloAlvo.value;
            if (!urlAlvo) return;
            btnCarregarEncontrosModulo.disabled = true;
            btnCarregarEncontrosModulo.textContent = '⏳ Carregando Encontros...';
            pararTimerProgresso();
            progressoAud = { total: 0, concluidos: 0, falhas: 0, inicio: 0, ativo: false, etapa: '' };
            exibirProgressoAuditoria({
                mensagem: '⏳ Buscando lista de Encontros do Módulo selecionado...',
                pct: 35,
                detalhe: 'Conectando ao Moodle e lendo a lista de cursos...',
                ativo: true
            });

            try {
                const ehMesmaUrl = normalizarUrlMoodle(urlAlvo, window.location.href) === normalizarUrlMoodle(window.location.href, window.location.href);
                const { nomeModulo, encontros, subModulos } = await buscarTodosEncontrosDoModulo(urlAlvo, ehMesmaUrl ? document : null);

                if (encontros.length === 0 && subModulos.length > 0) {
                    subModulos.forEach(sm => {
                        const jaExiste = Array.from(selectModuloAlvo.options).some(o => normalizarUrlMoodle(o.value, window.location.href) === normalizarUrlMoodle(sm.url, window.location.href));
                        if (!jaExiste) {
                            const op = document.createElement('option');
                            op.value = sm.url;
                            op.textContent = `📦 ${nomeModulo} › ${sm.titulo}`;
                            selectModuloAlvo.appendChild(op);
                        }
                    });
                    if (subModulos[0]) selectModuloAlvo.value = subModulos[0].url;
                    exibirProgressoAuditoria({
                        mensagem: `ℹ️ "${nomeModulo}" possui ${subModulos.length} módulos internos carregados no seletor acima.`,
                        pct: 100,
                        detalhe: 'Escolha um módulo interno e clique em "Carregar Encontros Deste Módulo".',
                        ativo: false
                    });
                    return;
                }

                if (encontros.length === 0) {
                    if (/\/course\/view\.php\?[^#]*\bid=\d+/i.test(urlAlvo)) {
                        await auditarUmEncontroEspecifico({
                            url: urlAlvo,
                            titulo: obterTituloDocumentoMoodle(ehMesmaUrl ? document : null) || nomeModulo,
                            modulo: modSugeridoAtual || 'Módulo Atual',
                            docLocal: ehMesmaUrl ? document : null
                        });
                        return;
                    }
                    exibirProgressoAuditoria({
                        mensagem: `ℹ️ Nenhum encontro listado diretamente em "${nomeModulo}".`,
                        pct: 100,
                        detalhe: 'Escolha outra opção no seletor acima (ex.: uma subcategoria de Módulo).',
                        ativo: false
                    });
                    return;
                }

                nomeModuloAtualCarregado = nomeModulo;
                encontros.forEach(enc => {
                    inserirOuAtualizarRegistro(montarRegistroResultadoAuditoria({
                        modulo: nomeModulo,
                        encontro: enc.titulo,
                        blocoNome: 'Todos os Blocos',
                        urlEncontro: enc.url,
                        urlAtividade: enc.url,
                        videos: [],
                        statusInicial: 'AGUARDANDO'
                    }), true);
                });

                salvarHistoricoAuditoriaPanda(registrosAuditoria);
                filtroModuloAtivo = nomeModulo;
                renderizarFiltrosETabela();
                exibirProgressoAuditoria({
                    mensagem: `✅ Módulo "${nomeModulo}" carregado com ${encontros.length} encontros!`,
                    pct: 100,
                    detalhe: 'Clique em "🚀 Auditar Todos" ou audite encontro por encontro.',
                    ativo: false
                });
            } catch (err) {
                exibirProgressoAuditoria({
                    mensagem: `❌ Erro ao carregar encontros do módulo: ${err.message || err}`,
                    pct: 100,
                    detalhe: '',
                    ativo: false,
                    estado: 'erro'
                });
            } finally {
                btnCarregarEncontrosModulo.disabled = false;
                btnCarregarEncontrosModulo.textContent = '📂 Carregar Encontros Deste Módulo';
            }
        }

        async function auditarUmEncontroEspecifico({ url, titulo, modulo, docLocal = null }, botaoLinha = null) {
            if (botaoLinha) {
                botaoLinha.disabled = true;
                botaoLinha.textContent = '⏳ Auditando...';
            }

            const chaveEstimada = url ? `enc::${normalizarUrlMoodle(url, window.location.href)}` : null;
            pararTimerProgresso();
            progressoAud = {
                total: 1,
                concluidos: 0,
                falhas: 0,
                inicio: Date.now(),
                ativo: true,
                etapa: 'Carregando a página do encontro...'
            };
            timerProgressoAud = setInterval(atualizarDetalheProgresso, 1000);
            exibirProgressoAuditoria({
                mensagem: `⏳ Auditando Encontro: "${titulo}" (procurando vídeos fora do modelo Panda)...`,
                pct: 20,
                ativo: true
            });
            marcarLinhaEmAuditoria(chaveEstimada);

            try {
                const resultado = await auditarEncontroUnico({
                    urlEncontro: url,
                    tituloEncontro: titulo,
                    nomeModulo: modulo || nomeModuloAtualCarregado,
                    docJaCarregado: docLocal,
                    onProgresso: (etapa) => {
                        progressoAud.etapa = etapa;
                        atualizarDetalheProgresso();
                    }
                });
                progressoAud.concluidos = 1;
                chaveEncontroEmAuditoria = null;
                inserirOuAtualizarRegistro(resultado);
                finalizarProgressoAuditoria(
                    `✅ Encontro "${resultado.encontro}" auditado: ${resultado.statusTexto}`,
                    100,
                    'ok'
                );
                return resultado;
            } catch (err) {
                progressoAud.falhas = 1;
                chaveEncontroEmAuditoria = null;
                marcarLinhaEmAuditoria(null);
                finalizarProgressoAuditoria(
                    `❌ Falha ao auditar "${titulo}": ${err.message || err}`,
                    100,
                    'erro'
                );
                return null;
            } finally {
                if (botaoLinha) {
                    botaoLinha.disabled = false;
                    botaoLinha.textContent = '🔄 Reauditar';
                }
            }
        }

        acionarAuditoriaEncontroExterno = (infoEnc) => {
            auditarUmEncontroEspecifico(infoEnc);
        };

        btnCarregarEncontrosModulo.addEventListener('click', carregarEncontrosDoModuloSelecionado);

        btnAuditarModuloInteiro.addEventListener('click', async () => {
            if (auditoriaRodando) return;
            let base = obterBasePorModuloAtivo();
            if (base.length === 0) {
                await carregarEncontrosDoModuloSelecionado();
                base = obterBasePorModuloAtivo();
            }
            if (base.length === 0) return;

            auditoriaRodando = true;
            ctrlAbortAuditoria = new AbortController();
            const sinal = ctrlAbortAuditoria.signal;

            btnAuditarModuloInteiro.disabled = true;
            btnPararAuditoria.style.display = 'inline-block';

            const alvosModulo = base.filter(r => r.status === 'AGUARDANDO').length > 0
                ? base.filter(r => r.status === 'AGUARDANDO')
                : base;

            iniciarProgressoAuditoria(alvosModulo.length);

            try {
                for (let i = 0; i < alvosModulo.length; i++) {
                    if (sinal.aborted) break;
                    const item = alvosModulo[i];
                    const pctBase = Math.round(((i + 0.2) / alvosModulo.length) * 100);
                    progressoAud.etapa = 'Carregando a página do encontro...';
                    exibirProgressoAuditoria({
                        mensagem: `⏳ [Encontro ${i + 1} de ${alvosModulo.length}] ${item.modulo} ➔ ${item.encontro}`,
                        pct: pctBase,
                        ativo: true
                    });
                    marcarLinhaEmAuditoria(item.chave);

                    try {
                        const res = await auditarEncontroUnico({
                            urlEncontro: item.urlEncontro,
                            tituloEncontro: item.encontro,
                            nomeModulo: item.modulo,
                            sinalAbort: sinal,
                            onProgresso: (etapa) => {
                                progressoAud.etapa = etapa;
                                atualizarDetalheProgresso();
                            }
                        });
                        progressoAud.concluidos += 1;
                        chaveEncontroEmAuditoria = null;
                        inserirOuAtualizarRegistro(res);
                    } catch (e) {
                        if (sinal.aborted) break;
                        progressoAud.falhas += 1;
                        chaveEncontroEmAuditoria = null;
                        marcarLinhaEmAuditoria(null);
                        progressoAud.etapa = `Falha: ${e.message || e}`;
                    }

                    exibirProgressoAuditoria({
                        mensagem: `⏳ [Encontro ${i + 1} de ${alvosModulo.length}] ${item.modulo} ➔ ${item.encontro}`,
                        pct: Math.round(((i + 1) / alvosModulo.length) * 100),
                        ativo: true
                    });
                }

                const baseAtualizada = obterBasePorModuloAtivo();
                const qtdSemPanda = baseAtualizada.filter(ehItemSemVersaoPanda).length;
                const qtd100Panda = baseAtualizada.filter(r => r.status === 'COM_PANDA' && !ehItemSemVersaoPanda(r)).length;
                const feitos = progressoAud.concluidos + progressoAud.falhas;
                const pctFinal = alvosModulo.length > 0
                    ? Math.round((feitos / alvosModulo.length) * 100)
                    : 100;
                if (sinal.aborted) {
                    finalizarProgressoAuditoria(
                        '⏸️ Auditoria pausada! Clique em "🚀 Auditar Todos os Encontros Deste Módulo" para continuar de onde parou.',
                        pctFinal,
                        'pausa'
                    );
                } else {
                    finalizarProgressoAuditoria(
                        `✅ Módulo concluído! ${baseAtualizada.length} encontros auditados (${qtd100Panda} estão 100% Panda | ${qtdSemPanda} NÃO estão 100% Panda).`,
                        100,
                        'ok'
                    );
                }
            } finally {
                chaveEncontroEmAuditoria = null;
                marcarLinhaEmAuditoria(null);
                auditoriaRodando = false;
                btnAuditarModuloInteiro.disabled = false;
                btnPararAuditoria.style.display = 'none';
            }
        });

        btnPararAuditoria.addEventListener('click', () => {
            if (ctrlAbortAuditoria) ctrlAbortAuditoria.abort();
        });

        inputBuscaTabela.addEventListener('input', () => {
            termoBuscaTabela = inputBuscaTabela.value || '';
            renderizarFiltrosETabela();
        });

        btnCopiarCompleta.addEventListener('click', async () => {
            const lista = obterBasePorModuloAtivo();
            if (lista.length === 0) {
                mostrarFeedbackRapido('ℹ️ Audite ao menos 1 encontro antes de copiar a lista completa.', '#0369a1');
                return;
            }

            const linhasTxt = [
                `📋 AUDITORIA COMPLETA — PANDA + FORA DO PANDA (${lista.length} encontros)`,
                `Gerado em: ${new Date().toLocaleString('pt-BR')}`,
                '------------------------------------------------------------'
            ];

            lista.forEach(item => {
                const vidsPanda = (Array.isArray(item.videos) ? item.videos : []).filter(v => v && v.ehPanda);
                const vidsFora = (Array.isArray(item.videos) ? item.videos : []).filter(v => v && !v.ehPanda);
                linhasTxt.push(`\n📦 ${item.modulo} › ${item.encontro}`);
                linhasTxt.push(`   Status: ${item.statusTexto}`);
                linhasTxt.push(`   🐼 No modelo Panda (${vidsPanda.length}):`);
                if (vidsPanda.length === 0) {
                    linhasTxt.push('      - nenhum');
                } else {
                    vidsPanda.forEach(v => linhasTxt.push(`      - [${v.bloco || 'Bloco'}] ${v.plataforma || 'Panda Video'}: ${v.url}`));
                }
                linhasTxt.push(`   ⚠️ Fora do modelo Panda (${vidsFora.length}):`);
                if (vidsFora.length === 0) {
                    linhasTxt.push('      - nenhum');
                } else {
                    vidsFora.forEach(v => linhasTxt.push(`      - [${v.bloco || 'Bloco'}] ${v.plataforma}: ${v.url}`));
                }
            });

            try {
                await navigator.clipboard.writeText(linhasTxt.join('\n'));
                mostrarFeedbackRapido(`✅ Lista completa com ${lista.length} encontros copiada!`);
            } catch (e) {
                mostrarFeedbackRapido('❌ Não foi possível copiar automaticamente.', '#dc2626');
            }
        });

        btnCopiarSemPanda.addEventListener('click', async () => {
            const pendentes = obterBasePorModuloAtivo().filter(ehItemSemVersaoPanda);
            if (pendentes.length === 0) {
                mostrarFeedbackRapido('ℹ️ Nenhum encontro fora do 100% modelo Panda encontrado!', '#0369a1');
                return;
            }

            const porModulo = new Map();
            pendentes.forEach(r => {
                if (!porModulo.has(r.modulo)) porModulo.set(r.modulo, []);
                porModulo.get(r.modulo).push(r);
            });

            const linhasTxt = [
                `📋 RELATÓRIO DE AUDITORIA — ENCONTROS QUE NÃO ESTÃO 100% NO MODELO PANDA (${pendentes.length} encontros)`,
                `Gerado em: ${new Date().toLocaleString('pt-BR')}`,
                '------------------------------------------------------------'
            ];

            for (const [mod, itens] of porModulo.entries()) {
                linhasTxt.push(`\n📦 ${mod} (${itens.length} encontro${itens.length > 1 ? 's' : ''} não 100% Panda):`);
                itens.forEach(item => {
                    const obsTxt = item.observacao ? ` | Obs: ${item.observacao}` : '';
                    linhasTxt.push(`  • ${item.encontro} — [${item.statusTexto}]${obsTxt} (${item.urlEncontro})`);
                    const vidsSem = (item.videos || []).filter(v => v && !v.ehPanda);
                    vidsSem.forEach((v, idxV) => {
                        linhasTxt.push(`      - Fora do Panda ${idxV + 1} [${v.bloco || 'Bloco'}]: ${v.plataforma} (${v.url})`);
                    });
                });
            }

            try {
                await navigator.clipboard.writeText(linhasTxt.join('\n'));
                mostrarFeedbackRapido(`✅ Lista com ${pendentes.length} encontros não 100% Panda copiada!`);
            } catch (e) {
                mostrarFeedbackRapido('❌ Não foi possível copiar automaticamente.', '#dc2626');
            }
        });

        btnBaixarCsv.addEventListener('click', () => {
            const listaExport = obterBasePorModuloAtivo();
            if (listaExport.length === 0) {
                mostrarFeedbackRapido('⚠️ Audite ao menos 1 encontro antes de baixar a planilha.', '#d97706');
                return;
            }
            const escCsv = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
            const cabecalho = [
                'Modulo',
                'Tema do Encontro',
                '100% no Modelo Panda?',
                'Status da Auditoria',
                'Blocos com Video no Panda',
                'Qtd no Modelo Panda',
                'Detalhes dos Videos no Panda (Bloco e Plataforma)',
                'URLs dos Videos no Panda',
                'Blocos com Video Fora do Panda',
                'Qtd Fora do Modelo Panda',
                'Detalhes dos Videos Fora do Panda (Bloco e Plataforma)',
                'URLs dos Videos Fora do Panda',
                'Validacao Manual',
                'Observacao / Anotacao',
                'URL do Encontro no Moodle',
                'Data da Auditoria'
            ].join(';');

            const linhasCsv = listaExport.map(r => {
                const vidsPanda = (r.videos || []).filter(v => v && v.ehPanda);
                const vidsSem = (r.videos || []).filter(v => v && !v.ehPanda);
                const qtdPanda = obterQtdPanda(r);
                const blocosPanda = Array.from(new Set(vidsPanda.map(v => v.bloco).filter(Boolean))).join(' | ');
                const blocosFora = Array.from(new Set(vidsSem.map(v => v.bloco).filter(Boolean))).join(' | ');
                return [
                    escCsv(r.modulo),
                    escCsv(r.encontro),
                    escCsv(r.status === 'AGUARDANDO' ? 'AGUARDANDO' : (!ehItemSemVersaoPanda(r) ? 'SIM (100% PANDA)' : 'NAO')),
                    escCsv(r.statusTexto),
                    escCsv(blocosPanda),
                    escCsv(qtdPanda),
                    escCsv(vidsPanda.map(v => `[${v.bloco || 'Bloco'}] ${v.plataforma || 'Panda Video'}`).join(' | ')),
                    escCsv(vidsPanda.map(v => `[${v.bloco || 'Bloco'}] ${v.url}`).join(' | ')),
                    escCsv(blocosFora),
                    escCsv(vidsSem.length),
                    escCsv(vidsSem.map(v => `[${v.bloco || 'Bloco'}] ${v.plataforma}`).join(' | ')),
                    escCsv(vidsSem.map(v => `[${v.bloco || 'Bloco'}] ${v.url}`).join(' | ')),
                    escCsv(r.validadoManual || ''),
                    escCsv(r.observacao || ''),
                    escCsv(r.urlEncontro || ''),
                    escCsv(r.auditadoEm || '')
                ].join(';');
            });

            const conteudoCsv = '\uFEFF' + [cabecalho, ...linhasCsv].join('\r\n');
            const blob = new Blob([conteudoCsv], { type: 'text/csv;charset=utf-8' });
            const urlBlob = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = urlBlob;
            const hjStr = formatarDataLocalYYYYMMDD();
            a.download = `auditoria-modelo-panda-${hjStr}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(urlBlob), 1000);
            mostrarFeedbackRapido(`✅ Planilha .CSV baixada com ${listaExport.length} encontro(s)!`);
        });

        btnLimparHistorico.addEventListener('click', () => {
            if (registrosAuditoria.length === 0) return;
            if (confirm('Deseja limpar todos os registros da tabela de auditoria atual?')) {
                registrosAuditoria = [];
                salvarHistoricoAuditoriaPanda([]);
                renderizarFiltrosETabela();
            }
        });

        renderizarFiltrosETabela();
        document.body.appendChild(overlay);

        if (encontroUnicoInicial) {
            auditarUmEncontroEspecifico(encontroUnicoInicial);
        } else if (encontrosNaPaginaAtual.length > 0) {
            carregarEncontrosDoModuloSelecionado();
        }
    }

    function injetarBotoesAuditoriaNosEncontrosDaPagina() {
        const { nomeModuloSugerido } = extrairCategoriasContextoDeDoc(document, window.location.href);
        const nomeMod = nomeModuloSugerido || obterNomeModuloDeDocCategoria(document) || obterTituloDocumentoMoodle(document) || 'Módulo Atual';
        const containers = document.querySelectorAll('.coursebox .coursename, .dashboard-card .course-info-container');
        containers.forEach(box => {
            if (box.querySelector('.dema-btn-auditar-encontro')) return;
            const link = box.querySelector('a.coursename[href*="/course/view.php?id="], a[href*="/course/view.php?id="]');
            if (!link) return;
            const urlEnc = normalizarUrlMoodle(link.getAttribute('href'), window.location.href);
            const titEnc = limparTextoMoodle(link);
            if (!urlEnc || !titEnc) return;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'dema-btn-auditar-encontro';
            btn.textContent = '🐼 Auditar Vídeos';
            btn.title = `Auditar todos os blocos em busca de vídeos fora do modelo Panda em "${titEnc}"`;
            btn.style.cssText = `
                margin-left: 8px; background: #eff6ff; color: #001ae6;
                border: 1px solid #93c5fd; border-radius: 999px;
                padding: 2px 9px; font-size: 11px; font-weight: 700;
                cursor: pointer; vertical-align: middle;
            `;
            btn.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                abrirModalAuditorPanda({
                    url: urlEnc,
                    titulo: titEnc,
                    modulo: nomeMod
                });
            });
            box.appendChild(btn);
        });

        if (!observerCardsAtivo && typeof MutationObserver !== 'undefined') {
            const areaObsCards = document.querySelector('#region-main, [data-region="myoverview"]');
            if (areaObsCards) {
                observerCardsAtivo = true;
                const obsCards = new MutationObserver(() => {
                    if (timerReinjecaoCards) return;
                    timerReinjecaoCards = setTimeout(() => {
                        timerReinjecaoCards = null;
                        injetarBotoesAuditoriaNosEncontrosDaPagina();
                    }, 350);
                });
                obsCards.observe(areaObsCards, { childList: true, subtree: true });
            }
        }
    }

    let observerCardsAtivo = false;
    let timerReinjecaoCards = null;

    // =========================================================================
    // MOTOR & DASHBOARD — GRÁFICO DE ANÁLISE (ACESSOS AOS RECURSOS/ATIVIDADES)
    // Consolida todas as turmas do Tutor por Turno (Manhã / Tarde) e Atividade
    // Requer usuário autenticado na plataforma Moodle (demadigital.renapsi.org.br)
    // =========================================================================
    function usuarioEstaLogadoNoMoodle(docOpcional = document) {
        try {
            const urlAtual = String(window.location.href || '');
            if (/\/login(\/|$|\?)/i.test(window.location.pathname || '')) return false;
            const d = docOpcional || document;
            if (!d || !d.body) return false;
            if (d.body.classList.contains('notloggedin')) return false;
            if (d.querySelector('form#login, #loginbtn, .loginform, form[action*="/login/index.php"]')) return false;
            if (window.M && window.M.cfg && typeof window.M.cfg.sesskey === 'string' && window.M.cfg.sesskey.length > 0) {
                // Confirma que não é sessão de visitante/guest sem menu de usuário
                const temLinkLogin = Boolean(d.querySelector('.logininfo a[href*="/login/index.php"], .usermenu .login a[href*="/login/"]'));
                const temMenuLogado = Boolean(d.querySelector('.usermenu .userbutton, [data-region="usermenu"] .avatar, a[href*="logout.php"], #user-menu-toggle'));
                if (temLinkLogin && !temMenuLogado) return false;
                return true;
            }
            if (d.querySelector('a[href*="logout.php"], .usermenu .userbutton, #user-menu-toggle, [data-region="usermenu"] .avatar')) {
                return true;
            }
            return !(/\/login/i.test(urlAtual)) && Boolean(d.querySelector('#region-main'));
        } catch (e) {
            return false;
        }
    }

    function extrairCourseIdAtualMoodle() {
        try {
            if (window.M && window.M.cfg && Number(window.M.cfg.courseId) > 1) {
                return Number(window.M.cfg.courseId);
            }
        } catch (e) {}
        const linkGraf = document.querySelector('a[href*="blocks/analytics_graphs/graphresourcestartup.php"]');
        if (linkGraf) {
            const mG = (linkGraf.getAttribute('href') || '').match(/[?&]id=(\d+)/i);
            if (mG && parseInt(mG[1], 10) > 1) return parseInt(mG[1], 10);
        }
        const mUrl = String(window.location.href || '').match(/\/(?:course\/view|user\/index|blocks\/analytics_graphs\/[^/?]+|grade\/report\/[^/?]+\/index)\.php\?[^#]*\bid=(\d+)/i);
        if (mUrl && parseInt(mUrl[1], 10) > 1) return parseInt(mUrl[1], 10);
        const idDoc = extrairCourseIdDeUrlOuDoc(window.location.href, document);
        if (idDoc && idDoc > 1) return idDoc;
        const linkCursoBread = document.querySelector('.breadcrumb a[href*="/course/view.php?id="], #page-navbar a[href*="/course/view.php?id="]');
        if (linkCursoBread) {
            const mB = (linkCursoBread.getAttribute('href') || '').match(/[?&]id=(\d+)/i);
            if (mB && parseInt(mB[1], 10) > 1) return parseInt(mB[1], 10);
        }
        return null;
    }

    function inferirSlugModuloAnalytics(rotuloBruto) {
        const s = String(rotuloBruto || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
        if (!s) return '';
        if (s.includes('tarefa') || s === 'assign') return 'assign';
        if (s.includes('bigbluebutton')) return 'bigbluebuttonbn';
        if (s.includes('pesquisa de aval') || s === 'survey') return 'survey';
        if (s.includes('pesquisa') || s === 'feedback') return 'feedback';
        if (s.includes('forum')) return 'forum';
        if (s.includes('questionario') || s === 'quiz') return 'quiz';
        if (s.includes('scorm')) return 'scorm';
        if (s.includes('arquivo') || s === 'resource') return 'resource';
        if (s.includes('rotulo') || s.includes('area de texto') || s === 'label') return 'label';
        if (s.includes('pagina') || s === 'page') return 'page';
        if (s === 'url' || s.includes('link')) return 'url';
        if (s.includes('livro') || s === 'book') return 'book';
        if (s.includes('licao') || s === 'lesson') return 'lesson';
        if (s.includes('h5p')) return 'h5pactivity';
        if (s.includes('pasta') || s === 'folder') return 'folder';
        if (s.includes('glossario') || s === 'glossary') return 'glossary';
        if (s.includes('escolha') || s === 'choice') return 'choice';
        if (s.includes('chat')) return 'chat';
        if (s.includes('wiki')) return 'wiki';
        if (s.includes('laboratorio') || s === 'workshop') return 'workshop';
        return '';
    }

    function extrairJsonDeVariavelJs(htmlTexto, nomeVar) {
        if (!htmlTexto || typeof htmlTexto !== 'string' || !nomeVar) return null;
        const rx = new RegExp(`(?:^|[;\\r\\n\\s>])(?:var|let|const)\\s+${nomeVar}\\s*=\\s*`, 'g');
        let match;
        while ((match = rx.exec(htmlTexto)) !== null) {
            let i = match.index + match[0].length;
            while (i < htmlTexto.length && /\s/.test(htmlTexto[i])) i++;
            if (i >= htmlTexto.length) continue;

            const chInit = htmlTexto[i];
            if (chInit === '{' || chInit === '[') {
                let depth = 0;
                let emString = false;
                let escapado = false;
                for (let j = i; j < htmlTexto.length; j++) {
                    const ch = htmlTexto[j];
                    if (emString) {
                        if (escapado) {
                            escapado = false;
                        } else if (ch === '\\') {
                            escapado = true;
                        } else if (ch === '"') {
                            emString = false;
                        }
                    } else {
                        if (ch === '"') {
                            emString = true;
                        } else if (ch === '{' || ch === '[') {
                            depth++;
                        } else if (ch === '}' || ch === ']') {
                            depth--;
                            if (depth === 0) {
                                const jsonBruto = htmlTexto.slice(i, j + 1);
                                try {
                                    return JSON.parse(jsonBruto);
                                } catch (e) {
                                    break;
                                }
                            }
                        }
                    }
                }
            } else if (chInit === '"') {
                let escapado = false;
                for (let j = i + 1; j < htmlTexto.length; j++) {
                    const ch = htmlTexto[j];
                    if (escapado) {
                        escapado = false;
                    } else if (ch === '\\') {
                        escapado = true;
                    } else if (ch === '"') {
                        try {
                            return JSON.parse(htmlTexto.slice(i, j + 1));
                        } catch (e) {
                            return htmlTexto.slice(i + 1, j);
                        }
                    }
                }
            }
        }
        return null;
    }

    function normalizarListaAlunosGeral(rawLista) {
        if (!rawLista) return [];
        const arr = Array.isArray(rawLista)
            ? rawLista
            : (typeof rawLista === 'object' ? Object.values(rawLista) : []);
        return arr
            .filter(item => item && typeof item === 'object' && (item.nome || item.fullname || item.userid != null || item.id != null))
            .map(item => ({
                nome: String(item.nome || item.fullname || '').replace(/\s+/g, ' ').trim(),
                userId: item.userid != null ? String(item.userid).trim() : (item.id != null ? String(item.id).trim() : ''),
                email: item.email ? String(item.email).trim() : ''
            }))
            .filter(al => al.nome || al.userId);
    }

    function extrairCategoriasHighchartsDoHtml(htmlTexto) {
        if (!htmlTexto || typeof htmlTexto !== 'string') return [];
        const regexes = [
            /categories\s*:\s*(\[[\s\S]*?\])/,
            /xAxis\s*:\s*\{[\s\S]{0,600}?categories\s*:\s*(\[[\s\S]*?\])/
        ];
        for (const rx of regexes) {
            const m = htmlTexto.match(rx);
            if (!m || !m[1]) continue;
            const bruto = m[1].trim();
            if (bruto === 'arrayofcontents' || !bruto.startsWith('[')) continue;
            try {
                const parsed = JSON.parse(bruto);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed.map(x => String(x == null ? '' : x).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
                }
            } catch (e) {
                const itens = [];
                const rxItem = /(['"])((?:\\.|(?!\1).)*)\1/g;
                let mi;
                while ((mi = rxItem.exec(bruto)) !== null) {
                    const dec = mi[2]
                        .replace(/\\'/g, "'")
                        .replace(/\\"/g, '"')
                        .replace(/\\\//g, '/')
                        .replace(/<[^>]+>/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    itens.push(dec);
                }
                if (itens.length > 0) return itens;
            }
        }
        return [];
    }

    async function carregarConfiguracaoGraficoAnalise(courseId, sinalAbort = null) {
        const urlStartup = `${window.location.origin}/blocks/analytics_graphs/graphresourcestartup.php?id=${encodeURIComponent(courseId)}`;
        const { doc, urlFinal } = await buscarDocumentoHtmlMoodle(urlStartup, sinalAbort);
        if (/\/login(\/|$|\?)/i.test(urlFinal || '') || !doc || doc.querySelector('form#login, #loginbtn')) {
            throw new Error('LOGIN_REQUIRED');
        }

        const form = doc.querySelector('form[action*="graphresourceurl"], form');
        if (!form) {
            throw new Error('O bloco "Gráficos de Análise / Acessos aos recursos/atividades" não está disponível neste encontro.');
        }

        const modulos = [];
        const checks = Array.from(form.querySelectorAll('input[type="checkbox"][name^="mod"]'));
        checks.forEach((chk) => {
            const name = (chk.getAttribute('name') || '').trim();
            if (!name) return;

            let rotulo = '';
            const nextNode = chk.nextSibling;
            if (nextNode && nextNode.nodeType === Node.TEXT_NODE && nextNode.textContent.trim()) {
                rotulo = nextNode.textContent.replace(/\s+/g, ' ').trim();
            } else if (chk.nextElementSibling) {
                rotulo = (chk.nextElementSibling.textContent || '').replace(/\s+/g, ' ').trim();
            } else if (chk.parentElement) {
                rotulo = (chk.parentElement.textContent || '').replace(/\s+/g, ' ').trim();
            }

            const valAttr = (chk.getAttribute('value') || '').trim();
            const slug = (valAttr && valAttr.toLowerCase() !== 'on')
                ? valAttr
                : (inferirSlugModuloAnalytics(rotulo) || valAttr || name);

            const rotuloLimpo = rotulo || slug;
            // Por padrão seleciona todas as atividades/recursos exceto "Rótulo" (label)
            const selecionadoPadrao = slug.toLowerCase() !== 'label';
            modulos.push({
                name,
                slug,
                rotulo: rotuloLimpo,
                selecionado: selecionadoPadrao
            });
        });

        // Se só existir Rótulo ou nenhum selecionado por padrão, marca todos
        if (modulos.length > 0 && !modulos.some(m => m.selecionado)) {
            modulos.forEach(m => { m.selecionado = true; });
        }

        const inputFrom = form.querySelector('input[name="from"]');
        const dataInicioPadrao = (inputFrom && inputFrom.getAttribute('value')) ? inputFrom.getAttribute('value').trim() : '2023-01-01';
        const chkHidden = form.querySelector('input[name="hidden"]');

        return {
            courseId: Number(courseId),
            urlStartup,
            modulos,
            dataInicioPadrao,
            possuiOpcaoHidden: Boolean(chkHidden)
        };
    }

    async function buscarDadosGraficoAnalise(courseId, { modulosSelecionados, dataInicio, incluirOcultos = false }, sinalAbort = null) {
        const params = new URLSearchParams();
        (modulosSelecionados || []).forEach(m => {
            if (m && m.name && m.slug) {
                params.append(m.name, m.slug);
            }
        });
        params.append('id', String(courseId));
        if (dataInicio) params.append('from', dataInicio);
        if (incluirOcultos) params.append('hidden', 'true');

        const urlGraph = `${window.location.origin}/blocks/analytics_graphs/graphresourceurl.php?${params.toString()}`;
        const { doc, urlFinal, htmlTexto } = await buscarDocumentoHtmlMoodle(urlGraph, sinalAbort);
        if (/\/login(\/|$|\?)/i.test(urlFinal || '') || !doc || doc.querySelector('form#login, #loginbtn')) {
            throw new Error('LOGIN_REQUIRED');
        }

        // 1. Extrai todos os grupos / turmas + membros a partir do JSON embutido (`var groups = ...`) e/ou seletor `#group_select`
        const groupsJson = extrairJsonDeVariavelJs(htmlTexto, 'groups');
        const geralJson = extrairJsonDeVariavelJs(htmlTexto, 'geral');
        const coursenameJson = extrairJsonDeVariavelJs(htmlTexto, 'coursename');

        const grupos = [];
        const mapaGrupos = new Map();

        function registrarGrupoDashboard(val, nomeBruto, membersRaw = null) {
            const groupValue = String(val || '').trim();
            const nome = String(nomeBruto || '').replace(/\s+/g, ' ').trim();
            if (!groupValue || groupValue === '-' || !nome) return;
            const cods = extrairCodigosDeTexto(nome);
            const codBase = cods.length > 0 ? cods[0] : nome;
            const codigoNorm = normalizarCodigoTurma(codBase);
            const turno = REGEX_MANHA.test(nome) ? 'M' : (REGEX_TARDE.test(nome) ? 'V' : 'OUTRO');
            const diaEfetivo = obterDiaEfetivoDaTurma(codigoNorm);
            const listaMembers = Array.isArray(membersRaw)
                ? membersRaw
                : (membersRaw && typeof membersRaw === 'object' ? Object.values(membersRaw) : []);
            const membersSet = new Set(listaMembers.map(id => String(id).trim()).filter(Boolean));

            const existente = mapaGrupos.get(groupValue);
            if (existente) {
                if (membersSet.size > 0 && existente.membersSet.size === 0) {
                    existente.membersSet = membersSet;
                }
                return;
            }
            const objGrupo = {
                groupValue,
                nomeTurma: nome,
                codigoNorm,
                turno,
                diaEfetivo,
                membersSet
            };
            grupos.push(objGrupo);
            mapaGrupos.set(groupValue, objGrupo);
        }

        if (groupsJson && typeof groupsJson === 'object') {
            const entriesGrupos = Array.isArray(groupsJson)
                ? groupsJson.map((g, idx) => [String(idx), g])
                : Object.entries(groupsJson).sort((a, b) => Number(a[0]) - Number(b[0]));
            entriesGrupos.forEach(([key, gObj]) => {
                if (!gObj || typeof gObj !== 'object') return;
                registrarGrupoDashboard(key, gObj.name || '', gObj.members || []);
            });
        }

        const selGrupo = doc.getElementById('group_select');
        if (selGrupo && selGrupo.options) {
            Array.from(selGrupo.options).forEach(opt => {
                registrarGrupoDashboard(opt.value, opt.textContent, null);
            });
        }

        // 2. Extrai atividades e listas reais de alunos (Com Acesso vs. Sem Acesso)
        const categoriasJs = extrairCategoriasHighchartsDoHtml(htmlTexto);
        const mapaAtividades = new Map();

        function garantirAtividade(idx, nomeFallback = '') {
            if (!mapaAtividades.has(idx)) {
                const nomeInit = (categoriasJs[idx] || nomeFallback || `Atividade ${idx + 1}`).trim();
                mapaAtividades.set(idx, {
                    idx,
                    nome: nomeInit,
                    porGrupo: new Map(),
                    global: { acessaram: [], naoAcessaram: [], idsAcesso: [], idsSemAcesso: [] },
                    emailOtherS: '0',
                    emailOtherA: '0',
                    emailAction: ''
                });
            } else if (nomeFallback) {
                const atual = mapaAtividades.get(idx);
                if (!atual.nome || /^Atividade \d+$/i.test(atual.nome)) {
                    atual.nome = nomeFallback.trim();
                }
            }
            return mapaAtividades.get(idx);
        }

        let tituloCurso = typeof coursenameJson === 'string'
            ? coursenameJson.replace(/<[^>]+>/g, '').replace(/^Curso:\s*/i, '').replace(/\s+/g, ' ').trim()
            : '';
        const emailActionPadrao = `${window.location.origin}/blocks/analytics_graphs/email.php?id=${encodeURIComponent(courseId)}`;

        // Fonte primária: JSON `var geral` + `var groups` embutido pelo Moodle no HTML de graphresourceurl.php
        if (geralJson && typeof geralJson === 'object') {
            const listaGeral = Array.isArray(geralJson)
                ? geralJson
                : Object.entries(geralJson).sort((a, b) => Number(a[0]) - Number(b[0])).map(([, v]) => v);

            listaGeral.forEach((itemAtiv, idx) => {
                if (!itemAtiv || typeof itemAtiv !== 'object') return;
                const nomeAtiv = String(itemAtiv.material || itemAtiv.name || categoriasJs[idx] || `Atividade ${idx + 1}`)
                    .replace(/<[^>]+>/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                const ativ = garantirAtividade(idx, nomeAtiv);
                ativ.nome = nomeAtiv;
                ativ.emailAction = emailActionPadrao;

                const acessaramGlobal = normalizarListaAlunosGeral(itemAtiv.studentswithaccess);
                const naoAcessaramGlobal = normalizarListaAlunosGeral(itemAtiv.studentswithnoaccess);

                ativ.global.acessaram = acessaramGlobal;
                ativ.global.naoAcessaram = naoAcessaramGlobal;
                ativ.global.idsAcesso = acessaramGlobal.map(a => a.userId).filter(Boolean);
                ativ.global.idsSemAcesso = naoAcessaramGlobal.map(a => a.userId).filter(Boolean);

                grupos.forEach(g => {
                    const accGrupo = g.membersSet.size > 0
                        ? acessaramGlobal.filter(al => al.userId && g.membersSet.has(al.userId))
                        : [];
                    const semGrupo = g.membersSet.size > 0
                        ? naoAcessaramGlobal.filter(al => al.userId && g.membersSet.has(al.userId))
                        : [];
                    ativ.porGrupo.set(g.groupValue, {
                        acessaram: accGrupo,
                        naoAcessaram: semGrupo,
                        idsAcesso: accGrupo.map(a => a.userId).filter(Boolean),
                        idsSemAcesso: semGrupo.map(a => a.userId).filter(Boolean)
                    });
                });
            });
        }

        // Fonte secundária (fallback caso o Moodle gere .div_nomes estático no HTML)
        let emailActionResolvida = emailActionPadrao;
        if (mapaAtividades.size === 0) {
            categoriasJs.forEach((catNome, idx) => {
                if (catNome) garantirAtividade(idx, catNome);
            });

            const divNomesEls = Array.from(doc.querySelectorAll('div.div_nomes[id]'));
            divNomesEls.forEach(divEl => {
                const idAttr = (divEl.getAttribute('id') || '').trim();
                const mGrupo = idAttr.match(/^(\d+)-(A|S)-group-(.+)$/i);
                const mGlobal = !mGrupo ? idAttr.match(/^(\d+)-(A|S)$/i) : null;
                if (!mGrupo && !mGlobal) return;

                const idx = parseInt((mGrupo || mGlobal)[1], 10);
                const tipoAS = (mGrupo || mGlobal)[2].toUpperCase();
                const groupVal = mGrupo ? mGrupo[3] : null;

                if (!tituloCurso) {
                    const h3 = divEl.querySelector('h3');
                    if (h3 && h3.textContent) {
                        tituloCurso = h3.textContent.replace(/^Curso:\s*/i, '').replace(/\s+/g, ' ').trim();
                    }
                }

                let nomeAtivDialog = '';
                const cloneCab = divEl.cloneNode(true);
                cloneCab.querySelectorAll('h3, p, form, script, style').forEach(n => n.remove());
                const txtCab = (cloneCab.textContent || '').replace(/\s+/g, ' ').trim();
                if (txtCab) {
                    nomeAtivDialog = txtCab
                        .replace(/^(?:sem\s+acesso|acesso|no\s+access|access)\s*[-–—:]\s*/i, '')
                        .trim();
                }

                const ativ = garantirAtividade(idx, nomeAtivDialog);

                const formEmail = divEl.querySelector('form[action*="email.php"]');
                if (formEmail) {
                    const actAttr = (formEmail.getAttribute('action') || '').trim();
                    if (actAttr) {
                        const urlRes = normalizarUrlMoodle(actAttr, `${window.location.origin}/blocks/analytics_graphs/`);
                        if (urlRes) {
                            ativ.emailAction = urlRes;
                            emailActionResolvida = urlRes;
                        }
                    }
                    const inpOther = formEmail.querySelector('input[name="other"]');
                    const valOther = inpOther ? String(inpOther.value || inpOther.getAttribute('value') || '').trim() : '';
                    if (valOther) {
                        if (tipoAS === 'S') ativ.emailOtherS = valOther;
                        if (tipoAS === 'A') ativ.emailOtherA = valOther;
                    }
                }

                // Seleciona apenas o <p> direto com os nomes dos alunos (nunca o <p> "Assunto:" de dentro do <form>)
                const pNomes = Array.from(divEl.children).find(ch => ch.tagName === 'P')
                    || Array.from(divEl.querySelectorAll('p')).find(p => !p.closest('form'));
                const textoNomes = pNomes ? (pNomes.textContent || '').replace(/\s+/g, ' ').trim() : '';
                const nomesArr = textoNomes
                    ? textoNomes.split(',').map(s => s.trim()).filter(Boolean)
                    : [];
                const idsArr = [];
                Array.from(divEl.querySelectorAll('input[name="ids[]"], input[name="ids"]')).forEach(inp => {
                    const bruto = String(inp.value || inp.getAttribute('value') || '').trim();
                    if (!bruto) return;
                    bruto.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean).forEach(idNum => idsArr.push(idNum));
                });

                const paresOk = idsArr.length === nomesArr.length && idsArr.length > 0;
                const alunosLista = nomesArr.map((nomeAl, i) => ({
                    nome: nomeAl,
                    userId: paresOk ? idsArr[i] : ''
                }));

                if (groupVal !== null) {
                    if (!ativ.porGrupo.has(groupVal)) {
                        ativ.porGrupo.set(groupVal, { acessaram: [], naoAcessaram: [], idsAcesso: [], idsSemAcesso: [] });
                    }
                    const bucket = ativ.porGrupo.get(groupVal);
                    if (tipoAS === 'A') {
                        bucket.acessaram = alunosLista;
                        bucket.idsAcesso = idsArr;
                    } else {
                        bucket.naoAcessaram = alunosLista;
                        bucket.idsSemAcesso = idsArr;
                    }
                } else {
                    if (tipoAS === 'A') {
                        ativ.global.acessaram = alunosLista;
                        ativ.global.idsAcesso = idsArr;
                    } else {
                        ativ.global.naoAcessaram = alunosLista;
                        ativ.global.idsSemAcesso = idsArr;
                    }
                }
            });
        }

        const atividades = Array.from(mapaAtividades.values()).sort((a, b) => a.idx - b.idx);

        return {
            courseId: Number(courseId),
            tituloCurso: tituloCurso || obterTituloDocumentoMoodle(document) || `Encontro #${courseId}`,
            urlGraph,
            emailActionPadrao: emailActionResolvida,
            grupos,
            mapaGrupos,
            atividades,
            carregadoEm: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
    }

    async function enviarEmailGraficoAnalise({ courseId, actionUrl, ids, other = '0', subject, texto, ccteachers = true }) {
        const idsUnicos = Array.from(new Set((ids || []).map(v => String(v || '').trim()).filter(Boolean)));
        if (idsUnicos.length === 0) {
            throw new Error('Nenhum destinatário válido (ID Moodle) encontrado para envio.');
        }
        const urlPost = actionUrl || `${window.location.origin}/blocks/analytics_graphs/email.php?id=${encodeURIComponent(courseId)}`;
        const otherInt = parseInt(other, 10);
        const params = new URLSearchParams();
        params.append('other', Number.isFinite(otherInt) ? String(otherInt) : '0');
        params.append('ids', idsUnicos.join(','));
        params.append('subject', String(subject || '').trim());
        params.append('texto', String(texto || '').trim());
        params.append('ccteachers', ccteachers ? '1' : '0');

        const res = await fetch(urlPost, {
            method: 'POST',
            credentials: 'include',
            cache: 'no-store',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
            },
            body: params.toString()
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const urlFinal = res.url || '';
        const respTexto = await res.text();
        if (/\/login(\/|$|\?)/i.test(urlFinal) || /id="login"/i.test(respTexto)) {
            throw new Error('Sessão expirada. Faça login novamente no Moodle.');
        }
        if (/class="[^"]*\b(errormessage|alert-danger)\b/i.test(respTexto) || /missingparam|errorcode/i.test(respTexto)) {
            throw new Error('O Moodle retornou um erro ao processar o envio de e-mail.');
        }
        return { ok: true, qtdEnviados: idsUnicos.length };
    }

    function resolverGruposDoTutorNoDashboard(tutorSelecionado, gruposCurso) {
        const lista = Array.isArray(gruposCurso) ? gruposCurso : [];
        if (!tutorSelecionado || tutorSelecionado === 'TODAS') {
            return { grupos: lista, substitutoDe: null, tutorEfetivo: 'TODAS' };
        }
        const setTitular = obterSetNormalizadoDoInstrutor(tutorSelecionado);
        const diretos = lista.filter(g => setTitular.has(g.codigoNorm));
        if (diretos.length > 0) {
            return { grupos: diretos, substitutoDe: null, tutorEfetivo: tutorSelecionado };
        }
        // Verifica se está cobrindo algum colega via regra de substituição de janela
        const candidatos = temChavePropria(SUBSTITUICOES_JANELA, tutorSelecionado) ? SUBSTITUICOES_JANELA[tutorSelecionado] : [];
        for (const colega of candidatos) {
            const setCol = obterSetNormalizadoDoInstrutor(colega);
            const cobrindo = lista.filter(g => setCol.has(g.codigoNorm));
            if (cobrindo.length > 0) {
                return { grupos: cobrindo, substitutoDe: colega, tutorEfetivo: colega };
            }
        }
        return { grupos: [], substitutoDe: null, tutorEfetivo: tutorSelecionado };
    }

    let modalDashboardGraficosEl = null;
    let aoReabrirDashboardGraficos = null;

    function abrirDashboardGraficoAnalise(aoNotificarPainel = null) {
        if (!usuarioEstaLogadoNoMoodle(document)) {
            if (typeof aoNotificarPainel === 'function') {
                aoNotificarPainel('erro', '🔒 Login Necessário', 'O Dashboard de Gráficos só funciona quando você está logado na plataforma Demà Digital.');
            } else {
                alert('🔒 Faça login na plataforma Demà Digital para acessar o Dashboard de Gráficos de Análise.');
            }
            return;
        }

        if (modalDashboardGraficosEl && document.body.contains(modalDashboardGraficosEl)) {
            modalDashboardGraficosEl.style.display = 'flex';
            if (typeof aoReabrirDashboardGraficos === 'function') {
                aoReabrirDashboardGraficos();
            }
            return;
        }

        if (!document.getElementById('dema-estilo-dashboard-graficos')) {
            const st = document.createElement('style');
            st.id = 'dema-estilo-dashboard-graficos';
            st.textContent = `
                #dema-modal-dashboard-graficos .dema-dash-scroll {
                    overflow-y: auto !important;
                    overflow-x: hidden !important;
                }
                #dema-modal-dashboard-graficos .dema-dash-scroll::-webkit-scrollbar {
                    width: 10px !important;
                    height: 10px !important;
                }
                #dema-modal-dashboard-graficos .dema-dash-scroll::-webkit-scrollbar-track {
                    background: #e2e8f0 !important;
                    border-radius: 6px !important;
                }
                #dema-modal-dashboard-graficos .dema-dash-scroll::-webkit-scrollbar-thumb {
                    background: #64748b !important;
                    border-radius: 6px !important;
                    border: 2px solid #e2e8f0 !important;
                }
                #dema-modal-dashboard-graficos .dema-dash-scroll::-webkit-scrollbar-thumb:hover {
                    background: #334155 !important;
                }
            `;
            (document.head || document.documentElement).appendChild(st);
        }

        let ctrlAbortDash = null;
        let courseIdAtual = extrairCourseIdAtualMoodle();
        let configAtual = null;
        let dadosAtuais = null;

        let tutorAtivoDash = getInstrutorAtivo();
        let turnoAtivoDash = 'M'; // 'M' (Manhã), 'V' (Tarde), 'TODOS' (Ambos)
        let diaFiltroDash = 'TODOS'; // 'TODOS' | '2' | '3' | '4' | '5' | '6'
        let turmasDesmarcadasManualmente = new Set();
        let atividadeSelecionadaIdx = null;
        let abaDetalheAtiva = 'SEM_ACESSO'; // 'SEM_ACESSO' | 'ACESSO' | 'MATRIZ_ALUNOS'
        let modoAgrupamentoLista = 'LISTA'; // 'LISTA' | 'POR_TURMA'
        let termoBuscaAluno = '';

        const overlay = document.createElement('div');
        overlay.id = 'dema-modal-dashboard-graficos';
        overlay.style.cssText = `
            position: fixed; inset: 0; z-index: 100001;
            background: rgba(15, 23, 42, 0.76); backdrop-filter: blur(2px);
            display: flex; align-items: center; justify-content: center;
            padding: 14px; box-sizing: border-box;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        `;
        modalDashboardGraficosEl = overlay;

        const janela = document.createElement('div');
        janela.style.cssText = `
            background: #f8fafc; width: 1320px; max-width: 100%; height: 93vh; max-height: 94vh;
            border-radius: 14px; border: 2px solid #001ae6;
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.38);
            display: flex; flex-direction: column; overflow: hidden; color: #0f172a;
        `;
        overlay.appendChild(janela);

        // TOPO DO DASHBOARD
        const topo = document.createElement('div');
        topo.style.cssText = 'background: linear-gradient(135deg, #001ae6 0%, #1d4ed8 100%); color:#fff; padding:13px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-shrink:0;';

        const topoEsq = document.createElement('div');
        const titDash = document.createElement('div');
        titDash.style.cssText = 'font-size:16px; font-weight:800; display:flex; align-items:center; gap:8px;';
        titDash.textContent = '📊 Dashboard — Gráfico de Análise (Acessos aos Recursos/Atividades)';
        const subDash = document.createElement('div');
        subDash.style.cssText = 'font-size:12px; opacity:0.92; margin-top:2px;';
        subDash.textContent = 'Visão consolidada de todas as turmas do Tutor por Turno (Manhã / Tarde) e Atividade.';
        topoEsq.appendChild(titDash);
        topoEsq.appendChild(subDash);

        const topoDir = document.createElement('div');
        topoDir.style.cssText = 'display:flex; align-items:center; gap:8px;';

        const linkGraficoOriginal = document.createElement('a');
        linkGraficoOriginal.target = '_blank';
        linkGraficoOriginal.rel = 'noopener noreferrer';
        linkGraficoOriginal.textContent = '↗ Abrir Gráfico Original';
        linkGraficoOriginal.style.cssText = 'display:none; background:rgba(255,255,255,0.16); color:#fff; border:1px solid rgba(255,255,255,0.35); border-radius:8px; padding:6px 11px; font-weight:700; font-size:11.5px; text-decoration:none;';

        const btnFecharDash = document.createElement('button');
        btnFecharDash.type = 'button';
        btnFecharDash.textContent = '✖ Fechar';
        btnFecharDash.style.cssText = 'background:rgba(255,255,255,0.2); color:#fff; border:1px solid rgba(255,255,255,0.4); border-radius:8px; padding:6px 12px; font-weight:700; font-size:12px; cursor:pointer;';
        btnFecharDash.addEventListener('click', () => {
            overlay.style.display = 'none';
        });

        topoDir.appendChild(linkGraficoOriginal);
        topoDir.appendChild(btnFecharDash);
        topo.appendChild(topoEsq);
        topo.appendChild(topoDir);
        janela.appendChild(topo);

        const onKeyEsc = (ev) => {
            if (ev.key === 'Escape' && overlay.style.display !== 'none') {
                overlay.style.display = 'none';
            }
        };
        document.addEventListener('keydown', onKeyEsc);

        // CORPO ROLÁVEL DO DASHBOARD
        const corpoDash = document.createElement('div');
        corpoDash.className = 'dema-dash-scroll';
        corpoDash.style.cssText = 'flex:1; padding:14px 16px; display:flex; flex-direction:column; gap:12px; min-height:0;';
        janela.appendChild(corpoDash);

        // BARRA DE CONTROLE: ENCONTRO + CONFIGURAÇÃO DE ACESSOS
        const cardControle = document.createElement('div');
        cardControle.style.cssText = 'background:#ffffff; border:1px solid #cbd5e1; border-radius:10px; padding:11px 14px; display:flex; flex-direction:column; gap:10px; flex-shrink:0;';

        const linhaCurso = document.createElement('div');
        linhaCurso.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;';

        const lblEncontro = document.createElement('strong');
        lblEncontro.style.cssText = 'font-size:12px; color:#1e293b;';
        lblEncontro.textContent = '📚 Encontro:';

        const selectEncontroDash = document.createElement('select');
        selectEncontroDash.style.cssText = 'flex:1; min-width:240px; padding:6px 9px; border:1px solid #93c5fd; border-radius:7px; font-size:12px; font-weight:700; color:#1e3a8a; background:#fff;';

        const encontrosDaPagina = extrairEncontrosDeDocModulo(document, window.location.href);
        if (courseIdAtual) {
            const opAtual = document.createElement('option');
            opAtual.value = String(courseIdAtual);
            opAtual.textContent = `📍 Encontro Aberto: ${obterTituloDocumentoMoodle(document) || `ID ${courseIdAtual}`}`;
            selectEncontroDash.appendChild(opAtual);
        }
        encontrosDaPagina.forEach(enc => {
            const cId = extrairCourseIdDeUrlOuDoc(enc.url, null);
            if (!cId || String(cId) === String(courseIdAtual)) return;
            const op = document.createElement('option');
            op.value = String(cId);
            op.textContent = `📘 ${enc.titulo}`;
            selectEncontroDash.appendChild(op);
        });
        if (selectEncontroDash.options.length > 0 && !courseIdAtual) {
            courseIdAtual = parseInt(selectEncontroDash.options[0].value, 10);
        }

        const lblDataInicio = document.createElement('label');
        lblDataInicio.style.cssText = 'display:inline-flex; align-items:center; gap:5px; font-size:11.5px; font-weight:700; color:#334155;';
        lblDataInicio.textContent = '📅 Desde:';
        const inputDataInicioDash = document.createElement('input');
        inputDataInicioDash.type = 'date';
        inputDataInicioDash.style.cssText = 'padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px;';
        lblDataInicio.appendChild(inputDataInicioDash);

        const lblOcultos = document.createElement('label');
        lblOcultos.style.cssText = 'display:inline-flex; align-items:center; gap:4px; font-size:11.5px; color:#334155; cursor:pointer;';
        const chkOcultosDash = document.createElement('input');
        chkOcultosDash.type = 'checkbox';
        lblOcultos.appendChild(chkOcultosDash);
        lblOcultos.appendChild(document.createTextNode('Itens ocultos'));

        const btnToggleTiposAtiv = document.createElement('button');
        btnToggleTiposAtiv.type = 'button';
        btnToggleTiposAtiv.textContent = '⚙️ Tipos de Atividade ▾';
        btnToggleTiposAtiv.style.cssText = 'background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:7px; padding:6px 10px; font-size:11.5px; font-weight:700; cursor:pointer;';

        const btnRecarregarDados = document.createElement('button');
        btnRecarregarDados.type = 'button';
        btnRecarregarDados.textContent = '🔄 Atualizar Gráfico';
        btnRecarregarDados.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:7px; padding:7px 13px; font-size:12px; font-weight:700; cursor:pointer;';

        linhaCurso.appendChild(lblEncontro);
        linhaCurso.appendChild(selectEncontroDash);
        linhaCurso.appendChild(lblDataInicio);
        linhaCurso.appendChild(lblOcultos);
        linhaCurso.appendChild(btnToggleTiposAtiv);
        linhaCurso.appendChild(btnRecarregarDados);
        cardControle.appendChild(linhaCurso);

        // PAINEL RECOLHÍVEL DE TIPOS DE ATIVIDADE (mod1..modN)
        const boxTiposAtiv = document.createElement('div');
        boxTiposAtiv.style.cssText = 'display:none; flex-wrap:wrap; gap:8px; align-items:center; background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:8px 10px;';
        btnToggleTiposAtiv.addEventListener('click', () => {
            const ab = boxTiposAtiv.style.display !== 'none';
            boxTiposAtiv.style.display = ab ? 'none' : 'flex';
            btnToggleTiposAtiv.textContent = ab ? '⚙️ Tipos de Atividade ▾' : '⚙️ Tipos de Atividade ▴';
        });
        cardControle.appendChild(boxTiposAtiv);

        // LINHA 2: FILTROS INSTANTÂNEOS POR TUTOR, TURNO (MANHÃ / TARDE) E DIA
        const linhaFiltrosTutor = document.createElement('div');
        linhaFiltrosTutor.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding-top:8px; border-top:1px solid #e2e8f0;';

        const lblTutorDash = document.createElement('strong');
        lblTutorDash.style.cssText = 'font-size:12px; color:#1e293b;';
        lblTutorDash.textContent = '👤 Tutor:';

        const selectTutorDash = document.createElement('select');
        selectTutorDash.style.cssText = 'padding:6px 10px; border:1px solid #93c5fd; border-radius:7px; font-size:12px; font-weight:700; color:#0f172a; background:#fff; min-width:190px;';

        function preencherSelectTutoresDash() {
            selectTutorDash.replaceChildren();
            const opTodas = document.createElement('option');
            opTodas.value = 'TODAS';
            opTodas.textContent = '🌐 Todas as Turmas do Encontro';
            selectTutorDash.appendChild(opTodas);

            Object.keys(INSTRUTORES_PADRAO).forEach(nome => {
                const op = document.createElement('option');
                op.value = nome;
                op.textContent = `👤 ${nome}`;
                selectTutorDash.appendChild(op);
            });
            obterTutoresPersonalizados()
                .filter(n => !temChavePropria(INSTRUTORES_PADRAO, n))
                .forEach(nome => {
                    const op = document.createElement('option');
                    op.value = nome;
                    op.textContent = `⭐ ${nome}`;
                    selectTutorDash.appendChild(op);
                });
            selectTutorDash.value = (tutorAtivoDash === 'TODAS' || instrutorValido(tutorAtivoDash)) ? tutorAtivoDash : 'TODAS';
        }
        preencherSelectTutoresDash();

        const grupoTurnoDash = document.createElement('div');
        grupoTurnoDash.style.cssText = 'display:inline-flex; gap:5px; align-items:center;';

        const btnTurnoM = document.createElement('button');
        btnTurnoM.type = 'button';
        const btnTurnoV = document.createElement('button');
        btnTurnoV.type = 'button';
        const btnTurnoAmbos = document.createElement('button');
        btnTurnoAmbos.type = 'button';

        grupoTurnoDash.appendChild(btnTurnoM);
        grupoTurnoDash.appendChild(btnTurnoV);
        grupoTurnoDash.appendChild(btnTurnoAmbos);

        const selectDiaDash = document.createElement('select');
        selectDiaDash.style.cssText = 'padding:6px 8px; border:1px solid #cbd5e1; border-radius:7px; font-size:12px; font-weight:700; color:#334155; background:#fff;';
        [
            { v: 'TODOS', t: '📅 Todos os Dias' },
            { v: '2', t: '2ª Feira (+ Diárias)' },
            { v: '3', t: '3ª Feira (+ Diárias)' },
            { v: '4', t: '4ª Feira (+ Diárias)' },
            { v: '5', t: '5ª Feira (+ Diárias)' },
            { v: '6', t: '6ª Feira (+ Diárias)' }
        ].forEach(d => {
            const op = document.createElement('option');
            op.value = d.v;
            op.textContent = d.t;
            selectDiaDash.appendChild(op);
        });

        const badgeSubstituicaoDash = document.createElement('span');
        badgeSubstituicaoDash.style.cssText = 'display:none; background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:999px; padding:3px 9px; font-size:11px; font-weight:700;';

        linhaFiltrosTutor.appendChild(lblTutorDash);
        linhaFiltrosTutor.appendChild(selectTutorDash);
        linhaFiltrosTutor.appendChild(grupoTurnoDash);
        linhaFiltrosTutor.appendChild(selectDiaDash);
        linhaFiltrosTutor.appendChild(badgeSubstituicaoDash);
        cardControle.appendChild(linhaFiltrosTutor);

        // LINHA 3: CHIPS DE TURMAS DO TUTOR NO TURNO (TODAS SELECIONADAS DE UMA VEZ!)
        const linhaChipsTurmas = document.createElement('div');
        linhaChipsTurmas.style.cssText = 'display:none; flex-wrap:wrap; gap:5px; align-items:center; max-height:74px; overflow-y:auto; padding-top:4px;';
        cardControle.appendChild(linhaChipsTurmas);

        corpoDash.appendChild(cardControle);

        // BANNER DE STATUS / CARREGAMENTO
        const bannerStatusDash = document.createElement('div');
        bannerStatusDash.style.cssText = 'display:none; padding:10px 14px; border-radius:9px; font-size:12.5px; font-weight:700; flex-shrink:0;';
        corpoDash.appendChild(bannerStatusDash);

        function mostrarBannerDash(tipo, msg) {
            if (!msg) {
                bannerStatusDash.style.display = 'none';
                return;
            }
            bannerStatusDash.style.display = 'block';
            bannerStatusDash.textContent = msg;
            if (tipo === 'erro') {
                bannerStatusDash.style.background = '#fef2f2';
                bannerStatusDash.style.border = '1px solid #fecaca';
                bannerStatusDash.style.color = '#991b1b';
            } else if (tipo === 'aviso') {
                bannerStatusDash.style.background = '#fffbeb';
                bannerStatusDash.style.border = '1px solid #fde68a';
                bannerStatusDash.style.color = '#92400e';
            } else {
                bannerStatusDash.style.background = '#eff6ff';
                bannerStatusDash.style.border = '1px solid #bfdbfe';
                bannerStatusDash.style.color = '#1e3a8a';
            }
        }

        // FAIXA DE KPIs (4 CARDS)
        const gridKpis = document.createElement('div');
        gridKpis.style.cssText = 'display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:10px; flex-shrink:0;';

        function criarCardKpi(rotulo, corBorda, corValor) {
            const c = document.createElement('div');
            c.style.cssText = `background:#fff; border:1px solid #cbd5e1; border-left:4px solid ${corBorda}; border-radius:9px; padding:10px 12px; display:flex; flex-direction:column; gap:2px;`;
            const lbl = document.createElement('div');
            lbl.style.cssText = 'font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;';
            lbl.textContent = rotulo;
            const val = document.createElement('div');
            val.style.cssText = `font-size:21px; font-weight:800; color:${corValor}; line-height:1.15;`;
            val.textContent = '—';
            const det = document.createElement('div');
            det.style.cssText = 'font-size:11px; color:#475569;';
            det.textContent = '';
            c.appendChild(lbl);
            c.appendChild(val);
            c.appendChild(det);
            return { el: c, val, det };
        }

        const kpiTurmas = criarCardKpi('🏫 Turmas Filtradas', '#001ae6', '#001ae6');
        const kpiAlunos = criarCardKpi('👥 Alunos no Turno', '#0284c7', '#0369a1');
        const kpiFizeram = criarCardKpi('✅ Fizeram / Acessaram', '#16a34a', '#15803d');
        const kpiNaoFizeram = criarCardKpi('❌ Não Fizeram (Sem Acesso)', '#dc2626', '#b91c1c');

        gridKpis.appendChild(kpiTurmas.el);
        gridKpis.appendChild(kpiAlunos.el);
        gridKpis.appendChild(kpiFizeram.el);
        gridKpis.appendChild(kpiNaoFizeram.el);
        corpoDash.appendChild(gridKpis);

        // GRADE PRINCIPAL: COLUNA ESQUERDA (GRÁFICO DE ATIVIDADES) + COLUNA DIREITA (LISTA DE ALUNOS)
        const gridPrincipal = document.createElement('div');
        gridPrincipal.style.cssText = 'display:grid; grid-template-columns: minmax(340px, 1fr) minmax(420px, 1.35fr); gap:12px; flex:1; min-height:440px;';

        // PAINEL ESQUERDO: GRÁFICO DE BARRAS DAS ATIVIDADES
        const cardAtividades = document.createElement('div');
        cardAtividades.style.cssText = 'background:#fff; border:1px solid #cbd5e1; border-radius:10px; display:flex; flex-direction:column; overflow:hidden; min-height:400px;';

        const topoAtiv = document.createElement('div');
        topoAtiv.style.cssText = 'padding:10px 12px; background:#f1f5f9; border-bottom:1px solid #cbd5e1; display:flex; justify-content:space-between; align-items:center; gap:6px; flex-shrink:0;';
        const titAtivCol = document.createElement('strong');
        titAtivCol.style.cssText = 'font-size:12.5px; color:#0f172a;';
        titAtivCol.textContent = '📊 Atividades do Encontro (clique para ver quem não fez)';
        topoAtiv.appendChild(titAtivCol);
        cardAtividades.appendChild(topoAtiv);

        const listaAtividadesEl = document.createElement('div');
        listaAtividadesEl.className = 'dema-dash-scroll';
        listaAtividadesEl.style.cssText = 'flex:1; min-height:0; padding:10px; display:flex; flex-direction:column; gap:7px;';
        cardAtividades.appendChild(listaAtividadesEl);

        // PAINEL DIREITO: FOCO EM QUEM NÃO FEZ + ENVIO DIRETO DE E-MAIL (email.php)
        const cardAlunos = document.createElement('div');
        cardAlunos.style.cssText = 'background:#fff; border:1px solid #cbd5e1; border-radius:10px; display:flex; flex-direction:column; overflow:hidden; min-height:400px;';

        const topoAlunos = document.createElement('div');
        topoAlunos.style.cssText = 'padding:10px 12px; background:#f1f5f9; border-bottom:1px solid #cbd5e1; display:flex; flex-direction:column; gap:8px; flex-shrink:0;';

        const linhaCabAlunos = document.createElement('div');
        linhaCabAlunos.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';
        const titAlunosCol = document.createElement('strong');
        titAlunosCol.style.cssText = 'font-size:13px; color:#0f172a;';
        titAlunosCol.textContent = '❌ Quem NÃO fez — Selecione uma atividade à esquerda';

        const acoesExportAlunos = document.createElement('div');
        acoesExportAlunos.style.cssText = 'display:flex; gap:5px; align-items:center; flex-wrap:wrap;';

        const btnToggleEmailDash = document.createElement('button');
        btnToggleEmailDash.type = 'button';
        btnToggleEmailDash.textContent = '✉️ Mandar E-mail (0)';
        btnToggleEmailDash.title = 'Abrir envio direto de e-mail do Gráfico de Análise para os alunos que NÃO fizeram esta atividade';
        btnToggleEmailDash.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer;';

        const btnCopiarListaAlunos = document.createElement('button');
        btnCopiarListaAlunos.type = 'button';
        btnCopiarListaAlunos.textContent = '📋 Copiar Lista';
        btnCopiarListaAlunos.style.cssText = 'background:#e65100; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer;';

        const btnBaixarCsvDash = document.createElement('button');
        btnBaixarCsvDash.type = 'button';
        btnBaixarCsvDash.textContent = '📊 Baixar CSV';
        btnBaixarCsvDash.style.cssText = 'background:#16a34a; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer;';

        acoesExportAlunos.appendChild(btnToggleEmailDash);
        acoesExportAlunos.appendChild(btnCopiarListaAlunos);
        acoesExportAlunos.appendChild(btnBaixarCsvDash);
        linhaCabAlunos.appendChild(titAlunosCol);
        linhaCabAlunos.appendChild(acoesExportAlunos);
        topoAlunos.appendChild(linhaCabAlunos);

        const linhaAbasEBusca = document.createElement('div');
        linhaAbasEBusca.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;';

        const grupoAbasDetalhe = document.createElement('div');
        grupoAbasDetalhe.style.cssText = 'display:flex; gap:5px; flex-wrap:wrap;';

        const btnAbaSemAcesso = document.createElement('button');
        btnAbaSemAcesso.type = 'button';
        const btnAbaMatriz = document.createElement('button');
        btnAbaMatriz.type = 'button';

        grupoAbasDetalhe.appendChild(btnAbaSemAcesso);
        grupoAbasDetalhe.appendChild(btnAbaMatriz);

        const grupoBuscaAgrup = document.createElement('div');
        grupoBuscaAgrup.style.cssText = 'display:flex; gap:5px; align-items:center; flex:1; min-width:210px; justify-content:flex-end;';

        const inputBuscaAlunoDash = document.createElement('input');
        inputBuscaAlunoDash.type = 'text';
        inputBuscaAlunoDash.placeholder = '🔎 Buscar aluno ou turma...';
        inputBuscaAlunoDash.style.cssText = 'flex:1; min-width:130px; max-width:230px; padding:5px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; background:#fff;';

        const btnAlternarAgrup = document.createElement('button');
        btnAlternarAgrup.type = 'button';
        btnAlternarAgrup.textContent = '🏫 Por Turma';
        btnAlternarAgrup.title = 'Alternar entre lista única e agrupado por turma';
        btnAlternarAgrup.style.cssText = 'background:#fff; color:#334155; border:1px solid #cbd5e1; border-radius:6px; padding:5px 8px; font-size:11px; font-weight:700; cursor:pointer; white-space:nowrap;';

        grupoBuscaAgrup.appendChild(inputBuscaAlunoDash);
        grupoBuscaAgrup.appendChild(btnAlternarAgrup);

        linhaAbasEBusca.appendChild(grupoAbasDetalhe);
        linhaAbasEBusca.appendChild(grupoBuscaAgrup);
        topoAlunos.appendChild(linhaAbasEBusca);

        // FAIXA DE RESUMO DETALHADO DE QUEM NÃO FEZ + SELEÇÃO PARA E-MAIL
        const barraResumoNaoFez = document.createElement('div');
        barraResumoNaoFez.style.cssText = 'display:none; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; background:#fef2f2; border:1px solid #fecaca; border-radius:7px; padding:6px 10px; font-size:11.5px; color:#991b1b;';
        const txtResumoNaoFez = document.createElement('span');
        txtResumoNaoFez.style.cssText = 'font-weight:700;';
        const lblSelecionarTodosEmail = document.createElement('label');
        lblSelecionarTodosEmail.style.cssText = 'display:inline-flex; align-items:center; gap:5px; font-size:11px; font-weight:700; color:#7f1d1d; cursor:pointer;';
        const chkSelecionarTodosEmail = document.createElement('input');
        chkSelecionarTodosEmail.type = 'checkbox';
        chkSelecionarTodosEmail.checked = true;
        const txtSelTodosEmail = document.createElement('span');
        txtSelTodosEmail.textContent = 'Selecionar todos p/ e-mail';
        lblSelecionarTodosEmail.appendChild(chkSelecionarTodosEmail);
        lblSelecionarTodosEmail.appendChild(txtSelTodosEmail);
        barraResumoNaoFez.appendChild(txtResumoNaoFez);
        barraResumoNaoFez.appendChild(lblSelecionarTodosEmail);
        topoAlunos.appendChild(barraResumoNaoFez);

        // COMPOSITOR DE E-MAIL DIRETO (INTEGRAÇÃO NATIVA COM email.php DO GRÁFICO DE ANÁLISE)
        const boxEnviarEmailDash = document.createElement('div');
        boxEnviarEmailDash.style.cssText = 'display:none; flex-direction:column; gap:6px; background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; padding:9px 11px; flex-shrink:0;';

        const topoEmailBox = document.createElement('div');
        topoEmailBox.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;';
        const infoDestEmail = document.createElement('strong');
        infoDestEmail.style.cssText = 'font-size:12px; color:#1e3a8a;';
        const btnModeloMsgEmail = document.createElement('button');
        btnModeloMsgEmail.type = 'button';
        btnModeloMsgEmail.textContent = '📝 Preencher Modelo de Lembrete';
        btnModeloMsgEmail.style.cssText = 'background:#ffffff; color:#1e40af; border:1px solid #93c5fd; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer;';
        topoEmailBox.appendChild(infoDestEmail);
        topoEmailBox.appendChild(btnModeloMsgEmail);

        const previewDestEmail = document.createElement('div');
        previewDestEmail.className = 'dema-dash-scroll';
        previewDestEmail.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px; align-items:center; max-height:64px; background:#ffffff; border:1px solid #bfdbfe; border-radius:6px; padding:5px 7px; font-size:11px; color:#1e293b;';

        const inputAssuntoEmail = document.createElement('input');
        inputAssuntoEmail.type = 'text';
        inputAssuntoEmail.placeholder = 'Assunto do e-mail...';
        inputAssuntoEmail.style.cssText = 'width:100%; box-sizing:border-box; padding:6px 9px; border:1px solid #93c5fd; border-radius:6px; font-size:12px; font-weight:600; background:#fff;';

        const textareaMensagemEmail = document.createElement('textarea');
        textareaMensagemEmail.rows = 3;
        textareaMensagemEmail.placeholder = 'Digite a mensagem que será enviada pelo Moodle para todos os alunos selecionados que NÃO fizeram a atividade...';
        textareaMensagemEmail.style.cssText = 'width:100%; box-sizing:border-box; padding:7px 9px; border:1px solid #93c5fd; border-radius:6px; font-size:12px; font-family:inherit; resize:vertical; background:#fff;';

        const rodapeEmailBox = document.createElement('div');
        rodapeEmailBox.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';

        const lblCcProfessores = document.createElement('label');
        lblCcProfessores.style.cssText = 'display:inline-flex; align-items:center; gap:5px; font-size:11.5px; color:#1e3a8a; font-weight:600; cursor:pointer;';
        const chkCcProfessores = document.createElement('input');
        chkCcProfessores.type = 'checkbox';
        chkCcProfessores.checked = true;
        lblCcProfessores.appendChild(chkCcProfessores);
        lblCcProfessores.appendChild(document.createTextNode('Enviar cópia para outros professores deste curso'));

        const btnsEmailBox = document.createElement('div');
        btnsEmailBox.style.cssText = 'display:flex; gap:6px; align-items:center;';

        const btnEnviarEmailAgora = document.createElement('button');
        btnEnviarEmailAgora.type = 'button';
        btnEnviarEmailAgora.textContent = '📨 Enviar E-mail Agora';
        btnEnviarEmailAgora.style.cssText = 'background:#16a34a; color:#fff; border:none; border-radius:6px; padding:6px 13px; font-size:12px; font-weight:700; cursor:pointer;';

        const btnFecharEmailBox = document.createElement('button');
        btnFecharEmailBox.type = 'button';
        btnFecharEmailBox.textContent = '✖ Fechar';
        btnFecharEmailBox.style.cssText = 'background:#cbd5e1; color:#334155; border:none; border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:700; cursor:pointer;';

        btnsEmailBox.appendChild(btnEnviarEmailAgora);
        btnsEmailBox.appendChild(btnFecharEmailBox);
        rodapeEmailBox.appendChild(lblCcProfessores);
        rodapeEmailBox.appendChild(btnsEmailBox);

        boxEnviarEmailDash.appendChild(topoEmailBox);
        boxEnviarEmailDash.appendChild(previewDestEmail);
        boxEnviarEmailDash.appendChild(inputAssuntoEmail);
        boxEnviarEmailDash.appendChild(textareaMensagemEmail);
        boxEnviarEmailDash.appendChild(rodapeEmailBox);

        const badgeFeedbackDash = document.createElement('div');
        badgeFeedbackDash.style.cssText = 'display:none; font-size:11.5px; font-weight:700; color:#15803d;';
        topoAlunos.appendChild(badgeFeedbackDash);

        cardAlunos.appendChild(topoAlunos);

        const painelCorpoAlunos = document.createElement('div');
        painelCorpoAlunos.className = 'dema-dash-scroll';
        painelCorpoAlunos.style.cssText = 'flex:1; min-height:0; padding:10px 12px; display:flex; flex-direction:column; gap:10px;';

        const listaAlunosEl = document.createElement('div');
        listaAlunosEl.style.cssText = 'display:flex; flex-direction:column; gap:6px; min-height:240px;';

        painelCorpoAlunos.appendChild(boxEnviarEmailDash);
        painelCorpoAlunos.appendChild(listaAlunosEl);
        cardAlunos.appendChild(painelCorpoAlunos);

        gridPrincipal.appendChild(cardAtividades);
        gridPrincipal.appendChild(cardAlunos);
        corpoDash.appendChild(gridPrincipal);

        let alunosDesmarcadosEmail = new Set();
        let assuntoEditadoManualmente = false;
        inputAssuntoEmail.addEventListener('input', () => { assuntoEditadoManualmente = true; });

        function mostrarFeedbackDash(msg, cor = '#15803d') {
            badgeFeedbackDash.textContent = msg;
            badgeFeedbackDash.style.color = cor;
            badgeFeedbackDash.style.display = 'block';
            setTimeout(() => { badgeFeedbackDash.style.display = 'none'; }, 4000);
        }

        function obterGruposFiltradosDash() {
            if (!dadosAtuais) return { gruposTutor: [], gruposNoTurno: [], gruposAtivos: [], substitutoDe: null };
            const resTutor = resolverGruposDoTutorNoDashboard(tutorAtivoDash, dadosAtuais.grupos);
            const gruposTutor = resTutor.grupos;

            const filtrarPorDia = (arr) => {
                if (diaFiltroDash === 'TODOS') return arr;
                const dAlvo = parseInt(diaFiltroDash, 10);
                return arr.filter(g => g.diaEfetivo === 0 || g.diaEfetivo === dAlvo);
            };

            const gruposTutorDia = filtrarPorDia(gruposTutor);
            const gruposManha = gruposTutorDia.filter(g => g.turno === 'M');
            const gruposTarde = gruposTutorDia.filter(g => g.turno === 'V');

            let gruposNoTurno = gruposTutorDia;
            if (turnoAtivoDash === 'M') gruposNoTurno = gruposManha;
            else if (turnoAtivoDash === 'V') gruposNoTurno = gruposTarde;

            const gruposAtivos = gruposNoTurno.filter(g => !turmasDesmarcadasManualmente.has(g.groupValue));

            return {
                gruposTutor: gruposTutorDia,
                gruposManha,
                gruposTarde,
                gruposNoTurno,
                gruposAtivos,
                substitutoDe: resTutor.substitutoDe
            };
        }

        function consolidarAlunosDaAtividade(atividade, gruposAtivos) {
            const mapaAcessaram = new Map();
            const mapaNaoAcessaram = new Map();
            const rawIdsSemAcessoFallback = new Set();

            const usarGlobalFallback = Boolean(dadosAtuais && dadosAtuais.grupos.length === 0);
            if (usarGlobalFallback) {
                (atividade.global.acessaram || []).forEach(al => {
                    const k = al.userId || al.nome.toUpperCase();
                    if (!mapaAcessaram.has(k)) mapaAcessaram.set(k, { chave: k, nome: al.nome, userId: al.userId, turmas: ['Geral'] });
                });
                (atividade.global.naoAcessaram || []).forEach(al => {
                    const k = al.userId || al.nome.toUpperCase();
                    if (!mapaNaoAcessaram.has(k)) mapaNaoAcessaram.set(k, { chave: k, nome: al.nome, userId: al.userId, turmas: ['Geral'] });
                });
                (atividade.global.idsSemAcesso || []).forEach(id => rawIdsSemAcessoFallback.add(id));
            } else {
                gruposAtivos.forEach(g => {
                    const bucket = atividade.porGrupo.get(g.groupValue);
                    if (!bucket) return;
                    (bucket.acessaram || []).forEach(al => {
                        const k = al.userId || al.nome.toUpperCase();
                        if (!mapaAcessaram.has(k)) {
                            mapaAcessaram.set(k, { chave: k, nome: al.nome, userId: al.userId, turmas: [g.nomeTurma] });
                        } else if (!mapaAcessaram.get(k).turmas.includes(g.nomeTurma)) {
                            mapaAcessaram.get(k).turmas.push(g.nomeTurma);
                        }
                    });
                    (bucket.naoAcessaram || []).forEach(al => {
                        const k = al.userId || al.nome.toUpperCase();
                        if (!mapaNaoAcessaram.has(k)) {
                            mapaNaoAcessaram.set(k, { chave: k, nome: al.nome, userId: al.userId, turmas: [g.nomeTurma] });
                        } else if (!mapaNaoAcessaram.get(k).turmas.includes(g.nomeTurma)) {
                            mapaNaoAcessaram.get(k).turmas.push(g.nomeTurma);
                        }
                    });
                    (bucket.idsSemAcesso || []).forEach(id => rawIdsSemAcessoFallback.add(id));
                });
            }

            // Se o mesmo aluno estiver em duas turmas e já fez em uma delas, não duplica em "Não fizeram"
            mapaAcessaram.forEach((al, k) => {
                if (mapaNaoAcessaram.has(k)) mapaNaoAcessaram.delete(k);
                if (al.userId) rawIdsSemAcessoFallback.delete(al.userId);
            });

            const acessaram = Array.from(mapaAcessaram.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
            const naoAcessaram = Array.from(mapaNaoAcessaram.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
            return {
                acessaram,
                naoAcessaram,
                rawIdsSemAcessoFallback: Array.from(rawIdsSemAcessoFallback),
                total: acessaram.length + naoAcessaram.length
            };
        }

        function construirMatrizAlunos(atividades, gruposAtivos) {
            const mapaAlunos = new Map();
            atividades.forEach(ativ => {
                const cons = consolidarAlunosDaAtividade(ativ, gruposAtivos);
                cons.acessaram.forEach(al => {
                    const k = al.userId || al.nome.toUpperCase();
                    if (!mapaAlunos.has(k)) {
                        mapaAlunos.set(k, { nome: al.nome, userId: al.userId, turmas: new Set(), feitas: [], pendentes: [] });
                    }
                    const reg = mapaAlunos.get(k);
                    al.turmas.forEach(t => reg.turmas.add(t));
                    reg.feitas.push(ativ.nome);
                });
                cons.naoAcessaram.forEach(al => {
                    const k = al.userId || al.nome.toUpperCase();
                    if (!mapaAlunos.has(k)) {
                        mapaAlunos.set(k, { nome: al.nome, userId: al.userId, turmas: new Set(), feitas: [], pendentes: [] });
                    }
                    const reg = mapaAlunos.get(k);
                    al.turmas.forEach(t => reg.turmas.add(t));
                    reg.pendentes.push(ativ.nome);
                });
            });
            return Array.from(mapaAlunos.values())
                .map(r => ({ ...r, turmas: Array.from(r.turmas) }))
                .sort((a, b) => (b.pendentes.length - a.pendentes.length) || a.nome.localeCompare(b.nome, 'pt-BR'));
        }

        function estilizarBotaoSegmentado(btn, ativo, corAtiva) {
            btn.style.cssText = `
                border: 1px solid ${ativo ? corAtiva : '#cbd5e1'};
                background: ${ativo ? corAtiva : '#ffffff'};
                color: ${ativo ? '#ffffff' : '#334155'};
                border-radius: 999px; padding: 5px 11px; font-size: 11.5px; font-weight: 700; cursor: pointer;
            `;
        }

        function renderizarDashboardCompleto() {
            if (!dadosAtuais) return;

            const ctx = obterGruposFiltradosDash();
            estilizarBotaoSegmentado(btnTurnoM, turnoAtivoDash === 'M', '#001ae6');
            btnTurnoM.textContent = `☀️ Manhã (${ctx.gruposManha.length})`;
            estilizarBotaoSegmentado(btnTurnoV, turnoAtivoDash === 'V', '#e65100');
            btnTurnoV.textContent = `🌇 Tarde (${ctx.gruposTarde.length})`;
            estilizarBotaoSegmentado(btnTurnoAmbos, turnoAtivoDash === 'TODOS', '#0f172a');
            btnTurnoAmbos.textContent = `📊 Ambos (${ctx.gruposTutor.length})`;

            if (ctx.substitutoDe) {
                badgeSubstituicaoDash.style.display = 'inline-block';
                badgeSubstituicaoDash.textContent = `🔁 Substituição: turmas de ${ctx.substitutoDe}`;
            } else {
                badgeSubstituicaoDash.style.display = 'none';
            }

            // Chips de turmas do tutor no turno
            linhaChipsTurmas.replaceChildren();
            if (ctx.gruposNoTurno.length > 0) {
                linhaChipsTurmas.style.display = 'flex';
                const btnTodasT = document.createElement('button');
                btnTodasT.type = 'button';
                const todasMarcadas = turmasDesmarcadasManualmente.size === 0;
                btnTodasT.textContent = todasMarcadas
                    ? `✅ Todas as ${ctx.gruposNoTurno.length} turmas selecionadas`
                    : `☑️ Selecionar Todas (${ctx.gruposNoTurno.length})`;
                btnTodasT.style.cssText = `background:${todasMarcadas ? '#dcfce7' : '#e2e8f0'}; color:${todasMarcadas ? '#166534' : '#334155'}; border:1px solid ${todasMarcadas ? '#86efac' : '#cbd5e1'}; border-radius:999px; padding:2px 9px; font-size:10.5px; font-weight:700; cursor:pointer;`;
                btnTodasT.addEventListener('click', () => {
                    turmasDesmarcadasManualmente.clear();
                    renderizarDashboardCompleto();
                });
                linhaChipsTurmas.appendChild(btnTodasT);

                ctx.gruposNoTurno.forEach(g => {
                    const ativo = !turmasDesmarcadasManualmente.has(g.groupValue);
                    const chip = document.createElement('button');
                    chip.type = 'button';
                    chip.textContent = `${ativo ? '✓ ' : ''}${g.nomeTurma}`;
                    chip.title = ativo ? 'Clique para ocultar esta turma temporariamente' : 'Clique para incluir esta turma';
                    chip.style.cssText = `
                        background:${ativo ? '#eff6ff' : '#f1f5f9'};
                        color:${ativo ? '#1e3a8a' : '#94a3b8'};
                        border:1px solid ${ativo ? '#93c5fd' : '#cbd5e1'};
                        border-radius:999px; padding:2px 8px; font-size:10.5px; font-weight:700; font-family:monospace; cursor:pointer;
                        text-decoration:${ativo ? 'none' : 'line-through'};
                    `;
                    chip.addEventListener('click', () => {
                        if (turmasDesmarcadasManualmente.has(g.groupValue)) {
                            turmasDesmarcadasManualmente.delete(g.groupValue);
                        } else {
                            turmasDesmarcadasManualmente.add(g.groupValue);
                        }
                        renderizarDashboardCompleto();
                    });
                    linhaChipsTurmas.appendChild(chip);
                });
            } else {
                linhaChipsTurmas.style.display = 'none';
            }

            // Aviso se o tutor não tiver turmas neste encontro/turno
            if (dadosAtuais.grupos.length > 0 && ctx.gruposTutor.length === 0 && tutorAtivoDash !== 'TODAS') {
                mostrarBannerDash('aviso', `ℹ️ Nenhuma turma de "${tutorAtivoDash}" foi encontrada neste encontro. Troque o Tutor acima ou selecione "🌐 Todas as Turmas do Encontro".`);
            } else if (dadosAtuais.grupos.length > 0 && ctx.gruposNoTurno.length === 0) {
                const rotTurno = turnoAtivoDash === 'M' ? 'Manhã' : (turnoAtivoDash === 'V' ? 'Tarde' : 'selecionado');
                mostrarBannerDash('aviso', `ℹ️ Não há turmas do turno ${rotTurno} para o filtro atual. Experimente alternar para o outro turno acima.`);
            } else {
                mostrarBannerDash('', '');
            }

            // Calcula resumo de cada atividade para as turmas filtradas
            const resumosAtiv = dadosAtuais.atividades.map(ativ => ({
                ativ,
                ...consolidarAlunosDaAtividade(ativ, ctx.gruposAtivos)
            }));

            // Seleciona automaticamente a primeira atividade com alunos (preferindo "Fórum de Abertura" se existir!)
            if (atividadeSelecionadaIdx === null || !resumosAtiv.some(r => r.ativ.idx === atividadeSelecionadaIdx)) {
                const forumAb = resumosAtiv.find(r => /f[oó]rum\s+de\s+abertura/i.test(r.ativ.nome));
                const primeiraComDados = resumosAtiv.find(r => r.total > 0) || resumosAtiv[0];
                atividadeSelecionadaIdx = forumAb ? forumAb.ativ.idx : (primeiraComDados ? primeiraComDados.ativ.idx : null);
            }

            const resumoSelecionado = resumosAtiv.find(r => r.ativ.idx === atividadeSelecionadaIdx) || null;
            const matrizGeral = construirMatrizAlunos(dadosAtuais.atividades, ctx.gruposAtivos);

            // Atualiza KPIs
            const rotuloTurno = turnoAtivoDash === 'M' ? 'Manhã' : (turnoAtivoDash === 'V' ? 'Tarde' : 'Manhã + Tarde');
            kpiTurmas.val.textContent = String(ctx.gruposAtivos.length);
            kpiTurmas.det.textContent = `${rotuloTurno} • ${tutorAtivoDash === 'TODAS' ? 'Todas da sala' : tutorAtivoDash}`;

            const totalAlunosUnicos = matrizGeral.length || (resumoSelecionado ? resumoSelecionado.total : 0);
            kpiAlunos.val.textContent = String(totalAlunosUnicos);
            kpiAlunos.det.textContent = `${dadosAtuais.atividades.length} atividade(s) analisada(s)`;

            if (resumoSelecionado) {
                const pctFez = resumoSelecionado.total > 0 ? Math.round((resumoSelecionado.acessaram.length / resumoSelecionado.total) * 100) : 0;
                const pctNao = resumoSelecionado.total > 0 ? (100 - pctFez) : 0;
                kpiFizeram.val.textContent = `${resumoSelecionado.acessaram.length} (${pctFez}%)`;
                kpiFizeram.det.textContent = resumoSelecionado.ativ.nome.slice(0, 42);
                kpiNaoFizeram.val.textContent = `${resumoSelecionado.naoAcessaram.length} (${pctNao}%)`;
                kpiNaoFizeram.det.textContent = resumoSelecionado.ativ.nome.slice(0, 42);
            } else {
                kpiFizeram.val.textContent = '0';
                kpiFizeram.det.textContent = 'Nenhuma atividade';
                kpiNaoFizeram.val.textContent = '0';
                kpiNaoFizeram.det.textContent = 'Nenhuma atividade';
            }

            // Renderiza Coluna Esquerda (Gráfico Horizontal Clicável de Todas as Atividades)
            listaAtividadesEl.replaceChildren();
            if (resumosAtiv.length === 0) {
                const vazioAt = document.createElement('div');
                vazioAt.style.cssText = 'padding:20px; text-align:center; color:#64748b; font-size:12px;';
                vazioAt.textContent = 'Nenhuma atividade/recurso retornado para os tipos selecionados.';
                listaAtividadesEl.appendChild(vazioAt);
            } else {
                resumosAtiv.forEach(item => {
                    const sel = item.ativ.idx === atividadeSelecionadaIdx;
                    const pctOk = item.total > 0 ? Math.round((item.acessaram.length / item.total) * 100) : 0;
                    const pctPend = item.total > 0 ? (100 - pctOk) : 0;

                    const card = document.createElement('div');
                    card.style.cssText = `
                        padding: 9px 11px; border-radius: 8px; cursor: pointer;
                        border: 2px solid ${sel ? '#001ae6' : '#e2e8f0'};
                        background: ${sel ? '#eff6ff' : '#ffffff'};
                        display: flex; flex-direction: column; gap: 5px;
                        transition: border-color 0.15s ease;
                    `;
                    card.addEventListener('click', () => {
                        atividadeSelecionadaIdx = item.ativ.idx;
                        alunosDesmarcadosEmail.clear();
                        assuntoEditadoManualmente = false;
                        if (abaDetalheAtiva === 'MATRIZ_ALUNOS') abaDetalheAtiva = 'SEM_ACESSO';
                        renderizarDashboardCompleto();
                    });

                    const topC = document.createElement('div');
                    topC.style.cssText = 'display:flex; justify-content:space-between; align-items:flex-start; gap:6px;';
                    const nmAt = document.createElement('span');
                    nmAt.style.cssText = `font-size:12px; font-weight:700; color:${sel ? '#001ae6' : '#0f172a'}; line-height:1.25;`;
                    nmAt.textContent = item.ativ.nome;

                    const badgePend = document.createElement('span');
                    const temPend = item.naoAcessaram.length > 0;
                    badgePend.textContent = temPend ? `❌ ${item.naoAcessaram.length} sem acesso` : '✅ 100% feito';
                    badgePend.style.cssText = `
                        flex-shrink:0; font-size:10.5px; font-weight:800; padding:2px 7px; border-radius:999px;
                        background:${temPend ? '#fee2e2' : '#dcfce7'};
                        color:${temPend ? '#b91c1c' : '#166534'};
                    `;
                    topC.appendChild(nmAt);
                    topC.appendChild(badgePend);

                    const trilha = document.createElement('div');
                    trilha.style.cssText = 'width:100%; height:9px; background:#e2e8f0; border-radius:5px; overflow:hidden; display:flex;';
                    const bOk = document.createElement('div');
                    bOk.style.cssText = `width:${pctOk}%; height:100%; background:#22c55e;`;
                    const bNo = document.createElement('div');
                    bNo.style.cssText = `width:${pctPend}%; height:100%; background:#ef4444;`;
                    trilha.appendChild(bOk);
                    trilha.appendChild(bNo);

                    const rodC = document.createElement('div');
                    rodC.style.cssText = 'display:flex; justify-content:space-between; font-size:10.5px; color:#475569; font-weight:600;';
                    const spOk = document.createElement('span');
                    spOk.style.color = '#15803d';
                    spOk.textContent = `✅ Fizeram: ${item.acessaram.length} (${pctOk}%)`;
                    const spNo = document.createElement('span');
                    spNo.style.color = '#b91c1c';
                    spNo.textContent = `❌ Não fizeram: ${item.naoAcessaram.length} (${pctPend}%)`;
                    rodC.appendChild(spOk);
                    rodC.appendChild(spNo);

                    card.appendChild(topC);
                    card.appendChild(trilha);
                    card.appendChild(rodC);
                    listaAtividadesEl.appendChild(card);
                });
            }

            // Renderiza Coluna Direita — Foco total em QUEM NÃO FEZ + Envio Direto de E-mail
            const qtdSem = resumoSelecionado ? resumoSelecionado.naoAcessaram.length : 0;
            const alunosComPendenciaMatriz = matrizGeral.filter(a => a.pendentes.length > 0);
            estilizarBotaoSegmentado(btnAbaSemAcesso, abaDetalheAtiva === 'SEM_ACESSO', '#dc2626');
            btnAbaSemAcesso.textContent = `❌ Quem NÃO Fez (${qtdSem})`;
            estilizarBotaoSegmentado(btnAbaMatriz, abaDetalheAtiva === 'MATRIZ_ALUNOS', '#001ae6');
            btnAbaMatriz.textContent = `📋 Pendências por Aluno (${alunosComPendenciaMatriz.length})`;

            btnAlternarAgrup.style.display = abaDetalheAtiva === 'MATRIZ_ALUNOS' ? 'none' : 'inline-block';
            btnAlternarAgrup.textContent = modoAgrupamentoLista === 'LISTA' ? '🏫 Agrupar por Turma' : '📋 Lista Corrida';

            // Calcula destinatários selecionados para envio de e-mail
            const destinatariosNaoFez = resumoSelecionado
                ? resumoSelecionado.naoAcessaram.filter(al => !alunosDesmarcadosEmail.has(al.chave))
                : [];
            const idsEmailSelecionados = destinatariosNaoFez.map(al => al.userId).filter(Boolean);
            const qtdDestEmail = abaDetalheAtiva === 'MATRIZ_ALUNOS'
                ? alunosComPendenciaMatriz.filter(al => al.userId).length
                : (idsEmailSelecionados.length > 0 ? idsEmailSelecionados.length : (alunosDesmarcadosEmail.size === 0 && resumoSelecionado ? resumoSelecionado.rawIdsSemAcessoFallback.length : 0));

            btnToggleEmailDash.textContent = `✉️ Mandar E-mail (${qtdDestEmail})`;
            btnToggleEmailDash.disabled = qtdDestEmail === 0;
            btnToggleEmailDash.style.opacity = qtdDestEmail === 0 ? '0.55' : '1';
            btnToggleEmailDash.style.cursor = qtdDestEmail === 0 ? 'not-allowed' : 'pointer';

            if (resumoSelecionado && !assuntoEditadoManualmente) {
                inputAssuntoEmail.value = `Curso: ${dadosAtuais.tituloCurso} — Atividade pendente: ${resumoSelecionado.ativ.nome}`;
            }

            const alunosPreviewEmail = abaDetalheAtiva === 'MATRIZ_ALUNOS'
                ? alunosComPendenciaMatriz.filter(al => al.userId)
                : destinatariosNaoFez;

            if (abaDetalheAtiva === 'MATRIZ_ALUNOS') {
                infoDestEmail.textContent = `📨 Destinatários: ${qtdDestEmail} aluno(s) com alguma atividade pendente (${rotuloTurno})`;
            } else if (resumoSelecionado) {
                infoDestEmail.textContent = `📨 Destinatários: ${qtdDestEmail} aluno(s) selecionado(s) que NÃO fizeram "${resumoSelecionado.ativ.nome}" (${rotuloTurno})`;
            }

            previewDestEmail.replaceChildren();
            if (alunosPreviewEmail.length > 0) {
                const lblP = document.createElement('strong');
                lblP.style.cssText = 'color:#1e40af; margin-right:2px;';
                lblP.textContent = 'Para:';
                previewDestEmail.appendChild(lblP);
                alunosPreviewEmail.forEach(al => {
                    const chipNome = document.createElement('span');
                    chipNome.textContent = al.nome;
                    chipNome.style.cssText = 'background:#dbeafe; color:#1e3a8a; border:1px solid #93c5fd; border-radius:999px; padding:1px 7px; font-size:10.5px; font-weight:700;';
                    previewDestEmail.appendChild(chipNome);
                });
            } else if (qtdDestEmail > 0) {
                previewDestEmail.textContent = `${qtdDestEmail} aluno(s) selecionado(s) pelo gráfico do Moodle.`;
            } else {
                previewDestEmail.textContent = 'Nenhum aluno selecionado para envio. Marque ao menos 1 aluno na lista abaixo.';
            }

            listaAlunosEl.replaceChildren();
            const termo = termoBuscaAluno.trim().toLowerCase();

            if (abaDetalheAtiva === 'MATRIZ_ALUNOS') {
                barraResumoNaoFez.style.display = 'none';
                titAlunosCol.textContent = `📋 Alunos com Atividades Pendentes (${rotuloTurno})`;
                const filtradosM = alunosComPendenciaMatriz.filter(r => {
                    if (!termo) return true;
                    return `${r.nome} ${r.turmas.join(' ')} ${r.pendentes.join(' ')}`.toLowerCase().includes(termo);
                });
                if (filtradosM.length === 0) {
                    const vz = document.createElement('div');
                    vz.style.cssText = 'padding:24px; text-align:center; color:#15803d; font-size:12.5px; font-weight:700;';
                    vz.textContent = alunosComPendenciaMatriz.length === 0
                        ? '🎉 Nenhum aluno com atividade pendente neste filtro!'
                        : 'Nenhum aluno encontrado para a busca digitada.';
                    listaAlunosEl.appendChild(vz);
                    return;
                }
                filtradosM.forEach((al, idxA) => {
                    const row = document.createElement('div');
                    row.style.cssText = 'padding:8px 10px; border-radius:8px; border:1px solid #fecaca; background:#fffbfb; display:flex; flex-direction:column; gap:4px;';

                    const topR = document.createElement('div');
                    topR.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;';

                    const nomeBox = document.createElement('div');
                    nomeBox.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap;';
                    const numSp = document.createElement('span');
                    numSp.style.cssText = 'font-size:11px; font-weight:800; color:#64748b;';
                    numSp.textContent = `${idxA + 1}.`;
                    nomeBox.appendChild(numSp);

                    if (al.userId) {
                        const aProf = document.createElement('a');
                        aProf.href = `${window.location.origin}/user/view.php?id=${encodeURIComponent(al.userId)}&course=${encodeURIComponent(dadosAtuais.courseId)}`;
                        aProf.target = '_blank';
                        aProf.rel = 'noopener noreferrer';
                        aProf.textContent = `${al.nome} ↗`;
                        aProf.style.cssText = 'font-size:12px; font-weight:700; color:#0f172a; text-decoration:none;';
                        nomeBox.appendChild(aProf);
                    } else {
                        const nmSp = document.createElement('strong');
                        nmSp.style.cssText = 'font-size:12px; color:#0f172a;';
                        nmSp.textContent = al.nome;
                        nomeBox.appendChild(nmSp);
                    }

                    al.turmas.forEach(t => {
                        const tagT = document.createElement('span');
                        tagT.textContent = t;
                        tagT.style.cssText = 'font-size:10px; font-family:monospace; font-weight:700; background:#e0e7ff; color:#1e3a8a; padding:1px 6px; border-radius:4px;';
                        nomeBox.appendChild(tagT);
                    });

                    const contSp = document.createElement('span');
                    contSp.textContent = `❌ Faltam ${al.pendentes.length} de ${al.feitas.length + al.pendentes.length}`;
                    contSp.style.cssText = 'font-size:10.5px; font-weight:800; padding:2px 8px; border-radius:999px; background:#fee2e2; color:#b91c1c;';

                    topR.appendChild(nomeBox);
                    topR.appendChild(contSp);
                    row.appendChild(topR);

                    const pendTxt = document.createElement('div');
                    pendTxt.style.cssText = 'font-size:11px; color:#991b1b; line-height:1.35;';
                    pendTxt.textContent = `Não fez: ${al.pendentes.join(' • ')}`;
                    row.appendChild(pendTxt);
                    listaAlunosEl.appendChild(row);
                });
                return;
            }

            if (!resumoSelecionado) {
                barraResumoNaoFez.style.display = 'none';
                titAlunosCol.textContent = '❌ Selecione uma atividade à esquerda';
                return;
            }

            const listaBase = resumoSelecionado.naoAcessaram;
            titAlunosCol.textContent = `❌ Quem NÃO fez: ${resumoSelecionado.ativ.nome} (${rotuloTurno})`;

            if (listaBase.length > 0) {
                const pctNao = resumoSelecionado.total > 0 ? Math.round((listaBase.length / resumoSelecionado.total) * 100) : 0;
                const turmasComPend = new Set();
                listaBase.forEach(al => al.turmas.forEach(t => turmasComPend.add(t)));
                barraResumoNaoFez.style.display = 'flex';
                txtResumoNaoFez.textContent = `❌ ${listaBase.length} de ${resumoSelecionado.total} alunos (${pctNao}%) NÃO fizeram • em ${turmasComPend.size} turma(s)`;
                chkSelecionarTodosEmail.checked = alunosDesmarcadosEmail.size === 0;
                txtSelTodosEmail.textContent = `Selecionar todos (${destinatariosNaoFez.length}/${listaBase.length})`;
            } else {
                barraResumoNaoFez.style.display = 'none';
            }

            const filtrados = listaBase.filter(al => {
                if (!termo) return true;
                return `${al.nome} ${al.turmas.join(' ')} ${al.userId || ''}`.toLowerCase().includes(termo);
            });

            if (filtrados.length === 0) {
                const vz = document.createElement('div');
                vz.style.cssText = 'padding:26px; text-align:center; color:#15803d; font-size:12.5px; font-weight:700;';
                vz.textContent = listaBase.length === 0
                    ? '🎉 Todos os alunos das turmas filtradas já fizeram esta atividade!'
                    : 'Nenhum aluno corresponde à busca digitada.';
                listaAlunosEl.appendChild(vz);
                return;
            }

            function criarLinhaAlunoNaoFez(al, numero) {
                const marcado = !alunosDesmarcadosEmail.has(al.chave);
                const row = document.createElement('div');
                row.style.cssText = `
                    display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;
                    padding:7px 10px; border-radius:7px;
                    border:1px solid ${marcado ? '#fecaca' : '#e2e8f0'};
                    background:${marcado ? '#fffbfb' : '#f8fafc'};
                    opacity:${marcado ? '1' : '0.68'};
                `;
                const esq = document.createElement('div');
                esq.style.cssText = 'display:flex; align-items:center; gap:7px; min-width:0;';

                const chkAl = document.createElement('input');
                chkAl.type = 'checkbox';
                chkAl.checked = marcado;
                chkAl.title = 'Incluir aluno no envio de e-mail';
                chkAl.style.cssText = 'cursor:pointer; accent-color:#001ae6;';
                chkAl.addEventListener('change', () => {
                    if (chkAl.checked) alunosDesmarcadosEmail.delete(al.chave);
                    else alunosDesmarcadosEmail.add(al.chave);
                    renderizarDashboardCompleto();
                });
                esq.appendChild(chkAl);

                const idxSp = document.createElement('span');
                idxSp.style.cssText = 'font-size:11px; font-weight:800; color:#64748b; min-width:20px;';
                idxSp.textContent = `${numero}.`;
                esq.appendChild(idxSp);

                if (al.userId) {
                    const aProf = document.createElement('a');
                    aProf.href = `${window.location.origin}/user/view.php?id=${encodeURIComponent(al.userId)}&course=${encodeURIComponent(dadosAtuais.courseId)}`;
                    aProf.target = '_blank';
                    aProf.rel = 'noopener noreferrer';
                    aProf.textContent = `${al.nome} ↗`;
                    aProf.title = `Abrir perfil no Moodle (ID: ${al.userId})`;
                    aProf.style.cssText = 'font-size:12px; font-weight:700; color:#0f172a; text-decoration:none;';
                    esq.appendChild(aProf);
                } else {
                    const nm = document.createElement('span');
                    nm.style.cssText = 'font-size:12px; font-weight:700; color:#0f172a;';
                    nm.textContent = al.nome;
                    esq.appendChild(nm);
                }

                const dir = document.createElement('div');
                dir.style.cssText = 'display:flex; gap:4px; align-items:center; flex-wrap:wrap;';
                al.turmas.forEach(t => {
                    const tag = document.createElement('span');
                    tag.textContent = t;
                    tag.style.cssText = `font-size:10.5px; font-family:monospace; font-weight:700; padding:2px 7px; border-radius:5px; background:${REGEX_MANHA.test(t) ? '#dbeafe' : (REGEX_TARDE.test(t) ? '#ffedd5' : '#e2e8f0')}; color:${REGEX_MANHA.test(t) ? '#1e40af' : (REGEX_TARDE.test(t) ? '#c2410c' : '#334155')};`;
                    dir.appendChild(tag);
                });

                const tagStatus = document.createElement('span');
                tagStatus.textContent = '❌ Não fez';
                tagStatus.style.cssText = 'font-size:10px; font-weight:800; padding:2px 6px; border-radius:5px; background:#fee2e2; color:#b91c1c;';
                dir.appendChild(tagStatus);

                row.appendChild(esq);
                row.appendChild(dir);
                return row;
            }

            if (modoAgrupamentoLista === 'POR_TURMA') {
                const porTurma = new Map();
                filtrados.forEach(al => {
                    (al.turmas.length > 0 ? al.turmas : ['Geral']).forEach(t => {
                        if (!porTurma.has(t)) porTurma.set(t, []);
                        porTurma.get(t).push(al);
                    });
                });
                Array.from(porTurma.entries())
                    .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
                    .forEach(([turmaCod, alunosT]) => {
                        const secT = document.createElement('div');
                        secT.style.cssText = 'display:flex; flex-direction:column; gap:4px; margin-bottom:6px;';
                        const cabT = document.createElement('div');
                        cabT.style.cssText = 'font-size:11.5px; font-weight:800; font-family:monospace; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:6px; padding:4px 9px; display:flex; justify-content:space-between;';
                        cabT.textContent = `🏫 ${turmaCod} — ${alunosT.length} aluno${alunosT.length > 1 ? 's' : ''} NÃO fizeram`;
                        secT.appendChild(cabT);
                        alunosT.forEach((al, idxAl) => secT.appendChild(criarLinhaAlunoNaoFez(al, idxAl + 1)));
                        listaAlunosEl.appendChild(secT);
                    });
            } else {
                filtrados.forEach((al, idxAl) => {
                    listaAlunosEl.appendChild(criarLinhaAlunoNaoFez(al, idxAl + 1));
                });
            }
        }

        function renderizarCheckboxesTiposAtiv() {
            boxTiposAtiv.replaceChildren();
            if (!configAtual || configAtual.modulos.length === 0) return;

            const lblT = document.createElement('strong');
            lblT.style.cssText = 'font-size:11px; color:#334155;';
            lblT.textContent = 'Incluir no gráfico:';
            boxTiposAtiv.appendChild(lblT);

            configAtual.modulos.forEach(m => {
                const lb = document.createElement('label');
                lb.style.cssText = 'display:inline-flex; align-items:center; gap:4px; font-size:11.5px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; padding:3px 8px; cursor:pointer;';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = Boolean(m.selecionado);
                chk.addEventListener('change', () => {
                    m.selecionado = chk.checked;
                });
                lb.appendChild(chk);
                lb.appendChild(document.createTextNode(m.rotulo));
                boxTiposAtiv.appendChild(lb);
            });
        }

        async function executarCarregamentoGrafico(forcarConfig = false) {
            if (!usuarioEstaLogadoNoMoodle(document)) {
                mostrarBannerDash('erro', '🔒 Sessão não detectada. Faça login na plataforma Demà Digital para usar o Dashboard de Gráficos.');
                return;
            }
            if (!courseIdAtual) {
                mostrarBannerDash('aviso', 'ℹ️ Abra um Encontro no Moodle (ou selecione um Encontro no topo) para carregar o Gráfico de Análise de Acessos.');
                return;
            }

            if (ctrlAbortDash) ctrlAbortDash.abort();
            ctrlAbortDash = new AbortController();
            const sinal = ctrlAbortDash.signal;

            btnRecarregarDados.disabled = true;
            btnRecarregarDados.textContent = '⏳ Carregando...';
            mostrarBannerDash('info', '⏳ Acessando "Acessos aos recursos/atividades" no Moodle e consolidando todas as turmas...');

            try {
                if (forcarConfig || !configAtual || configAtual.courseId !== Number(courseIdAtual)) {
                    configAtual = await carregarConfiguracaoGraficoAnalise(courseIdAtual, sinal);
                    inputDataInicioDash.value = configAtual.dataInicioPadrao;
                    renderizarCheckboxesTiposAtiv();
                }

                const selecionados = configAtual.modulos.filter(m => m.selecionado);
                if (selecionados.length === 0) {
                    mostrarBannerDash('aviso', '⚠️ Selecione pelo menos 1 tipo de atividade em "⚙️ Tipos de Atividade" e clique em "🔄 Atualizar Gráfico".');
                    return;
                }

                dadosAtuais = await buscarDadosGraficoAnalise(courseIdAtual, {
                    modulosSelecionados: selecionados,
                    dataInicio: inputDataInicioDash.value || configAtual.dataInicioPadrao,
                    incluirOcultos: chkOcultosDash.checked
                }, sinal);

                turmasDesmarcadasManualmente.clear();
                alunosDesmarcadosEmail.clear();
                assuntoEditadoManualmente = false;
                atividadeSelecionadaIdx = null;
                subDash.textContent = `📚 ${dadosAtuais.tituloCurso} • ${dadosAtuais.grupos.length} turma(s) no encontro • Atualizado às ${dadosAtuais.carregadoEm}`;
                linkGraficoOriginal.href = dadosAtuais.urlGraph;
                linkGraficoOriginal.style.display = 'inline-block';

                // Se no turno selecionado (Manhã) o tutor não tiver turmas mas tiver na Tarde, alterna automaticamente para Tarde
                const ctxCheck = obterGruposFiltradosDash();
                if (turnoAtivoDash === 'M' && ctxCheck.gruposManha.length === 0 && ctxCheck.gruposTarde.length > 0) {
                    turnoAtivoDash = 'V';
                }

                mostrarBannerDash('', '');
                renderizarDashboardCompleto();
            } catch (err) {
                if (sinal.aborted) return;
                if (err && err.message === 'LOGIN_REQUIRED') {
                    mostrarBannerDash('erro', '🔒 Você precisa estar logado na plataforma Demà Digital para carregar o Gráfico de Análise.');
                } else {
                    mostrarBannerDash('erro', `❌ Não foi possível carregar os dados do Gráfico de Análise: ${err.message || err}`);
                }
            } finally {
                btnRecarregarDados.disabled = false;
                btnRecarregarDados.textContent = '🔄 Atualizar Gráfico';
            }
        }

        // Eventos dos controles do Dashboard
        selectEncontroDash.addEventListener('change', () => {
            const val = parseInt(selectEncontroDash.value, 10);
            if (val > 1) {
                courseIdAtual = val;
                executarCarregamentoGrafico(true);
            }
        });
        btnRecarregarDados.addEventListener('click', () => executarCarregamentoGrafico(false));
        selectTutorDash.addEventListener('change', () => {
            tutorAtivoDash = selectTutorDash.value;
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            renderizarDashboardCompleto();
        });
        btnTurnoM.addEventListener('click', () => {
            turnoAtivoDash = 'M';
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            renderizarDashboardCompleto();
        });
        btnTurnoV.addEventListener('click', () => {
            turnoAtivoDash = 'V';
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            renderizarDashboardCompleto();
        });
        btnTurnoAmbos.addEventListener('click', () => {
            turnoAtivoDash = 'TODOS';
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            renderizarDashboardCompleto();
        });
        selectDiaDash.addEventListener('change', () => {
            diaFiltroDash = selectDiaDash.value;
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            renderizarDashboardCompleto();
        });
        btnAbaSemAcesso.addEventListener('click', () => {
            abaDetalheAtiva = 'SEM_ACESSO';
            renderizarDashboardCompleto();
        });
        btnAbaMatriz.addEventListener('click', () => {
            abaDetalheAtiva = 'MATRIZ_ALUNOS';
            renderizarDashboardCompleto();
        });
        btnAlternarAgrup.addEventListener('click', () => {
            modoAgrupamentoLista = modoAgrupamentoLista === 'LISTA' ? 'POR_TURMA' : 'LISTA';
            renderizarDashboardCompleto();
        });
        inputBuscaAlunoDash.addEventListener('input', () => {
            termoBuscaAluno = inputBuscaAlunoDash.value || '';
            renderizarDashboardCompleto();
        });

        chkSelecionarTodosEmail.addEventListener('change', () => {
            if (!dadosAtuais) return;
            const ctx = obterGruposFiltradosDash();
            const ativObj = dadosAtuais.atividades.find(a => a.idx === atividadeSelecionadaIdx);
            if (!ativObj) return;
            const cons = consolidarAlunosDaAtividade(ativObj, ctx.gruposAtivos);
            if (chkSelecionarTodosEmail.checked) {
                alunosDesmarcadosEmail.clear();
            } else {
                cons.naoAcessaram.forEach(al => alunosDesmarcadosEmail.add(al.chave));
            }
            renderizarDashboardCompleto();
        });

        btnToggleEmailDash.addEventListener('click', () => {
            const aberto = boxEnviarEmailDash.style.display !== 'none';
            boxEnviarEmailDash.style.display = aberto ? 'none' : 'flex';
            if (!aberto) {
                painelCorpoAlunos.scrollTop = 0;
                textareaMensagemEmail.focus();
            }
        });

        btnFecharEmailBox.addEventListener('click', () => {
            boxEnviarEmailDash.style.display = 'none';
        });

        btnModeloMsgEmail.addEventListener('click', () => {
            if (!dadosAtuais) return;
            const ativObj = dadosAtuais.atividades.find(a => a.idx === atividadeSelecionadaIdx);
            const nomeAtivTxt = ativObj ? ativObj.nome : 'atividades pendentes do encontro';
            if (!inputAssuntoEmail.value.trim()) {
                inputAssuntoEmail.value = `Curso: ${dadosAtuais.tituloCurso} — Atividade pendente: ${nomeAtivTxt}`;
            }
            textareaMensagemEmail.value = abaDetalheAtiva === 'MATRIZ_ALUNOS'
                ? `Olá!\n\nNotamos que você ainda possui atividades pendentes no encontro "${dadosAtuais.tituloCurso}".\n\nPor favor, acesse a plataforma Demà Digital e conclua suas atividades o quanto antes. Qualquer dúvida, estamos à disposição!`
                : `Olá!\n\nNotamos que você ainda não realizou a atividade "${nomeAtivTxt}" no encontro "${dadosAtuais.tituloCurso}".\n\nPor favor, acesse a plataforma Demà Digital para concluí-la. Caso precise de apoio, conte com a tutoria!`;
            textareaMensagemEmail.focus();
        });

        btnEnviarEmailAgora.addEventListener('click', async () => {
            if (!dadosAtuais) return;
            const assunto = (inputAssuntoEmail.value || '').trim();
            const mensagem = (textareaMensagemEmail.value || '').trim();
            if (!assunto) {
                mostrarFeedbackDash('⚠️ Preencha o assunto do e-mail antes de enviar.', '#d97706');
                inputAssuntoEmail.focus();
                return;
            }
            if (!mensagem) {
                mostrarFeedbackDash('⚠️ Digite a mensagem do e-mail antes de enviar.', '#d97706');
                textareaMensagemEmail.focus();
                return;
            }

            const ctx = obterGruposFiltradosDash();
            const rotTurno = turnoAtivoDash === 'M' ? 'Manhã' : (turnoAtivoDash === 'V' ? 'Tarde' : 'Manhã + Tarde');
            let idsDestino = [];
            let otherVal = '';
            let actionUrl = dadosAtuais.emailActionPadrao;
            let rotuloAlvo = '';

            if (abaDetalheAtiva === 'MATRIZ_ALUNOS') {
                const pendMatriz = construirMatrizAlunos(dadosAtuais.atividades, ctx.gruposAtivos).filter(a => a.pendentes.length > 0);
                idsDestino = pendMatriz.map(a => a.userId).filter(Boolean);
                const primeiraAtiv = dadosAtuais.atividades.find(a => a.emailOtherS);
                otherVal = primeiraAtiv ? primeiraAtiv.emailOtherS : '';
                rotuloAlvo = `${idsDestino.length} aluno(s) com atividades pendentes (${rotTurno})`;
            } else {
                const ativObj = dadosAtuais.atividades.find(a => a.idx === atividadeSelecionadaIdx);
                if (!ativObj) return;
                const cons = consolidarAlunosDaAtividade(ativObj, ctx.gruposAtivos);
                const selecionados = cons.naoAcessaram.filter(al => !alunosDesmarcadosEmail.has(al.chave));
                idsDestino = selecionados.map(al => al.userId).filter(Boolean);
                if (idsDestino.length === 0 && alunosDesmarcadosEmail.size === 0 && cons.rawIdsSemAcessoFallback.length > 0) {
                    idsDestino = cons.rawIdsSemAcessoFallback.slice();
                }
                otherVal = ativObj.emailOtherS || ativObj.emailOtherA || '';
                if (ativObj.emailAction) actionUrl = ativObj.emailAction;
                rotuloAlvo = `${idsDestino.length} aluno(s) que NÃO fizeram "${ativObj.nome}" (${rotTurno})`;
            }

            const idsUnicos = Array.from(new Set(idsDestino));
            if (idsUnicos.length === 0) {
                mostrarFeedbackDash('⚠️ Nenhum aluno selecionado com ID válido para envio de e-mail.', '#d97706');
                return;
            }

            const confirmou = confirm(`Deseja enviar este e-mail pelo Moodle para ${rotuloAlvo}?\n\nAssunto: ${assunto}`);
            if (!confirmou) return;

            btnEnviarEmailAgora.disabled = true;
            btnEnviarEmailAgora.textContent = '⏳ Enviando...';
            mostrarFeedbackDash(`⏳ Enviando e-mail pelo Moodle para ${idsUnicos.length} aluno(s)...`, '#1e3a8a');

            try {
                const resEmail = await enviarEmailGraficoAnalise({
                    courseId: dadosAtuais.courseId,
                    actionUrl,
                    ids: idsUnicos,
                    other: otherVal,
                    subject: assunto,
                    texto: mensagem,
                    ccteachers: chkCcProfessores.checked
                });
                mostrarFeedbackDash(`✅ E-mail enviado com sucesso pelo Moodle para ${resEmail.qtdEnviados} aluno(s)!`, '#15803d');
                textareaMensagemEmail.value = '';
                boxEnviarEmailDash.style.display = 'none';
            } catch (err) {
                mostrarFeedbackDash(`❌ Falha ao enviar e-mail: ${err.message || err}`, '#dc2626');
            } finally {
                btnEnviarEmailAgora.disabled = false;
                btnEnviarEmailAgora.textContent = '📨 Enviar E-mail Agora';
            }
        });

        btnCopiarListaAlunos.addEventListener('click', async () => {
            if (!dadosAtuais) return;
            const ctx = obterGruposFiltradosDash();
            const rotTurno = turnoAtivoDash === 'M' ? 'Manhã' : (turnoAtivoDash === 'V' ? 'Tarde' : 'Manhã + Tarde');
            const linhas = [];

            if (abaDetalheAtiva === 'MATRIZ_ALUNOS') {
                const matriz = construirMatrizAlunos(dadosAtuais.atividades, ctx.gruposAtivos).filter(a => a.pendentes.length > 0);
                if (matriz.length === 0) {
                    mostrarFeedbackDash('ℹ️ Nenhum aluno com pendência para copiar!', '#0369a1');
                    return;
                }
                linhas.push(`📋 ALUNOS COM ATIVIDADES PENDENTES — ${dadosAtuais.tituloCurso}`);
                linhas.push(`Tutor: ${tutorAtivoDash} | Turno: ${rotTurno} | Total com pendências: ${matriz.length}`);
                linhas.push('------------------------------------------------------------');
                matriz.forEach((al, i) => {
                    linhas.push(`${i + 1}. ${al.nome} [${al.turmas.join(', ')}] — Falta (${al.pendentes.length}): ${al.pendentes.join(' | ')}`);
                });
            } else {
                const ativObj = dadosAtuais.atividades.find(a => a.idx === atividadeSelecionadaIdx);
                if (!ativObj) return;
                const cons = consolidarAlunosDaAtividade(ativObj, ctx.gruposAtivos);
                const lista = cons.naoAcessaram;
                if (lista.length === 0) {
                    mostrarFeedbackDash('ℹ️ Nenhum aluno sem acesso nesta atividade!', '#0369a1');
                    return;
                }
                linhas.push(`📋 NÃO FIZERAM / SEM ACESSO — ${ativObj.nome}`);
                linhas.push(`Encontro: ${dadosAtuais.tituloCurso}`);
                linhas.push(`Tutor: ${tutorAtivoDash} | Turno: ${rotTurno} | Turmas: ${ctx.gruposAtivos.length} | Alunos: ${lista.length}`);
                linhas.push('------------------------------------------------------------');
                lista.forEach((al, i) => {
                    linhas.push(`${i + 1}. ${al.nome} (${al.turmas.join(', ')})`);
                });
            }

            try {
                await navigator.clipboard.writeText(linhas.join('\n'));
                mostrarFeedbackDash(`✅ Lista copiada com sucesso (${linhas.length - 3} aluno(s))!`);
            } catch (e) {
                mostrarFeedbackDash('❌ Não foi possível copiar automaticamente.', '#dc2626');
            }
        });

        btnBaixarCsvDash.addEventListener('click', () => {
            if (!dadosAtuais) return;
            const ctx = obterGruposFiltradosDash();
            const rotTurno = turnoAtivoDash === 'M' ? 'Manha' : (turnoAtivoDash === 'V' ? 'Tarde' : 'Ambos');
            const escCsv = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

            const cab = ['Encontro', 'Tutor', 'Turno', 'Turma', 'Atividade', 'Status', 'Aluno', 'ID Moodle'].join(';');
            const rowsCsv = [];

            const ativAlvos = abaDetalheAtiva === 'MATRIZ_ALUNOS'
                ? dadosAtuais.atividades
                : dadosAtuais.atividades.filter(a => a.idx === atividadeSelecionadaIdx);

            ativAlvos.forEach(ativ => {
                const cons = consolidarAlunosDaAtividade(ativ, ctx.gruposAtivos);
                cons.naoAcessaram.forEach(al => {
                    rowsCsv.push([
                        escCsv(dadosAtuais.tituloCurso),
                        escCsv(tutorAtivoDash),
                        escCsv(rotTurno),
                        escCsv(al.turmas.join(' | ')),
                        escCsv(ativ.nome),
                        escCsv('NAO FEZ / SEM ACESSO'),
                        escCsv(al.nome),
                        escCsv(al.userId || '')
                    ].join(';'));
                });
            });

            if (rowsCsv.length === 0) {
                mostrarFeedbackDash('⚠️ Nenhum aluno sem acesso encontrado para exportar.', '#d97706');
                return;
            }

            const csv = '\uFEFF' + [cab, ...rowsCsv].join('\r\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const urlB = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = urlB;
            a.download = `nao-fizeram-${rotTurno.toLowerCase()}-${formatarDataLocalYYYYMMDD()}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(urlB), 1000);
            mostrarFeedbackDash(`✅ Planilha CSV baixada (${rowsCsv.length} pendência(s))!`);
        });

        aoReabrirDashboardGraficos = () => {
            tutorAtivoDash = getInstrutorAtivo();
            preencherSelectTutoresDash();
            turmasDesmarcadasManualmente.clear();
            alunosDesmarcadosEmail.clear();
            const novoCourseId = extrairCourseIdAtualMoodle();
            if (novoCourseId && novoCourseId !== courseIdAtual) {
                courseIdAtual = novoCourseId;
                executarCarregamentoGrafico(true);
            } else if (dadosAtuais) {
                renderizarDashboardCompleto();
            } else {
                executarCarregamentoGrafico(true);
            }
        };

        document.body.appendChild(overlay);
        executarCarregamentoGrafico(true);
    }

    // =========================================================================
    // MOTOR DE BLOQUEIO DE FÓRUNS POR DATA (ABERTURA E ENCERRAMENTO)
    // =========================================================================
    const MAPA_MESES_FORUM_MOODLE = Object.freeze({
        jan: 1, janeiro: 1, january: 1,
        fev: 2, fevereiro: 2, feb: 2, february: 2,
        mar: 3, marco: 3, march: 3,
        abr: 4, abril: 4, apr: 4, april: 4,
        mai: 5, maio: 5, may: 5,
        jun: 6, junho: 6, june: 6,
        jul: 7, julho: 7, july: 7,
        ago: 8, agosto: 8, aug: 8, august: 8,
        set: 9, setembro: 9, sep: 9, sept: 9, september: 9,
        out: 10, outubro: 10, oct: 10, october: 10,
        nov: 11, novembro: 11, november: 11,
        dez: 12, dezembro: 12, dec: 12, december: 12
    });

    function normalizarTextoComparacaoForum(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function identificarTipoForumAlvo(titulo) {
        const norm = normalizarTextoComparacaoForum(titulo);
        if (!norm) return '';
        if (/(mudanca\s+comeca(?:\s+aqui\s+e\s+agora)?|\bencerramento\b)/.test(norm)) {
            return 'encerramento';
        }
        if (/\babertura\b/.test(norm)) {
            return 'abertura';
        }
        return '';
    }

    function extrairChaveCanonicaForumUrl(urlStr) {
        try {
            const u = new URL(urlStr, window.location.origin);
            const id = u.searchParams.get('id');
            if (id) return `cmid:${id}`;
            const f = u.searchParams.get('f');
            if (f) return `forum:${f}`;
            return u.origin + u.pathname + u.search;
        } catch (e) {
            return String(urlStr || '');
        }
    }

    function extrairLinksForunsAlvoDeDocCurso(doc, baseUrl) {
        if (!doc) return [];
        const area = obterAreaPrincipalMoodle(doc) || doc.body || doc;
        if (!area || typeof area.querySelectorAll !== 'function') return [];

        const encontrados = [];
        const vistos = new Set();

        Array.from(area.querySelectorAll('a[href]')).forEach(aEl => {
            if (elementoEstaOcultoNoMoodle(aEl)) return;
            const href = aEl.getAttribute('href') || '';
            const urlNorm = normalizarUrlMoodle(href, baseUrl || window.location.href);
            if (!urlNorm) return;
            if (!/\/mod\/forum\/view\.php\?[^#]*\b(?:id|f)=\d+/i.test(urlNorm)) return;
            if (/[?&](sesskey|delete|edit|hide|show|move|duplicate|action=)/i.test(urlNorm)) return;

            let titulo = obterTituloElementoComFallback(aEl);
            let tipo = identificarTipoForumAlvo(titulo);
            if (!tipo) {
                const itemAtiv = aEl.closest('li.activity, .activity-item');
                const inst = itemAtiv ? itemAtiv.querySelector('.instancename, .activityname') : null;
                const titInst = limparTextoMoodle(inst);
                if (titInst) {
                    tipo = identificarTipoForumAlvo(titInst);
                    if (tipo) titulo = titInst;
                }
            }
            if (!tipo) return;

            const chave = extrairChaveCanonicaForumUrl(urlNorm);
            if (vistos.has(chave)) return;
            vistos.add(chave);

            encontrados.push({
                tipo,
                titulo: titulo || (tipo === 'abertura' ? 'Fórum de Abertura' : 'A mudança começa aqui e agora'),
                url: urlNorm
            });
        });

        encontrados.sort((a, b) => {
            if (a.tipo === b.tipo) return 0;
            return a.tipo === 'abertura' ? -1 : 1;
        });
        return encontrados;
    }

    function parsearDataCriacaoDiscussaoMoodle(textoData, attrDatetime = '', attrTimestamp = '') {
        const txtBruto = String(textoData || '').replace(/\s+/g, ' ').trim();
        const txtNorm = normalizarTextoComparacaoForum(txtBruto);

        const formatarISO = (ano, mes, dia) => {
            const val = validarDataCalendarioMoodle(ano, mes, dia);
            if (!val) return '';
            return `${val.ano}-${String(val.mes).padStart(2, '0')}-${String(val.dia).padStart(2, '0')}`;
        };

        // 1. DD mes[.] YYYY (ex: "25 jun. 2025", "9 dez. 2026", "10 de dezembro de 2026")
        const mDiaMesAno = txtNorm.match(/\b(\d{1,2})\s*(?:de\s*)?([a-z]{3,12})\.?,?\s*(?:de\s*)?(\d{4})\b/);
        if (mDiaMesAno) {
            const mes = MAPA_MESES_FORUM_MOODLE[mDiaMesAno[2]] || 0;
            const iso = mes ? formatarISO(parseInt(mDiaMesAno[3], 10), mes, parseInt(mDiaMesAno[1], 10)) : '';
            if (iso) return { dataISO: iso, dataTexto: txtBruto };
        }

        // 2. mes[.] DD, YYYY (ex: "Jun 25, 2025")
        const mMesDiaAno = txtNorm.match(/\b([a-z]{3,12})\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
        if (mMesDiaAno) {
            const mes = MAPA_MESES_FORUM_MOODLE[mMesDiaAno[1]] || 0;
            const iso = mes ? formatarISO(parseInt(mMesDiaAno[3], 10), mes, parseInt(mMesDiaAno[2], 10)) : '';
            if (iso) return { dataISO: iso, dataTexto: txtBruto };
        }

        // 3. DD/MM/YYYY ou DD-MM-YYYY
        const mBr = txtNorm.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\b/);
        if (mBr) {
            const iso = formatarISO(parseInt(mBr[3], 10), parseInt(mBr[2], 10), parseInt(mBr[1], 10));
            if (iso) return { dataISO: iso, dataTexto: txtBruto };
        }

        // 4. YYYY-MM-DD
        const mIsoTxt = txtNorm.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
        if (mIsoTxt) {
            const iso = formatarISO(parseInt(mIsoTxt[1], 10), parseInt(mIsoTxt[2], 10), parseInt(mIsoTxt[3], 10));
            if (iso) return { dataISO: iso, dataTexto: txtBruto };
        }

        // 5. Fallback para atributo datetime ISO do <time>
        const dtAttr = String(attrDatetime || '').trim();
        const mDtAttr = dtAttr.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (mDtAttr) {
            const iso = formatarISO(parseInt(mDtAttr[1], 10), parseInt(mDtAttr[2], 10), parseInt(mDtAttr[3], 10));
            if (iso) {
                return {
                    dataISO: iso,
                    dataTexto: txtBruto || `${mDtAttr[3]}/${mDtAttr[2]}/${mDtAttr[1]}`
                };
            }
        }

        // 6. Fallback para data-timestamp Unix (segundos)
        const tsNum = Number(String(attrTimestamp || '').trim());
        if (Number.isFinite(tsNum) && tsNum > 946684800 && tsNum < 4102444800) {
            const dObj = new Date(tsNum * 1000);
            const iso = formatarDataLocalYYYYMMDD(dObj);
            const brFallback = `${String(dObj.getDate()).padStart(2, '0')}/${String(dObj.getMonth() + 1).padStart(2, '0')}/${dObj.getFullYear()}`;
            return {
                dataISO: iso,
                dataTexto: txtBruto || brFallback
            };
        }

        return { dataISO: '', dataTexto: txtBruto };
    }

    function extrairElementoDataCriacaoLinhaForum(row) {
        if (!row) return { texto: '', datetime: '', timestamp: '' };

        const timeCriado =
            row.querySelector('time[id*="created-"]') ||
            row.querySelector('td.author time, th.author time, .author time');
        if (timeCriado) {
            return {
                texto: limparTextoMoodle(timeCriado),
                datetime: timeCriado.getAttribute('datetime') || '',
                timestamp: timeCriado.getAttribute('data-timestamp') || ''
            };
        }

        const autorInfoLinhaData = row.querySelector('td.author .author-info > div:last-child, .author .author-info > div:last-child');
        if (autorInfoLinhaData) {
            return {
                texto: limparTextoMoodle(autorInfoLinhaData),
                datetime: '',
                timestamp: ''
            };
        }

        // Fallback seguro: primeiro <time> da linha que não pertença à coluna de "última mensagem" (modified)
        const timesRow = Array.from(row.querySelectorAll('time'));
        const candidato = timesRow.find(t => {
            const id = String(t.id || '').toLowerCase();
            if (id.includes('modified-')) return false;
            if (t.closest('a[href*="discuss.php#p"]')) return false;
            return true;
        });
        if (candidato) {
            return {
                texto: limparTextoMoodle(candidato),
                datetime: candidato.getAttribute('datetime') || '',
                timestamp: candidato.getAttribute('data-timestamp') || ''
            };
        }

        const celulaAutor = row.querySelector('td.author, .author');
        return {
            texto: celulaAutor ? limparTextoMoodle(celulaAutor) : '',
            datetime: '',
            timestamp: ''
        };
    }

    function extrairDiscussoesDeDocForum(doc) {
        if (!doc) return [];
        const rows = Array.from(
            doc.querySelectorAll('tr[data-region="discussion-list-item"], table.discussion-list tbody tr[data-discussionid]')
        );
        const forumIdFallback = Number(
            (doc.querySelector('[data-forumid]') && doc.querySelector('[data-forumid]').getAttribute('data-forumid')) || 0
        );

        const lista = [];
        const vistos = new Set();

        rows.forEach(row => {
            const lockToggle = row.querySelector('[data-action="toggle"][data-type="lock-toggle"], [data-type="lock-toggle"]');
            let discussionId = Number(row.getAttribute('data-discussionid') || (lockToggle && lockToggle.getAttribute('data-discussionid')) || 0);
            if (!discussionId) {
                const linkDiscId = row.querySelector('a[href*="discuss.php"]');
                const mDisc = linkDiscId ? (linkDiscId.getAttribute('href') || '').match(/[?&]d=(\d+)/i) : null;
                if (mDisc) discussionId = parseInt(mDisc[1], 10);
            }
            if (!discussionId || vistos.has(discussionId)) return;
            vistos.add(discussionId);

            const forumId = Number(
                row.getAttribute('data-forumid') ||
                (lockToggle && lockToggle.getAttribute('data-forumid')) ||
                forumIdFallback ||
                0
            );

            const linkTitulo = row.querySelector(
                'th.topic a[href*="discuss.php"], td.topic a[href*="discuss.php"], .topic a[href], a[href*="discuss.php?d="]'
            );
            const titulo = (limparTextoMoodle(linkTitulo) || `Discussão #${discussionId}`).trim();

            const rawCriacao = extrairElementoDataCriacaoLinhaForum(row);
            const parsedData = parsearDataCriacaoDiscussaoMoodle(
                rawCriacao.texto,
                rawCriacao.datetime,
                rawCriacao.timestamp
            );
            let createdTimestamp = Number(String(rawCriacao.timestamp || '').trim());
            if (!Number.isFinite(createdTimestamp) || createdTimestamp <= 0) createdTimestamp = 0;

            const celulaGrupo = row.querySelector('td.group, .group[class~="group"], [data-region="discussion-group"]');
            let grupoNome = celulaGrupo ? (limparTextoMoodle(celulaGrupo) || '').trim() : '';
            if (celulaGrupo && !grupoNome) {
                const elGrupo = celulaGrupo.querySelector('[title], [aria-label], img[alt]');
                if (elGrupo) {
                    grupoNome = (
                        elGrupo.getAttribute('title') ||
                        elGrupo.getAttribute('aria-label') ||
                        elGrupo.getAttribute('alt') ||
                        ''
                    ).trim();
                }
            }
            let turmaCodigo = '';
            let turmaTurno = '';
            if (grupoNome) {
                const infoGrupo = detectarTurnoTurmaForum([grupoNome]);
                if (infoGrupo) {
                    turmaCodigo = infoGrupo.codigo || '';
                    turmaTurno = infoGrupo.turno || '';
                }
                if (!turmaCodigo) {
                    const codigosGrupo = extrairCodigosDeTexto(grupoNome);
                    if (codigosGrupo.length > 0) {
                        turmaCodigo = codigosGrupo[0];
                        turmaTurno = REGEX_MANHA.test(turmaCodigo)
                            ? 'manha'
                            : (REGEX_TARDE.test(turmaCodigo) ? 'tarde' : '');
                    }
                }
            }

            const badgeLocked = row.querySelector('[data-region="locked-label"]');
            const badgeVisivel = Boolean(
                badgeLocked &&
                !badgeLocked.hasAttribute('hidden') &&
                !badgeLocked.classList.contains('hidden') &&
                !badgeLocked.classList.contains('d-none')
            );
            const iconLocked = row.querySelector('[data-region="locked-icon"]:not(.hidden):not(.d-none)');

            const timedLabel = row.querySelector('[data-region="timed-label"]');
            const temPrazo = Boolean(
                timedLabel &&
                !timedLabel.hasAttribute('hidden') &&
                !timedLabel.classList.contains('hidden') &&
                !timedLabel.classList.contains('d-none')
            );

            let jaBloqueada = badgeVisivel || Boolean(iconLocked);
            let podeBloquear = false;

            if (lockToggle) {
                const rawState = (lockToggle.getAttribute('data-state') || '').trim();
                const stateNum = Number(rawState);
                const txtAcao = normalizarTextoComparacaoForum(
                    `${limparTextoMoodle(lockToggle)} ${lockToggle.getAttribute('title') || ''}`
                );
                if ((Number.isFinite(stateNum) && stateNum > 0) || /\b(desbloquear|unlock)\b/.test(txtAcao)) {
                    jaBloqueada = true;
                }
                podeBloquear = Boolean(forumId > 0 && discussionId > 0);
            }

            const turnoInfo = detectarTurnoDiscussaoForum(titulo, createdTimestamp);

            lista.push({
                discussionId,
                forumId,
                firstPostId: 0,
                titulo,
                grupoNome,
                turmaCodigo,
                turmaTurno,
                dataISO: parsedData.dataISO,
                dataTexto: parsedData.dataTexto,
                createdTimestamp,
                temPrazo,
                turnoSugerido: turnoInfo.turno,
                origemTurno: turnoInfo.origem,
                horaPostagemTexto: turnoInfo.horaTexto,
                jaBloqueada,
                podeBloquear
            });
        });

        return lista;
    }

    function classificarDiscussoesPorData(discussoes, dataRefISO) {
        const paraBloquearOutrosDias = [];
        const abertosDoDia = [];
        const jaBloqueadasOutrosDias = [];
        const jaBloqueadasDoDia = [];
        const semPermissao = [];
        const semData = [];

        (discussoes || []).forEach(disc => {
            if (!disc.dataISO) {
                if (!disc.jaBloqueada) semData.push(disc);
                return;
            }
            const ehDoDia = disc.dataISO === dataRefISO;
            if (disc.jaBloqueada) {
                if (ehDoDia) jaBloqueadasDoDia.push(disc);
                else jaBloqueadasOutrosDias.push(disc);
                return;
            }
            if (!disc.podeBloquear) {
                semPermissao.push(disc);
                return;
            }
            if (ehDoDia) {
                abertosDoDia.push(disc);
            } else {
                paraBloquearOutrosDias.push(disc);
            }
        });

        return {
            paraBloquearOutrosDias,
            abertosDoDia,
            jaBloqueadasOutrosDias,
            jaBloqueadasDoDia,
            semPermissao,
            semData
        };
    }

    function atualizarLinhaDiscussaoDomBloqueada(discussionId, lockedTimestamp, docAlvo = document) {
        if (!docAlvo || !discussionId) return;
        const rows = docAlvo.querySelectorAll(
            `[data-region="discussion-list-item"][data-discussionid="${discussionId}"], tr[data-discussionid="${discussionId}"]`
        );
        rows.forEach(row => {
            const badge = row.querySelector('[data-region="locked-label"]');
            if (badge) {
                badge.removeAttribute('hidden');
                badge.classList.remove('hidden', 'd-none');
            }
            const icon = row.querySelector('[data-region="locked-icon"]');
            if (icon) {
                icon.classList.remove('hidden', 'd-none');
            }
            const lockEl = row.querySelector('[data-type="lock-toggle"][data-action="toggle"], [data-type="lock-toggle"]');
            if (lockEl) {
                const ts = String(lockedTimestamp || Math.floor(Date.now() / 1000));
                lockEl.setAttribute('data-state', ts);
                lockEl.setAttribute('title', 'Clique para desbloquear esta discussão');
                const spanTxt = lockEl.querySelector('.menu-action-text');
                if (spanTxt) spanTxt.textContent = 'Desbloquear esta discussão';
                if (window.jQuery) {
                    try { window.jQuery(lockEl).data('state', Number(ts)); } catch (e) {}
                }
            }
        });
    }

    function atualizarLinhaDiscussaoDomDesbloqueada(discussionId, docAlvo = document) {
        if (!docAlvo || !discussionId) return;
        const rows = docAlvo.querySelectorAll(
            `[data-region="discussion-list-item"][data-discussionid="${discussionId}"], tr[data-discussionid="${discussionId}"]`
        );
        rows.forEach(row => {
            const badge = row.querySelector('[data-region="locked-label"]');
            if (badge) {
                badge.setAttribute('hidden', '');
                badge.classList.add('hidden', 'd-none');
            }
            const icon = row.querySelector('[data-region="locked-icon"]');
            if (icon) {
                icon.classList.add('hidden', 'd-none');
            }
            const lockEl = row.querySelector('[data-type="lock-toggle"][data-action="toggle"], [data-type="lock-toggle"]');
            if (lockEl) {
                lockEl.setAttribute('data-state', '0');
                lockEl.setAttribute('title', 'Clique para bloquear esta discussão');
                const spanTxt = lockEl.querySelector('.menu-action-text');
                if (spanTxt) spanTxt.textContent = 'Bloquear esta discussão';
                if (window.jQuery) {
                    try { window.jQuery(lockEl).data('state', 0); } catch (e) {}
                }
            }
        });
    }

    async function alterarBloqueioDiscussaoMoodleAjax(forumId, discussionId, bloquear, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        if (!forumId || !discussionId) {
            throw new Error('ID do fórum ou da discussão ausente.');
        }
        if (!sesskey) {
            throw new Error('Sesskey do Moodle não encontrada.');
        }

        const urlAjax = `${originBase}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=mod_forum_set_lock_state`;
        const payload = [{
            index: 0,
            methodname: 'mod_forum_set_lock_state',
            args: {
                forumid: Number(forumId),
                discussionid: Number(discussionId),
                // No Moodle: targetstate 0 = bloqueia (grava time()); 1 = desbloqueia (grava 0).
                targetstate: bloquear ? 0 : 1
            }
        }];

        const res = await fetchImpl(urlAjax, {
            method: 'POST',
            credentials: 'include',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status} ao ${bloquear ? 'bloquear' : 'desbloquear'} discussão #${discussionId}`);
        }
        const json = await res.json();
        if (!Array.isArray(json) || !json[0]) {
            throw new Error('Resposta inválida do Moodle.');
        }
        if (json[0].error) {
            const msg = (json[0].exception && json[0].exception.message) || json[0].error || `Erro ao ${bloquear ? 'bloquear' : 'desbloquear'} discussão.`;
            throw new Error(msg);
        }

        const data = json[0].data || {};
        const lockedTimestamp = bloquear
            ? Number((data.times && data.times.locked) || Math.floor(Date.now() / 1000))
            : 0;
        return {
            ok: true,
            locked: bloquear,
            lockedTimestamp
        };
    }

    async function bloquearDiscussaoMoodleAjax(forumId, discussionId, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        return alterarBloqueioDiscussaoMoodleAjax(forumId, discussionId, true, sesskey, originBase, fetchImpl);
    }

    async function desbloquearDiscussaoMoodleAjax(forumId, discussionId, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        return alterarBloqueioDiscussaoMoodleAjax(forumId, discussionId, false, sesskey, originBase, fetchImpl);
    }

    function obterTituloForumDeDoc(doc, fallbackTitulo = 'Fórum') {
        if (!doc) return fallbackTitulo;
        const containerList = doc.querySelector('[id^="discussion-list-"][data-name]');
        if (containerList) {
            const nomeAttr = (containerList.getAttribute('data-name') || '').trim();
            if (nomeAttr) return nomeAttr;
        }
        const titHeader = obterTituloDocumentoMoodle(doc);
        if (titHeader) return titHeader;
        const trilha = extrairTrilhaBreadcrumb(doc);
        if (trilha.length > 0) return trilha[trilha.length - 1];
        return fallbackTitulo;
    }

    function temPaginacaoForum(doc) {
        if (!doc) return false;
        return Boolean(
            doc.querySelector('.pagination .page-item a[href], nav[aria-label] .pagination a[href], .paging a[href]')
        );
    }

    async function carregarTodasDiscussoesDoForum(urlForum, docJaCarregado = null, sinalAbort = null) {
        const mapaDisc = new Map();
        const registrarLista = (lista) => {
            (lista || []).forEach(d => {
                if (d && d.discussionId && !mapaDisc.has(d.discussionId)) {
                    mapaDisc.set(d.discussionId, d);
                }
            });
        };

        let sesskeyEncontrado = docJaCarregado ? obterSesskeyMoodle(docJaCarregado) : '';
        let tituloForum = docJaCarregado ? obterTituloForumDeDoc(docJaCarregado) : '';

        if (docJaCarregado) {
            registrarLista(extrairDiscussoesDeDocForum(docJaCarregado));
            if (!temPaginacaoForum(docJaCarregado)) {
                return {
                    titulo: tituloForum || 'Fórum Atual',
                    sesskey: sesskeyEncontrado,
                    discussoes: Array.from(mapaDisc.values())
                };
            }
        }

        // Busca com showall=1 para capturar todas as discussões de todas as páginas em 1 requisição
        let docShowAll = null;
        try {
            const uShowAll = new URL(urlForum, window.location.origin);
            uShowAll.hash = '';
            uShowAll.searchParams.delete('page');
            uShowAll.searchParams.delete('p');
            uShowAll.searchParams.delete('s');
            uShowAll.searchParams.set('showall', '1');

            const resShowAll = await buscarDocumentoHtmlMoodle(uShowAll.href, sinalAbort);
            docShowAll = resShowAll && resShowAll.doc;
            if (docShowAll) {
                if (!sesskeyEncontrado) sesskeyEncontrado = obterSesskeyMoodle(docShowAll);
                if (!tituloForum) tituloForum = obterTituloForumDeDoc(docShowAll);
                registrarLista(extrairDiscussoesDeDocForum(docShowAll));
            }
        } catch (e) {}

        // Fallback caso o Moodle ainda tenha paginado mesmo com showall=1
        const docPag = docShowAll || docJaCarregado;
        if (docPag && temPaginacaoForum(docPag)) {
            const linksPag = Array.from(
                docPag.querySelectorAll('.pagination a[href], .paging a[href]')
            );
            const urlsPags = [];
            const vistasPags = new Set();
            linksPag.forEach(a => {
                const href = a.getAttribute('href') || '';
                const uNorm = normalizarUrlMoodle(href, urlForum);
                if (!uNorm || vistasPags.has(uNorm) || !/[?&](page|p)=\d+/i.test(uNorm)) return;
                vistasPags.add(uNorm);
                urlsPags.push(uNorm);
            });

            for (let i = 0; i < urlsPags.length && i < 30; i++) {
                if (sinalAbort && sinalAbort.aborted) break;
                try {
                    const { doc: dP } = await buscarDocumentoHtmlMoodle(urlsPags[i], sinalAbort);
                    if (dP) {
                        if (!sesskeyEncontrado) sesskeyEncontrado = obterSesskeyMoodle(dP);
                        registrarLista(extrairDiscussoesDeDocForum(dP));
                    }
                } catch (e) {}
            }
        }

        return {
            titulo: tituloForum || 'Fórum',
            sesskey: sesskeyEncontrado,
            discussoes: Array.from(mapaDisc.values())
        };
    }

    async function descobrirForunsAlvoNaPaginaAtual(sinalAbort = null) {
        const ehForum =
            /\/mod\/forum\/view\.php/i.test(window.location.pathname) ||
            Boolean(document.querySelector('[id^="discussion-list-"], table.discussion-list, [data-region="discussion-list-item"]'));

        if (ehForum) {
            const tit = obterTituloForumDeDoc(document, 'Fórum Atual');
            return {
                modo: 'forum_atual',
                foruns: [{
                    tipo: identificarTipoForumAlvo(tit) || 'forum_atual',
                    titulo: tit,
                    url: window.location.href,
                    docInicial: document
                }]
            };
        }

        const area = obterAreaPrincipalMoodle(document) || document.body;
        const encontradosMap = new Map();
        const adicionarLinks = (links) => {
            (links || []).forEach(item => {
                const chave = extrairChaveCanonicaForumUrl(item.url);
                if (!encontradosMap.has(chave)) {
                    encontradosMap.set(chave, item);
                }
            });
        };

        // 1. Links já carregados inline no curso
        adicionarLinks(extrairLinksForunsAlvoDeDocCurso(document, window.location.href));

        // 2. Tiles (format_tiles) não expandidos no DOM inicial
        const tiles = Array.from(area.querySelectorAll('li.tile, .tile[data-section]'))
            .filter(el => !elementoEstaOcultoNoMoodle(el) && !(el.parentElement && el.parentElement.closest('li.tile')));

        const courseId = extrairCourseIdAtualMoodle();
        const contextId = extrairContextIdDeDoc(document);
        const sesskey = obterSesskeyMoodle(document);

        if (tiles.length > 0 && courseId) {
            const secNumsInline = new Set();
            Array.from(area.querySelectorAll('li.section, .course-section, .delegated-section, .modtype_subsection, [data-region="section"]'))
                .forEach((secEl, idx) => {
                    if (elementoEstaOcultoNoMoodle(secEl)) return;
                    const secAttr = secEl.getAttribute('data-section') || secEl.getAttribute('data-number') || '';
                    const mId = (secEl.id || '').match(/^section-(\d+)$/i);
                    const secNum = secAttr ? parseInt(secAttr, 10) : (mId ? parseInt(mId[1], 10) : idx);
                    if (Number.isInteger(secNum) && secNum > 0 && secEl.querySelectorAll('li.activity, .activity-item').length > 0) {
                        secNumsInline.add(secNum);
                    }
                });

            for (const tileEl of tiles) {
                if (sinalAbort && sinalAbort.aborted) break;
                const secAttr = tileEl.getAttribute('data-section') || '';
                const mIdTile = (tileEl.id || '').match(/^tile-(\d+)$/i);
                const secNum = secAttr ? parseInt(secAttr, 10) : (mIdTile ? parseInt(mIdTile[1], 10) : null);
                const trueSectionId = tileEl.getAttribute('data-true-sectionid') || tileEl.getAttribute('data-sectionid') || '';

                if ((secNum && secNum > 0 && !secNumsInline.has(secNum)) || (!secNum && trueSectionId)) {
                    const docTile = await buscarHtmlSecaoFormatTilesAjax(courseId, secNum, sesskey, sinalAbort, {
                        contextId,
                        trueSectionId
                    });
                    if (docTile) {
                        if (secNum) secNumsInline.add(secNum);
                        adicionarLinks(extrairLinksForunsAlvoDeDocCurso(docTile, window.location.href));
                    }
                }
            }
        }

        const listaFinal = Array.from(encontradosMap.values());
        listaFinal.sort((a, b) => {
            if (a.tipo === b.tipo) return 0;
            return a.tipo === 'abertura' ? -1 : 1;
        });

        return {
            modo: 'curso',
            foruns: listaFinal
        };
    }

    function abrirGerenciadorForuns({
        dataRefISO,
        dataRefBR,
        itens,
        sesskey,
        modoInicial = 'bloquear',
        aoAtualizarStatusPainel
    }) {
        const existente = document.getElementById('dema-modal-gerenciador-foruns');
        if (existente) existente.remove();

        const chaveItem = (it) => `${it.forumId}:${it.discussionId}`;
        const todos = (itens || [])
            .filter(it => it && it.forumId && it.discussionId)
            .map(it => {
                let infoTurma = null;
                if (it.turmaCodigo) {
                    infoTurma = {
                        codigo: it.turmaCodigo,
                        turno: it.turmaTurno || (REGEX_MANHA.test(it.turmaCodigo) ? 'manha' : (REGEX_TARDE.test(it.turmaCodigo) ? 'tarde' : ''))
                    };
                } else if (it.turmaTurno) {
                    infoTurma = { codigo: '', turno: it.turmaTurno };
                } else {
                    infoTurma = detectarTurnoTurmaForum([it.grupoNome, it.titulo, it.nomeForum, it.cursoNome, it.turmaPagina]);
                }
                return Object.assign({}, it, {
                    jaBloqueada: Boolean(it.jaBloqueada),
                    podeBloquear: Boolean(it.podeBloquear),
                    turmaCodigo: infoTurma ? (infoTurma.codigo || '') : '',
                    turmaTurno: infoTurma ? (infoTurma.turno || '') : ''
                });
            });

        const turmasDisponiveis = [];
        const mapaTurmas = new Map();
        todos.forEach(it => {
            if (!it.turmaCodigo) return;
            if (!mapaTurmas.has(it.turmaCodigo)) {
                mapaTurmas.set(it.turmaCodigo, { codigo: it.turmaCodigo, turno: it.turmaTurno, total: 0 });
                turmasDisponiveis.push(mapaTurmas.get(it.turmaCodigo));
            }
            mapaTurmas.get(it.turmaCodigo).total++;
        });
        turmasDisponiveis.sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'pt-BR'));
        const totalSemTurma = todos.filter(it => !it.turmaCodigo).length;

        const estadoPorChave = new Map();
        let filtroAtivo = modoInicial === 'desbloquear' ? 'bloqueados' : 'outros_dias';
        let filtroTurmaAtivo = 'todas';
        let emCurso = false;

        todos.forEach(it => {
            const selecionar = modoInicial === 'desbloquear'
                ? it.jaBloqueada
                : (!it.jaBloqueada && Boolean(it.dataISO) && it.dataISO !== dataRefISO);
            estadoPorChave.set(chaveItem(it), { selecionado: selecionar });
        });

        const overlay = document.createElement('div');
        overlay.id = 'dema-modal-gerenciador-foruns';
        overlay.style.cssText = `
            position: fixed; inset: 0; z-index: 100001;
            background: rgba(15, 23, 42, 0.62);
            display: flex; align-items: center; justify-content: center;
            padding: 16px; box-sizing: border-box;
        `;

        const modal = document.createElement('div');
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = `
            width: 100%; max-width: 680px; max-height: 90vh;
            background: #ffffff; border-radius: 12px;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.32);
            display: flex; flex-direction: column; overflow: hidden;
            font-family: Arial, sans-serif; color: #1e293b;
        `;

        const topBar = document.createElement('div');
        topBar.style.cssText = 'background:#0f172a; color:#ffffff; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:10px;';

        const topTitle = document.createElement('strong');
        topTitle.style.cssText = 'font-size:14px;';
        topTitle.textContent = `🔐 Bloquear / Desbloquear Fóruns • ${dataRefBR}`;
        topBar.appendChild(topTitle);

        const btnX = document.createElement('button');
        btnX.type = 'button';
        btnX.textContent = '✕';
        btnX.title = 'Fechar';
        btnX.style.cssText = 'background:rgba(255,255,255,0.18); color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13px; font-weight:bold; padding:4px 8px;';
        topBar.appendChild(btnX);
        modal.appendChild(topBar);

        const body = document.createElement('div');
        body.style.cssText = 'padding:16px; display:flex; flex-direction:column; gap:10px; overflow-y:auto;';
        modal.appendChild(body);

        const infoBox = document.createElement('div');
        infoBox.style.cssText = 'background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:10px 12px; font-size:12px; color:#1e3a8a; line-height:1.45;';
        infoBox.textContent = 'Escolha abaixo quais tópicos deseja bloquear ou desbloquear. Para bloquear, os tópicos de outros dias já vêm marcados; os do dia ficam desmarcados. Para desbloquear, os tópicos bloqueados já vêm marcados.';
        body.appendChild(infoBox);

        const boxResumo = document.createElement('div');
        boxResumo.style.cssText = 'font-size:11.5px; color:#475569; background:#f8fafc; border:1px solid #e2e8f0; border-radius:7px; padding:7px 10px; line-height:1.45;';
        body.appendChild(boxResumo);

        const barraFiltros = document.createElement('div');
        barraFiltros.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';
        body.appendChild(barraFiltros);

        const barraTurmas = document.createElement('div');
        barraTurmas.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:11.5px; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; border-radius:7px; padding:6px 10px;';
        const lblTurma = document.createElement('span');
        lblTurma.textContent = '🏷️ Turma:';
        lblTurma.style.cssText = 'font-weight:bold; color:#0f172a;';
        const selectTurma = document.createElement('select');
        selectTurma.style.cssText = 'border:1px solid #cbd5e1; border-radius:6px; padding:4px 6px; font-size:11.5px; background:#ffffff; color:#0f172a; max-width:100%;';
        selectTurma.title = 'Filtra os tópicos pela turma (M = Manhã / V = Tarde)';
        barraTurmas.appendChild(lblTurma);
        barraTurmas.appendChild(selectTurma);
        if (turmasDisponiveis.length === 0) {
            const dicaTurma = document.createElement('span');
            dicaTurma.style.cssText = 'font-size:10.5px; color:#b45309; line-height:1.4;';
            dicaTurma.textContent = 'Não foi possível ler a turma: verifique se a coluna Grupo do fórum está visível ou selecione a turma no filtro de grupos (topo da página) e abra a lista novamente.';
            barraTurmas.appendChild(dicaTurma);
        }
        body.appendChild(barraTurmas);

        const renderizarFiltroTurmas = () => {
            selectTurma.innerHTML = '';
            const opTodas = document.createElement('option');
            opTodas.value = 'todas';
            opTodas.textContent = `Todas as turmas (${todos.length})`;
            selectTurma.appendChild(opTodas);
            turmasDisponiveis.forEach(t => {
                const op = document.createElement('option');
                op.value = t.codigo;
                const sufixoTurno = t.turno === 'manha' ? ' (M — Manhã)' : (t.turno === 'tarde' ? ' (V — Tarde)' : '');
                op.textContent = `${t.codigo}${sufixoTurno} — ${t.total} tópico(s)`;
                selectTurma.appendChild(op);
            });
            if (totalSemTurma > 0) {
                const op = document.createElement('option');
                op.value = 'sem_turma';
                op.textContent = `Sem turma identificada (${totalSemTurma})`;
                selectTurma.appendChild(op);
            }
            selectTurma.value = filtroTurmaAtivo;
        };
        renderizarFiltroTurmas();

        selectTurma.addEventListener('change', () => {
            if (emCurso) return;
            filtroTurmaAtivo = selectTurma.value || 'todas';
            renderizarLista();
        });

        const barraSelecao = document.createElement('div');
        barraSelecao.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11.5px; color:#475569;';
        const lblContagem = document.createElement('span');
        const boxBotoesSel = document.createElement('div');
        boxBotoesSel.style.cssText = 'display:flex; gap:6px;';
        const btnMarcarTodos = document.createElement('button');
        btnMarcarTodos.type = 'button';
        btnMarcarTodos.textContent = 'Marcar visíveis';
        btnMarcarTodos.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:bold; cursor:pointer;';
        const btnDesmarcarTodos = document.createElement('button');
        btnDesmarcarTodos.type = 'button';
        btnDesmarcarTodos.textContent = 'Desmarcar';
        btnDesmarcarTodos.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:bold; cursor:pointer;';
        boxBotoesSel.appendChild(btnMarcarTodos);
        boxBotoesSel.appendChild(btnDesmarcarTodos);
        barraSelecao.appendChild(lblContagem);
        barraSelecao.appendChild(boxBotoesSel);
        body.appendChild(barraSelecao);

        const listaContainer = document.createElement('div');
        listaContainer.style.cssText = 'display:flex; flex-direction:column; gap:6px; max-height:340px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px; padding:8px; background:#f8fafc;';
        body.appendChild(listaContainer);

        const boxResultado = document.createElement('div');
        boxResultado.style.cssText = 'display:none; border-radius:8px; padding:10px 12px; font-size:12px; line-height:1.45;';
        body.appendChild(boxResultado);

        const footer = document.createElement('div');
        footer.style.cssText = 'padding:12px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;';
        modal.appendChild(footer);

        const btnFechar = document.createElement('button');
        btnFechar.type = 'button';
        btnFechar.textContent = 'Fechar';
        btnFechar.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:7px; padding:9px 14px; font-size:12px; font-weight:bold; cursor:pointer;';

        const btnBloquear = document.createElement('button');
        btnBloquear.type = 'button';
        btnBloquear.style.cssText = 'background:#b91c1c; color:#ffffff; border:none; border-radius:7px; padding:9px 14px; font-size:12px; font-weight:bold; cursor:pointer;';

        const btnDesbloquear = document.createElement('button');
        btnDesbloquear.type = 'button';
        btnDesbloquear.style.cssText = 'background:#0f766e; color:#ffffff; border:none; border-radius:7px; padding:9px 14px; font-size:12px; font-weight:bold; cursor:pointer;';

        footer.appendChild(btnFechar);
        footer.appendChild(btnBloquear);
        footer.appendChild(btnDesbloquear);

        const contar = (fn) => todos.filter(fn).length;

        const combinaTurma = (it) => {
            if (filtroTurmaAtivo === 'todas') return true;
            if (filtroTurmaAtivo === 'sem_turma') return !it.turmaCodigo;
            return it.turmaCodigo === filtroTurmaAtivo;
        };

        const obterVisiveis = () => {
            const porStatus = (() => {
                if (filtroAtivo === 'abertos') return todos.filter(it => !it.jaBloqueada);
                if (filtroAtivo === 'bloqueados') return todos.filter(it => it.jaBloqueada);
                if (filtroAtivo === 'do_dia') return todos.filter(it => it.dataISO === dataRefISO);
                if (filtroAtivo === 'outros_dias') return todos.filter(it => it.dataISO && it.dataISO !== dataRefISO);
                return todos;
            })();
            return porStatus.filter(combinaTurma);
        };

        const obterSelecionadosAcao = (bloquear) => todos.filter(it => {
            const st = estadoPorChave.get(chaveItem(it));
            if (!st || !st.selecionado || !it.podeBloquear) return false;
            return bloquear ? !it.jaBloqueada : it.jaBloqueada;
        });

        const atualizarContadores = () => {
            const abertos = contar(it => !it.jaBloqueada);
            const bloqueados = contar(it => it.jaBloqueada);
            const doDia = contar(it => it.dataISO === dataRefISO);
            const outrosDias = contar(it => it.dataISO && it.dataISO !== dataRefISO);
            boxResumo.textContent = `📚 ${todos.length} tópico(s) encontrado(s) • 🏷️ ${turmasDisponiveis.length} turma(s)${totalSemTurma > 0 ? ` + ${totalSemTurma} sem turma` : ''} • 🔓 ${abertos} aberto(s) • 🔒 ${bloqueados} bloqueado(s) • 📅 ${doDia} do dia ${dataRefBR} • 🗓️ ${outrosDias} de outros dias`;
            const visiveis = obterVisiveis();
            const selVisiveis = visiveis.filter(it => {
                const st = estadoPorChave.get(chaveItem(it));
                return st && st.selecionado;
            }).length;
            lblContagem.textContent = `${selVisiveis} de ${visiveis.length} selecionado(s) nesta visão`;
            const selAbertos = obterSelecionadosAcao(true).length;
            const selBloqueados = obterSelecionadosAcao(false).length;
            btnBloquear.textContent = `🔒 Bloquear selecionados (${selAbertos})`;
            btnDesbloquear.textContent = `🔓 Desbloquear selecionados (${selBloqueados})`;
            btnBloquear.disabled = emCurso || selAbertos === 0;
            btnDesbloquear.disabled = emCurso || selBloqueados === 0;
            btnBloquear.style.opacity = btnBloquear.disabled ? '0.5' : '1';
            btnDesbloquear.style.opacity = btnDesbloquear.disabled ? '0.5' : '1';
        };

        const renderizarFiltros = () => {
            barraFiltros.innerHTML = '';
            const opcoes = [
                { id: 'todos', rotulo: `🌐 Todos (${todos.length})` },
                { id: 'abertos', rotulo: `🔓 Abertos (${contar(it => !it.jaBloqueada)})` },
                { id: 'bloqueados', rotulo: `🔒 Bloqueados (${contar(it => it.jaBloqueada)})` },
                { id: 'do_dia', rotulo: `📅 Do dia ${dataRefBR} (${contar(it => it.dataISO === dataRefISO)})` },
                { id: 'outros_dias', rotulo: `🗓️ Outros dias (${contar(it => it.dataISO && it.dataISO !== dataRefISO)})` }
            ];
            opcoes.forEach(op => {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = op.rotulo;
                const ativo = filtroAtivo === op.id;
                b.style.cssText = ativo
                    ? 'background:#0f172a; color:#fff; border:1px solid #0f172a; border-radius:999px; padding:5px 10px; font-size:11px; font-weight:bold; cursor:pointer;'
                    : 'background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:999px; padding:5px 10px; font-size:11px; font-weight:bold; cursor:pointer;';
                b.addEventListener('click', () => {
                    if (emCurso) return;
                    filtroAtivo = op.id;
                    renderizarFiltros();
                    renderizarLista();
                });
                barraFiltros.appendChild(b);
            });
        };

        const renderizarLista = () => {
            listaContainer.innerHTML = '';
            const visiveis = obterVisiveis();
            if (visiveis.length === 0) {
                const vazio = document.createElement('div');
                vazio.style.cssText = 'padding:16px; text-align:center; font-size:12.5px; color:#475569;';
                vazio.textContent = todos.length === 0
                    ? 'Nenhum tópico encontrado nos fóruns de Abertura/Encerramento.'
                    : (filtroTurmaAtivo !== 'todas'
                        ? 'Nenhum tópico desta turma neste filtro. Troque a turma ou a aba acima.'
                        : 'Nenhum tópico neste filtro. Troque de aba acima para ver os demais.');
                listaContainer.appendChild(vazio);
                atualizarContadores();
                return;
            }

            visiveis.forEach(item => {
                const chave = chaveItem(item);
                const st = estadoPorChave.get(chave);
                const dtPost = extrairDadosDataISO(item.dataISO);
                const dataBrItem = dtPost
                    ? `${String(dtPost.dia).padStart(2, '0')}/${String(dtPost.mes).padStart(2, '0')}/${dtPost.ano}`
                    : (item.dataTexto || 'sem data');
                const infoTurma = (item.turmaCodigo || item.turmaTurno)
                    ? { turno: item.turmaTurno || 'manha', codigo: item.turmaCodigo || '' }
                    : null;

                const card = document.createElement('div');
                card.style.cssText = `background:#ffffff; border:1px solid ${item.jaBloqueada ? '#fca5a5' : '#cbd5e1'}; border-left:4px solid ${item.jaBloqueada ? '#dc2626' : '#16a34a'}; border-radius:7px; padding:8px 10px; display:flex; align-items:flex-start; gap:8px;`;

                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = Boolean(st && st.selecionado);
                chk.disabled = !item.podeBloquear;
                chk.style.marginTop = '3px';
                chk.addEventListener('change', () => {
                    if (st) st.selecionado = chk.checked;
                    atualizarContadores();
                });

                const infoTxt = document.createElement('div');
                infoTxt.style.cssText = 'display:flex; flex-direction:column; gap:2px; min-width:0; flex:1;';

                const titRow = document.createElement('div');
                titRow.style.cssText = 'font-size:12px; font-weight:bold; color:#0f172a; word-break:break-word;';
                titRow.textContent = `[${item.nomeForum || 'Fórum'}] ${item.titulo}`;
                if (infoTurma) {
                    const tag = document.createElement('span');
                    tag.textContent = infoTurma.turno === 'manha' ? ' M ' : ' V ';
                    tag.title = infoTurma.codigo || `Turma do turno ${infoTurma.turno === 'manha' ? 'Manhã' : 'Tarde'}`;
                    tag.style.cssText = infoTurma.turno === 'manha'
                        ? 'display:inline-block; margin-left:5px; background:#dbeafe; color:#1e40af; border:1px solid #bfdbfe; border-radius:4px; padding:0 5px; font-size:10px; font-weight:800;'
                        : 'display:inline-block; margin-left:5px; background:#ffedd5; color:#c2410c; border:1px solid #fed7aa; border-radius:4px; padding:0 5px; font-size:10px; font-weight:800;';
                    titRow.appendChild(tag);
                }

                const subRow = document.createElement('div');
                subRow.style.cssText = 'font-size:11px; color:#475569; line-height:1.4;';
                const partes = [
                    `📅 ${dataBrItem}`,
                    item.jaBloqueada ? '🔒 Bloqueado' : '🔓 Aberto',
                    item.dataISO === dataRefISO ? '• Hoje' : '• Outro dia'
                ];
                subRow.textContent = partes.join(' ');

                const turmaSpan = document.createElement('span');
                if (item.turmaCodigo) {
                    turmaSpan.style.cssText = `margin-left:4px; font-weight:bold; color:${item.turmaTurno === 'tarde' ? '#c2410c' : '#1e40af'};`;
                    turmaSpan.textContent = `• 🏷️ Turma: ${item.turmaCodigo}${item.turmaTurno ? ` (${item.turmaTurno === 'manha' ? 'M — Manhã' : 'V — Tarde'})` : ''}`;
                } else if (item.turmaTurno) {
                    turmaSpan.style.cssText = `margin-left:4px; font-weight:bold; color:${item.turmaTurno === 'tarde' ? '#c2410c' : '#1e40af'};`;
                    turmaSpan.textContent = `• 🏷️ Turma: ${item.turmaTurno === 'manha' ? 'Manhã (M)' : 'Tarde (V)'} — código não identificado`;
                } else {
                    turmaSpan.style.cssText = 'margin-left:4px; color:#64748b;';
                    turmaSpan.textContent = '• 🏷️ Turma: não identificada';
                }
                subRow.appendChild(turmaSpan);

                if (!item.podeBloquear) {
                    const semPerm = document.createElement('span');
                    semPerm.textContent = ' • ⚠️ sem permissão para alterar';
                    subRow.appendChild(semPerm);
                }

                infoTxt.appendChild(titRow);
                infoTxt.appendChild(subRow);
                card.appendChild(chk);
                card.appendChild(infoTxt);
                listaContainer.appendChild(card);
            });

            atualizarContadores();
        };

        btnMarcarTodos.addEventListener('click', () => {
            if (emCurso) return;
            obterVisiveis().forEach(it => {
                if (!it.podeBloquear) return;
                const st = estadoPorChave.get(chaveItem(it));
                if (st) st.selecionado = true;
            });
            renderizarLista();
        });

        btnDesmarcarTodos.addEventListener('click', () => {
            if (emCurso) return;
            obterVisiveis().forEach(it => {
                const st = estadoPorChave.get(chaveItem(it));
                if (st) st.selecionado = false;
            });
            renderizarLista();
        });

        const mostrarResultado = (texto, erro = false) => {
            boxResultado.style.display = 'block';
            boxResultado.style.background = erro ? '#fef2f2' : '#f0fdf4';
            boxResultado.style.border = erro ? '1px solid #ef4444' : '1px solid #22c55e';
            boxResultado.style.color = erro ? '#7f1d1d' : '#14532d';
            boxResultado.textContent = texto;
        };

        const executarAcao = async (bloquear) => {
            if (emCurso) return;
            const alvos = obterSelecionadosAcao(bloquear);
            if (alvos.length === 0) return;

            emCurso = true;
            btnX.disabled = true;
            btnFechar.disabled = true;
            btnMarcarTodos.disabled = true;
            btnDesmarcarTodos.disabled = true;
            btnBloquear.disabled = true;
            btnDesbloquear.disabled = true;

            let ok = 0;
            const erros = [];
            for (let i = 0; i < alvos.length; i++) {
                const item = alvos[i];
                if (!item.podeBloquear) continue;
                const rotulo = bloquear ? 'Bloqueando' : 'Desbloqueando';
                btnBloquear.textContent = bloquear ? `⏳ ${rotulo} ${i + 1}/${alvos.length}...` : btnBloquear.textContent;
                btnDesbloquear.textContent = !bloquear ? `⏳ ${rotulo} ${i + 1}/${alvos.length}...` : btnDesbloquear.textContent;
                if (typeof aoAtualizarStatusPainel === 'function') {
                    const perc = Math.round(((i + 1) / alvos.length) * 100);
                    aoAtualizarStatusPainel('executando', `🔐 ${rotulo} (${i + 1}/${alvos.length})...`, item.titulo, perc);
                }
                try {
                    const res = bloquear
                        ? await bloquearDiscussaoMoodleAjax(item.forumId, item.discussionId, sesskey)
                        : await desbloquearDiscussaoMoodleAjax(item.forumId, item.discussionId, sesskey);
                    item.jaBloqueada = bloquear;
                    if (bloquear) {
                        atualizarLinhaDiscussaoDomBloqueada(item.discussionId, res.lockedTimestamp, document);
                    } else {
                        atualizarLinhaDiscussaoDomDesbloqueada(item.discussionId, document);
                    }
                    const st = estadoPorChave.get(chaveItem(item));
                    if (st) st.selecionado = false;
                    ok++;
                } catch (err) {
                    erros.push(`${item.titulo}: ${(err && err.message) || 'Falha'}`);
                }
            }

            emCurso = false;
            btnX.disabled = false;
            btnFechar.disabled = false;
            btnMarcarTodos.disabled = false;
            btnDesmarcarTodos.disabled = false;
            renderizarFiltros();
            renderizarLista();

            const msg = erros.length > 0
                ? `⚠️ ${ok} tópico(s) ${bloquear ? 'bloqueado(s)' : 'desbloqueado(s)'}, ${erros.length} falha(s): ${erros.slice(0, 3).join(' | ')}`
                : `✅ ${ok} tópico(s) ${bloquear ? 'bloqueado(s)' : 'desbloqueado(s)'} com sucesso.`;
            mostrarResultado(msg, erros.length > 0);

            if (typeof aoAtualizarStatusPainel === 'function') {
                aoAtualizarStatusPainel(
                    erros.length > 0 ? 'erro' : 'sucesso',
                    `🔐 ${bloquear ? 'Bloqueio' : 'Desbloqueio'} concluído (${ok})`,
                    erros.length > 0 ? erros[0] : 'Estados atualizados no Moodle.',
                    100
                );
            }
        };

        const onKeyDown = (ev) => {
            if (ev && ev.key === 'Escape' && !emCurso) fecharModal();
        };

        const fecharModal = () => {
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
        };

        btnX.addEventListener('click', () => { if (!emCurso) fecharModal(); });
        btnFechar.addEventListener('click', () => { if (!emCurso) fecharModal(); });
        overlay.addEventListener('click', (ev) => { if (ev.target === overlay && !emCurso) fecharModal(); });
        document.addEventListener('keydown', onKeyDown);
        btnBloquear.addEventListener('click', () => executarAcao(true));
        btnDesbloquear.addEventListener('click', () => executarAcao(false));

        renderizarFiltros();
        renderizarLista();

        overlay.appendChild(modal);
        document.body.appendChild(overlay);
    }

    const HORARIOS_PRAZO_FORUM = Object.freeze({
        manha: { label: 'Manhã (08:00–12:00)', curto: '08:00 às 12:00', inicioHora: 8, inicioMinuto: 0, fimHora: 12, fimMinuto: 0 },
        tarde: { label: 'Tarde (14:00–18:00)', curto: '14:00 às 18:00', inicioHora: 14, inicioMinuto: 0, fimHora: 18, fimMinuto: 0 }
    });
    const CHAVE_AUTO_TURNO_POST_SESSION = 'dema_forum_auto_turno_post_v1';

    function detectarTurnoDiscussaoForum(titulo, createdTimestamp = 0) {
        const norm = normalizarTextoComparacaoForum(titulo);
        const temManha = /\b(manha|matutino|matutina|mat)\b|\.\d+m\.|\.\d+m\b|\(\s*m\s*\)/.test(norm);
        const temTarde = /\b(tarde|vespertino|vespertina|vesp|ves)\b|\.\d+v\.|\.\d+v\b|\(\s*v\s*\)|\(\s*t\s*\)/.test(norm);

        let horaTexto = '';
        const tsNum = Number(createdTimestamp || 0);
        if (Number.isFinite(tsNum) && tsNum > 946684800 && tsNum < 4102444800) {
            const dObj = new Date(tsNum * 1000);
            horaTexto = `${String(dObj.getHours()).padStart(2, '0')}:${String(dObj.getMinutes()).padStart(2, '0')}`;
            if (temManha && !temTarde) return { turno: 'manha', origem: 'titulo', horaTexto };
            if (temTarde && !temManha) return { turno: 'tarde', origem: 'titulo', horaTexto };
            return {
                turno: dObj.getHours() < 13 ? 'manha' : 'tarde',
                origem: 'horario',
                horaTexto
            };
        }

        if (temManha && !temTarde) return { turno: 'manha', origem: 'titulo', horaTexto: '' };
        if (temTarde && !temManha) return { turno: 'tarde', origem: 'titulo', horaTexto: '' };
        return { turno: 'manha', origem: 'padrao', horaTexto: '' };
    }

    // Identifica o turno pelo código da turma (ex.: 3872.APC01.2M.104 / ...2V.104)
    // e, como apoio, por palavras explícitas de turno no título/fórum/curso.
    function detectarTurnoTurmaForum(textos) {
        const lista = Array.isArray(textos) ? textos : [textos];
        const bruto = lista.filter(Boolean).map(t => String(t)).join(' | ').trim();
        if (!bruto) return null;

        const codigos = extrairCodigosDeTexto(bruto);
        for (let i = 0; i < codigos.length; i++) {
            const cod = codigos[i];
            if (REGEX_MANHA.test(cod)) return { turno: 'manha', codigo: cod, origem: 'turma' };
            if (REGEX_TARDE.test(cod)) return { turno: 'tarde', codigo: cod, origem: 'turma' };
        }

        const norm = normalizarTextoComparacaoForum(bruto);
        if (/\b(manha|matutino|matutina)\b|\.\d+m\./.test(norm)) {
            return { turno: 'manha', codigo: '', origem: 'turma_texto' };
        }
        if (/\b(tarde|vespertino|vespertina)\b|\.\d+v\./.test(norm)) {
            return { turno: 'tarde', codigo: '', origem: 'turma_texto' };
        }
        return null;
    }

    function extrairDadosDataISO(dataISO) {
        const m = String(dataISO || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return null;
        return validarDataCalendarioMoodle(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    }

    async function buscarMetadadosDiscussoesForumAjax(forumId, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        const mapa = new Map();
        if (!forumId || !sesskey) return mapa;
        try {
            const urlAjax = `${originBase}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=mod_forum_get_forum_discussions`;
            const res = await fetchImpl(urlAjax, {
                method: 'POST',
                credentials: 'include',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify([{
                    index: 0,
                    methodname: 'mod_forum_get_forum_discussions',
                    args: {
                        forumid: Number(forumId),
                        sortorder: -1,
                        page: -1,
                        perpage: 0,
                        groupid: 0
                    }
                }])
            });
            if (!res.ok) return mapa;
            const json = await res.json();
            const list = json && Array.isArray(json) && json[0] && !json[0].error && json[0].data && json[0].data.discussions;
            if (!Array.isArray(list)) return mapa;
            list.forEach(d => {
                const discId = Number(d && d.discussion);
                const postId = Number(d && d.id);
                if (!discId) return;
                const timestart = Number(d.timestart || 0);
                const timeend = Number(d.timeend || 0);
                mapa.set(discId, {
                    firstPostId: postId || 0,
                    created: Number(d.created || 0),
                    timestart,
                    timeend,
                    temPrazo: timestart > 0 || timeend > 0
                });
            });
        } catch (e) {}
        return mapa;
    }

    function atualizarLinhaDiscussaoDomComPrazo(discussionId, { ano, mes, dia, turno }, docAlvo = document) {
        if (!docAlvo || !discussionId) return;
        const cfg = HORARIOS_PRAZO_FORUM[turno] || HORARIOS_PRAZO_FORUM.manha;
        const diaStr = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
        const textoPopover = `Início da exibição: ${diaStr}, ${String(cfg.inicioHora).padStart(2, '0')}:${String(cfg.inicioMinuto).padStart(2, '0')}<br>Fim da exibição: ${diaStr}, ${String(cfg.fimHora).padStart(2, '0')}:${String(cfg.fimMinuto).padStart(2, '0')}`;

        const rows = docAlvo.querySelectorAll(
            `[data-region="discussion-list-item"][data-discussionid="${discussionId}"], tr[data-discussionid="${discussionId}"]`
        );
        rows.forEach(row => {
            let timedBtn = row.querySelector('[data-region="timed-label"]');
            if (timedBtn) {
                timedBtn.removeAttribute('hidden');
                timedBtn.classList.remove('hidden', 'd-none');
                timedBtn.setAttribute('data-content', textoPopover);
                return;
            }
            const lockedBadge = row.querySelector('[data-region="locked-label"]');
            const containerBadges =
                (lockedBadge && lockedBadge.parentElement) ||
                row.querySelector('th.topic .p-3 > div:last-child, th.topic > div > div:last-child, td.topic > div > div:last-child');
            if (!containerBadges) return;

            const spanWrap = docAlvo.createElement('span');
            spanWrap.style.marginLeft = '4px';
            timedBtn = docAlvo.createElement('button');
            timedBtn.type = 'button';
            timedBtn.className = 'btn badge bg-primary text-white rounded border-0';
            timedBtn.setAttribute('data-region', 'timed-label');
            timedBtn.setAttribute('data-content', textoPopover);
            timedBtn.setAttribute('title', `Tópico com tempo determinado (${diaStr} • ${cfg.curto})`);
            timedBtn.textContent = 'Com prazo';
            spanWrap.appendChild(timedBtn);
            containerBadges.appendChild(spanWrap);
        });
    }

    function aplicarHorarioNoFormularioForumDOM(formEl, { ano, mes, dia, turno, disparoEventos = false }) {
        if (!formEl) return { ok: false, erro: 'Formulário do fórum não encontrado.' };
        const cfg = HORARIOS_PRAZO_FORUM[turno === 'tarde' ? 'tarde' : 'manha'];
        const dtVal = validarDataCalendarioMoodle(Number(ano), Number(mes), Number(dia));
        if (!dtVal) return { ok: false, erro: 'Data inválida para aplicar no formulário.' };

        const seletoresCheck = {
            timestart: formEl.querySelector('input[type="checkbox"][name="timestart[enabled]"]'),
            timeend: formEl.querySelector('input[type="checkbox"][name="timeend[enabled]"]')
        };
        if (!formEl.querySelector('select[name="timestart[day]"]') || !formEl.querySelector('select[name="timeend[day]"]')) {
            return { ok: false, erro: 'Campos "Período de exibição" (timestart/timeend) não estão disponíveis neste formulário.' };
        }

        if (disparoEventos) {
            const fs = formEl.querySelector('#id_displayperiod');
            if (fs && fs.classList.contains('collapsed')) {
                const tog = fs.querySelector('a[aria-expanded="false"], .fheader');
                if (tog && typeof tog.click === 'function') tog.click();
            }
        }

        const definirGrupo = (prefixo, hora, minuto) => {
            const chk = seletoresCheck[prefixo];
            if (chk) {
                chk.disabled = false;
                chk.removeAttribute('disabled');
                if (disparoEventos && !chk.checked && typeof chk.click === 'function') {
                    chk.click();
                }
                chk.checked = true;
                chk.setAttribute('checked', 'checked');
                if (disparoEventos) {
                    chk.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }

            const valores = {
                day: dtVal.dia,
                month: dtVal.mes,
                year: dtVal.ano,
                hour: hora,
                minute: minuto
            };

            Object.entries(valores).forEach(([campo, valNum]) => {
                const sel = formEl.querySelector(`select[name="${prefixo}[${campo}]"]`);
                if (!sel) return;
                sel.disabled = false;
                sel.removeAttribute('disabled');
                const opts = Array.from(sel.options || []);
                const alvoOp =
                    opts.find(o => Number(o.value) === Number(valNum)) ||
                    opts.find(o => String(o.value) === String(valNum));
                if (alvoOp) {
                    opts.forEach(o => { o.selected = false; o.removeAttribute('selected'); });
                    alvoOp.selected = true;
                    alvoOp.setAttribute('selected', 'selected');
                    sel.value = alvoOp.value;
                }
                if (disparoEventos) {
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                }
            });

            return { ...valores, enabled: true };
        };

        const startSet = definirGrupo('timestart', cfg.inicioHora, cfg.inicioMinuto);
        const endSet = definirGrupo('timeend', cfg.fimHora, cfg.fimMinuto);
        return {
            ok: true,
            turno: turno === 'tarde' ? 'tarde' : 'manha',
            cfg,
            dt: dtVal,
            startSet,
            endSet
        };
    }

    function limparPrazoNoFormularioForumDOM(formEl) {
        if (!formEl) return false;
        ['timestart', 'timeend'].forEach(prefixo => {
            const chk = formEl.querySelector(`input[type="checkbox"][name="${prefixo}[enabled]"]`);
            if (chk) {
                if (chk.checked && typeof chk.click === 'function') chk.click();
                chk.checked = false;
                chk.removeAttribute('checked');
                chk.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        return true;
    }

    async function resolverPostIdEdicaoDiscussao(discussionId, firstPostIdConhecido, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        if (Number(firstPostIdConhecido) > 0) return Number(firstPostIdConhecido);

        if (sesskey && discussionId) {
            try {
                const urlAjax = `${originBase}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=mod_forum_get_discussion_posts`;
                const res = await fetchImpl(urlAjax, {
                    method: 'POST',
                    credentials: 'include',
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify([{
                        index: 0,
                        methodname: 'mod_forum_get_discussion_posts',
                        args: { discussionid: Number(discussionId), sortby: 'created', sortdirection: 'ASC' }
                    }])
                });
                if (res.ok) {
                    const json = await res.json();
                    const posts = json && Array.isArray(json) && json[0] && !json[0].error && json[0].data && json[0].data.posts;
                    if (Array.isArray(posts) && posts.length > 0) {
                        const raiz = posts.find(p => !p.parentid || p.parentid === 0) || posts[0];
                        if (raiz && Number(raiz.id) > 0) return Number(raiz.id);
                    }
                }
            } catch (e) {}
        }

        const urlDisc = `${originBase}/mod/forum/discuss.php?d=${encodeURIComponent(discussionId)}`;
        const resHtml = await fetchImpl(urlDisc, { credentials: 'include', cache: 'no-store' });
        if (!resHtml.ok) return 0;
        const html = await resHtml.text();
        const docDisc = new DOMParser().parseFromString(html, 'text/html');
        const linkEdit = docDisc.querySelector('a[href*="mod/forum/post.php"][href*="edit="], a[href*="post.php?edit="]');
        if (linkEdit) {
            const mEdit = (linkEdit.getAttribute('href') || '').match(/[?&]edit=(\d+)/i);
            if (mEdit) return parseInt(mEdit[1], 10);
        }
        return 0;
    }

    async function aplicarPrazoDiscussaoMoodle(item, turnoEscolhido, sesskey, originBase = window.location.origin, fetchImpl = fetch) {
        if (!item || !item.discussionId) {
            throw new Error('Discussão inválida.');
        }
        const dtPost = extrairDadosDataISO(item.dataISO);
        if (!dtPost) {
            throw new Error('Data de postagem não identificada para este tópico.');
        }

        const postId = await resolverPostIdEdicaoDiscussao(item.discussionId, item.firstPostId, sesskey, originBase, fetchImpl);
        if (!postId) {
            throw new Error('Não foi possível localizar o post inicial (link de edição) desta discussão.');
        }

        const urlEdit = `${originBase}/mod/forum/post.php?edit=${encodeURIComponent(postId)}`;
        const resGet = await fetchImpl(urlEdit, { credentials: 'include', cache: 'no-store' });
        if (!resGet.ok) {
            throw new Error(`HTTP ${resGet.status} ao abrir edição do tópico #${item.discussionId}`);
        }
        const htmlEdit = await resGet.text();
        const docEdit = new DOMParser().parseFromString(htmlEdit, 'text/html');
        const form = docEdit.querySelector('form#mformforum, form[action*="post.php"]');
        if (!form) {
            const erroAlert = docEdit.querySelector('#region-main .alert-danger, .errormessage');
            throw new Error((erroAlert && limparTextoMoodle(erroAlert)) || 'Formulário de edição indisponível (sem permissão de edição?).');
        }

        const resDom = aplicarHorarioNoFormularioForumDOM(form, {
            ano: dtPost.ano,
            mes: dtPost.mes,
            dia: dtPost.dia,
            turno: turnoEscolhido,
            disparoEventos: false
        });
        if (!resDom.ok) {
            throw new Error(resDom.erro);
        }

        const fd = new FormData(form);
        fd.delete('cancel');
        fd.delete('advancedadddiscussion');

        const aplicarNoFormData = (prefixo, dadosSet) => {
            fd.set(`${prefixo}[enabled]`, '1');
            fd.set(`${prefixo}[day]`, String(dadosSet.day));
            fd.set(`${prefixo}[month]`, String(dadosSet.month));
            fd.set(`${prefixo}[year]`, String(dadosSet.year));
            fd.set(`${prefixo}[hour]`, String(dadosSet.hour));
            fd.set(`${prefixo}[minute]`, String(dadosSet.minute));
        };
        aplicarNoFormData('timestart', resDom.startSet);
        aplicarNoFormData('timeend', resDom.endSet);

        const btnSubmit = form.querySelector('input[name="submitbutton"], button[name="submitbutton"]');
        fd.set('submitbutton', (btnSubmit && (btnSubmit.value || limparTextoMoodle(btnSubmit))) || 'Salvar mudanças');

        const rawAction = form.getAttribute('action') || '/mod/forum/post.php';
        let urlPost = `${originBase}/mod/forum/post.php`;
        if (/^https?:\/\//i.test(rawAction)) {
            urlPost = rawAction;
        } else if (/^https?:\/\//i.test(urlEdit)) {
            urlPost = new URL(rawAction, urlEdit).href;
        } else {
            urlPost = `${originBase}${rawAction.startsWith('/') ? '' : '/'}${rawAction}`;
        }
        const resPost = await fetchImpl(urlPost, {
            method: 'POST',
            credentials: 'include',
            cache: 'no-store',
            body: fd
        });
        if (!resPost.ok) {
            throw new Error(`HTTP ${resPost.status} ao salvar prazo do tópico #${item.discussionId}`);
        }

        const htmlResp = await resPost.text();
        const docResp = new DOMParser().parseFromString(htmlResp, 'text/html');
        const erroForm = docResp.querySelector('form#mformforum .invalid-feedback:not(:empty), form#mformforum .error, #region-main .alert-danger');
        const aindaEmPostEdit = /\/mod\/forum\/post\.php/i.test(String(resPost.url || '')) && Boolean(docResp.querySelector('form#mformforum'));
        if (erroForm || aindaEmPostEdit) {
            const msgErro = (erroForm && limparTextoMoodle(erroForm)) || 'Moodle recusou o salvamento do período de exibição.';
            throw new Error(msgErro);
        }

        return {
            ok: true,
            postId,
            ano: dtPost.ano,
            mes: dtPost.mes,
            dia: dtPost.dia,
            turno: resDom.turno,
            cfg: resDom.cfg
        };
    }

    function abrirPopupPrazoForuns({
        dataRefISO,
        dataRefBR,
        todosItens,
        sesskey,
        filtroTurmaInicial = 'todas',
        aoAtualizarStatusPainel
    }) {
        const existente = document.getElementById('dema-modal-prazo-foruns');
        if (existente) existente.remove();

        const itensSemPrazo = (todosItens || [])
            .filter(d => !d.temPrazo && Boolean(d.dataISO))
            .map(d => {
                let infoTurma = null;
                if (d.turmaCodigo) {
                    infoTurma = {
                        codigo: d.turmaCodigo,
                        turno: d.turmaTurno || (REGEX_MANHA.test(d.turmaCodigo) ? 'manha' : (REGEX_TARDE.test(d.turmaCodigo) ? 'tarde' : ''))
                    };
                } else if (d.turmaTurno) {
                    infoTurma = { codigo: '', turno: d.turmaTurno };
                } else {
                    infoTurma = detectarTurnoTurmaForum([d.grupoNome, d.titulo, d.nomeForum, d.cursoNome, d.turmaPagina]);
                }
                const turnoBase = d.turnoSugerido === 'tarde' ? 'tarde' : 'manha';
                return Object.assign({}, d, {
                    turmaTurno: infoTurma ? (infoTurma.turno || '') : '',
                    turmaCodigo: infoTurma ? (infoTurma.codigo || '') : '',
                    turnoEfetivo: infoTurma ? (infoTurma.turno || turnoBase) : turnoBase
                });
            });
        const itensSemPrazoNaData = itensSemPrazo.filter(d => d.dataISO === dataRefISO);
        const itensSemPrazoAbertos = itensSemPrazo.filter(d => !d.jaBloqueada);

        const overlay = document.createElement('div');
        overlay.id = 'dema-modal-prazo-foruns';
        overlay.style.cssText = `
            position: fixed; inset: 0; z-index: 100001;
            background: rgba(15, 23, 42, 0.62);
            display: flex; align-items: center; justify-content: center;
            padding: 16px; box-sizing: border-box;
        `;

        const modal = document.createElement('div');
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = `
            width: 100%; max-width: 600px; max-height: 88vh;
            background: #ffffff; border-radius: 12px;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.32);
            display: flex; flex-direction: column; overflow: hidden;
            font-family: Arial, sans-serif; color: #1e293b;
        `;

        const topBar = document.createElement('div');
        topBar.style.cssText = 'background:#1d4ed8; color:#ffffff; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:10px;';

        const topTitle = document.createElement('strong');
        topTitle.style.cssText = 'font-size:14px;';
        topTitle.textContent = '⏰ Restrição de Horário nos Fóruns ("Com prazo")';
        topBar.appendChild(topTitle);

        const btnX = document.createElement('button');
        btnX.type = 'button';
        btnX.textContent = '✕';
        btnX.title = 'Fechar';
        btnX.style.cssText = 'background:rgba(255,255,255,0.18); color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13px; font-weight:bold; padding:4px 8px;';
        topBar.appendChild(btnX);
        modal.appendChild(topBar);

        const body = document.createElement('div');
        body.style.cssText = 'padding:16px; display:flex; flex-direction:column; gap:10px; overflow-y:auto;';
        modal.appendChild(body);

        const infoRegra = document.createElement('div');
        infoRegra.style.cssText = 'background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:10px 12px; font-size:12px; color:#1e3a8a; line-height:1.45;';
        infoRegra.textContent = 'Cada tópico receberá Início e Fim da exibição na própria data em que foi postado: ☀️ Manhã (08:00 às 12:00) ou 🌇 Tarde (14:00 às 18:00). O turno M/V é identificado pelo código da turma na coluna Grupo do fórum, no título, no nome do fórum, no curso ou pela turma selecionada na página.';
        body.appendChild(infoRegra);

        let filtroAtivo = itensSemPrazoNaData.length > 0
            ? 'na_data'
            : (itensSemPrazoAbertos.length > 0 ? 'abertos' : 'todos');
        let filtroTurmaAtivo = (filtroTurmaInicial === 'manha' || filtroTurmaInicial === 'tarde')
            ? filtroTurmaInicial
            : 'todas';

        const estadoPorChave = new Map();
        itensSemPrazo.forEach(item => {
            const chave = `${item.forumId}:${item.discussionId}`;
            const combinaTurma = filtroTurmaAtivo !== 'todas' && item.turnoEfetivo === filtroTurmaAtivo;
            estadoPorChave.set(chave, {
                selecionado: filtroTurmaAtivo === 'todas' ? true : combinaTurma,
                turno: combinaTurma ? filtroTurmaAtivo : item.turnoEfetivo
            });
        });

        const barraTurmas = document.createElement('div');
        barraTurmas.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap; align-items:center;';
        body.appendChild(barraTurmas);

        const barraFiltros = document.createElement('div');
        barraFiltros.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';
        body.appendChild(barraFiltros);

        const barraSelecao = document.createElement('div');
        barraSelecao.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11.5px; color:#475569;';
        const lblContagem = document.createElement('span');
        const boxBotoesSel = document.createElement('div');
        boxBotoesSel.style.cssText = 'display:flex; gap:6px;';
        const btnMarcarTodos = document.createElement('button');
        btnMarcarTodos.type = 'button';
        btnMarcarTodos.textContent = 'Marcar todos';
        btnMarcarTodos.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:bold; cursor:pointer;';
        const btnDesmarcarTodos = document.createElement('button');
        btnDesmarcarTodos.type = 'button';
        btnDesmarcarTodos.textContent = 'Desmarcar';
        btnDesmarcarTodos.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:5px; padding:4px 8px; font-size:11px; font-weight:bold; cursor:pointer;';
        boxBotoesSel.appendChild(btnMarcarTodos);
        boxBotoesSel.appendChild(btnDesmarcarTodos);
        barraSelecao.appendChild(lblContagem);
        barraSelecao.appendChild(boxBotoesSel);
        body.appendChild(barraSelecao);

        const listaContainer = document.createElement('div');
        listaContainer.style.cssText = 'display:flex; flex-direction:column; gap:6px; max-height:280px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px; padding:8px; background:#f8fafc;';
        body.appendChild(listaContainer);

        const footer = document.createElement('div');
        footer.style.cssText = 'padding:12px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;';
        modal.appendChild(footer);

        const obterItensVisiveis = () => {
            let visiveis = itensSemPrazo;
            if (filtroAtivo === 'na_data') visiveis = itensSemPrazoNaData;
            else if (filtroAtivo === 'abertos') visiveis = itensSemPrazoAbertos;
            if (filtroTurmaAtivo !== 'todas') {
                visiveis = visiveis.filter(it => it.turnoEfetivo === filtroTurmaAtivo);
            }
            return visiveis;
        };

        const btnCancelar = document.createElement('button');
        btnCancelar.type = 'button';
        btnCancelar.textContent = 'Fechar';
        btnCancelar.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:7px; padding:9px 14px; font-size:12px; font-weight:bold; cursor:pointer;';

        const btnAplicar = document.createElement('button');
        btnAplicar.type = 'button';
        btnAplicar.style.cssText = 'background:#1d4ed8; color:#ffffff; border:none; border-radius:7px; padding:9px 16px; font-size:12px; font-weight:bold; cursor:pointer;';

        let aplicandoEmCurso = false;

        const atualizarBotaoAplicar = () => {
            const visiveis = obterItensVisiveis();
            const selecionados = visiveis.filter(it => {
                const st = estadoPorChave.get(`${it.forumId}:${it.discussionId}`);
                return st && st.selecionado;
            });
            lblContagem.textContent = `${selecionados.length} de ${visiveis.length} selecionado(s) nesta visão`;
            const rotuloTurno = filtroTurmaAtivo === 'manha'
                ? 'Manhã (M)'
                : (filtroTurmaAtivo === 'tarde' ? 'Tarde (V)' : '');
            btnAplicar.textContent = rotuloTurno
                ? `✅ Aplicar ${rotuloTurno} (${selecionados.length})`
                : `✅ Aplicar Prazo (${selecionados.length})`;
            btnAplicar.disabled = aplicandoEmCurso || selecionados.length === 0;
            btnAplicar.style.opacity = btnAplicar.disabled ? '0.55' : '1';
        };

        const renderizarFiltros = () => {
            barraFiltros.innerHTML = '';
            const opcoes = [
                { id: 'na_data', rotulo: `📅 Data ${dataRefBR} sem prazo (${itensSemPrazoNaData.length})` },
                { id: 'abertos', rotulo: `🔓 Abertos sem prazo (${itensSemPrazoAbertos.length})` },
                { id: 'todos', rotulo: `🌐 Todos sem prazo (${itensSemPrazo.length})` }
            ];
            opcoes.forEach(op => {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = op.rotulo;
                const ativo = filtroAtivo === op.id;
                b.style.cssText = ativo
                    ? 'background:#1d4ed8; color:#fff; border:1px solid #1d4ed8; border-radius:999px; padding:5px 10px; font-size:11px; font-weight:bold; cursor:pointer;'
                    : 'background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:999px; padding:5px 10px; font-size:11px; font-weight:bold; cursor:pointer;';
                b.addEventListener('click', () => {
                    if (aplicandoEmCurso) return;
                    filtroAtivo = op.id;
                    renderizarFiltros();
                    renderizarLista();
                });
                barraFiltros.appendChild(b);
            });
        };

        const renderizarFiltrosTurma = () => {
            barraTurmas.innerHTML = '';
            const totalM = itensSemPrazo.filter(it => it.turnoEfetivo === 'manha').length;
            const totalV = itensSemPrazo.filter(it => it.turnoEfetivo === 'tarde').length;
            const opcoes = [
                { id: 'todas', rotulo: `🌐 Todas as turmas (${itensSemPrazo.length})`, cor: '#0f172a' },
                { id: 'manha', rotulo: `☀️ Turmas Manhã (M) (${totalM})`, cor: '#1d4ed8' },
                { id: 'tarde', rotulo: `🌇 Turmas Tarde (V) (${totalV})`, cor: '#e65100' }
            ];
            opcoes.forEach(op => {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = op.rotulo;
                const ativo = filtroTurmaAtivo === op.id;
                b.style.cssText = ativo
                    ? `background:${op.cor}; color:#fff; border:1px solid ${op.cor}; border-radius:999px; padding:6px 11px; font-size:11.5px; font-weight:800; cursor:pointer;`
                    : 'background:#ffffff; color:#334155; border:1px solid #cbd5e1; border-radius:999px; padding:6px 11px; font-size:11.5px; font-weight:700; cursor:pointer;';
                b.addEventListener('click', () => {
                    if (aplicandoEmCurso) return;
                    filtroTurmaAtivo = op.id;
                    if (op.id !== 'todas') {
                        estadoPorChave.forEach(st => { st.selecionado = false; });
                        itensSemPrazo
                            .filter(it => it.turnoEfetivo === op.id)
                            .forEach(it => {
                                const st = estadoPorChave.get(`${it.forumId}:${it.discussionId}`);
                                if (st) {
                                    st.selecionado = true;
                                    st.turno = op.id;
                                }
                            });
                    }
                    renderizarFiltrosTurma();
                    renderizarFiltros();
                    renderizarLista();
                });
                barraTurmas.appendChild(b);
            });
        };

        const renderizarLista = () => {
            listaContainer.innerHTML = '';
            const visiveis = obterItensVisiveis();
            if (visiveis.length === 0) {
                const vazio = document.createElement('div');
                vazio.style.cssText = 'padding:16px; text-align:center; font-size:12.5px; color:#475569;';
                vazio.textContent = itensSemPrazo.length === 0
                    ? '✅ Todos os tópicos encontrados já possuem "Com prazo" definido!'
                    : (filtroTurmaAtivo !== 'todas'
                        ? `Nenhum tópico de turma ${filtroTurmaAtivo === 'manha' ? 'Manhã (M)' : 'Tarde (V)'} neste filtro. Clique em "🌐 Todas as turmas" para ver os demais.`
                        : 'Nenhum tópico sem prazo neste filtro. Troque de aba acima se precisar corrigir outras datas.');
                listaContainer.appendChild(vazio);
                atualizarBotaoAplicar();
                return;
            }

            visiveis.forEach(item => {
                const chave = `${item.forumId}:${item.discussionId}`;
                const st = estadoPorChave.get(chave);
                const dtPost = extrairDadosDataISO(item.dataISO);
                const dataBrItem = dtPost ? `${String(dtPost.dia).padStart(2, '0')}/${String(dtPost.mes).padStart(2, '0')}/${dtPost.ano}` : (item.dataTexto || '');

                const card = document.createElement('div');
                card.style.cssText = 'background:#ffffff; border:1px solid #cbd5e1; border-radius:7px; padding:8px 10px; display:flex; align-items:center; justify-content:space-between; gap:10px;';

                const esq = document.createElement('label');
                esq.style.cssText = 'display:flex; align-items:flex-start; gap:8px; flex:1; cursor:pointer; margin:0;';

                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = Boolean(st && st.selecionado);
                chk.style.marginTop = '3px';
                chk.addEventListener('change', () => {
                    if (st) st.selecionado = chk.checked;
                    atualizarBotaoAplicar();
                });

                const infoTxt = document.createElement('div');
                infoTxt.style.cssText = 'display:flex; flex-direction:column; gap:2px; min-width:0;';

                const titRow = document.createElement('div');
                titRow.style.cssText = 'font-size:12px; font-weight:bold; color:#0f172a; word-break:break-word;';
                titRow.textContent = `[${item.nomeForum}] ${item.titulo}`;
                if (item.turmaTurno) {
                    const tagTurma = document.createElement('span');
                    tagTurma.textContent = item.turmaTurno === 'manha' ? ' M ' : ' V ';
                    tagTurma.title = item.turmaCodigo
                        ? `Turma ${item.turmaCodigo}`
                        : `Turma do turno ${item.turmaTurno === 'manha' ? 'Manhã' : 'Tarde'}`;
                    tagTurma.style.cssText = item.turmaTurno === 'manha'
                        ? 'display:inline-block; margin-left:5px; background:#dbeafe; color:#1e40af; border:1px solid #bfdbfe; border-radius:4px; padding:0 5px; font-size:10px; font-weight:800;'
                        : 'display:inline-block; margin-left:5px; background:#ffedd5; color:#c2410c; border:1px solid #fed7aa; border-radius:4px; padding:0 5px; font-size:10px; font-weight:800;';
                    titRow.appendChild(tagTurma);
                }

                const subRow = document.createElement('div');
                subRow.style.cssText = 'font-size:11px; color:#475569;';
                const origemTxt = item.origemTurno === 'turma' || item.origemTurno === 'turma_texto'
                    ? 'turma M/V'
                    : (item.origemTurno === 'titulo'
                        ? 'título'
                        : (item.origemTurno === 'horario' ? `postado às ${item.horaPostagemTexto}` : 'padrão'));
                const atualizarSubTxt = () => {
                    const cfgSel = HORARIOS_PRAZO_FORUM[st.turno] || HORARIOS_PRAZO_FORUM.manha;
                    const partes = [
                        `Postado em ${dataBrItem} (${origemTxt})`,
                        `Prazo: ${dataBrItem} ${cfgSel.curto}`
                    ];
                    if (item.turmaTurno) {
                        partes.push(`Turma ${item.turmaTurno === 'manha' ? 'M' : 'V'}${item.turmaCodigo ? ': ' + item.turmaCodigo : ''}`);
                    }
                    if (item.jaBloqueada) partes.push('🔒 Bloqueado');
                    subRow.textContent = partes.join(' • ');
                };
                atualizarSubTxt();

                infoTxt.appendChild(titRow);
                infoTxt.appendChild(subRow);
                esq.appendChild(chk);
                esq.appendChild(infoTxt);

                const selTurno = document.createElement('select');
                selTurno.style.cssText = 'padding:5px 6px; border:1px solid #94a3b8; border-radius:6px; font-size:11.5px; font-weight:bold; color:#0f172a; background:#ffffff; flex-shrink:0;';
                [
                    { v: 'manha', t: '☀️ Manhã (08–12)' },
                    { v: 'tarde', t: '🌇 Tarde (14–18)' }
                ].forEach(op => {
                    const oEl = document.createElement('option');
                    oEl.value = op.v;
                    oEl.textContent = op.t;
                    if (st && st.turno === op.v) oEl.selected = true;
                    selTurno.appendChild(oEl);
                });
                selTurno.addEventListener('change', () => {
                    if (st) st.turno = selTurno.value === 'tarde' ? 'tarde' : 'manha';
                    atualizarSubTxt();
                });

                card.appendChild(esq);
                card.appendChild(selTurno);
                listaContainer.appendChild(card);
            });

            atualizarBotaoAplicar();
        };

        btnMarcarTodos.addEventListener('click', () => {
            if (aplicandoEmCurso) return;
            obterItensVisiveis().forEach(it => {
                const st = estadoPorChave.get(`${it.forumId}:${it.discussionId}`);
                if (st) st.selecionado = true;
            });
            renderizarLista();
        });

        btnDesmarcarTodos.addEventListener('click', () => {
            if (aplicandoEmCurso) return;
            obterItensVisiveis().forEach(it => {
                const st = estadoPorChave.get(`${it.forumId}:${it.discussionId}`);
                if (st) st.selecionado = false;
            });
            renderizarLista();
        });

        const onKeyDown = (ev) => {
            if (ev && ev.key === 'Escape' && !aplicandoEmCurso) {
                fecharModal();
            }
        };

        const fecharModal = () => {
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
        };

        btnX.addEventListener('click', () => { if (!aplicandoEmCurso) fecharModal(); });
        btnCancelar.addEventListener('click', () => { if (!aplicandoEmCurso) fecharModal(); });
        overlay.addEventListener('click', (ev) => { if (ev.target === overlay && !aplicandoEmCurso) fecharModal(); });
        document.addEventListener('keydown', onKeyDown);

        btnAplicar.addEventListener('click', async () => {
            if (aplicandoEmCurso) return;
            const selecionados = obterItensVisiveis().filter(it => {
                const st = estadoPorChave.get(`${it.forumId}:${it.discussionId}`);
                return st && st.selecionado;
            });
            if (selecionados.length === 0) return;

            aplicandoEmCurso = true;
            btnAplicar.disabled = true;
            btnCancelar.disabled = true;
            btnX.disabled = true;
            btnMarcarTodos.disabled = true;
            btnDesmarcarTodos.disabled = true;

            let sucessos = 0;
            let sucessosM = 0;
            let sucessosV = 0;
            const erros = [];

            for (let i = 0; i < selecionados.length; i++) {
                const item = selecionados[i];
                const st = estadoPorChave.get(`${item.forumId}:${item.discussionId}`);
                const turno = filtroTurmaAtivo !== 'todas'
                    ? filtroTurmaAtivo
                    : (st ? st.turno : (item.turnoEfetivo || 'manha'));
                btnAplicar.textContent = `⏳ Aplicando ${i + 1}/${selecionados.length}...`;
                if (typeof aoAtualizarStatusPainel === 'function') {
                    const perc = Math.round(((i + 1) / selecionados.length) * 100);
                    aoAtualizarStatusPainel('executando', `⏰ Aplicando Prazo ${turno === 'tarde' ? 'Tarde (V)' : 'Manhã (M)'} (${i + 1}/${selecionados.length})...`, item.titulo, perc);
                }
                try {
                    const resEd = await aplicarPrazoDiscussaoMoodle(item, turno, sesskey);
                    item.temPrazo = true;
                    atualizarLinhaDiscussaoDomComPrazo(item.discussionId, resEd, document);
                    sucessos++;
                    if (turno === 'tarde') sucessosV++;
                    else sucessosM++;
                } catch (err) {
                    erros.push(`${item.titulo}: ${(err && err.message) || 'Falha ao salvar'}`);
                }
            }

            aplicandoEmCurso = false;
            btnX.disabled = false;
            listaContainer.style.cssText = erros.length > 0
                ? 'background:#fef2f2; border:1px solid #ef4444; border-radius:8px; padding:12px; font-size:12.5px; color:#7f1d1d;'
                : 'background:#f0fdf4; border:1px solid #22c55e; border-radius:8px; padding:12px; font-size:12.5px; color:#14532d;';
            listaContainer.textContent = erros.length > 0
                ? `⚠️ ${sucessos} tópico(s) atualizado(s) (☀️ ${sucessosM} M / 🌇 ${sucessosV} V), ${erros.length} falha(s):\n${erros.slice(0, 5).join(' | ')}`
                : `✅ Concluído! ${sucessos} tópico(s) receberam "Com prazo": ☀️ ${sucessosM} Manhã (M) • 🌇 ${sucessosV} Tarde (V).`;

            footer.innerHTML = '';
            const btnFecharFim = document.createElement('button');
            btnFecharFim.type = 'button';
            btnFecharFim.textContent = '✅ Fechar';
            btnFecharFim.style.cssText = 'background:#1d4ed8; color:#ffffff; border:none; border-radius:7px; padding:9px 16px; font-size:12px; font-weight:bold; cursor:pointer;';
            btnFecharFim.addEventListener('click', fecharModal);
            footer.appendChild(btnFecharFim);

            if (typeof aoAtualizarStatusPainel === 'function') {
                aoAtualizarStatusPainel(
                    erros.length > 0 ? 'erro' : 'sucesso',
                    `⏰ Prazo Aplicado (${sucessos}/${selecionados.length})`,
                    erros.length > 0 ? erros[0] : 'Período de exibição (08–12 / 14–18) salvo nos tópicos.',
                    100
                );
            }
        });

        renderizarFiltrosTurma();
        renderizarFiltros();
        renderizarLista();

        footer.appendChild(btnCancelar);
        if (itensSemPrazo.length > 0) {
            footer.appendChild(btnAplicar);
        } else {
            barraSelecao.style.display = 'none';
        }

        overlay.appendChild(modal);
        document.body.appendChild(overlay);
    }

    function inicializarControlesPrazoNoFormularioMoodle(obterDataPainelFn, aoNotificarPainel) {
        const form = document.querySelector('form#mformforum, form[action*="post.php"]');
        if (!form) return false;

        // 1. Página completa de postagem/edição (/mod/forum/post.php) com Período de exibição
        const fieldsetPrazo = form.querySelector('#id_displayperiod');
        const temSelectStart = Boolean(form.querySelector('select[name="timestart[day]"]'));
        if (fieldsetPrazo && temSelectStart && !document.getElementById('dema-barra-prazo-form')) {
            const containerF = fieldsetPrazo.querySelector('.fcontainer') || fieldsetPrazo;
            const barra = document.createElement('div');
            barra.id = 'dema-barra-prazo-form';
            barra.style.cssText = 'display:flex; align-items:center; gap:8px; flex-wrap:wrap; background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; padding:8px 10px; margin-bottom:10px; font-family:Arial, sans-serif;';

            const lbl = document.createElement('strong');
            lbl.style.cssText = 'font-size:12px; color:#1e3a8a;';
            lbl.textContent = '⏰ Prazo Rápido (Assistente Demà):';
            barra.appendChild(lbl);

            const lerDataAlvoFormulario = () => {
                const dtPainel = typeof obterDataPainelFn === 'function' ? obterDataPainelFn() : null;
                if (dtPainel) return dtPainel;
                const dSel = form.querySelector('select[name="timestart[day]"]');
                const mSel = form.querySelector('select[name="timestart[month]"]');
                const aSel = form.querySelector('select[name="timestart[year]"]');
                const d = dSel ? parseInt(dSel.value, 10) : NaN;
                const m = mSel ? parseInt(mSel.value, 10) : NaN;
                const a = aSel ? parseInt(aSel.value, 10) : NaN;
                const valid = validarDataCalendarioMoodle(a, m, d);
                if (valid) return valid;
                const hoje = new Date();
                return { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1, dia: hoje.getDate(), obj: hoje };
            };

            const aplicarNoForm = (turno, dataCustom = null) => {
                const dtAlvo = dataCustom || lerDataAlvoFormulario();
                const r = aplicarHorarioNoFormularioForumDOM(form, {
                    ano: dtAlvo.ano,
                    mes: dtAlvo.mes,
                    dia: dtAlvo.dia,
                    turno,
                    disparoEventos: true
                });
                if (r.ok && typeof aoNotificarPainel === 'function') {
                    const br = `${String(dtAlvo.dia).padStart(2, '0')}/${String(dtAlvo.mes).padStart(2, '0')}/${dtAlvo.ano}`;
                    aoNotificarPainel('sucesso', `⏰ Prazo: ${r.cfg.label}`, `Definido para ${br} (${r.cfg.curto}).`, 100);
                }
            };

            const btnManhaForm = document.createElement('button');
            btnManhaForm.type = 'button';
            btnManhaForm.textContent = '☀️ Manhã (08:00–12:00)';
            btnManhaForm.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:bold; cursor:pointer;';
            btnManhaForm.addEventListener('click', () => aplicarNoForm('manha'));

            const btnTardeForm = document.createElement('button');
            btnTardeForm.type = 'button';
            btnTardeForm.textContent = '🌇 Tarde (14:00–18:00)';
            btnTardeForm.style.cssText = 'background:#e65100; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:bold; cursor:pointer;';
            btnTardeForm.addEventListener('click', () => aplicarNoForm('tarde'));

            const btnLimparForm = document.createElement('button');
            btnLimparForm.type = 'button';
            btnLimparForm.textContent = '✕ Limpar';
            btnLimparForm.style.cssText = 'background:#e2e8f0; color:#1e293b; border:none; border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:bold; cursor:pointer;';
            btnLimparForm.addEventListener('click', () => {
                limparPrazoNoFormularioForumDOM(form);
                if (typeof aoNotificarPainel === 'function') {
                    aoNotificarPainel('pronto', 'ℹ️ Prazo Desativado', 'Período de exibição desmarcado no formulário.');
                }
            });

            barra.appendChild(btnManhaForm);
            barra.appendChild(btnTardeForm);
            barra.appendChild(btnLimparForm);
            containerF.prepend(barra);

            // Auto-aplica caso o usuário tenha vindo do atalho "Avançado + Manhã/Tarde"
            try {
                const pendenteRaw = sessionStorage.getItem(CHAVE_AUTO_TURNO_POST_SESSION);
                if (pendenteRaw) {
                    sessionStorage.removeItem(CHAVE_AUTO_TURNO_POST_SESSION);
                    const pendente = JSON.parse(pendenteRaw);
                    if (pendente && (pendente.turno === 'manha' || pendente.turno === 'tarde')) {
                        const dtP = pendente.dataISO ? extrairDadosDataISO(pendente.dataISO) : null;
                        setTimeout(() => aplicarNoForm(pendente.turno, dtP), 80);
                    }
                }
            } catch (e) {}
            return true;
        }

        // 2. Formulário inline (#collapseAddForm) em mod/forum/view.php -> atalhos para Avançado + turno
        const btnAvancado = form.querySelector('[name="advancedadddiscussion"]');
        if (btnAvancado && !temSelectStart && !document.getElementById('dema-atalhos-collapse-forum')) {
            const containerBtn = btnAvancado.parentElement;
            if (containerBtn) {
                const wrap = document.createElement('span');
                wrap.id = 'dema-atalhos-collapse-forum';
                wrap.style.cssText = 'display:inline-flex; gap:6px; margin-left:8px; flex-wrap:wrap; vertical-align:middle;';

                const dispararAvancadoComTurno = (turno) => {
                    const dtPainel = typeof obterDataPainelFn === 'function' ? obterDataPainelFn() : null;
                    const dataISO = dtPainel
                        ? `${dtPainel.ano}-${String(dtPainel.mes).padStart(2, '0')}-${String(dtPainel.dia).padStart(2, '0')}`
                        : formatarDataLocalYYYYMMDD();
                    try {
                        sessionStorage.setItem(CHAVE_AUTO_TURNO_POST_SESSION, JSON.stringify({ turno, dataISO }));
                    } catch (e) {}
                    btnAvancado.click();
                };

                const bM = document.createElement('button');
                bM.type = 'button';
                bM.textContent = '⏰ Avançado + Manhã';
                bM.style.cssText = 'background:#001ae6; color:#fff; border:none; border-radius:6px; padding:5px 9px; font-size:11.5px; font-weight:bold; cursor:pointer;';
                bM.addEventListener('click', () => dispararAvancadoComTurno('manha'));

                const bT = document.createElement('button');
                bT.type = 'button';
                bT.textContent = '⏰ Avançado + Tarde';
                bT.style.cssText = 'background:#e65100; color:#fff; border:none; border-radius:6px; padding:5px 9px; font-size:11.5px; font-weight:bold; cursor:pointer;';
                bT.addEventListener('click', () => dispararAvancadoComTurno('tarde'));

                wrap.appendChild(bM);
                wrap.appendChild(bT);
                containerBtn.appendChild(wrap);
                return true;
            }
        }
        return false;
    }

    try {
        window.DEMA_FORUM_HELPER = Object.freeze({
            HORARIOS_PRAZO_FORUM,
            normalizarTextoComparacaoForum,
            identificarTipoForumAlvo,
            detectarTurnoDiscussaoForum,
            detectarTurnoTurmaForum,
            extrairLinksForunsAlvoDeDocCurso,
            parsearDataCriacaoDiscussaoMoodle,
            extrairDiscussoesDeDocForum,
            classificarDiscussoesPorData,
            bloquearDiscussaoMoodleAjax,
            desbloquearDiscussaoMoodleAjax,
            atualizarLinhaDiscussaoDomBloqueada,
            atualizarLinhaDiscussaoDomDesbloqueada,
            aplicarHorarioNoFormularioForumDOM,
            limparPrazoNoFormularioForumDOM,
            aplicarPrazoDiscussaoMoodle,
            atualizarLinhaDiscussaoDomComPrazo
        });
    } catch (e) {}

    function iniciarPainel() {
        if (!document.body) return false;
        if (document.getElementById('painel-assistente-dema')) return true;

        const tabelaParticipantes = document.querySelector('table#participants, form#participantsform, [data-region="participant-table"]');
        const secaoRestricoes = document.querySelector(
            '#id_availabilityconditionsheader, .availability-field, [name="availabilityconditionsjson"], #fitem_id_availabilityconditionsjson'
        );
        const ehPaginaLogin = /\/login(\/|$|\?)/i.test(window.location.pathname) || Boolean(document.querySelector('form#login, #loginbtn'));
        const areaConteudoMoodle = !ehPaginaLogin && Boolean(document.querySelector(
            '#region-main, #page-content, .course-content, [data-region="course-content"], .coursecat-management, a[href*="/course/view.php"], a[href*="/mod/"]'
        ));

        if (!tabelaParticipantes && !secaoRestricoes && !areaConteudoMoodle) return false;

        fecharBarraLateralEsquerdaMoodle();

        // Criação do Painel Principal
        const painel = document.createElement('div');
        painel.id = 'painel-assistente-dema';
        painel.style.cssText = `
            position: fixed; bottom: 20px; left: 20px; z-index: 99999;
            background: #ffffff; border: 2px solid #001ae6; border-radius: 12px;
            box-shadow: 0 8px 28px rgba(0,0,0,0.24); padding: 14px;
            font-family: Arial, sans-serif; display: flex; flex-direction: column; gap: 8px;
            width: 320px; max-width: calc(100vw - 24px); max-height: 90vh;
            overflow-y: auto; box-sizing: border-box;
        `;

        const header = document.createElement('div');
        header.style.cssText = 'display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e0e0e0; padding-bottom:6px; gap:6px;';

        const iconeProjeto = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        iconeProjeto.setAttribute('viewBox', '0 0 64 64');
        iconeProjeto.setAttribute('width', '22');
        iconeProjeto.setAttribute('height', '22');
        iconeProjeto.style.cssText = 'flex-shrink:0; border-radius:5px; box-shadow:0 1px 3px rgba(0,26,230,0.3);';

        const rectBg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rectBg.setAttribute('x', '0');
        rectBg.setAttribute('y', '0');
        rectBg.setAttribute('width', '64');
        rectBg.setAttribute('height', '64');
        rectBg.setAttribute('rx', '14');
        rectBg.setAttribute('fill', '#001ae6');
        iconeProjeto.appendChild(rectBg);

        const polyCap = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        polyCap.setAttribute('points', '32,12 54,22 32,32 10,22');
        polyCap.setAttribute('fill', '#ffffff');
        iconeProjeto.appendChild(polyCap);

        const lineTassel = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        lineTassel.setAttribute('x1', '48');
        lineTassel.setAttribute('y1', '25');
        lineTassel.setAttribute('x2', '51');
        lineTassel.setAttribute('y2', '37');
        lineTassel.setAttribute('stroke', '#ff9100');
        lineTassel.setAttribute('stroke-width', '3.5');
        lineTassel.setAttribute('stroke-linecap', 'round');
        iconeProjeto.appendChild(lineTassel);

        const polyBolt = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        polyBolt.setAttribute('points', '35,28 22,42 32,42 27,56 43,38 33,38');
        polyBolt.setAttribute('fill', '#ffab00');
        iconeProjeto.appendChild(polyBolt);

        header.appendChild(iconeProjeto);

        const titulo = document.createElement('strong');
        titulo.style.cssText = 'color:#001ae6; font-size:13px; flex:1;';
        titulo.textContent = `Assistente Moodle Demà v${VERSAO_EXTENSAO}`;
        header.appendChild(titulo);

        const btnDashboardTopo = document.createElement('button');
        btnDashboardTopo.type = 'button';
        btnDashboardTopo.title = 'Abrir Dashboard de Gráficos (Acessos aos Recursos/Atividades — requer login)';
        btnDashboardTopo.textContent = '📊';
        btnDashboardTopo.style.cssText = 'background:#e8eaf6; border:1px solid #9fa8da; border-radius:4px; cursor:pointer; font-size:11px; padding:2px 5px; color:#001ae6; font-weight:bold;';
        btnDashboardTopo.addEventListener('click', () => {
            abrirDashboardGraficoAnalise((tipo, tit, det) => atualizarStatus(tipo, tit, det));
        });
        header.appendChild(btnDashboardTopo);

        const btnAuditorTopo = document.createElement('button');
        btnAuditorTopo.type = 'button';
        btnAuditorTopo.title = 'Abrir Auditor de Vídeos Panda (Bloco Pé na Estrada)';
        btnAuditorTopo.textContent = '🐼';
        btnAuditorTopo.style.cssText = 'background:#eff6ff; border:1px solid #93c5fd; border-radius:4px; cursor:pointer; font-size:11px; padding:2px 5px; color:#1e3a8a; font-weight:bold;';
        btnAuditorTopo.addEventListener('click', () => {
            abrirModalAuditorPanda();
            atualizarStatus('pronto', '🐼 Auditor Panda Aberto', 'Selecione os Módulos/Encontros no painel central para iniciar a varredura.');
        });
        header.appendChild(btnAuditorTopo);

        const btnSincronizarBase = document.createElement('button');
        btnSincronizarBase.type = 'button';
        btnSincronizarBase.title = 'Sincronizar base de turmas da nuvem agora';
        btnSincronizarBase.textContent = '🔄';
        btnSincronizarBase.style.cssText = 'background:#e8eaf6; border:1px solid #c5cae9; border-radius:4px; cursor:pointer; font-size:11px; padding:2px 5px; color:#1a237e; font-weight:bold;';
        header.appendChild(btnSincronizarBase);

        const btnFecharLateral = document.createElement('button');
        btnFecharLateral.type = 'button';
        btnFecharLateral.title = 'Fechar barra lateral esquerda do Moodle';
        btnFecharLateral.textContent = '◀️';
        btnFecharLateral.style.cssText = 'background:#e8eaf6; border:1px solid #c5cae9; border-radius:4px; cursor:pointer; font-size:11px; padding:2px 5px; color:#1a237e; font-weight:bold;';
        header.appendChild(btnFecharLateral);

        const btnMin = document.createElement('button');
        btnMin.type = 'button';
        btnMin.title = 'Minimizar / Expandir painel';
        btnMin.textContent = '—';
        btnMin.style.cssText = 'background:none; border:none; cursor:pointer; font-weight:bold; color:#666; font-size:14px; padding:0 4px;';
        header.appendChild(btnMin);
        painel.appendChild(header);

        const corpo = document.createElement('div');
        corpo.style.cssText = 'display:flex; flex-direction:column; gap:7px;';
        painel.appendChild(corpo);

        let controleArraste = null;

        function aplicarEstadoMinimizacao(minimizado) {
            const estaMinimizado = Boolean(minimizado);
            corpo.style.display = estaMinimizado ? 'none' : 'flex';
            btnMin.textContent = estaMinimizado ? '➕' : '—';
            btnMin.title = estaMinimizado ? 'Expandir painel' : 'Minimizar painel';
            btnMin.setAttribute('aria-expanded', estaMinimizado ? 'false' : 'true');
            header.style.borderBottom = estaMinimizado ? 'none' : '1px solid #e0e0e0';
            header.style.paddingBottom = estaMinimizado ? '0' : '6px';
            if (controleArraste) controleArraste.ajustarLimites();
        }

        // Restaura imediatamente o último estado (minimizado ou expandido) escolhido pelo usuário
        aplicarEstadoMinimizacao(obterEstadoPainelMinimizado());

        let aoExpandirPainel = null;

        btnMin.addEventListener('click', () => {
            const novoMinimizado = corpo.style.display !== 'none';
            aplicarEstadoMinimizacao(novoMinimizado);
            salvarEstadoPainelMinimizado(novoMinimizado);
            marcarPrefsAlteradas();
            if (!novoMinimizado && typeof aoExpandirPainel === 'function') {
                aoExpandirPainel();
            }
        });

        window.addEventListener('storage', (ev) => {
            if (ev && ev.key === CHAVE_PAINEL_MINIMIZADO) {
                aplicarEstadoMinimizacao(ev.newValue === '1');
            }
        });

        // VISOR DE STATUS INTELIGENTE
        const visorContainer = document.createElement('div');
        visorContainer.style.cssText = `
            background: #f8f9fa; border: 1px solid #cfd8dc; border-left: 4px solid #001ae6;
            border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px;
            margin-top: 2px; transition: all 0.25s ease;
        `;

        const visorTopo = document.createElement('div');
        visorTopo.style.cssText = 'display:flex; justify-content:space-between; align-items:center;';

        const visorTitulo = document.createElement('span');
        visorTitulo.style.cssText = 'font-size:11px; font-weight:bold; color:#1a237e;';

        const visorHora = document.createElement('span');
        visorHora.style.cssText = 'font-size:9.5px; color:#78909c; font-weight:bold;';

        visorTopo.appendChild(visorTitulo);
        visorTopo.appendChild(visorHora);

        const visorDetalhe = document.createElement('div');
        visorDetalhe.style.cssText = 'font-size:11px; color:#37474f; line-height:1.3;';

        const barraFundo = document.createElement('div');
        barraFundo.style.cssText = 'width:100%; height:4px; background:#e0e0e0; border-radius:2px; overflow:hidden; display:none; margin-top:2px;';
        const barraProgresso = document.createElement('div');
        barraProgresso.style.cssText = 'width:0%; height:100%; background:#001ae6; transition: width 0.2s ease;';
        barraFundo.appendChild(barraProgresso);

        visorContainer.appendChild(visorTopo);
        visorContainer.appendChild(visorDetalhe);
        visorContainer.appendChild(barraFundo);

        function atualizarStatus(tipo, tituloTxt, detalheTxt, progresso = null) {
            const agora = new Date();
            visorHora.textContent = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            visorTitulo.textContent = tituloTxt;
            visorDetalhe.textContent = detalheTxt;

            if (progresso !== null) {
                barraFundo.style.display = 'block';
                barraProgresso.style.width = `${Math.min(100, Math.max(0, progresso))}%`;
            } else {
                barraFundo.style.display = 'none';
            }

            if (tipo === 'sucesso') {
                visorContainer.style.background = '#e8f5e9';
                visorContainer.style.borderColor = '#a5d6a7';
                visorContainer.style.borderLeftColor = '#2e7d32';
                visorTitulo.style.color = '#1b5e20';
                visorDetalhe.style.color = '#2e7d32';
                barraProgresso.style.background = '#2e7d32';
            } else if (tipo === 'erro') {
                visorContainer.style.background = '#ffebee';
                visorContainer.style.borderColor = '#ef9a9a';
                visorContainer.style.borderLeftColor = '#c62828';
                visorTitulo.style.color = '#b71c1c';
                visorDetalhe.style.color = '#c62828';
                barraProgresso.style.background = '#c62828';
            } else if (tipo === 'executando') {
                visorContainer.style.background = '#e3f2fd';
                visorContainer.style.borderColor = '#90caf9';
                visorContainer.style.borderLeftColor = '#1565c0';
                visorTitulo.style.color = '#0d47a1';
                visorDetalhe.style.color = '#1565c0';
                barraProgresso.style.background = '#1565c0';
            } else {
                visorContainer.style.background = '#f8f9fa';
                visorContainer.style.borderColor = '#cfd8dc';
                visorContainer.style.borderLeftColor = '#001ae6';
                visorTitulo.style.color = '#1a237e';
                visorDetalhe.style.color = '#37474f';
                barraProgresso.style.background = '#001ae6';
            }
        }

        btnFecharLateral.addEventListener('click', () => {
            const fechou = fecharBarraLateralEsquerdaMoodle(true);
            if (fechou) {
                atualizarStatus('sucesso', '◀️ Barra Lateral Recolhida', 'A barra lateral esquerda do Moodle foi fechada.');
            } else {
                atualizarStatus('pronto', '◀️ Barra Lateral Já Fechada', 'A barra lateral esquerda já está recolhida.');
            }
        });

        // Dropdown de Instrutores / Tutores
        const labelModo = document.createElement('label');
        labelModo.textContent = 'Instrutor / Tutor:';
        labelModo.style.cssText = 'font-size:11px; color:#555; font-weight:bold; margin-bottom:-3px;';
        corpo.appendChild(labelModo);

        const selectInstrutor = document.createElement('select');
        selectInstrutor.style.cssText = 'padding:6px; border-radius:6px; border:1px solid #ccc; font-size:12px; width:100%; font-weight:500;';

        const atualizarOpcoesSelect = (valorForcado = null) => {
            const salvoStorage = getInstrutorAtivo();
            const valorAtual = valorForcado !== null
                ? valorForcado
                : (selectInstrutor.options.length > 0 ? selectInstrutor.value : salvoStorage);
            selectInstrutor.replaceChildren();

            const optTodas = document.createElement('option');
            optTodas.value = 'TODAS';
            optTodas.textContent = '🌐 Todas da Sala (.xM. / .xV.)';
            selectInstrutor.appendChild(optTodas);

            // Tutores Padrão
            const grpPadrao = document.createElement('optgroup');
            grpPadrao.label = '— TUTORES DA PLANILHA BOJADOR —';
            Object.keys(INSTRUTORES_PADRAO).forEach(nome => {
                if (!instrutorValido(nome)) return;
                const qtd = obterTurmasDoInstrutor(nome).length;
                const op = document.createElement('option');
                op.value = nome;
                op.textContent = `👤 ${nome} (${qtd} turmas)`;
                grpPadrao.appendChild(op);
            });
            selectInstrutor.appendChild(grpPadrao);

            // Tutores Personalizados criados pelo usuário (sem duplicar padrão)
            const personalizados = obterTutoresPersonalizados().filter(nome => !temChavePropria(INSTRUTORES_PADRAO, nome));
            if (personalizados.length > 0) {
                const grpPers = document.createElement('optgroup');
                grpPers.label = '— TUTORES PERSONALIZADOS —';
                personalizados.forEach(nome => {
                    if (!instrutorValido(nome)) return;
                    const qtd = obterTurmasDoInstrutor(nome).length;
                    const op = document.createElement('option');
                    op.value = nome;
                    op.textContent = `⭐ ${nome} (${qtd} turmas)`;
                    grpPers.appendChild(op);
                });
                selectInstrutor.appendChild(grpPers);
            }

            selectInstrutor.value = instrutorValido(valorAtual) ? valorAtual : 'TODAS';
        };

        atualizarOpcoesSelect();
        selectInstrutor.addEventListener('change', () => {
            const val = selectInstrutor.value;
            salvarStorageSeguro('dema_instrutor_ativo', val);
            marcarPrefsAlteradas();
            inputBuscaTurmaEditor.value = '';

            if (boxEditorTurmas.style.display !== 'none') {
                if (val === 'TODAS') {
                    boxEditorTurmas.style.display = 'none';
                } else {
                    atualizarCamposEditor(val);
                }
            }
            if (boxGraficoAnalise.style.display !== 'none') {
                renderizarGraficoAnalise();
            }
            if (val === 'TODAS') {
                atualizarStatus('pronto', '🌐 Filtro Atualizado', 'Modo automático: Todas as turmas M/V da sala.');
            } else {
                const qtd = obterTurmasDoInstrutor(val).length;
                const rotulo = ehTutorPersonalizado(val) ? `⭐ Tutor Personalizado: ${val}` : `👤 Instrutor: ${val}`;
                atualizarStatus('pronto', rotulo, `${qtd} turmas ativas para filtragem.`);
            }
        });
        corpo.appendChild(selectInstrutor);

        const infoBaseNuvem = { versao: VERSAO_BANCO_TURMAS, atualizadoEm: '', origem: 'local' };
        const rodapeBaseInfo = document.createElement('div');
        rodapeBaseInfo.style.cssText = 'font-size:9.5px; color:#64748b; text-align:right; margin-top:-2px;';

        function atualizarRodapeBase() {
            const tutoresCount = Object.keys(INSTRUTORES_PADRAO).length;
            const totalAloc = Object.values(INSTRUTORES_PADRAO).reduce((acc, arr) => acc + arr.length, 0);
            if (infoBaseNuvem.origem === 'nuvem') {
                const dtTxt = infoBaseNuvem.atualizadoEm ? ` • ${infoBaseNuvem.atualizadoEm}` : '';
                rodapeBaseInfo.textContent = `☁️ Base Nuvem v${infoBaseNuvem.versao}${dtTxt} (${tutoresCount} tutores • ${totalAloc} turmas)`;
            } else {
                rodapeBaseInfo.textContent = `📦 Base Local v${VERSAO_BANCO_TURMAS} (${tutoresCount} tutores • ${totalAloc} turmas)`;
            }
        }
        atualizarRodapeBase();

        function aplicarDadosNuvem(dadosNuvem) {
            if (!dadosNuvem || typeof dadosNuvem !== 'object' || Array.isArray(dadosNuvem)) return false;
            const versaoNuvem = typeof dadosNuvem.versao === 'string' ? dadosNuvem.versao.trim() : null;
            if (!versaoNuvem || !REGEX_VERSAO_SEGURA.test(versaoNuvem)) return false;

            const cmp = compararVersoes(versaoNuvem, VERSAO_BANCO_TURMAS);
            if (cmp === null || cmp < 0) return false;

            const mapaValidado = sanitizarMapaInstrutores(dadosNuvem.instrutores);
            if (!mapaValidado) return false;

            INSTRUTORES_PADRAO = criarMapaNulo(mapaValidado);

            // Reaplica adições e remoções manuais do usuário sobre a nova base da nuvem
            Object.keys(INSTRUTORES_PADRAO).forEach(nome => {
                const deltas = lerDeltasSalvos(nome);
                if (deltas) {
                    const efetivas = recalcularComBaseEDeltas(INSTRUTORES_PADRAO[nome], deltas);
                    salvarStorageSeguro('dema_lista_' + nome, JSON.stringify(efetivas));
                }
            });

            const modulosVal = sanitizarResumoModulos(dadosNuvem.resumo_modulos);
            if (modulosVal) RESUMO_MODULOS_PLANILHA = modulosVal;

            const diaEfVal = sanitizarDiaEfetivo(dadosNuvem.dia_efetivo);
            if (diaEfVal) DIA_EFETIVO_POR_TURMA = diaEfVal;

            const substVal = sanitizarSubstituicoes(dadosNuvem.substituicoes);
            if (substVal) SUBSTITUICOES_JANELA = substVal;

            infoBaseNuvem.versao = versaoNuvem;
            infoBaseNuvem.atualizadoEm = typeof dadosNuvem.atualizado_em === 'string' ? dadosNuvem.atualizado_em.trim().slice(0, 40) : '';
            infoBaseNuvem.origem = 'nuvem';

            atualizarOpcoesSelect();
            atualizarRodapeBase();
            if (boxGraficoAnalise.style.display !== 'none') {
                renderizarGraficoAnalise();
            }
            if (boxEditorTurmas.style.display !== 'none' && selectInstrutor.value !== 'TODAS' && instrutorValido(selectInstrutor.value)) {
                atualizarCamposEditor(selectInstrutor.value);
            }
            return true;
        }

        async function buscarNuvemFetchDireto() {
            let timer = null;
            try {
                const ctrl = new AbortController();
                timer = setTimeout(() => ctrl.abort(), 3500);
                const res = await fetch(`${URL_SINCRONIZACAO_TURMAS}?t=${Date.now()}`, {
                    cache: "no-store",
                    redirect: "error",
                    signal: ctrl.signal,
                    credentials: "omit",
                    referrerPolicy: "no-referrer"
                });
                if (!res.ok) return false;
                if (res.url && !res.url.startsWith(URL_SINCRONIZACAO_TURMAS)) return false;

                const lenHeader = parseInt(res.headers.get('content-length') || '0', 10);
                if (lenHeader > LIMITE_BYTES_SYNC) return false;

                const texto = await res.text();
                if (!texto || texto.length > LIMITE_BYTES_SYNC) return false;

                const dadosNuvem = JSON.parse(texto);
                return aplicarDadosNuvem(dadosNuvem);
            } catch (e) {
                return false;
            } finally {
                if (timer) clearTimeout(timer);
            }
        }

        let recebeuViaBridge = false;
        let aguardandoSyncManualTimer = null;

        function obterTargetOriginSeguro() {
            return (window.location.origin && window.location.origin !== 'null' && window.location.protocol !== 'file:')
                ? window.location.origin
                : '*';
        }

        function origemMensagemSegura(ev) {
            if (ev.source !== window) return false;
            return ev.origin === window.location.origin || (window.location.protocol === 'file:' && ev.origin === 'null');
        }

        function enviarPreferenciasManuaisParaBridge() {
            try {
                window.postMessage({
                    canal: 'DEMA_SALVAR_PREFS_MANUAIS',
                    prefs: exportarPreferenciasManuais()
                }, obterTargetOriginSeguro());
            } catch (e) {}
        }
        aoAlterarPreferenciasManuais = enviarPreferenciasManuaisParaBridge;

        window.addEventListener('message', (ev) => {
            if (!origemMensagemSegura(ev)) return;
            const data = ev.data;
            if (!data || typeof data !== 'object') return;

            if (data.canal === 'DEMA_CARREGAR_PREFS_MANUAIS') {
                recebeuViaBridge = true;
                const aplicou = data.prefs ? aplicarPreferenciasManuaisRecebidas(data.prefs) : false;
                if (aplicou) {
                    aplicarEstadoMinimizacao(obterEstadoPainelMinimizado());
                    atualizarOpcoesSelect(getInstrutorAtivo());
                    if (boxGraficoAnalise.style.display !== 'none') {
                        renderizarGraficoAnalise();
                    }
                    if (boxEditorTurmas.style.display !== 'none' && selectInstrutor.value !== 'TODAS' && instrutorValido(selectInstrutor.value)) {
                        atualizarCamposEditor(selectInstrutor.value);
                    }
                } else {
                    const pers = obterTutoresPersonalizados();
                    const mods = obterTutoresModificados();
                    if (pers.length > 0 || mods.length > 0 || obterEstadoPainelMinimizado()) {
                        enviarPreferenciasManuaisParaBridge();
                    }
                }
                return;
            }

            if (data.canal === 'DEMA_SYNC_TURMAS' && data.pacote) {
                recebeuViaBridge = true;
                aplicarDadosNuvem(data.pacote);
                return;
            }

            if (data.canal === 'DEMA_SYNC_RESPOSTA') {
                if (aguardandoSyncManualTimer) {
                    clearTimeout(aguardandoSyncManualTimer);
                    aguardandoSyncManualTimer = null;
                }
                if (data.pacote) {
                    recebeuViaBridge = true;
                    aplicarDadosNuvem(data.pacote);
                }
                if (data.ok) {
                    const msg = data.mensagem || `Base sincronizada (v${infoBaseNuvem.versao}).`;
                    atualizarStatus('sucesso', '☁️ Base Atualizada!', msg, 100);
                } else {
                    atualizarStatus('pronto', 'ℹ️ Base Local Mantida', data.erro || 'Nenhuma atualização nova disponível.');
                }
                return;
            }

            if (data.canal === 'DEMA_CENTRAL_FALTAS_RESPOSTA') {
                if (aguardandoCentralFaltasTimer) {
                    clearTimeout(aguardandoCentralFaltasTimer);
                    aguardandoCentralFaltasTimer = null;
                }
                if (data.ok) {
                    atualizarStatus('sucesso', '📋 Central de Faltas Aberta', 'Contexto do encontro enviado para a extensão.', 100);
                } else {
                    atualizarStatus('erro', '❌ Erro ao Abrir Central', data.erro || 'Não foi possível abrir a Central de Faltas.');
                }
            }
        });

        btnSincronizarBase.addEventListener('click', () => {
            atualizarStatus('executando', '🔄 Sincronizando Base...', 'Verificando atualização mais recente na nuvem...');
            try {
                window.postMessage({ canal: 'DEMA_SOLICITAR_SYNC' }, obterTargetOriginSeguro());
            } catch (e) {}

            if (aguardandoSyncManualTimer) clearTimeout(aguardandoSyncManualTimer);
            aguardandoSyncManualTimer = setTimeout(async () => {
                aguardandoSyncManualTimer = null;
                const ok = await buscarNuvemFetchDireto();
                if (ok) {
                    atualizarStatus('sucesso', '☁️ Base Atualizada!', `Sincronizada via GitHub (v${infoBaseNuvem.versao}).`, 100);
                } else {
                    atualizarStatus('pronto', 'ℹ️ Base Mantida', `Usando v${infoBaseNuvem.versao} (sem novidade válida na nuvem).`);
                }
            }, recebeuViaBridge ? 11000 : 500);
        });

        // Solicita estado do bridge (background/chrome.storage) e usa fetch direto como fallback
        try {
            window.postMessage({ canal: 'DEMA_SOLICITAR_ESTADO_BRIDGE' }, obterTargetOriginSeguro());
        } catch (e) {}
        setTimeout(() => {
            if (!recebeuViaBridge) {
                buscarNuvemFetchDireto();
            }
        }, 900);

        // =====================================================================
        // BOX 1: CADASTRO DE NOVO TUTOR E ATRIBUIÇÃO DE TURMAS
        // =====================================================================
        const boxNovoTutor = document.createElement('div');
        boxNovoTutor.style.cssText = 'display:none; flex-direction:column; gap:6px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:9px;';

        const tituloNovoTutor = document.createElement('span');
        tituloNovoTutor.style.cssText = 'font-size:11.5px; font-weight:bold; color:#1e40af;';
        tituloNovoTutor.innerText = '👤+ Cadastrar Novo Tutor:';
        boxNovoTutor.appendChild(tituloNovoTutor);

        const inputNomeNovoTutor = document.createElement('input');
        inputNomeNovoTutor.type = 'text';
        inputNomeNovoTutor.placeholder = 'Nome do novo tutor (ex: Carlos Silva)...';
        inputNomeNovoTutor.style.cssText = 'width:100%; box-sizing:border-box; font-size:11px; padding:6px; border:1px solid #93c5fd; border-radius:4px;';
        boxNovoTutor.appendChild(inputNomeNovoTutor);

        const lblTurmasNovoTutor = document.createElement('span');
        lblTurmasNovoTutor.style.cssText = 'font-size:10.5px; color:#1e3a8a; font-weight:bold; margin-top:2px;';
        lblTurmasNovoTutor.innerText = 'Turmas atribuídas (1 por linha ou separadas por espaço):';
        boxNovoTutor.appendChild(lblTurmasNovoTutor);

        const textareaTurmasNovoTutor = document.createElement('textarea');
        textareaTurmasNovoTutor.rows = 4;
        textareaTurmasNovoTutor.placeholder = 'Cole aqui os códigos das turmas (ex: 3872.APC02.2M.100)...';
        textareaTurmasNovoTutor.style.cssText = 'width:100%; box-sizing:border-box; font-size:11px; font-family:monospace; padding:5px; border:1px solid #93c5fd; border-radius:4px; resize:vertical;';
        boxNovoTutor.appendChild(textareaTurmasNovoTutor);

        const linhaBotoesNovoTutor = document.createElement('div');
        linhaBotoesNovoTutor.style.cssText = 'display:flex; gap:5px;';

        const btnSalvarNovoTutor = document.createElement('button');
        btnSalvarNovoTutor.type = 'button';
        btnSalvarNovoTutor.innerText = '💾 Salvar Novo Tutor';
        btnSalvarNovoTutor.style.cssText = 'flex:1; background:#16a34a; color:#fff; border:none; padding:6px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';

        const btnCancelarNovoTutor = document.createElement('button');
        btnCancelarNovoTutor.type = 'button';
        btnCancelarNovoTutor.innerText = '✖ Cancelar';
        btnCancelarNovoTutor.style.cssText = 'background:#cbd5e1; color:#334155; border:none; padding:6px 9px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';

        btnSalvarNovoTutor.addEventListener('click', () => {
            const nome = inputNomeNovoTutor.value;
            const res = cadastrarNovoTutor(nome, textareaTurmasNovoTutor.value);
            if (!res.sucesso) {
                atualizarStatus('erro', '⚠️ Falha ao Cadastrar', res.erro);
                inputNomeNovoTutor.focus();
                return;
            }
            salvarStorageSeguro('dema_instrutor_ativo', res.nome);
            atualizarOpcoesSelect(res.nome);
            inputNomeNovoTutor.value = '';
            textareaTurmasNovoTutor.value = '';
            boxNovoTutor.style.display = 'none';
            if (boxGraficoAnalise.style.display !== 'none') {
                renderizarGraficoAnalise();
            }
            atualizarStatus('sucesso', `✅ Tutor ${res.nome} Cadastrado!`, `${res.qtdTurmas} turmas foram atribuídas e lembradas com sucesso!`, 100);
        });

        btnCancelarNovoTutor.addEventListener('click', () => {
            boxNovoTutor.style.display = 'none';
        });

        linhaBotoesNovoTutor.appendChild(btnSalvarNovoTutor);
        linhaBotoesNovoTutor.appendChild(btnCancelarNovoTutor);
        boxNovoTutor.appendChild(linhaBotoesNovoTutor);

        // =====================================================================
        // BOX 2: EDITOR INLINE DE TURMAS (ADIÇÃO/REMOÇÃO MANUAL + MODO LOTE)
        // =====================================================================
        const boxEditorTurmas = document.createElement('div');
        boxEditorTurmas.style.cssText = 'display:none; flex-direction:column; gap:6px; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px; padding:8px;';

        const topoEditorTurmas = document.createElement('div');
        topoEditorTurmas.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:4px;';

        const tituloEditorTurmas = document.createElement('span');
        tituloEditorTurmas.style.cssText = 'font-size:11px; font-weight:bold; color:#1e293b;';
        topoEditorTurmas.appendChild(tituloEditorTurmas);

        const badgeTipoTutor = document.createElement('span');
        badgeTipoTutor.style.cssText = 'font-size:9.5px; padding:1px 5px; border-radius:4px; font-weight:bold;';
        topoEditorTurmas.appendChild(badgeTipoTutor);
        boxEditorTurmas.appendChild(topoEditorTurmas);

        // Linha de adição rápida manual
        const datalistSala = document.createElement('datalist');
        datalistSala.id = 'dema-datalist-turmas-sala';
        boxEditorTurmas.appendChild(datalistSala);

        const linhaAddManual = document.createElement('div');
        linhaAddManual.style.cssText = 'display:flex; gap:4px; align-items:center;';

        const inputAdicionarTurma = document.createElement('input');
        inputAdicionarTurma.type = 'text';
        inputAdicionarTurma.setAttribute('list', 'dema-datalist-turmas-sala');
        inputAdicionarTurma.placeholder = 'Adicionar turma (ex: 3872.APC02.2M.100)...';
        inputAdicionarTurma.style.cssText = 'flex:1; min-width:0; box-sizing:border-box; font-size:10.5px; font-family:monospace; padding:5px; border:1px solid #93c5fd; border-radius:4px; background:#fff;';

        const btnAdicionarTurma = document.createElement('button');
        btnAdicionarTurma.type = 'button';
        btnAdicionarTurma.textContent = '➕';
        btnAdicionarTurma.title = 'Adicionar turma manualmente (salva para os próximos dias)';
        btnAdicionarTurma.style.cssText = 'background:#16a34a; color:#fff; border:none; padding:5px 9px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';

        linhaAddManual.appendChild(inputAdicionarTurma);
        linhaAddManual.appendChild(btnAdicionarTurma);
        boxEditorTurmas.appendChild(linhaAddManual);

        // Busca rápida dentro das turmas do tutor
        const inputBuscaTurmaEditor = document.createElement('input');
        inputBuscaTurmaEditor.type = 'text';
        inputBuscaTurmaEditor.placeholder = '🔎 Filtrar códigos desta lista...';
        inputBuscaTurmaEditor.style.cssText = 'width:100%; box-sizing:border-box; font-size:10.5px; padding:4px 6px; border:1px solid #cbd5e1; border-radius:4px; background:#fff;';
        boxEditorTurmas.appendChild(inputBuscaTurmaEditor);

        // Lista visual individual (com botão de remover em cada turma)
        const listaVisualTurmas = document.createElement('div');
        listaVisualTurmas.style.cssText = 'max-height:150px; overflow-y:auto; display:flex; flex-direction:column; gap:3px; background:#fff; border:1px solid #cbd5e1; border-radius:4px; padding:4px;';
        boxEditorTurmas.appendChild(listaVisualTurmas);

        // Seção de turmas removidas manualmente (para desfazer remoção se desejar)
        const boxRemovidasInfo = document.createElement('div');
        boxRemovidasInfo.style.cssText = 'display:none; flex-direction:column; gap:3px;';
        const btnToggleRemovidas = document.createElement('button');
        btnToggleRemovidas.type = 'button';
        btnToggleRemovidas.style.cssText = 'background:none; border:none; padding:2px 0; text-align:left; font-size:10px; color:#b91c1c; cursor:pointer; font-weight:bold;';
        const listaRemovidas = document.createElement('div');
        listaRemovidas.style.cssText = 'display:none; max-height:90px; overflow-y:auto; flex-direction:column; gap:2px; background:#fef2f2; border:1px solid #fecaca; border-radius:4px; padding:4px;';
        btnToggleRemovidas.addEventListener('click', () => {
            listaRemovidas.style.display = listaRemovidas.style.display === 'none' ? 'flex' : 'none';
        });
        boxRemovidasInfo.appendChild(btnToggleRemovidas);
        boxRemovidasInfo.appendChild(listaRemovidas);
        boxEditorTurmas.appendChild(boxRemovidasInfo);

        // Modo edição em lote (textarea)
        const boxEdicaoLote = document.createElement('div');
        boxEdicaoLote.style.cssText = 'display:none; flex-direction:column; gap:4px;';

        const textareaTurmas = document.createElement('textarea');
        textareaTurmas.rows = 5;
        textareaTurmas.placeholder = 'Insira um código de turma por linha...';
        textareaTurmas.style.cssText = 'width:100%; box-sizing:border-box; font-size:11px; font-family:monospace; padding:5px; border:1px solid #94a3b8; border-radius:4px; resize:vertical;';
        boxEdicaoLote.appendChild(textareaTurmas);

        const btnSalvarTurmas = document.createElement('button');
        btnSalvarTurmas.type = 'button';
        btnSalvarTurmas.textContent = '💾 Salvar';
        btnSalvarTurmas.style.cssText = 'width:100%; background:#2e7d32; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;';
        boxEdicaoLote.appendChild(btnSalvarTurmas);
        boxEditorTurmas.appendChild(boxEdicaoLote);

        const linhaBotoesEditor = document.createElement('div');
        linhaBotoesEditor.style.cssText = 'display:flex; gap:4px;';

        const btnAlternarLote = document.createElement('button');
        btnAlternarLote.type = 'button';
        btnAlternarLote.textContent = '📝 Lote';
        btnAlternarLote.title = 'Alternar para edição em texto em lote';
        btnAlternarLote.style.cssText = 'background:#475569; color:#fff; border:none; padding:5px 7px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:10.5px;';

        const btnRestaurarOuExcluir = document.createElement('button');
        btnRestaurarOuExcluir.type = 'button';
        btnRestaurarOuExcluir.textContent = '🔄 Padrão';
        btnRestaurarOuExcluir.style.cssText = 'flex:1; background:#0277bd; color:#fff; border:none; padding:5px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:10.5px;';

        const btnFecharEditor = document.createElement('button');
        btnFecharEditor.type = 'button';
        btnFecharEditor.textContent = '✖ Fechar';
        btnFecharEditor.style.cssText = 'background:#cfd8dc; color:#37474f; border:none; padding:5px 8px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:10.5px;';

        btnAlternarLote.addEventListener('click', () => {
            const mostrandoLote = boxEdicaoLote.style.display !== 'none';
            boxEdicaoLote.style.display = mostrandoLote ? 'none' : 'flex';
            btnAlternarLote.textContent = mostrandoLote ? '📝 Lote' : '📋 Lista';
            if (!mostrandoLote) textareaTurmas.focus();
        });

        function atualizarDatalistSala(setTurmasAtuais) {
            datalistSala.replaceChildren();
            const codsSala = new Set();
            document.querySelectorAll('table#participants tbody tr').forEach(tr => {
                extrairCodigosDeTexto(obterTextoLinhaParticipante(tr)).forEach(c => codsSala.add(c));
            });
            document.querySelectorAll('.availability_group select option').forEach(op => {
                if (op.value && op.value !== 'choose' && op.text) {
                    extrairCodigosDeTexto(op.text).forEach(c => codsSala.add(c));
                }
            });
            const jaVistosNorm = new Set();
            codsSala.forEach(cod => {
                const norm = normalizarCodigoTurma(cod);
                if (norm && !setTurmasAtuais.has(norm) && !jaVistosNorm.has(norm)) {
                    jaVistosNorm.add(norm);
                    const opt = document.createElement('option');
                    opt.value = cod;
                    datalistSala.appendChild(opt);
                }
            });
        }

        function atualizarCamposEditor(alvo) {
            if (!alvo || alvo === 'TODAS' || !instrutorValido(alvo)) return;
            const turmasAtuais = obterTurmasDoInstrutor(alvo);
            const ehPers = ehTutorPersonalizado(alvo);
            const deltas = !ehPers ? lerDeltasSalvos(alvo) : null;
            const setAdicionadas = new Set((deltas && deltas.adicionadas ? deltas.adicionadas : []).map(normalizarCodigoTurma));
            const setTurmasNorm = new Set(turmasAtuais.map(normalizarCodigoTurma));

            tituloEditorTurmas.textContent = `Turmas de ${alvo} (${turmasAtuais.length}):`;
            textareaTurmas.value = turmasAtuais.join('\n');
            atualizarDatalistSala(setTurmasNorm);

            if (ehPers) {
                badgeTipoTutor.textContent = 'Personalizado';
                badgeTipoTutor.style.background = '#fef3c7';
                badgeTipoTutor.style.color = '#b45309';
                badgeTipoTutor.style.border = '1px solid #fde68a';

                btnRestaurarOuExcluir.textContent = '🗑️ Excluir';
                btnRestaurarOuExcluir.style.background = '#c62828';
                btnRestaurarOuExcluir.title = 'Excluir este tutor personalizado';
            } else {
                badgeTipoTutor.textContent = deltas && (deltas.adicionadas.length > 0 || deltas.removidas.length > 0)
                    ? 'Editado (Salvo)'
                    : 'Planilha Bojador';
                badgeTipoTutor.style.background = '#e0f2fe';
                badgeTipoTutor.style.color = '#0369a1';
                badgeTipoTutor.style.border = '1px solid #bae6fd';

                btnRestaurarOuExcluir.textContent = '🔄 Padrão';
                btnRestaurarOuExcluir.style.background = '#0277bd';
                btnRestaurarOuExcluir.title = 'Restaurar turmas originais da planilha';
            }

            if (turmasAtuais.length > 6) {
                inputBuscaTurmaEditor.style.display = 'block';
            } else {
                inputBuscaTurmaEditor.style.display = 'none';
                inputBuscaTurmaEditor.value = '';
            }
            const filtro = (turmasAtuais.length > 6 ? inputBuscaTurmaEditor.value : '').trim().toUpperCase();

            listaVisualTurmas.replaceChildren();
            const filtradas = filtro
                ? turmasAtuais.filter(c => c.toUpperCase().includes(filtro))
                : turmasAtuais;

            if (filtradas.length === 0) {
                const vazio = document.createElement('div');
                vazio.style.cssText = 'font-size:10.5px; color:#64748b; text-align:center; padding:8px;';
                vazio.textContent = turmasAtuais.length === 0
                    ? 'Nenhuma turma ativa para este tutor.'
                    : 'Nenhuma turma encontrada para este filtro.';
                listaVisualTurmas.appendChild(vazio);
            } else {
                filtradas.forEach(cod => {
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:4px; padding:2px 4px; border-bottom:1px solid #f1f5f9; font-size:10.5px;';

                    const esq = document.createElement('div');
                    esq.style.cssText = 'display:flex; align-items:center; gap:4px; min-width:0; flex:1;';

                    const icTurno = document.createElement('span');
                    icTurno.textContent = REGEX_MANHA.test(cod) ? '☀️' : (REGEX_TARDE.test(cod) ? '🌇' : '📘');
                    esq.appendChild(icTurno);

                    const spCod = document.createElement('span');
                    spCod.style.cssText = 'font-family:monospace; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
                    spCod.textContent = cod;
                    esq.appendChild(spCod);

                    if (setAdicionadas.has(normalizarCodigoTurma(cod))) {
                        const tagManual = document.createElement('span');
                        tagManual.textContent = 'Manual';
                        tagManual.style.cssText = 'font-size:8.5px; background:#dcfce7; color:#166534; padding:0 4px; border-radius:3px; font-weight:bold;';
                        esq.appendChild(tagManual);
                    }

                    const btnRemItem = document.createElement('button');
                    btnRemItem.type = 'button';
                    btnRemItem.textContent = '✖';
                    btnRemItem.title = `Remover turma ${cod} manualmente`;
                    btnRemItem.setAttribute('data-remove-turma', cod);
                    btnRemItem.style.cssText = 'background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:3px; cursor:pointer; font-size:10px; font-weight:bold; padding:1px 5px; flex-shrink:0;';
                    btnRemItem.addEventListener('click', () => {
                        const res = removerTurmaDoInstrutor(alvo, cod);
                        if (res.sucesso) {
                            atualizarOpcoesSelect(alvo);
                            atualizarCamposEditor(alvo);
                            if (boxGraficoAnalise.style.display !== 'none') renderizarGraficoAnalise();
                            atualizarStatus('sucesso', '🗑️ Turma Removida!', `${cod} removida de ${alvo} (${res.total} restantes, salvo para os demais dias).`);
                        }
                    });

                    row.appendChild(esq);
                    row.appendChild(btnRemItem);
                    listaVisualTurmas.appendChild(row);
                });
            }

            // Exibe turmas padrão removidas manualmente com opção de restaurar
            const remLista = deltas && Array.isArray(deltas.removidas) ? deltas.removidas : [];
            if (!ehPers && remLista.length > 0) {
                boxRemovidasInfo.style.display = 'flex';
                btnToggleRemovidas.textContent = `🗑️ ${remLista.length} turma(s) removida(s) manualmente (clique para ver/restaurar)`;
                listaRemovidas.replaceChildren();
                remLista.forEach(codRem => {
                    const rItem = document.createElement('div');
                    rItem.style.cssText = 'display:flex; justify-content:space-between; align-items:center; font-size:10px; font-family:monospace; color:#991b1b;';
                    const tx = document.createElement('span');
                    tx.textContent = codRem;
                    const btnDesf = document.createElement('button');
                    btnDesf.type = 'button';
                    btnDesf.textContent = '↩️';
                    btnDesf.title = `Restaurar ${codRem}`;
                    btnDesf.style.cssText = 'background:#fff; color:#15803d; border:1px solid #bbf7d0; border-radius:3px; cursor:pointer; font-size:10px; padding:0 5px;';
                    btnDesf.addEventListener('click', () => {
                        const res = adicionarTurmasAoInstrutor(alvo, [codRem]);
                        if (res.sucesso) {
                            atualizarOpcoesSelect(alvo);
                            atualizarCamposEditor(alvo);
                            if (boxGraficoAnalise.style.display !== 'none') renderizarGraficoAnalise();
                            atualizarStatus('sucesso', '↩️ Turma Restaurada!', `${codRem} reativada em ${alvo}.`);
                        }
                    });
                    rItem.appendChild(tx);
                    rItem.appendChild(btnDesf);
                    listaRemovidas.appendChild(rItem);
                });
            } else {
                boxRemovidasInfo.style.display = 'none';
                listaRemovidas.style.display = 'none';
            }
        }

        function executarAdicaoManual() {
            const alvo = selectInstrutor.value;
            if (!instrutorValido(alvo)) return;
            const valor = (inputAdicionarTurma.value || '').trim();
            if (!valor) {
                inputAdicionarTurma.focus();
                return;
            }
            const res = adicionarTurmasAoInstrutor(alvo, valor);
            if (!res.sucesso) {
                atualizarStatus('erro', '⚠️ Código Inválido', res.erro);
                inputAdicionarTurma.focus();
                return;
            }
            inputAdicionarTurma.value = '';
            atualizarOpcoesSelect(alvo);
            atualizarCamposEditor(alvo);
            if (boxGraficoAnalise.style.display !== 'none') renderizarGraficoAnalise();
            if (res.qtdAdicionadas === 0) {
                atualizarStatus('pronto', 'ℹ️ Turma Já Presente', `Essa turma já fazia parte da lista de ${alvo}.`);
            } else {
                atualizarStatus('sucesso', '✅ Turma Adicionada!', `+${res.qtdAdicionadas} turma(s) salva(s) em ${alvo} (${res.total} total) para os próximos dias.`, 100);
            }
        }

        btnAdicionarTurma.addEventListener('click', executarAdicaoManual);
        inputAdicionarTurma.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                executarAdicaoManual();
            }
        });
        inputBuscaTurmaEditor.addEventListener('input', () => {
            const alvo = selectInstrutor.value;
            if (alvo && alvo !== 'TODAS') atualizarCamposEditor(alvo);
        });

        btnSalvarTurmas.addEventListener('click', () => {
            const alvo = selectInstrutor.value;
            if (!instrutorValido(alvo)) return;
            const textoBruto = textareaTurmas.value.trim();
            const limpas = sanitizarListaTurmas(textoBruto);
            if (textoBruto.length > 0 && limpas.length === 0) {
                atualizarStatus('erro', '⚠️ Códigos Inválidos', 'Nenhum código de turma válido foi reconhecido. Nenhuma alteração foi salva.');
                textareaTurmas.focus();
                return;
            }
            salvarTurmasDoInstrutor(alvo, limpas);
            atualizarOpcoesSelect(alvo);
            atualizarCamposEditor(alvo);
            boxEditorTurmas.style.display = 'none';
            if (boxGraficoAnalise.style.display !== 'none') {
                renderizarGraficoAnalise();
            }
            atualizarStatus('sucesso', '✅ Turmas Salvas!', `${alvo} agora possui ${limpas.length} turmas salvas e lembradas.`, 100);
        });

        btnRestaurarOuExcluir.addEventListener('click', () => {
            const alvo = selectInstrutor.value;
            if (!instrutorValido(alvo)) return;
            if (ehTutorPersonalizado(alvo)) {
                const confirma = confirm(`Deseja realmente remover o tutor personalizado "${alvo}" e todas as suas turmas?`);
                if (confirma) {
                    excluirTutorPersonalizado(alvo);
                    atualizarOpcoesSelect('TODAS');
                    boxEditorTurmas.style.display = 'none';
                    if (boxGraficoAnalise.style.display !== 'none') {
                        renderizarGraficoAnalise();
                    }
                    atualizarStatus('sucesso', '🗑️ Tutor Excluído', `O tutor "${alvo}" foi removido com sucesso.`);
                }
            } else {
                restaurarPadraoInstrutor(alvo);
                atualizarOpcoesSelect(alvo);
                atualizarCamposEditor(alvo);
                boxEditorTurmas.style.display = 'none';
                if (boxGraficoAnalise.style.display !== 'none') {
                    renderizarGraficoAnalise();
                }
                const turmasRestauradas = obterTurmasDoInstrutor(alvo);
                atualizarStatus('sucesso', '🔄 Padrão Restaurado', `Lista de ${alvo} restaurada para as ${turmasRestauradas.length} turmas originais.`);
            }
        });

        btnFecharEditor.addEventListener('click', () => {
            boxEditorTurmas.style.display = 'none';
        });

        linhaBotoesEditor.appendChild(btnAlternarLote);
        linhaBotoesEditor.appendChild(btnRestaurarOuExcluir);
        linhaBotoesEditor.appendChild(btnFecharEditor);
        boxEditorTurmas.appendChild(linhaBotoesEditor);

        // =====================================================================
        // BOX 3: PAINEL DO GRÁFICO DE ANÁLISE AUTOMÁTICO (SALA ATUAL + PLANILHA)
        // =====================================================================
        const boxGraficoAnalise = document.createElement('div');
        boxGraficoAnalise.style.cssText = 'display:none; flex-direction:column; gap:6px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:9px; font-size:11px; color:#1e293b;';

        function criarBarraProporcional(pctManha, pctTarde, corM = '#001ae6', corV = '#e65100') {
            const trilha = document.createElement('div');
            trilha.style.cssText = 'width:100%; height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden; display:flex;';
            const fatiaM = document.createElement('div');
            fatiaM.style.cssText = `width:${pctManha}%; height:100%; background:${corM}; transition:width 0.25s ease;`;
            const fatiaV = document.createElement('div');
            fatiaV.style.cssText = `width:${pctTarde}%; height:100%; background:${corV}; transition:width 0.25s ease;`;
            trilha.appendChild(fatiaM);
            trilha.appendChild(fatiaV);
            return trilha;
        }

        function renderizarGraficoAnalise() {
            boxGraficoAnalise.replaceChildren();
            const dados = coletarDadosAnalise();
            const instrutorSelecionado = getInstrutorAtivo();

            const topoGraf = document.createElement('div');
            topoGraf.style.cssText = 'display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:4px;';
            const titGraf = document.createElement('strong');
            titGraf.style.cssText = 'color:#0f172a; font-size:11.5px;';
            titGraf.innerText = '📊 Gráfico de Análise Automático';
            const btnFecharGraf = document.createElement('button');
            btnFecharGraf.type = 'button';
            btnFecharGraf.innerText = '✖';
            btnFecharGraf.style.cssText = 'background:none; border:none; cursor:pointer; color:#64748b; font-weight:bold; font-size:12px;';
            btnFecharGraf.addEventListener('click', () => { boxGraficoAnalise.style.display = 'none'; });
            topoGraf.appendChild(titGraf);
            topoGraf.appendChild(btnFecharGraf);
            boxGraficoAnalise.appendChild(topoGraf);

            // 1. Seção da Sala Atual
            if (dados.temDadosSala) {
                const cardSala = document.createElement('div');
                cardSala.style.cssText = 'background:#ffffff; border:1px solid #e2e8f0; border-radius:6px; padding:7px; display:flex; flex-direction:column; gap:5px;';

                const subSala = document.createElement('div');
                subSala.style.cssText = 'font-weight:bold; color:#1e3a8a; font-size:10.5px;';
                subSala.innerText = `📍 ${dados.tipoFonte}`;
                cardSala.appendChild(subSala);

                const pctM = Math.round((dados.manhaSala / dados.totalSala) * 100);
                const pctV = 100 - pctM;

                const legendaTurno = document.createElement('div');
                legendaTurno.style.cssText = 'display:flex; justify-content:space-between; font-size:10.5px; font-weight:bold;';
                const spM = document.createElement('span');
                spM.style.color = '#001ae6';
                spM.innerText = `☀️ Manhã: ${dados.manhaSala} (${pctM}%)`;
                const spV = document.createElement('span');
                spV.style.color = '#e65100';
                spV.innerText = `🌇 Tarde: ${dados.tardeSala} (${pctV}%)`;
                legendaTurno.appendChild(spM);
                legendaTurno.appendChild(spV);
                cardSala.appendChild(legendaTurno);
                cardSala.appendChild(criarBarraProporcional(pctM, pctV));

                const diasAtivos = [
                    { k: 0, rotulo: 'Diário (.0)' },
                    { k: 1, rotulo: 'Outros (.1)' },
                    { k: 2, rotulo: '2ª (.2)' },
                    { k: 3, rotulo: '3ª (.3)' },
                    { k: 4, rotulo: '4ª (.4)' },
                    { k: 5, rotulo: '5ª (.5)' },
                    { k: 6, rotulo: '6ª (.6)' }
                ].filter(d => dados.porDiaSala[d.k] > 0);

                if (diasAtivos.length > 0) {
                    const linhaDias = document.createElement('div');
                    linhaDias.style.cssText = 'display:flex; flex-wrap:wrap; gap:3px; margin-top:2px;';
                    diasAtivos.forEach(d => {
                        const badge = document.createElement('span');
                        badge.style.cssText = 'background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; border-radius:4px; padding:1px 5px; font-size:9.5px; font-weight:bold;';
                        badge.innerText = `${d.rotulo}: ${dados.porDiaSala[d.k]}`;
                        linhaDias.appendChild(badge);
                    });
                    cardSala.appendChild(linhaDias);
                }

                boxGraficoAnalise.appendChild(cardSala);
            }

            // 2. Gráfico de Barras por Instrutor / Tutor
            const cardEquipe = document.createElement('div');
            cardEquipe.style.cssText = 'background:#ffffff; border:1px solid #e2e8f0; border-radius:6px; padding:7px; display:flex; flex-direction:column; gap:4px;';

            const titEquipe = document.createElement('div');
            titEquipe.style.cssText = 'font-weight:bold; color:#0f172a; font-size:10.5px; margin-bottom:2px;';
            titEquipe.innerText = '👥 Turmas por Tutor (Bojador + Personalizados)';
            cardEquipe.appendChild(titEquipe);

            const maxTurmas = Math.max(...dados.resumoInstrutoresPlanilha.map(i => i.total), 1);

            dados.resumoInstrutoresPlanilha.forEach(item => {
                const blocoInst = document.createElement('div');
                const ehAtivo = instrutorSelecionado === item.nome;
                blocoInst.style.cssText = `display:flex; flex-direction:column; gap:2px; padding:3px 4px; border-radius:4px; cursor:pointer; background:${ehAtivo ? '#eef2ff' : 'transparent'}; border:${ehAtivo ? '1px solid #818cf8' : '1px solid transparent'};`;
                blocoInst.title = 'Clique para filtrar por ' + item.nome;
                blocoInst.addEventListener('click', () => {
                    selectInstrutor.value = item.nome;
                    selectInstrutor.dispatchEvent(new Event('change', { bubbles: true }));
                });

                const cabInst = document.createElement('div');
                cabInst.style.cssText = 'display:flex; justify-content:space-between; font-size:10px;';
                const nm = document.createElement('span');
                nm.style.fontWeight = ehAtivo ? 'bold' : 'normal';
                nm.innerText = `${item.ehPersonalizado ? '⭐ ' : ''}${item.nome} (${item.m}M / ${item.v}V)`;
                const DirInfo = document.createElement('span');
                DirInfo.style.fontWeight = 'bold';
                DirInfo.style.color = item.naSala > 0 ? '#15803d' : '#475569';
                DirInfo.innerText = dados.temDadosSala
                    ? `${item.total} pl. • ${item.naSala} na sala`
                    : `${item.total} turmas`;
                cabInst.appendChild(nm);
                cabInst.appendChild(DirInfo);

                const barraBg = document.createElement('div');
                barraBg.style.cssText = 'width:100%; height:6px; background:#f1f5f9; border-radius:3px; overflow:hidden; display:flex;';
                const largM = Math.round((item.m / maxTurmas) * 100);
                const largV = Math.round((item.v / maxTurmas) * 100);
                const bM = document.createElement('div');
                bM.style.cssText = `width:${largM}%; height:100%; background:#001ae6;`;
                const bV = document.createElement('div');
                bV.style.cssText = `width:${largV}%; height:100%; background:#e65100;`;
                barraBg.appendChild(bM);
                barraBg.appendChild(bV);

                blocoInst.appendChild(cabInst);
                blocoInst.appendChild(barraBg);
                cardEquipe.appendChild(blocoInst);
            });

            boxGraficoAnalise.appendChild(cardEquipe);

            // 3. Resumo dos 9 Módulos e Janelas Pedagógicas
            const cardModulos = document.createElement('div');
            cardModulos.style.cssText = 'background:#ffffff; border:1px solid #e2e8f0; border-radius:6px; padding:7px; display:flex; flex-direction:column; gap:3px;';
            const titMod = document.createElement('div');
            titMod.style.cssText = 'font-weight:bold; color:#0f172a; font-size:10.5px; margin-bottom:2px;';
            titMod.innerText = '📚 Módulos e Janelas Pedagógicas (.xlsx)';
            cardModulos.appendChild(titMod);

            RESUMO_MODULOS_PLANILHA.forEach(m => {
                const ln = document.createElement('div');
                ln.style.cssText = 'display:flex; justify-content:space-between; font-size:9.5px; border-bottom:1px dashed #f1f5f9; padding-bottom:2px;';
                ln.title = `Janela: ${m.janela}`;
                const esq = document.createElement('span');
                esq.innerText = `${m.modulo}:`;
                const dir = document.createElement('strong');
                dir.style.color = '#1e3a8a';
                dir.innerText = `${m.total} (${m.tutores})`;
                ln.appendChild(esq);
                ln.appendChild(dir);
                cardModulos.appendChild(ln);
            });
            boxGraficoAnalise.appendChild(cardModulos);
        }

        // =====================================================================
        // LINHA DE FERRAMENTAS: NOVO TUTOR | EDITAR TURMAS | GRÁFICO
        // =====================================================================
        const linhaFerramentas = document.createElement('div');
        linhaFerramentas.style.cssText = 'display:flex; gap:4px;';

        const btnAbrirNovoTutor = document.createElement('button');
        btnAbrirNovoTutor.type = 'button';
        btnAbrirNovoTutor.innerText = '👤+ Novo Tutor';
        btnAbrirNovoTutor.style.cssText = 'flex:1; background:#f0fdf4; color:#166534; border:1px solid #bbf7d0; padding:6px 4px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:10.5px; text-align:center;';
        btnAbrirNovoTutor.addEventListener('click', () => {
            const aberto = boxNovoTutor.style.display !== 'none';
            if (aberto) {
                boxNovoTutor.style.display = 'none';
            } else {
                boxEditorTurmas.style.display = 'none';
                boxGraficoAnalise.style.display = 'none';
                boxNovoTutor.style.display = 'flex';
                inputNomeNovoTutor.focus();
            }
        });

        const btnGerenciarTurmas = document.createElement('button');
        btnGerenciarTurmas.type = 'button';
        btnGerenciarTurmas.innerText = '✏️ Editar Turmas';
        btnGerenciarTurmas.style.cssText = 'flex:1; background:#f8fafc; color:#1e293b; border:1px solid #cbd5e1; padding:6px 4px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:10.5px; text-align:center;';
        btnGerenciarTurmas.addEventListener('click', () => {
            const alvo = selectInstrutor.value;
            if (alvo === 'TODAS' || !instrutorValido(alvo)) {
                atualizarStatus('erro', '⚠️ Selecione um Tutor', 'Escolha o tutor no menu acima para editar ou use "👤+ Novo Tutor".');
                selectInstrutor.focus();
                return;
            }
            const aberto = boxEditorTurmas.style.display !== 'none';
            if (aberto) {
                boxEditorTurmas.style.display = 'none';
            } else {
                boxNovoTutor.style.display = 'none';
                boxGraficoAnalise.style.display = 'none';
                atualizarCamposEditor(alvo);
                boxEditorTurmas.style.display = 'flex';
                inputAdicionarTurma.focus();
            }
        });

        const btnGraficoAnalise = document.createElement('button');
        btnGraficoAnalise.type = 'button';
        btnGraficoAnalise.innerText = '📊 Gráficos';
        btnGraficoAnalise.title = 'Abrir Dashboard do Gráfico de Análise (Acessos aos recursos/atividades por Tutor e Turno — requer login)';
        btnGraficoAnalise.style.cssText = 'flex:1; background:#e8eaf6; color:#001ae6; border:1px solid #9fa8da; padding:6px 4px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:10.5px; text-align:center;';
        btnGraficoAnalise.addEventListener('click', () => {
            if (!usuarioEstaLogadoNoMoodle(document)) {
                atualizarStatus('erro', '🔒 Login Necessário', 'Faça login na plataforma Demà Digital para abrir o Dashboard de Gráficos.');
                return;
            }
            boxNovoTutor.style.display = 'none';
            boxEditorTurmas.style.display = 'none';
            boxGraficoAnalise.style.display = 'none';
            abrirDashboardGraficoAnalise((tipo, tit, det) => atualizarStatus(tipo, tit, det));
            atualizarStatus('sucesso', '📊 Dashboard Aberto', 'Consolidando acessos às atividades por Tutor e Turno (Manhã/Tarde).');
        });

        linhaFerramentas.appendChild(btnAbrirNovoTutor);
        linhaFerramentas.appendChild(btnGerenciarTurmas);
        linhaFerramentas.appendChild(btnGraficoAnalise);

        corpo.appendChild(linhaFerramentas);
        corpo.appendChild(boxNovoTutor);
        corpo.appendChild(boxEditorTurmas);
        corpo.appendChild(boxGraficoAnalise);

        function validarDataCalendario(ano, mes, dia) {
            return validarDataCalendarioMoodle(ano, mes, dia);
        }

        let dataHojeAutoISO = formatarDataLocalYYYYMMDD();
        let dataPainelISO = dataHojeAutoISO;
        let dataPainelEditadaManualmente = false;
        const inputsDataPainel = [];

        function sincronizarDataPainelComHoje(forcar = false) {
            const hojeISO = formatarDataLocalYYYYMMDD();
            const virouDia = hojeISO !== dataHojeAutoISO;
            const precisaAlinhar = Boolean(forcar || virouDia || !dataPainelEditadaManualmente || !dataPainelISO);
            if (!precisaAlinhar) return false;

            const valorAnterior = dataPainelISO;
            dataHojeAutoISO = hojeISO;
            dataPainelISO = hojeISO;
            dataPainelEditadaManualmente = false;

            let inputDivergia = false;
            inputsDataPainel.forEach(outro => {
                if (outro.value !== hojeISO) {
                    outro.value = hojeISO;
                    inputDivergia = true;
                }
            });

            if (valorAnterior !== hojeISO || inputDivergia) {
                const dt = obterDataDoPainel();
                const codDia = obterCodigoDiaDeData(dt.obj);
                if (!operacaoEmAndamento && virouDia) {
                    atualizarStatus(
                        'pronto',
                        `📅 Data Atualizada: ${String(dt.dia).padStart(2, '0')}/${String(dt.mes).padStart(2, '0')}/${dt.ano}`,
                        `Alinhada automaticamente com hoje: ${NOMES_DIAS[codDia] || '2ª Feira'} (+ .0M/.0V).`
                    );
                }
                return true;
            }
            return false;
        }

        aoExpandirPainel = () => sincronizarDataPainelComHoje(false);

        function criarInputDataPainel() {
            const inp = document.createElement('input');
            inp.type = 'date';
            inp.autocomplete = 'off';
            inp.value = dataPainelISO;
            inp.title = 'Alinhada automaticamente com a data de hoje (altere se precisar usar outra data)';
            inp.style.cssText = 'padding:6px 4px; border:1px solid #1565c0; border-radius:6px; font-size:11.5px; font-weight:bold; color:#1565c0; width:115px;';
            inp.addEventListener('change', (ev) => {
                const hojeISO = formatarDataLocalYYYYMMDD();
                const val = inp.value || '';
                if (!val) {
                    dataHojeAutoISO = hojeISO;
                    dataPainelISO = hojeISO;
                    dataPainelEditadaManualmente = false;
                    inputsDataPainel.forEach(outro => { outro.value = hojeISO; });
                } else {
                    dataPainelISO = val;
                    dataPainelEditadaManualmente = Boolean(ev && ev.isTrusted && val !== hojeISO);
                    if (val === hojeISO) dataHojeAutoISO = hojeISO;
                    inputsDataPainel.forEach(outro => {
                        if (outro !== inp) outro.value = dataPainelISO;
                    });
                }
                const dt = obterDataDoPainel();
                const codDia = obterCodigoDiaDeData(dt.obj);
                atualizarStatus('pronto', `📅 Data: ${String(dt.dia).padStart(2, '0')}/${String(dt.mes).padStart(2, '0')}/${dt.ano}`, `Dia de referência: ${NOMES_DIAS[codDia] || '2ª Feira'} (+ .0M/.0V).`);
            });
            inputsDataPainel.push(inp);
            return inp;
        }

        function obterDataDoPainel(apenasSeValida = false) {
            const p = (dataPainelISO || '').split('-');
            if (p.length === 3) {
                const a = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
                const validada = validarDataCalendario(a, m, d);
                if (validada) return validada;
            }
            if (apenasSeValida) return null;
            const agora = new Date();
            return { ano: agora.getFullYear(), mes: agora.getMonth() + 1, dia: agora.getDate(), obj: agora };
        }

        window.addEventListener('focus', () => sincronizarDataPainelComHoje(false));
        window.addEventListener('pageshow', (ev) => sincronizarDataPainelComHoje(Boolean(ev && ev.persisted)));
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) sincronizarDataPainelComHoje(false);
        });
        const timerAlinhamentoData = setInterval(() => {
            if (!painel.isConnected) {
                clearInterval(timerAlinhamentoData);
                return;
            }
            sincronizarDataPainelComHoje(false);
        }, 60000);

        const botoesAcao = [];
        let operacaoEmAndamento = false;

        async function executarComTrava(fn) {
            if (operacaoEmAndamento) return;
            operacaoEmAndamento = true;
            botoesAcao.forEach(b => {
                b.disabled = true;
                b.style.opacity = '0.65';
                b.style.cursor = 'wait';
            });
            try {
                await fn();
            } catch (err) {
                console.error('[Assistente Moodle Demà] Erro durante execução:', err);
                atualizarStatus('erro', '❌ Erro Inesperado', 'Ocorreu uma falha durante a operação. Tente novamente.', 100);
            } finally {
                operacaoEmAndamento = false;
                botoesAcao.forEach(b => {
                    b.disabled = false;
                    b.style.opacity = '1';
                    b.style.cursor = 'pointer';
                });
            }
        }

        const criarBotao = (texto, corFundo, corTexto = '#fff') => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = texto;
            btn.style.cssText = `background:${corFundo}; color:${corTexto}; border:none; padding:8px 10px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px; text-align:center; width:100%; transition:0.2s;`;
            botoesAcao.push(btn);
            return btn;
        };

        // =====================================================================
        // MÓDULO 1: ABA DE PARTICIPANTES (SELEÇÃO PRECISA + ABERTURA DE MENSAGEM)
        // =====================================================================
        if (tabelaParticipantes) {
            const inputDatePart = criarInputDataPainel();
            const linhaDataPart = document.createElement('div');
            linhaDataPart.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px;';
            const lblDataPart = document.createElement('span');
            lblDataPart.textContent = 'Data da Aula / Filtro:';
            lblDataPart.style.cssText = 'font-size:11px; color:#555; font-weight:bold;';
            inputDatePart.style.flex = '1';
            linhaDataPart.appendChild(lblDataPart);
            linhaDataPart.appendChild(inputDatePart);
            corpo.appendChild(linhaDataPart);

            function filtrarRaizesModal(els) {
                return els.filter(el => !els.some(outro => outro !== el && outro.contains(el)));
            }

            function removerCaixasDuplicadas() {
                const todosModais = Array.from(document.querySelectorAll('[data-region="modal-container"], .modal.show'));
                const raizesModais = filtrarRaizesModal(todosModais);
                if (raizesModais.length > 1) {
                    const comTextarea = raizesModais.filter(m => m.querySelector('textarea, [data-region="send-message-txt"]'));
                    const principal = comTextarea[0] || raizesModais[0];
                    raizesModais.forEach(m => {
                        if (m !== principal) m.remove();
                    });
                }
                const todosBackdrops = Array.from(document.querySelectorAll('[data-region="modal-backdrop"], .modal-backdrop'));
                const raizesBackdrops = filtrarRaizesModal(todosBackdrops);
                if (raizesBackdrops.length > 1) {
                    for (let i = 1; i < raizesBackdrops.length; i++) raizesBackdrops[i].remove();
                }
            }

            async function acionarParticipantes(regexTurno, nomeTurno) {
                const t0 = performance.now();
                sincronizarDataPainelComHoje(false);
                const dtPainel = obterDataDoPainel();
                const codigoDiaAlvo = obterCodigoDiaDeData(dtPainel.obj);

                fecharBarraLateralEsquerdaMoodle(true);
                atualizarStatus('executando', `⏳ Filtrando ${nomeTurno}...`, 'Expandindo lista completa de participantes...', 25);

                const btnMostrar = document.querySelector('a[data-action="showcount"]');
                if (btnMostrar) {
                    const hrefBtn = (btnMostrar.getAttribute('href') || '').toLowerCase();
                    const textoBtn = (btnMostrar.textContent || '').toLowerCase();
                    const pageSizeAttr = btnMostrar.getAttribute('data-target-page-size');
                    const jaExpandido = hrefBtn.includes('perpage=20') ||
                        textoBtn.includes('por página') ||
                        textoBtn.includes('per page') ||
                        (pageSizeAttr && parseInt(pageSizeAttr, 10) <= 20);

                    if (!jaExpandido) {
                        const antes = document.querySelectorAll('table#participants tbody tr').length;
                        btnMostrar.click();
                        for (let i = 0; i < 35; i++) {
                            await new Promise(r => setTimeout(r, 200));
                            const overlayAtivo = document.querySelector('[data-region="overlay-icon-container"]:not(.hidden):not(.d-none)');
                            const agoraQtd = document.querySelectorAll('table#participants tbody tr').length;
                            const btnAtual = document.querySelector('a[data-action="showcount"]');
                            const hrefAtual = btnAtual ? (btnAtual.getAttribute('href') || '').toLowerCase() : '';
                            const sizeAtual = btnAtual ? btnAtual.getAttribute('data-target-page-size') : null;
                            const mudouParaExpandido = !btnAtual || hrefAtual.includes('perpage=20') || (sizeAtual && parseInt(sizeAtual, 10) <= 20);
                            if ((agoraQtd > antes || mudouParaExpandido) && !overlayAtivo) break;
                        }
                        await new Promise(r => setTimeout(r, 400));
                    }
                }

                atualizarStatus('executando', `⏳ Selecionando Jovens...`, `Verificando turmas do turno ${nomeTurno}...`, 60);

                const linhas = Array.from(document.querySelectorAll('table#participants tbody tr'));
                const textosLinhas = linhas.map(obterTextoLinhaParticipante);
                const contextoSala = resolverContextoInstrutorNaSala(textosLinhas);

                const selecionarNasLinhas = (usarDiaDaSemana) => {
                    let cont = 0;
                    linhas.forEach((linha, idx) => {
                        const cb = linha.querySelector('input[type="checkbox"]');
                        if (!cb || cb.disabled) return;
                        const pertence = correspondeAoFiltro(textosLinhas[idx], regexTurno, codigoDiaAlvo, usarDiaDaSemana, contextoSala.setAtivo);
                        if (cb.checked !== pertence) cb.click();
                        if (pertence) cont++;
                    });
                    return cont;
                };

                let marcados = selecionarNasLinhas(true);
                let usouFallbackSemana = false;

                if (marcados === 0) {
                    marcados = selecionarNasLinhas(false);
                    if (marcados > 0) usouFallbackSemana = true;
                }

                if (boxGraficoAnalise.style.display !== 'none') {
                    renderizarGraficoAnalise();
                }

                if (marcados === 0) {
                    atualizarStatus('erro', '❌ Nenhum Jovem Encontrado', `Não há alunos de ${nomeTurno} para o filtro atual.`, 100);
                    return;
                }

                atualizarStatus('executando', '⏳ Abrindo Caixa de Mensagem...', `${marcados} jovens marcados. Acionando janela...`, 85);
                await new Promise(r => setTimeout(r, 350));

                const menuAcoes = document.querySelector('select#formactionid, select[name="formaction"]');
                if (menuAcoes) {
                    menuAcoes.disabled = false;
                    const opMsg = Array.from(menuAcoes.options).find(x => x.value.includes('messageselect') || x.text.toLowerCase().includes('mensagem'));
                    if (opMsg) {
                        menuAcoes.focus();
                        menuAcoes.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
                        menuAcoes.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
                        menuAcoes.selectedIndex = 0;
                        menuAcoes.value = '';
                        menuAcoes.dispatchEvent(new Event('change', { bubbles: true }));
                        await new Promise(r => setTimeout(r, 100));

                        menuAcoes.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
                        menuAcoes.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 }));
                        menuAcoes.value = opMsg.value;
                        opMsg.selected = true;
                        menuAcoes.dispatchEvent(new Event('input', { bubbles: true }));
                        menuAcoes.dispatchEvent(new Event('change', { bubbles: true }));
                        menuAcoes.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
                        menuAcoes.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));

                        await new Promise(r => setTimeout(r, 300));
                        if (!document.querySelector('.modal textarea, textarea[data-region="send-message-txt"], [data-region="modal-container"]')) {
                            menuAcoes.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
                            menuAcoes.blur();
                            menuAcoes.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
                            menuAcoes.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
                        }
                    }
                }

                let caixaAbriu = false;
                for (let tentativa = 0; tentativa < 12; tentativa++) {
                    removerCaixasDuplicadas();
                    const tx = document.querySelector('.modal textarea, textarea[data-region="send-message-txt"]');
                    if (tx) {
                        tx.click();
                        tx.focus();
                        caixaAbriu = true;
                        break;
                    }
                    await new Promise(r => setTimeout(r, 120));
                }

                setTimeout(removerCaixasDuplicadas, 250);
                setTimeout(removerCaixasDuplicadas, 600);

                const duracao = ((performance.now() - t0) / 1000).toFixed(1);
                const infoDia = usouFallbackSemana ? 'Todas da sala' : (NOMES_DIAS[codigoDiaAlvo] || 'Dia atual');
                const infoSubst = contextoSala.substitutoDe ? ` • Subst. ${contextoSala.substitutoDe}` : '';

                if (caixaAbriu) {
                    atualizarStatus('sucesso', `✅ Deu Certo! (${duracao}s)`, `${marcados} jovens marcados (${infoDia}${infoSubst}) e caixa aberta!`, 100);
                } else {
                    if (menuAcoes) menuAcoes.selectedIndex = 0;
                    atualizarStatus('sucesso', `✅ ${marcados} Jovens Marcados (${duracao}s)`, `Seleção concluída (${infoDia}${infoSubst})! Escolha "Enviar uma mensagem" abaixo.`, 100);
                }
            }

            const linhaBotoesTurno = document.createElement('div');
            linhaBotoesTurno.style.cssText = 'display:flex; gap:6px; margin-top:2px;';

            const btnM = criarBotao('☀️ Mensagem da Manhã', '#001ae6');
            btnM.style.fontSize = '11px';
            btnM.style.padding = '8px 6px';
            btnM.addEventListener('click', () => executarComTrava(() => acionarParticipantes(REGEX_MANHA, 'Manhã (M)')));

            const btnV = criarBotao('🌇 Mensagem da Tarde', '#e65100');
            btnV.style.fontSize = '11px';
            btnV.style.padding = '8px 6px';
            btnV.addEventListener('click', () => executarComTrava(() => acionarParticipantes(REGEX_TARDE, 'Tarde (V)')));

            linhaBotoesTurno.appendChild(btnM);
            linhaBotoesTurno.appendChild(btnV);
            corpo.appendChild(linhaBotoesTurno);
        }

        // =====================================================================
        // MÓDULO 2: SEÇÃO RESTRINGIR ACESSO (CRIAÇÃO INICIAL + GRUPOS + DATAS)
        // =====================================================================
        if (secaoRestricoes) {
            let ultimaDataEscolhida = null;
            const inputDateRestr = criarInputDataPainel();

            const linhaData = document.createElement('div');
            linhaData.style.cssText = 'display:flex; gap:5px; align-items:center;';

            // Se o usuário editar manualmente uma data no Moodle, não sobrescrever no submit
            document.addEventListener('change', (ev) => {
                if (ev.isTrusted && ev.target && typeof ev.target.closest === 'function' && ev.target.closest('.availability_date')) {
                    ultimaDataEscolhida = null;
                }
            }, true);

            async function expandirSecaoRestricoesSeFechada() {
                const fieldset = document.querySelector('#id_availabilityconditionsheader');
                if (fieldset && fieldset.classList.contains('collapsed')) {
                    const toggler = fieldset.querySelector('a.fheader, .ftoggler a, legend a, [data-toggle="collapse"]');
                    if (toggler) {
                        toggler.click();
                        await new Promise(r => setTimeout(r, 250));
                    } else {
                        fieldset.classList.remove('collapsed');
                    }
                }
            }

            async function aguardarListaDisponibilidade() {
                for (let i = 0; i < 20; i++) {
                    const rl = document.querySelector('.availability-field .availability-list') || document.querySelector('.availability-list');
                    if (rl) return rl;
                    await new Promise(r => setTimeout(r, 100));
                }
                return document.querySelector('.availability-field .availability-list') || document.querySelector('.availability-list');
            }

            const REGEX_MESES = /janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|january|february|march|april|may|june|july|august|september|october|november|december/i;

            function definirSelectPorNumero(selectEl, numAlvo) {
                if (!selectEl || numAlvo === null || numAlvo === undefined || Number.isNaN(numAlvo)) return false;
                const op = Array.from(selectEl.options).find(o => parseInt(o.value, 10) === numAlvo || parseInt(o.text, 10) === numAlvo);
                if (op) {
                    selectEl.value = op.value;
                    op.selected = true;
                    return true;
                }
                return false;
            }

            function localizarTodasLinhasDeData(escopo = null) {
                const area = escopo || document.querySelector('#id_availabilityconditionsheader, .availability-field') || document;
                const linhasEncontradas = [];
                const containersVistos = new Set();
                const selectsMesVistos = new Set();

                area.querySelectorAll('.availability_date').forEach(el => {
                    if (el.querySelector('.availability_date')) return;
                    const selMes = el.querySelector('select[data-field="month"]') ||
                        Array.from(el.querySelectorAll('select')).find(s => Array.from(s.options).some(o => REGEX_MESES.test(o.text)));
                    if (selMes) {
                        if (selectsMesVistos.has(selMes)) return;
                        selectsMesVistos.add(selMes);
                    }
                    containersVistos.add(el);
                    linhasEncontradas.push(el);
                });

                area.querySelectorAll('select').forEach(sel => {
                    const ehSelectMes = sel.getAttribute('data-field') === 'month' ||
                        Array.from(sel.options).some(o => REGEX_MESES.test(o.text));
                    if (ehSelectMes && !selectsMesVistos.has(sel)) {
                        selectsMesVistos.add(sel);
                        let container = sel.closest('.availability_date');
                        if (!container) {
                            let p = sel.parentElement;
                            while (p && p !== area && p.querySelectorAll('select').length < 6) {
                                p = p.parentElement;
                            }
                            container = p || sel.closest('.availability-item') || sel.parentElement;
                        }
                        if (container && !containersVistos.has(container)) {
                            containersVistos.add(container);
                            linhasEncontradas.push(container);
                        }
                    }
                });

                return linhasEncontradas;
            }

            function extrairSelectsDaLinhaData(linhaDataEl) {
                const sels = Array.from(linhaDataEl.querySelectorAll('select'));
                const selDir = linhaDataEl.querySelector('select[data-field="direction"]') ||
                               sels.find(s => Array.from(s.options).some(o => o.value === '>=' || o.value === '<' || o.text.trim().toLowerCase() === 'de')) ||
                               sels[0];
                const selMes = linhaDataEl.querySelector('select[data-field="month"]') ||
                               sels.find(s => Array.from(s.options).some(o => REGEX_MESES.test(o.text))) ||
                               sels[2];
                const idxMes = sels.indexOf(selMes);
                const selDia = linhaDataEl.querySelector('select[data-field="day"]') || (idxMes > 0 ? sels[idxMes - 1] : sels[1]);
                const selAno = linhaDataEl.querySelector('select[data-field="year"]') || (idxMes >= 0 ? sels[idxMes + 1] : sels[3]);
                const selHora = linhaDataEl.querySelector('select[data-field="hour"]') || (idxMes >= 0 ? sels[idxMes + 2] : sels[4]);
                const selMin = linhaDataEl.querySelector('select[data-field="minute"]') || (idxMes >= 0 ? sels[idxMes + 3] : sels[5]);
                return { selDir, selDia, selMes, selAno, selHora, selMin };
            }

            function forcarDataNoJsonOculto(anoAlvo, mesAlvo, diaAlvo) {
                if (!validarDataCalendario(anoAlvo, mesAlvo, diaAlvo)) return;
                const linhas = localizarTodasLinhasDeData();
                if (window.Y) {
                    linhas.forEach(bloco => {
                        const { selHora, selMin } = extrairSelectsDaLinhaData(bloco);
                        const hBruto = selHora ? parseInt(selHora.value, 10) : 0;
                        const mBruto = selMin ? parseInt(selMin.value, 10) : 0;
                        const hora = Number.isNaN(hBruto) ? 0 : hBruto;
                        const min = Number.isNaN(mBruto) ? 0 : mBruto;
                        const ts = Math.floor(new Date(anoAlvo, mesAlvo - 1, diaAlvo, hora, min, 0).getTime() / 1000);
                        if (!Number.isNaN(ts)) {
                            try {
                                const alvoYui = bloco.classList.contains('availability_date') ? bloco : (bloco.querySelector('.availability_date') || bloco);
                                const yNode = window.Y.one(alvoYui);
                                if (yNode && yNode.setData) yNode.setData('time', ts);
                            } catch (e) {}
                        }
                    });
                }

                if (window.M && M.core_availability && M.core_availability.form) {
                    try { M.core_availability.form.update(); } catch (e) {}
                }

                const inputJson = document.querySelector('[name="availabilityconditionsjson"]');
                if (!inputJson || !inputJson.value) return;
                try {
                    const arvore = JSON.parse(inputJson.value);
                    const varrerNos = (no, profundidade = 0) => {
                        if (!no || typeof no !== 'object' || profundidade > 30) return;
                        if (no.type === 'date' && typeof no.t === 'number' && Number.isFinite(no.t)) {
                            const dt = new Date(no.t * 1000);
                            if (!Number.isNaN(dt.getTime())) {
                                dt.setFullYear(anoAlvo, mesAlvo - 1, diaAlvo);
                                const novoTs = Math.floor(dt.getTime() / 1000);
                                if (Number.isFinite(novoTs)) no.t = novoTs;
                            }
                        }
                        if (Array.isArray(no.c)) {
                            for (let i = 0; i < no.c.length; i++) {
                                varrerNos(no.c[i], profundidade + 1);
                            }
                        }
                    };
                    varrerNos(arvore, 0);
                    inputJson.value = JSON.stringify(arvore);
                } catch (e) {}
            }

            const formMoodle = document.querySelector('form.mform, #mform1, form[action*="modedit.php"], form[action*="editsection.php"]');
            if (formMoodle) {
                formMoodle.addEventListener('submit', () => {
                    if (ultimaDataEscolhida) {
                        forcarDataNoJsonOculto(ultimaDataEscolhida.ano, ultimaDataEscolhida.mes, ultimaDataEscolhida.dia);
                    }
                });
            }

            function obterBotaoAdicionarRestricao(containerLista) {
                const botoes = Array.from(containerLista.querySelectorAll('.availability-button button'));
                return botoes.find(b => b.closest('.availability-childlist, .availability-list') === containerLista) || null;
            }

            async function adicionarItemNoMoodle(containerLista, tipo) {
                const btnAdd = obterBotaoAdicionarRestricao(containerLista);
                if (!btnAdd) return false;
                btnAdd.click();

                let btnModal = null;
                for (let i = 0; i < 20; i++) {
                    await new Promise(r => setTimeout(r, 60));
                    const botoesVisiveis = Array.from(document.querySelectorAll('.moodle-dialogue-base button, .modal button'))
                        .filter(b => !b.disabled && !b.closest('[aria-hidden="true"], .d-none, .hidden, .moodle-dialogue-hidden') && b.getClientRects().length > 0);

                    if (tipo === 'group') {
                        btnModal = botoesVisiveis.find(x => x.id === 'availability_addrestriction_group' || (x.textContent || '').trim().toLowerCase() === 'grupo');
                    } else if (tipo === 'date') {
                        btnModal = botoesVisiveis.find(x => x.id === 'availability_addrestriction_date' || (x.textContent || '').trim().toLowerCase() === 'data');
                    } else if (tipo === 'list') {
                        btnModal = botoesVisiveis.find(x => x.id.startsWith('availability_addrestriction_list') || (x.textContent || '').trim().toLowerCase().includes('conjunto'));
                    }
                    if (btnModal) break;
                }

                if (!btnModal) return false;
                btnModal.click();
                await new Promise(r => setTimeout(r, 140));
                return true;
            }

            function configurarConectorDaLista(containerLista, modo) {
                const header = Array.from(containerLista.querySelectorAll('.availability-header'))
                    .find(h => h.closest('.availability-childlist, .availability-list') === containerLista);
                if (!header) return;

                const selects = header.querySelectorAll('select');
                if (selects[0]) {
                    const opDeve = Array.from(selects[0].options).find(o => o.value === '1' || o.text.trim().toLowerCase() === 'deve');
                    if (opDeve && selects[0].value !== opDeve.value) {
                        selects[0].value = opDeve.value;
                        selects[0].dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
                const selComb = selects[1] || selects[0];
                if (selComb) {
                    const opAlvo = Array.from(selComb.options).find(o =>
                        modo === 'qualquer'
                            ? (o.value === '|' || o.text.toLowerCase().includes('qualquer'))
                            : (o.value === '&' || o.text.toLowerCase().includes('tudo') || o.text.toLowerCase().includes('todos'))
                    );
                    if (opAlvo && selComb.value !== opAlvo.value) {
                        selComb.value = opAlvo.value;
                        selComb.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }

            async function configurarLinhaDeDataSemHora(linhaDataEl, direcaoTexto, dia, mes, ano) {
                if (!linhaDataEl) return;
                const { selDir, selDia, selMes, selAno, selHora, selMin } = extrairSelectsDaLinhaData(linhaDataEl);

                definirSelectPorNumero(selAno, ano);
                definirSelectPorNumero(selMes, mes);
                definirSelectPorNumero(selDia, dia);

                if (selDir && direcaoTexto) {
                    const opDir = Array.from(selDir.options).find(o =>
                        direcaoTexto === 'de'
                            ? (o.value === '>=' || o.text.trim().toLowerCase() === 'de')
                            : (o.value === '<' || o.text.trim().toLowerCase().startsWith('at'))
                    );
                    if (opDir) {
                        selDir.value = opDir.value;
                        opDir.selected = true;
                        selDir.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }

                if (selAno) selAno.dispatchEvent(new Event('change', { bubbles: true }));
                if (selMes) selMes.dispatchEvent(new Event('change', { bubbles: true }));
                if (selDia) selDia.dispatchEvent(new Event('change', { bubbles: true }));

                await new Promise(r => setTimeout(r, 150));

                if (window.Y) {
                    const hBruto = selHora ? parseInt(selHora.value, 10) : 0;
                    const mBruto = selMin ? parseInt(selMin.value, 10) : 0;
                    const hAtual = Number.isNaN(hBruto) ? 0 : hBruto;
                    const mAtual = Number.isNaN(mBruto) ? 0 : mBruto;
                    const ts = Math.floor(new Date(ano, mes - 1, dia, hAtual, mAtual, 0).getTime() / 1000);
                    if (!Number.isNaN(ts)) {
                        try {
                            const alvoYui = linhaDataEl.classList.contains('availability_date') ? linhaDataEl : (linhaDataEl.querySelector('.availability_date') || linhaDataEl);
                            const yNode = window.Y.one(alvoYui);
                            if (yNode && yNode.setData) yNode.setData('time', ts);
                        } catch (e) {}
                    }
                }
                if (window.M && M.core_availability && M.core_availability.form) {
                    try { M.core_availability.form.update(); } catch (e) {}
                }
            }

            async function garantirLinhasDeDataNosBlocos(dt) {
                const rootList = await aguardarListaDisponibilidade();
                if (!rootList) return;

                const blocosNivel1 = Array.from(rootList.querySelectorAll('.availability-childlist'))
                    .filter(el => el.parentElement && el.parentElement.closest('.availability-childlist, .availability-list') === rootList);

                for (let i = 0; i < blocosNivel1.length; i++) {
                    const bloco = blocosNivel1[i];
                    // Não injeta datas dentro de blocos folha exclusivos de grupos
                    const ehSubconjuntoPuroDeGrupos = !bloco.querySelector('.availability-childlist')
                        && Boolean(bloco.querySelector('.availability_group'))
                        && !bloco.querySelector('.availability_date');
                    if (ehSubconjuntoPuroDeGrupos) continue;

                    let datas = localizarTodasLinhasDeData(bloco);

                    if (datas.length < 2) {
                        while (datas.length < 2) {
                            const ok = await adicionarItemNoMoodle(bloco, 'date');
                            if (!ok) break;
                            datas = localizarTodasLinhasDeData(bloco);
                        }
                        configurarConectorDaLista(bloco, 'tudo');
                        if (datas[0]) await configurarLinhaDeDataSemHora(datas[0], 'de', dt.dia, dt.mes, dt.ano);
                        if (datas[1]) await configurarLinhaDeDataSemHora(datas[1], 'ate', dt.dia, dt.mes, dt.ano);
                    } else {
                        const d1 = extrairSelectsDaLinhaData(datas[0]);
                        const d2 = extrairSelectsDaLinhaData(datas[1]);
                        const temAte = (d1.selDir && d1.selDir.value === '<') || (d2.selDir && d2.selDir.value === '<');
                        if (!temAte && d2.selDir) {
                            await configurarLinhaDeDataSemHora(datas[1], 'ate', dt.dia, dt.mes, dt.ano);
                        }
                    }
                }
            }

            async function criarEstruturaInicialSeNecessario() {
                await expandirSecaoRestricoesSeFechada();

                const rootList = await aguardarListaDisponibilidade();
                if (!rootList) return false;

                const dt = obterDataDoPainel();
                ultimaDataEscolhida = { ano: dt.ano, mes: dt.mes, dia: dt.dia };

                async function construirBlocoDeTurno(nomeTurno, progressoBase) {
                    atualizarStatus('executando', `⏳ Criando Estrutura (${nomeTurno})...`, `Criando datas (de/até) e subconjunto de grupos...`, progressoBase);

                    const okConjunto = await adicionarItemNoMoodle(rootList, 'list');
                    if (!okConjunto) return false;

                    const conjuntosNivel1 = Array.from(rootList.querySelectorAll('.availability-childlist'))
                        .filter(el => el.parentElement && el.parentElement.closest('.availability-childlist, .availability-list') === rootList);
                    const blocoTurno = conjuntosNivel1[conjuntosNivel1.length - 1];
                    if (!blocoTurno) return false;

                    await adicionarItemNoMoodle(blocoTurno, 'date');
                    await adicionarItemNoMoodle(blocoTurno, 'date');
                    configurarConectorDaLista(blocoTurno, 'tudo');

                    const datasBloco = localizarTodasLinhasDeData(blocoTurno);
                    if (datasBloco[0]) {
                        await configurarLinhaDeDataSemHora(datasBloco[0], 'de', dt.dia, dt.mes, dt.ano);
                    }
                    if (datasBloco[1]) {
                        await configurarLinhaDeDataSemHora(datasBloco[1], 'ate', dt.dia, dt.mes, dt.ano);
                    }

                    const okSubLista = await adicionarItemNoMoodle(blocoTurno, 'list');
                    configurarConectorDaLista(blocoTurno, 'tudo');

                    if (okSubLista) {
                        const subGrupos = Array.from(blocoTurno.querySelectorAll('.availability-childlist'));
                        const subBlocoGrupo = subGrupos[subGrupos.length - 1];
                        if (subBlocoGrupo) {
                            await adicionarItemNoMoodle(subBlocoGrupo, 'group');
                            configurarConectorDaLista(subBlocoGrupo, 'qualquer');
                        }
                    }
                    return true;
                }

                const okManha = await construirBlocoDeTurno('1º Bloco — Manhã', 10);
                const okTarde = await construirBlocoDeTurno('2º Bloco — Tarde', 25);

                configurarConectorDaLista(rootList, 'qualquer');
                if (window.M && M.core_availability && M.core_availability.form) {
                    try { M.core_availability.form.update(); } catch (e) {}
                }
                return okManha || okTarde;
            }

            async function criarCaixaGrupo(bloco) {
                const ok = await adicionarItemNoMoodle(bloco, 'group');
                if (!ok) return null;
                const s = bloco.querySelectorAll('.availability_group select');
                return s[s.length - 1];
            }

            function detectarTurnoDoBloco(bloco, indice) {
                const selects = Array.from(bloco.querySelectorAll('.availability_group select'));
                let contM = 0, contV = 0;
                selects.forEach(s => {
                    const op = s.options[s.selectedIndex];
                    if (op && op.text) {
                        if (REGEX_MANHA.test(op.text)) contM++;
                        if (REGEX_TARDE.test(op.text)) contV++;
                    }
                });
                if (contM > contV) return REGEX_MANHA;
                if (contV > contM) return REGEX_TARDE;

                const blocoPai = bloco.parentElement ? bloco.parentElement.closest('.availability-childlist, .availability-item') : null;
                if (blocoPai) {
                    const datasPai = localizarTodasLinhasDeData(blocoPai);
                    if (datasPai.length > 0) {
                        const linhaDe = datasPai.find(d => {
                            const { selDir } = extrairSelectsDaLinhaData(d);
                            const textoSelDir = (selDir && selDir.options && selDir.selectedIndex >= 0 && selDir.options[selDir.selectedIndex])
                                ? selDir.options[selDir.selectedIndex].text.toLowerCase()
                                : '';
                            return selDir && (selDir.value === '>=' || textoSelDir.includes('de'));
                        }) || datasPai[0];
                        const { selHora } = extrairSelectsDaLinhaData(linhaDe);
                        const hBruto = selHora ? parseInt(selHora.value, 10) : 0;
                        const h = Number.isNaN(hBruto) ? 0 : hBruto;
                        if (h >= 6) {
                            return h < 12 ? REGEX_MANHA : REGEX_TARDE;
                        }
                    }
                }
                return indice % 2 === 0 ? REGEX_MANHA : REGEX_TARDE;
            }

            async function popularSubconjunto(bloco, regexTurno, codigoDiaAlvo, idxBloco, totalBlocos) {
                let s0 = bloco.querySelector('.availability_group select');
                if (!s0) s0 = await criarCaixaGrupo(bloco);
                if (!s0) return { adicionadas: 0, substitutoDe: null };

                const opcoesValidas = Array.from(s0.options).filter(o => o.value && o.value !== 'choose');
                const contextoSala = resolverContextoInstrutorNaSala(opcoesValidas.map(o => o.text));

                let idsAlvo = opcoesValidas
                    .filter(o => correspondeAoFiltro(o.text, regexTurno, codigoDiaAlvo, true, contextoSala.setAtivo))
                    .map(o => o.value);

                if (idsAlvo.length === 0) {
                    idsAlvo = opcoesValidas
                        .filter(o => correspondeAoFiltro(o.text, regexTurno, codigoDiaAlvo, false, contextoSala.setAtivo))
                        .map(o => o.value);
                }

                const setIdsAlvo = new Set(idsAlvo);
                const selectsExistentes = Array.from(bloco.querySelectorAll('.availability_group select'));
                const idsJaPreenchidos = new Set();
                const selectsReaproveitaveis = [];

                selectsExistentes.forEach(sel => {
                    if (setIdsAlvo.has(sel.value) && !idsJaPreenchidos.has(sel.value)) {
                        idsJaPreenchidos.add(sel.value);
                    } else {
                        selectsReaproveitaveis.push(sel);
                    }
                });

                const idsFaltantes = idsAlvo.filter(id => !idsJaPreenchidos.has(id));
                let adicionadas = 0;

                for (let j = 0; j < idsFaltantes.length; j++) {
                    const id = idsFaltantes[j];
                    let alvo = selectsReaproveitaveis.shift();
                    if (!alvo) alvo = await criarCaixaGrupo(bloco);
                    if (alvo) {
                        alvo.value = id;
                        alvo.dispatchEvent(new Event('change', { bubbles: true }));
                        configurarConectorDaLista(bloco, 'qualquer');
                        if (window.M && M.core_availability && M.core_availability.form) {
                            try { M.core_availability.form.update(); } catch (e) {}
                        }
                        adicionadas++;
                        const perc = Math.round(((idxBloco + (j + 1) / idsFaltantes.length) / totalBlocos) * 100);
                        const nomeDiaTxt = NOMES_DIAS[codigoDiaAlvo] || 'Dia selecionado';
                        atualizarStatus('executando', `⏳ Bloco ${idxBloco + 1}/${totalBlocos} • ${nomeDiaTxt}`, `Configurando turmas (${perc}% concluído)...`, perc);
                        await new Promise(r => setTimeout(r, 40));
                    }
                }

                if (idsAlvo.length > 0 && selectsReaproveitaveis.length > 0) {
                    for (const selExtra of selectsReaproveitaveis) {
                        const itemContainer = selExtra.closest('.availability-item, li') || selExtra.parentElement;
                        const btnDel = itemContainer ? (
                            itemContainer.querySelector('.availability-delete a, .availability-delete button, a[title*="Excluir"], a[title*="Delete"], a[aria-label*="Excluir"], a[aria-label*="Delete"]') ||
                            itemContainer.querySelector('.availability-delete img, .availability-delete')
                        ) : null;
                        if (btnDel) {
                            btnDel.click();
                            await new Promise(r => setTimeout(r, 40));
                        }
                    }
                }

                configurarConectorDaLista(bloco, 'qualquer');
                if (window.M && M.core_availability && M.core_availability.form) {
                    try { M.core_availability.form.update(); } catch (e) {}
                }
                return { adicionadas, substitutoDe: contextoSala.substitutoDe };
            }

            const btnRestr = criarBotao('⚡ Preencher Turmas M e V (Todos Blocos)', '#001ae6');
            btnRestr.addEventListener('click', () => executarComTrava(async () => {
                fecharBarraLateralEsquerdaMoodle(true);
                await expandirSecaoRestricoesSeFechada();
                if (verificarSeEhPeNaEstrada()) {
                    const confirmar = confirm('⚠️ ATENÇÃO: Esta atividade parece estar no bloco "PÉ NA ESTRADA", que normalmente NÃO leva restrição!\n\nDeseja preencher as restrições mesmo assim?');
                    if (!confirmar) {
                        atualizarStatus('erro', '⛔ Bloco "Pé na Estrada"', 'Operação cancelada (este bloco não leva restrição).');
                        return;
                    }
                }

                const t0 = performance.now();
                sincronizarDataPainelComHoje(false);
                const dtPainel = obterDataDoPainel();
                const codigoDiaPainel = obterCodigoDiaDeData(dtPainel.obj);

                await aguardarListaDisponibilidade();
                let subs = Array.from(document.querySelectorAll('.availability-childlist'))
                    .filter(e => !e.querySelector('.availability-childlist'));

                let criouEstrutura = false;
                if (subs.length === 0) {
                    const ok = await criarEstruturaInicialSeNecessario();
                    if (!ok) {
                        atualizarStatus('erro', '❌ Deu Errado!', 'Não foi possível localizar a seção "Restringir acesso" nesta página.', 100);
                        return;
                    }
                    criouEstrutura = true;
                    subs = Array.from(document.querySelectorAll('.availability-childlist'))
                        .filter(e => !e.querySelector('.availability-childlist'));
                } else {
                    await garantirLinhasDeDataNosBlocos(dtPainel);
                }

                if (subs.length === 0) {
                    atualizarStatus('erro', '❌ Deu Errado!', 'Nenhum bloco de grupo pôde ser criado. Verifique a seção "Restringir acesso".', 100);
                    return;
                }

                atualizarStatus('executando', '⏳ Preenchendo Turmas...', `Analisando ${subs.length} blocos de grupos...`, 30);
                let totalM = 0, totalV = 0;
                let titularSubstituido = null;
                const resumoDia = NOMES_DIAS[codigoDiaPainel] || 'Dia da data';

                for (let i = 0; i < subs.length; i++) {
                    const regexTurno = detectarTurnoDoBloco(subs[i], i);
                    const res = await popularSubconjunto(subs[i], regexTurno, codigoDiaPainel, i, subs.length);
                    if (res.substitutoDe) titularSubstituido = res.substitutoDe;
                    if (regexTurno === REGEX_MANHA) totalM += res.adicionadas;
                    else totalV += res.adicionadas;
                }

                if (boxGraficoAnalise.style.display !== 'none') {
                    renderizarGraficoAnalise();
                }

                const duracao = ((performance.now() - t0) / 1000).toFixed(1);
                const infoSubst = titularSubstituido ? ` (Subst. ${titularSubstituido})` : '';
                if (totalM === 0 && totalV === 0) {
                    atualizarStatus('sucesso', `✅ Tudo Pronto! (${duracao}s)`, `Filtro [${resumoDia}${infoSubst}]: todas as turmas já estavam corretas.`, 100);
                } else {
                    const prefixo = criouEstrutura ? 'Estrutura criada + ' : '';
                    atualizarStatus('sucesso', `✅ Deu Certo! (${duracao}s)`, `${prefixo}+${totalM} M e +${totalV} V [${resumoDia}${infoSubst}] em ${subs.length} blocos!`, 100);
                }
            }));
            corpo.appendChild(btnRestr);

            const btnData = criarBotao('📅 Aplicar Data (5+ Blocos)', '#1565c0');
            btnData.style.flex = '1';

            btnData.addEventListener('click', () => executarComTrava(async () => {
                fecharBarraLateralEsquerdaMoodle(true);
                await expandirSecaoRestricoesSeFechada();
                const t0 = performance.now();
                sincronizarDataPainelComHoje(false);
                const partes = (inputDateRestr.value || '').split('-');
                const anoNum = parseInt(partes[0], 10);
                const mesNum = parseInt(partes[1], 10);
                const diaNum = parseInt(partes[2], 10);
                const dtValidada = (partes.length === 3 && /^\d{4}$/.test(partes[0]))
                    ? validarDataCalendario(anoNum, mesNum, diaNum)
                    : null;

                if (!dtValidada) {
                    atualizarStatus('erro', '❌ Data Inválida', 'Selecione uma data válida no calendário ao lado.', 100);
                    return;
                }

                const a = String(anoNum), m = String(mesNum), d = String(diaNum);

                ultimaDataEscolhida = { ano: anoNum, mes: mesNum, dia: diaNum };

                await aguardarListaDisponibilidade();
                let listaLinhasData = localizarTodasLinhasDeData();
                if (listaLinhasData.length === 0) {
                    await garantirLinhasDeDataNosBlocos({ ano: anoNum, mes: mesNum, dia: diaNum });
                    listaLinhasData = localizarTodasLinhasDeData();
                    if (listaLinhasData.length === 0) {
                        const criou = await criarEstruturaInicialSeNecessario();
                        if (criou) listaLinhasData = localizarTodasLinhasDeData();
                    }
                }

                if (listaLinhasData.length === 0) {
                    atualizarStatus('erro', '❌ Deu Errado!', 'Nenhuma linha de data encontrada na seção "Restringir acesso".', 100);
                    return;
                }

                let atualizados = 0;
                for (let i = 0; i < listaLinhasData.length; i++) {
                    const b = listaLinhasData[i];
                    const perc = Math.round(((i + 1) / listaLinhasData.length) * 100);
                    atualizarStatus('executando', `⏳ Atualizando Data ${i + 1} de ${listaLinhasData.length}...`, `Aplicando ${d}/${m}/${a} (${perc}%)...`, perc);

                    const { selDia, selMes, selAno } = extrairSelectsDaLinhaData(b);

                    if (selDia && selMes && selAno) {
                        const okAno = definirSelectPorNumero(selAno, anoNum) || ((selAno.value = a) === a && selAno.value === a);
                        selAno.dispatchEvent(new Event('change', { bubbles: true }));
                        await new Promise(r => setTimeout(r, 80));

                        const okMes = definirSelectPorNumero(selMes, mesNum) || ((selMes.value = m) === m && selMes.value === m);
                        selMes.dispatchEvent(new Event('change', { bubbles: true }));
                        await new Promise(r => setTimeout(r, 80));

                        const okDia = definirSelectPorNumero(selDia, diaNum) || ((selDia.value = d) === d && selDia.value === d);
                        selDia.dispatchEvent(new Event('change', { bubbles: true }));
                        if (okAno && okMes && okDia) atualizados++;
                        await new Promise(r => setTimeout(r, 180));
                    }
                }

                await garantirLinhasDeDataNosBlocos({ ano: anoNum, mes: mesNum, dia: diaNum });
                forcarDataNoJsonOculto(anoNum, mesNum, diaNum);
                await new Promise(r => setTimeout(r, 450));
                forcarDataNoJsonOculto(anoNum, mesNum, diaNum);

                const codDia = obterCodigoDiaDeData(dtValidada.obj);
                const duracao = ((performance.now() - t0) / 1000).toFixed(1);
                if (atualizados > 0) {
                    atualizarStatus('sucesso', `✅ Deu Certo! (${duracao}s)`, `Todas as ${atualizados} datas alteradas para ${d}/${m}/${a} (${NOMES_DIAS[codDia] || 'Fim de semana'})!`, 100);
                } else {
                    atualizarStatus('erro', '❌ Falha ao Alterar', 'Não foi possível modificar os seletores de data desta página.', 100);
                }
            }));

            linhaData.appendChild(inputDateRestr);
            linhaData.appendChild(btnData);
            corpo.appendChild(linhaData);
        }

        // =====================================================================
        // MÓDULO 2.5: BLOQUEIO DE FÓRUNS (ABERTURA E ENCERRAMENTO)
        // =====================================================================
        const ehPaginaForumView =
            /\/mod\/forum\/view\.php/i.test(window.location.pathname) ||
            Boolean(document.querySelector('[id^="discussion-list-"], table.discussion-list, [data-region="discussion-list-item"]'));
        const ehPaginaCursoMoodle = /\/course\/(view|section)\.php/i.test(window.location.pathname);

        if (ehPaginaForumView || (ehPaginaCursoMoodle && !tabelaParticipantes && !secaoRestricoes)) {
            const linhaForuns = document.createElement('div');
            linhaForuns.style.cssText = 'display:flex; gap:5px; align-items:center; flex-wrap:wrap;';

            const inputDataForuns = criarInputDataPainel();
            inputDataForuns.title = 'Data do encontro para manter aberta (padrão Hoje; edite se quiser bloquear em relação a outra data)';

            const btnBloquearForuns = criarBotao('🔒 Bloquear Fóruns', '#b91c1c');
            async function abrirGerenciadorForunsDoPainel(modoInicial) {
                return executarComTrava(async () => {
                    if (!usuarioEstaLogadoNoMoodle()) {
                        atualizarStatus('erro', '🔒 Login Necessário', 'Faça login na plataforma Demà Digital antes de gerenciar os fóruns.', 100);
                        return;
                    }

                    const dtRef = obterDataDoPainel(true);
                    if (!dtRef) {
                        atualizarStatus('erro', '📅 Data Inválida', 'Informe uma data válida antes de gerenciar os fóruns.', 100);
                        return;
                    }
                    const dataRefISO = `${dtRef.ano}-${String(dtRef.mes).padStart(2, '0')}-${String(dtRef.dia).padStart(2, '0')}`;
                    const dataRefBR = `${String(dtRef.dia).padStart(2, '0')}/${String(dtRef.mes).padStart(2, '0')}/${dtRef.ano}`;

                    let sesskey = obterSesskeyMoodle(document);
                    atualizarStatus('executando', '🔍 Localizando Fóruns...', `Referência: ${dataRefBR}. Buscando Abertura e Encerramento...`, 12);

                    const { foruns } = await descobrirForunsAlvoNaPaginaAtual();
                    if (!foruns || foruns.length === 0) {
                        atualizarStatus(
                            'erro',
                            '⚠️ Fóruns Não Encontrados',
                            'Não foram encontrados "Fórum de Abertura" nem "A mudança começa aqui e agora" nesta página.',
                            100
                        );
                        return;
                    }

                    const trilhaCurso = extrairTrilhaBreadcrumb(document);
                    const cursoNome = trilhaCurso.length > 1 ? trilhaCurso[1] : '';
                    let turmaPagina = '';
                    const selGrupoPagina = document.querySelector('select[name="group"], #group_select');
                    if (selGrupoPagina && selGrupoPagina.selectedIndex >= 0) {
                        const txtGrupo = (selGrupoPagina.options[selGrupoPagina.selectedIndex].textContent || '').trim();
                        if (txtGrupo && !/todos os participantes/i.test(txtGrupo)) turmaPagina = txtGrupo;
                    }
                    const itens = [];

                    for (let i = 0; i < foruns.length; i++) {
                        const f = foruns[i];
                        const percLeitura = 18 + Math.round(((i + 1) / foruns.length) * 62);
                        atualizarStatus('executando', `📂 Lendo Fórum ${i + 1}/${foruns.length}...`, f.titulo, percLeitura);

                        const { titulo, sesskey: sessF, discussoes } = await carregarTodasDiscussoesDoForum(f.url, f.docInicial || null);
                        if (!sesskey && sessF) sesskey = sessF;
                        const nomeForumReal = titulo || f.titulo || 'Fórum';
                        (discussoes || []).forEach(d => {
                            itens.push(Object.assign({}, d, {
                                nomeForum: nomeForumReal,
                                tipoForum: f.tipo,
                                cursoNome,
                                turmaPagina
                            }));
                        });
                    }

                    if (!sesskey) {
                        atualizarStatus('erro', '🔒 Sessão Inválida', 'Sesskey não encontrada. Recarregue a página (F5) e tente novamente.', 100);
                        return;
                    }

                    const abertos = itens.filter(it => !it.jaBloqueada).length;
                    const bloqueados = itens.length - abertos;
                    atualizarStatus(
                        'pronto',
                        modoInicial === 'desbloquear' ? '🔓 Selecione o que desbloquear' : '🔒 Selecione o que bloquear',
                        `${itens.length} tópico(s): ${abertos} aberto(s) e ${bloqueados} bloqueado(s).`,
                        100
                    );

                    abrirGerenciadorForuns({
                        dataRefISO,
                        dataRefBR,
                        itens,
                        sesskey,
                        modoInicial,
                        aoAtualizarStatusPainel: atualizarStatus
                    });
                });
            }

            btnBloquearForuns.title = ehPaginaForumView
                ? 'Abre a lista de tópicos deste fórum para escolher o que bloquear'
                : 'Localiza Fórum de Abertura e A Mudança Começa Aqui e Agora e abre a lista para escolher o que bloquear';
            btnBloquearForuns.addEventListener('click', () => abrirGerenciadorForunsDoPainel('bloquear'));

            const btnDesbloquearForuns = criarBotao('🔓 Desbloquear Fóruns', '#0f766e');
            btnDesbloquearForuns.title = 'Abre a lista de tópicos bloqueados para escolher o que desbloquear';
            btnDesbloquearForuns.addEventListener('click', () => abrirGerenciadorForunsDoPainel('desbloquear'));

            linhaForuns.appendChild(inputDataForuns);
            linhaForuns.appendChild(btnBloquearForuns);
            linhaForuns.appendChild(btnDesbloquearForuns);
            corpo.appendChild(linhaForuns);

            async function executarAplicarPrazoForuns(filtroTurmaInicial) {
                return executarComTrava(async () => {
                    if (!usuarioEstaLogadoNoMoodle()) {
                        atualizarStatus('erro', '🔒 Login Necessário', 'Faça login na plataforma Demà Digital antes de configurar prazos.', 100);
                        return;
                    }

                    const dtRef = obterDataDoPainel(true);
                    if (!dtRef) {
                        atualizarStatus('erro', '📅 Data Inválida', 'Informe uma data válida no seletor antes de continuar.', 100);
                        return;
                    }
                    const dataRefISO = `${dtRef.ano}-${String(dtRef.mes).padStart(2, '0')}-${String(dtRef.dia).padStart(2, '0')}`;
                    const dataRefBR = `${String(dtRef.dia).padStart(2, '0')}/${String(dtRef.mes).padStart(2, '0')}/${dtRef.ano}`;

                    let sesskey = obterSesskeyMoodle(document);
                    atualizarStatus('executando', '🔍 Lendo Fóruns e Horários...', 'Buscando Abertura e A mudança começa aqui e agora...', 15);

                    const { foruns } = await descobrirForunsAlvoNaPaginaAtual();
                    if (!foruns || foruns.length === 0) {
                        atualizarStatus(
                            'erro',
                            '⚠️ Fóruns Não Encontrados',
                            'Não foram encontrados "Fórum de Abertura" nem "A mudança começa aqui e agora" nesta página.',
                            100
                        );
                        return;
                    }

                    const todosItens = [];
                    const cacheMetadadosPorForumId = new Map();
                    const trilhaCurso = extrairTrilhaBreadcrumb(document);
                    const cursoNome = trilhaCurso.length > 1 ? trilhaCurso[1] : '';
                    let turmaPagina = '';
                    const selGrupoPagina = document.querySelector('select[name="group"], #group_select');
                    if (selGrupoPagina && selGrupoPagina.selectedIndex >= 0) {
                        const txtGrupo = (selGrupoPagina.options[selGrupoPagina.selectedIndex].textContent || '').trim();
                        if (txtGrupo && !/todos os participantes/i.test(txtGrupo)) turmaPagina = txtGrupo;
                    }

                    for (let i = 0; i < foruns.length; i++) {
                        const f = foruns[i];
                        const percLeitura = 20 + Math.round(((i + 1) / foruns.length) * 55);
                        atualizarStatus('executando', `📂 Analisando Fórum ${i + 1}/${foruns.length}...`, f.titulo, percLeitura);

                        const { titulo, sesskey: sessF, discussoes } = await carregarTodasDiscussoesDoForum(f.url, f.docInicial || null);
                        if (!sesskey && sessF) sesskey = sessF;
                        const nomeForumReal = titulo || f.titulo || 'Fórum';

                        const forumIdsUnicos = Array.from(new Set(discussoes.map(d => d.forumId).filter(id => id > 0)));
                        for (const fId of forumIdsUnicos) {
                            if (!cacheMetadadosPorForumId.has(fId) && sesskey) {
                                const metaMap = await buscarMetadadosDiscussoesForumAjax(fId, sesskey);
                                cacheMetadadosPorForumId.set(fId, metaMap);
                            }
                        }

                        discussoes.forEach(d => {
                            const metaMap = cacheMetadadosPorForumId.get(d.forumId);
                            const meta = metaMap ? metaMap.get(d.discussionId) : null;
                            const createdTs = d.createdTimestamp || (meta && meta.created) || 0;
                            const temPrazoFinal = Boolean(d.temPrazo || (meta && meta.temPrazo));
                            const turnoRecalc = detectarTurnoDiscussaoForum(d.titulo, createdTs);
                            let dataISOFinal = d.dataISO;
                            if (!dataISOFinal && createdTs > 946684800) {
                                dataISOFinal = formatarDataLocalYYYYMMDD(new Date(createdTs * 1000));
                            }
                            todosItens.push({
                                ...d,
                                firstPostId: (meta && meta.firstPostId) || d.firstPostId || 0,
                                createdTimestamp: createdTs,
                                dataISO: dataISOFinal,
                                temPrazo: temPrazoFinal,
                                turnoSugerido: turnoRecalc.turno,
                                origemTurno: turnoRecalc.origem,
                                horaPostagemTexto: turnoRecalc.horaTexto,
                                nomeForum: nomeForumReal,
                                cursoNome,
                                turmaPagina,
                                tipoForum: f.tipo
                            });
                        });
                    }

                    if (!sesskey) {
                        atualizarStatus('erro', '🔒 Sessão Inválida', 'Sesskey não encontrada. Recarregue a página (F5) e tente novamente.', 100);
                        return;
                    }

                    const rotuloTurno = filtroTurmaInicial === 'tarde' ? 'Tarde (V)' : 'Manhã (M)';
                    atualizarStatus('pronto', `⏰ Selecione os Tópicos — ${rotuloTurno}`, 'Revise os tópicos e clique em Aplicar Prazo.', 100);
                    abrirPopupPrazoForuns({
                        dataRefISO,
                        dataRefBR,
                        todosItens,
                        sesskey,
                        filtroTurmaInicial,
                        aoAtualizarStatusPainel: atualizarStatus
                    });
                });
            }

            const linhaBotoesPrazo = document.createElement('div');
            linhaBotoesPrazo.style.cssText = 'display:flex; gap:5px;';

            const btnPrazoManha = criarBotao('⏰ Prazo Manhã (M)', '#1d4ed8');
            btnPrazoManha.title = 'Aplica "Com prazo" (08:00–12:00) somente nas turmas da manhã (código M)';
            btnPrazoManha.addEventListener('click', () => executarAplicarPrazoForuns('manha'));

            const btnPrazoTarde = criarBotao('⏰ Prazo Tarde (V)', '#e65100');
            btnPrazoTarde.title = 'Aplica "Com prazo" (14:00–18:00) somente nas turmas da tarde (código V)';
            btnPrazoTarde.addEventListener('click', () => executarAplicarPrazoForuns('tarde'));

            linhaBotoesPrazo.appendChild(btnPrazoManha);
            linhaBotoesPrazo.appendChild(btnPrazoTarde);
            corpo.appendChild(linhaBotoesPrazo);
        }

        const ehPaginaForumPost =
            /\/mod\/forum\/post\.php/i.test(window.location.pathname) ||
            Boolean(document.querySelector('form#mformforum select[name="timestart[day]"]'));

        if (ehPaginaForumPost && !tabelaParticipantes && !secaoRestricoes) {
            const boxPostPrazo = document.createElement('div');
            boxPostPrazo.style.cssText = 'display:flex; flex-direction:column; gap:5px;';

            const linhaPost = document.createElement('div');
            linhaPost.style.cssText = 'display:flex; gap:6px; align-items:center; justify-content:space-between;';

            const lblDataPost = document.createElement('span');
            lblDataPost.textContent = '📅 Data do prazo:';
            lblDataPost.style.cssText = 'font-size:11.5px; font-weight:bold; color:#1e293b;';

            const inputDataPost = criarInputDataPainel();
            inputDataPost.title = 'Data para preencher em Início e Fim da exibição neste formulário';

            const btnManhaPost = criarBotao('☀️ Manhã 08–12', '#001ae6');
            btnManhaPost.style.fontSize = '11px';
            btnManhaPost.style.padding = '7px 6px';
            btnManhaPost.addEventListener('click', () => {
                const form = document.querySelector('form#mformforum, form[action*="post.php"]');
                const dt = obterDataDoPainel();
                const res = aplicarHorarioNoFormularioForumDOM(form, {
                    ano: dt.ano,
                    mes: dt.mes,
                    dia: dt.dia,
                    turno: 'manha',
                    disparoEventos: true
                });
                if (res.ok) {
                    const br = `${String(dt.dia).padStart(2, '0')}/${String(dt.mes).padStart(2, '0')}/${dt.ano}`;
                    atualizarStatus('sucesso', '☀️ Prazo Manhã Definido', `${br} • 08:00 às 12:00 aplicado no formulário.`, 100);
                } else {
                    atualizarStatus('erro', '⚠️ Campo Indisponível', res.erro || 'Expanda o formulário avançado do tópico.', 100);
                }
            });

            const btnTardePost = criarBotao('🌇 Tarde 14–18', '#e65100');
            btnTardePost.style.fontSize = '11px';
            btnTardePost.style.padding = '7px 6px';
            btnTardePost.addEventListener('click', () => {
                const form = document.querySelector('form#mformforum, form[action*="post.php"]');
                const dt = obterDataDoPainel();
                const res = aplicarHorarioNoFormularioForumDOM(form, {
                    ano: dt.ano,
                    mes: dt.mes,
                    dia: dt.dia,
                    turno: 'tarde',
                    disparoEventos: true
                });
                if (res.ok) {
                    const br = `${String(dt.dia).padStart(2, '0')}/${String(dt.mes).padStart(2, '0')}/${dt.ano}`;
                    atualizarStatus('sucesso', '🌇 Prazo Tarde Definido', `${br} • 14:00 às 18:00 aplicado no formulário.`, 100);
                } else {
                    atualizarStatus('erro', '⚠️ Campo Indisponível', res.erro || 'Expanda o formulário avançado do tópico.', 100);
                }
            });

            linhaPost.appendChild(lblDataPost);
            linhaPost.appendChild(inputDataPost);
            boxPostPrazo.appendChild(linhaPost);

            const linhaPostBtns = document.createElement('div');
            linhaPostBtns.style.cssText = 'display:flex; gap:5px;';
            linhaPostBtns.appendChild(btnManhaPost);
            linhaPostBtns.appendChild(btnTardePost);
            boxPostPrazo.appendChild(linhaPostBtns);

            corpo.appendChild(boxPostPrazo);
        }

        // =====================================================================
        // MÓDULO 3: CENTRAL DE FALTAS (MOODLE -> .XLS -> FERIADOS -> PORTAL)
        // =====================================================================
        let aguardandoCentralFaltasTimer = null;

        function extrairContextoEncontroMoodle() {
            const candidatos = [
                document.querySelector('#page-navbar nav[aria-label="Barra de navegação"] ol.breadcrumb a[href*="course/view.php?id="]'),
                document.querySelector('ol.breadcrumb a[href*="course/view.php?id="]'),
                document.querySelector('#page-navbar ol.breadcrumb li.breadcrumb-item:nth-child(2) > a'),
                document.querySelector('#page-navbar ol.breadcrumb li.breadcrumb-item:nth-child(2) > span'),
                document.querySelector('#page-navbar ol.breadcrumb li.breadcrumb-item:nth-child(2)')
            ];
            const linkCursoBreadcrumb = candidatos.find(el => {
                if (!el) return false;
                const t = (el.textContent || '').trim();
                return Boolean(t) && !/^(p[aá]gina\s+inicial|painel|meus\s+cursos|cursos|unidade\s+bojador|home|dashboard)$/i.test(t);
            }) || null;
            const codigoEncontro = linkCursoBreadcrumb ? (linkCursoBreadcrumb.textContent || '').trim() : '';
            const tituloEncontro = linkCursoBreadcrumb ? (linkCursoBreadcrumb.getAttribute('title') || '').trim() : '';
            const dt = obterDataDoPainel();
            const dataAulaISO = `${dt.ano}-${String(dt.mes).padStart(2, '0')}-${String(dt.dia).padStart(2, '0')}`;
            return { codigoEncontro, tituloEncontro, dataAulaISO };
        }

        const ctxInicialEncontro = extrairContextoEncontroMoodle();
        const btnCentralFaltas = document.createElement('button');
        btnCentralFaltas.type = 'button';
        btnCentralFaltas.textContent = ctxInicialEncontro.codigoEncontro
            ? `📋 Lançar Faltas • ${ctxInicialEncontro.codigoEncontro}`
            : '📋 Lançar Faltas (Portal)';
        btnCentralFaltas.title = 'Captura o código do encontro atual e abre a Central de Faltas (.xls + Feriados + Portal do Professor)';
        btnCentralFaltas.style.cssText = `
            background: #0f766e; color: #ffffff; border: 1px solid #0d9488;
            padding: 10px 12px; border-radius: 6px; cursor: pointer;
            font-weight: bold; font-size: 12px; text-align: center; width: 100%;
            transition: opacity 0.2s ease;
        `;
        btnCentralFaltas.addEventListener('click', async () => {
            const ctx = extrairContextoEncontroMoodle();
            if (ctx.codigoEncontro && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(ctx.codigoEncontro).catch(() => {});
            }
            try {
                window.postMessage({
                    canal: 'DEMA_ABRIR_CENTRAL_FALTAS',
                    contexto: ctx
                }, obterTargetOriginSeguro());
            } catch (e) {}

            if (aguardandoCentralFaltasTimer) clearTimeout(aguardandoCentralFaltasTimer);
            aguardandoCentralFaltasTimer = setTimeout(() => {
                aguardandoCentralFaltasTimer = null;
                const infoCod = ctx.codigoEncontro ? `Código "${ctx.codigoEncontro}" copiado.` : 'Nenhum código encontrado no breadcrumb.';
                atualizarStatus('pronto', '📋 Use a Extensão Chrome', `${infoCod} Abra a Central pelo ícone da extensão na barra do navegador.`);
            }, 600);
        });
        corpo.appendChild(btnCentralFaltas);

        corpo.appendChild(visorContainer);
        corpo.appendChild(rodapeBaseInfo);

        const diaHojeCodigo = obterCodigoDiaDeData(new Date());
        if (secaoRestricoes && verificarSeEhPeNaEstrada()) {
            atualizarStatus('erro', '⛔ Bloco "Pé na Estrada" Detectado!', 'Atenção: Este bloco normalmente NÃO leva restrição de acesso.');
        } else if (ehPaginaForumPost) {
            atualizarStatus(
                'pronto',
                '⏰ Prazo Rápido no Tópico',
                'Use Manhã (08:00–12:00) ou Tarde (14:00–18:00) no formulário ou aqui no painel.'
            );
        } else if (ehPaginaForumView) {
            atualizarStatus(
                'pronto',
                '🔒 Fóruns: Bloqueio e Prazo',
                'Bloqueie tópicos antigos ou clique em "⏰ Aplicar Prazo" (08–12 / 14–18).'
            );
        } else if (/\/course\/(?:modedit|editsection)\.php/i.test(location.pathname + location.search)) {
            atualizarStatus(
                'pronto',
                '✏️ Edição de Atividade',
                'Edite e salve normalmente. Para vídeos, use o auditor 🐼 no topo do painel.'
            );
        } else if (!tabelaParticipantes && !secaoRestricoes) {
            atualizarStatus(
                'pronto',
                '📋 Pronto para Lançar Faltas',
                'Clique em "Lançar Faltas" acima ou use 🐼 no topo para auditar vídeos.'
            );
        } else {
            atualizarStatus(
                'pronto',
                '🟢 Status: Pronto para Uso',
                `Dia de referência: ${NOMES_DIAS[diaHojeCodigo] || '2ª Feira'} (+ .0M/.0V).`
            );
        }

        document.body.appendChild(painel);
        if (window.DEMA_PANEL_DRAG && typeof window.DEMA_PANEL_DRAG.ativar === 'function') {
            controleArraste = window.DEMA_PANEL_DRAG.ativar(painel, header, 'dema_moodle_painel_pos_v1');
        }
        injetarBotoesAuditoriaNosEncontrosDaPagina();
        inicializarControlesPrazoNoFormularioMoodle(obterDataDoPainel, atualizarStatus);
        return true;
    }

    if (!iniciarPainel()) {
        const obs = new MutationObserver(() => {
            if (iniciarPainel()) obs.disconnect();
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });
        setTimeout(() => obs.disconnect(), 15000);
    }
})();
