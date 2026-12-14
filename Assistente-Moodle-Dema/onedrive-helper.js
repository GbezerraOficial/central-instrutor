(function () {
    'use strict';

    if (window.__DEMA_ONEDRIVE_HELPER__) return;
    window.__DEMA_ONEDRIVE_HELPER__ = true;

    const fp = window.DEMA_FALTAS_PARSER;
    const CHAVE_CONTEXTO_MOODLE = 'dema_faltas_contexto_moodle';
    const CHAVE_ONEDRIVE_PAINEL_MIN = 'dema_onedrive_painel_minimizado';

    let codigoAlvo = '';
    let dataAlvoISO = '';
    let painelFechadoManual = false;
    let observerGrid = null;
    let timerScan = null;
    let varreduraEmCurso = false;

    const esperar = (ms) => new Promise(r => setTimeout(r, ms));

    function elementoEstaVisivel(el) {
        if (!el || !el.isConnected) return false;
        try {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
        } catch (e) {}
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    }

    function clicarElementoFluent(el, apenasSimples = false) {
        if (!el) return;
        try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (e) {}
        if (!apenasSimples) {
            try { el.click(); return; } catch (e) {}
        }
        const opts = { bubbles: true, cancelable: true, view: window };
        try { el.dispatchEvent(new PointerEvent('pointerdown', { ...opts, button: 0, pointerId: 1 })); } catch (e) {}
        try { el.dispatchEvent(new MouseEvent('mousedown', { ...opts, button: 0, buttons: 1 })); } catch (e) {}
        try { el.dispatchEvent(new PointerEvent('pointerup', { ...opts, button: 0, pointerId: 1 })); } catch (e) {}
        try { el.dispatchEvent(new MouseEvent('mouseup', { ...opts, button: 0 })); } catch (e) {}
        try { el.click(); } catch (e) {}
    }

    function extrairInfoDocAspx(urlAtual = window.location.href) {
        try {
            const u = new URL(urlAtual);
            if (!/\/_layouts\/15\/Doc\.aspx$/i.test(u.pathname)) return null;
            const sourcedocRaw = (u.searchParams.get('sourcedoc') || '').trim();
            const guid = sourcedocRaw.replace(/[{}]/g, '').trim();
            if (!guid) return null;

            const pathLimpo = u.pathname.replace(/^\/:[a-z]:\/[a-z](?=\/)/i, '');
            const idxLayouts = pathLimpo.toLowerCase().indexOf('/_layouts/15/');
            const sitePrefix = idxLayouts > 0 ? pathLimpo.slice(0, idxLayouts) : '';
            const nomeArquivo = (u.searchParams.get('file') || '').trim();
            const urlDownload = `${u.origin}${sitePrefix}/_layouts/15/download.aspx?UniqueId=${encodeURIComponent(guid)}`;
            return {
                guid,
                sitePrefix,
                nomeArquivo,
                urlDownload
            };
        } catch (e) {
            return null;
        }
    }

    function construirUrlDownloadPastaOneDrive(nomeArquivo, urlAtual = window.location.href) {
        const nomeLimpo = String(nomeArquivo || '').trim();
        if (!nomeLimpo) return '';
        try {
            const u = new URL(urlAtual);
            if (/\/_layouts\/15\/Doc\.aspx$/i.test(u.pathname)) return '';
            const folderPath = (u.searchParams.get('id') || u.searchParams.get('RootFolder') || '').trim();
            if (!folderPath || !folderPath.startsWith('/')) return '';

            const mSite = folderPath.match(/^(\/(?:personal|sites|teams)\/[^/]+)\//i);
            const listUrlParam = (u.searchParams.get('listurl') || '').trim();
            const mSiteList = listUrlParam.match(/^(\/(?:personal|sites|teams)\/[^/]+)/i);
            const sitePrefix = (mSite && mSite[1]) || (mSiteList && mSiteList[1]) || '';
            const sourceUrl = `${folderPath.replace(/\/+$/, '')}/${nomeLimpo}`;
            return `${u.origin}${sitePrefix}/_layouts/15/download.aspx?SourceUrl=${encodeURIComponent(sourceUrl)}`;
        } catch (e) {
            return '';
        }
    }

    function extrairNomeContentDisposition(headerVal, fallback) {
        if (headerVal) {
            const mUtf8 = headerVal.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
            if (mUtf8 && mUtf8[1]) {
                try { return decodeURIComponent(mUtf8[1].trim().replace(/^["']|["']$/g, '')); } catch (e) {}
            }
            const mNormal = headerVal.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
            if (mNormal && mNormal[1]) {
                return mNormal[1].trim();
            }
        }
        return fallback || 'relatorio-faltas.xls';
    }

    async function baixarArquivoViaUrlDireta(urlDownload, nomeFallback, fetchImpl = fetch) {
        if (!urlDownload) return { ok: false, motivo: 'URL vazia' };
        try {
            const res = await fetchImpl(urlDownload, {
                credentials: 'include',
                cache: 'no-store'
            });
            const urlResp = String(res.url || '');
            if (!res.ok || /login\.microsoftonline|AccessDenied|error\.aspx/i.test(urlResp)) {
                return { ok: false, motivo: `HTTP ${res.status}` };
            }
            const blob = await res.blob();
            if (!blob || blob.size === 0) {
                return { ok: false, motivo: 'Arquivo vazio' };
            }

            const ct = String(res.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('text/html') || ct === '') {
                const amostra = await blob.slice(0, 4096).text();
                const pareceErroSp =
                    (/s4-workspace|AccessDenied|aadcdn\.msftauth|Sign in to your account|\/_layouts\/15\//i.test(amostra)) &&
                    !(/table-users|Alunos\s+ausentes/i.test(amostra));
                if (pareceErroSp) {
                    return { ok: false, motivo: 'Página HTML do SharePoint em vez do arquivo' };
                }
            }

            const cd = res.headers.get('content-disposition') || '';
            const nomeFinal = extrairNomeContentDisposition(cd, nomeFallback);
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = nomeFinal;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 4000);
            return { ok: true, nomeArquivo: nomeFinal, bytes: blob.size };
        } catch (err) {
            return { ok: false, motivo: (err && err.message) || 'Falha no fetch' };
        }
    }

    function deveExibirHelper() {
        return !painelFechadoManual;
    }

    function obterGridPrincipal() {
        return document.querySelector('[role="main"] [role="grid"][data-automationid="list-content"]') ||
            document.querySelector('[role="grid"][data-automationid="list-content"]') ||
            document.querySelector('[role="main"] [role="grid"]') ||
            document.querySelector('[role="grid"]');
    }

    function obterContainerScroll() {
        const direto = document.querySelector('div[data-automationid="spgrid"][data-is-scrollable="true"]');
        if (direto) return direto;
        const grid = obterGridPrincipal();
        let el = grid ? grid.parentElement : null;
        while (el && el !== document.body) {
            const st = window.getComputedStyle(el);
            if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
                return el;
            }
            el = el.parentElement;
        }
        return null;
    }

    function extrairNomeArquivoDaLinha(row) {
        const heroEl = row.querySelector('[role="rowheader"] [data-id="heroField"], [role="rowheader"] [role="button"], [data-automationid="FieldRenderer-name"]');
        if (heroEl) {
            return (heroEl.getAttribute('title') || heroEl.textContent || '').replace(/\s+/g, ' ').trim();
        }
        return (row.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function obterLinhasCorrespondentes(alvoCustom = null) {
        const bruto = String(alvoCustom !== null ? alvoCustom : codigoAlvo || '').trim();
        if (!bruto) return [];
        const codigoNorm = fp ? fp.normalizarTexto(bruto) : bruto.toUpperCase();
        const codigoCompacto = fp ? fp.compactarSemEspacos(bruto) : bruto.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!codigoNorm && !codigoCompacto) return [];

        const grid = obterGridPrincipal();
        const rows = grid
            ? Array.from(grid.querySelectorAll('[role="row"]'))
            : Array.from(document.querySelectorAll('[role="grid"] [role="row"]'));

        const exatos = [];
        const aproximados = [];

        rows.forEach(row => {
            if (row.querySelector('[role="columnheader"]')) return;
            const nomeArquivo = extrairNomeArquivoDaLinha(row);
            if (!/\.xls/i.test(nomeArquivo)) return;

            const nomeNorm = fp ? fp.normalizarTexto(nomeArquivo) : nomeArquivo.toUpperCase();
            const nomeCompacto = fp ? fp.compactarSemEspacos(nomeArquivo) : nomeArquivo.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const prefixoNorm = nomeNorm.split(/\s+\d{2}\s+\d{2}\s+\d{4}/)[0].trim();

            if (prefixoNorm === codigoNorm || nomeNorm.startsWith(codigoNorm + ' ')) {
                exatos.push({ row, nomeArquivo });
            } else if ((codigoNorm && nomeNorm.includes(codigoNorm)) || (codigoCompacto && nomeCompacto.includes(codigoCompacto))) {
                aproximados.push({ row, nomeArquivo });
            }
        });

        return exatos.length > 0 ? exatos : aproximados;
    }

    function limparDestaques() {
        document.querySelectorAll('[data-dema-match="1"]').forEach(el => {
            el.style.outline = '';
            el.style.boxShadow = '';
            el.style.backgroundColor = '';
            el.removeAttribute('data-dema-match');
        });
    }

    function destacarMatches(matches) {
        limparDestaques();
        matches.forEach(({ row }) => {
            row.setAttribute('data-dema-match', '1');
            row.style.boxShadow = 'inset 0 0 0 2px #22c55e';
            row.style.backgroundColor = 'rgba(34, 197, 94, 0.22)';
        });
    }

    async function varrerListaVirtualizada(codigo) {
        if (varreduraEmCurso) return obterLinhasCorrespondentes(codigo);
        let matches = obterLinhasCorrespondentes(codigo);
        if (matches.length > 0) return matches;

        const scroller = obterContainerScroll();
        if (!scroller) return [];

        varreduraEmCurso = true;
        const statusEl = document.getElementById('dema-od-status');
        try {
            const passo = Math.max(280, Math.floor((scroller.clientHeight || 600) * 0.72));
            const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
            const posicoes = [0];
            for (let y = passo; y <= maxScroll; y += passo) posicoes.push(y);
            if (maxScroll > 0 && posicoes[posicoes.length - 1] !== maxScroll) posicoes.push(maxScroll);

            for (let i = 0; i < posicoes.length; i++) {
                if (statusEl) statusEl.textContent = `🔎 Varrendo pasta (${Math.round(((i + 1) / posicoes.length) * 100)}%)...`;
                scroller.scrollTop = posicoes[i];
                scroller.dispatchEvent(new Event('scroll', { bubbles: true }));
                await esperar(250);
                matches = obterLinhasCorrespondentes(codigo);
                if (matches.length > 0) {
                    matches[0].row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return matches;
                }
            }
            return [];
        } finally {
            varreduraEmCurso = false;
        }
    }

    function pesquisarNaBarraOneDrive(codigo) {
        const inputs = Array.from(document.querySelectorAll('[role="search"] input[type="search"][role="combobox"], [role="search"] input[type="search"], input[type="search"]'));
        const visivel = inputs.find(inp => {
            const r = inp.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        }) || inputs[0];
        if (!visivel) return false;

        const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
        visivel.focus();
        if (desc && desc.set) desc.set.call(visivel, codigo);
        else visivel.value = codigo;
        visivel.dispatchEvent(new Event('input', { bubbles: true }));
        visivel.dispatchEvent(new Event('change', { bubbles: true }));
        visivel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        visivel.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        return true;
    }

    function encontrarComandoDownload() {
        const menusAbertos = Array.from(document.querySelectorAll('[role="menu"]')).filter(elementoEstaVisivel);
        for (const menu of menusAbertos) {
            const itemMenu = menu.querySelector('button[role="menuitem"][data-automationid="downloadCommand"], [data-automationid="downloadCommand"]');
            if (itemMenu) return itemMenu;
            const itensTexto = Array.from(menu.querySelectorAll('[role="menuitem"], button'));
            const achadoTxt = itensTexto.find(b => {
                const txt = (b.textContent || '').trim();
                const aria = (b.getAttribute('aria-label') || '').trim();
                const name = (b.getAttribute('name') || '').trim();
                return /^(baixar|download)$/i.test(txt) || /^(baixar|download)$/i.test(aria) || /^(baixar|download)$/i.test(name);
            });
            if (achadoTxt) return achadoTxt;
        }

        const barraItem = Array.from(document.querySelectorAll(
            'button[role="menuitem"][data-automationid="downloadCommand"], [data-automationid="downloadCommand"]'
        )).find(elementoEstaVisivel);
        if (barraItem) return barraItem;

        const candidatos = Array.from(document.querySelectorAll('button, [role="menuitem"], a[role="menuitem"]'));
        return candidatos.find(b => {
            if (!elementoEstaVisivel(b)) return false;
            const autoId = (b.getAttribute('data-automationid') || '').toLowerCase();
            if (autoId === 'downloadcommand' || autoId === 'download') return true;
            const txt = (b.textContent || '').trim();
            const aria = (b.getAttribute('aria-label') || '').trim();
            const name = (b.getAttribute('name') || '').trim();
            return /^(baixar|download)$/i.test(txt) || /^(baixar|download)$/i.test(aria) || /^(baixar|download)$/i.test(name);
        }) || null;
    }

    async function aguardarComandoDownload(timeoutMs = 1800) {
        const inicio = Date.now();
        while (Date.now() - inicio < timeoutMs) {
            const achado = encontrarComandoDownload();
            if (achado) return achado;
            await esperar(120);
        }
        return null;
    }

    async function acionarDownloadLinha(row, statusEl, nomeArquivo = '') {
        // 0. Fast-path direto via SharePoint download.aspx?SourceUrl=... (evita bloqueio de menu Fluent)
        const urlDiretaPasta = construirUrlDownloadPastaOneDrive(nomeArquivo);
        if (urlDiretaPasta) {
            if (statusEl) statusEl.textContent = `⬇️ Baixando ${nomeArquivo || 'arquivo'}...`;
            const resDir = await baixarArquivoViaUrlDireta(urlDiretaPasta, nomeArquivo);
            if (resDir.ok) {
                if (statusEl) statusEl.textContent = `✅ Baixado: ${resDir.nomeArquivo}! Arraste para a Central de Faltas.`;
                return true;
            }
        }

        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await esperar(120);

        // Garante seleção exclusiva apenas na linha alvo
        const grid = obterGridPrincipal();
        if (grid) {
            Array.from(grid.querySelectorAll('[role="row"][aria-selected="true"]')).forEach(outra => {
                if (outra !== row) {
                    const selOutra = outra.querySelector('div[data-automationid^="row-selection-"] span[class*="checkFocusRing"]') ||
                        outra.querySelector('div[data-automationid^="row-selection-"]');
                    if (selOutra) clicarElementoFluent(selOutra, false);
                }
            });
        }

        const estaSelecionada = () => row.getAttribute('aria-selected') === 'true' || row.classList.contains('is-selected');
        if (!estaSelecionada()) {
            const alvoSelecao = row.querySelector('div[data-automationid^="row-selection-"] span[class*="checkFocusRing"]') ||
                row.querySelector('div[data-automationid^="row-selection-"]') ||
                row.querySelector('[role="checkbox"]') ||
                row;
            clicarElementoFluent(alvoSelecao, false);
            for (let i = 0; i < 8 && !estaSelecionada(); i++) {
                await esperar(120);
            }
        }

        let btnBaixar = encontrarComandoDownload();

        // 1. Tenta pelo botão "..." (Mais) VISÍVEL da barra superior de comandos DO ITEM (sem + Criar ou carregar)
        if (!btnBaixar) {
            const menubarsVisiveis = Array.from(document.querySelectorAll('[role="menubar"][data-automationid="commandbar"]'))
                .filter(elementoEstaVisivel);
            const barraItem = menubarsVisiveis.find(mb =>
                Boolean(mb.querySelector('[data-automationid="openFileCommand"], [data-automationid="shareCommand"]')) &&
                !mb.querySelector('[data-automationid="newCommand"]')
            ) || menubarsVisiveis[menubarsVisiveis.length - 1];

            const btnMaisBarra = barraItem
                ? Array.from(barraItem.querySelectorAll('button[data-automationid="more"], button[role="menuitem"][data-automationid="more"][aria-label="Mais"]')).find(elementoEstaVisivel)
                : null;

            if (btnMaisBarra) {
                clicarElementoFluent(btnMaisBarra, false);
                btnBaixar = await aguardarComandoDownload(900);
                if (!btnBaixar) {
                    clicarElementoFluent(btnMaisBarra, true);
                    btnBaixar = await aguardarComandoDownload(1000);
                }
            }
        }

        // 2. Fallback: botão inline "..." (Mais Ações) visível da própria linha
        if (!btnBaixar) {
            try { row.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); } catch (e) {}
            try { row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); } catch (e) {}
            await esperar(150);
            const candidatosLinha = Array.from(row.querySelectorAll(
                'button[data-automationid="moreActionsHeroField"], button[aria-label="Mais Ações"][data-icon-name="More"], button[data-automationid="moreActions"]'
            ));
            const btnMaisLinha = candidatosLinha.find(elementoEstaVisivel) || candidatosLinha[0];
            if (btnMaisLinha) {
                clicarElementoFluent(btnMaisLinha, false);
                btnBaixar = await aguardarComandoDownload(900);
                if (!btnBaixar) {
                    clicarElementoFluent(btnMaisLinha, true);
                    btnBaixar = await aguardarComandoDownload(1000);
                }
            }
        }

        // 3. Fallback: menu de contexto (botão direito) diretamente sobre a linha
        if (!btnBaixar) {
            const rect = row.getBoundingClientRect();
            try {
                row.dispatchEvent(new MouseEvent('contextmenu', {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    button: 2,
                    clientX: Math.round(rect.left + 80),
                    clientY: Math.round(rect.top + rect.height / 2)
                }));
            } catch (e) {}
            btnBaixar = await aguardarComandoDownload(1500);
        }

        if (btnBaixar) {
            clicarElementoFluent(btnBaixar, false);
            if (statusEl) statusEl.textContent = '⬇️ Download acionado! Arraste o arquivo baixado na Central de Faltas.';
            return true;
        }

        if (statusEl) {
            statusEl.textContent = 'Linha selecionada! Clique em "..." → "Baixar" e arraste na Central.';
        }
        return false;
    }

    function construirWidget() {
        const antigo = document.getElementById('dema-onedrive-helper');
        if (antigo) return antigo;

        const box = document.createElement('div');
        box.id = 'dema-onedrive-helper';
        box.style.cssText = `
            position: fixed; bottom: 18px; right: 18px; z-index: 999998;
            width: 330px; background: #ffffff; border: 1px solid #cbd5e1;
            border-top: 4px solid #001ae6; border-radius: 10px;
            box-shadow: 0 8px 24px rgba(15,23,42,0.22);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            font-size: 12px; color: #0f172a; padding: 10px 12px;
            display: flex; flex-direction: column; gap: 8px;
        `;

        const cab = document.createElement('div');
        cab.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px;';
        const tit = document.createElement('strong');
        tit.style.cssText = 'color:#001ae6; display:flex; align-items:center; gap:5px;';
        const grip = document.createElement('span');
        grip.textContent = '⠿';
        grip.title = 'Arraste para mover';
        grip.style.cssText = 'color:#94a3b8; font-size:13px; cursor:grab;';
        tit.appendChild(grip);
        tit.appendChild(document.createTextNode('📂 Localizador de .xls (Demà)'));
        const btnMin = document.createElement('button');
        btnMin.type = 'button';
        btnMin.textContent = '—';
        btnMin.title = 'Minimizar / Expandir painel';
        btnMin.style.cssText = 'border:none; background:#f1f5f9; color:#475569; border-radius:4px; cursor:pointer; padding:2px 7px; font-weight:bold;';
        cab.appendChild(tit);
        cab.appendChild(btnMin);

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.id = 'dema-od-codigo';
        inp.placeholder = 'Código do encontro (ex.: EMP_UB32)';
        inp.value = codigoAlvo;
        inp.style.cssText = 'width:100%; padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; box-sizing:border-box;';
        inp.addEventListener('input', () => {
            codigoAlvo = inp.value.trim();
            escanearLinhasOneDrive();
        });

        const status = document.createElement('div');
        status.id = 'dema-od-status';
        status.style.cssText = 'font-size:11.5px; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:6px 8px; line-height:1.35;';
        status.textContent = 'Informe ou capture o código do Moodle para localizar o .xls.';

        const acoes = document.createElement('div');
        acoes.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';

        const btnFocarLinha = document.createElement('button');
        btnFocarLinha.type = 'button';
        btnFocarLinha.id = 'dema-od-focar';
        btnFocarLinha.textContent = '🎯 Localizar na pasta';
        btnFocarLinha.style.cssText = 'flex:1; border:none; background:#001ae6; color:#fff; border-radius:6px; padding:7px 8px; font-weight:bold; cursor:pointer; font-size:11.5px;';

        const btnBaixar = document.createElement('button');
        btnBaixar.type = 'button';
        btnBaixar.id = 'dema-od-baixar';
        btnBaixar.textContent = '⬇️ Baixar';
        btnBaixar.style.cssText = 'flex:1; border:none; background:#15803d; color:#fff; border-radius:6px; padding:7px 8px; font-weight:bold; cursor:pointer; font-size:11.5px;';

        const btnPesquisarOD = document.createElement('button');
        btnPesquisarOD.type = 'button';
        btnPesquisarOD.id = 'dema-od-pesquisar';
        btnPesquisarOD.textContent = '🔎 Buscar na barra do OneDrive';
        btnPesquisarOD.style.cssText = 'width:100%; border:1px solid #cbd5e1; background:#f8fafc; color:#1e293b; border-radius:6px; padding:6px 8px; font-weight:bold; cursor:pointer; font-size:11.5px;';
        btnPesquisarOD.addEventListener('click', () => {
            if (!codigoAlvo) return;
            const ok = pesquisarNaBarraOneDrive(codigoAlvo);
            if (!ok) {
                status.textContent = 'Caixa de pesquisa do OneDrive não encontrada nesta página.';
            }
        });

        const btnCentral = document.createElement('button');
        btnCentral.type = 'button';
        btnCentral.textContent = '📋 Abrir Central de Faltas';
        btnCentral.style.cssText = 'width:100%; border:none; background:#0f766e; color:#fff; border-radius:6px; padding:7px 8px; font-weight:bold; cursor:pointer; font-size:11.5px;';
        btnCentral.addEventListener('click', () => {
            chrome.runtime.sendMessage({
                tipo: 'ABRIR_CENTRAL_FALTAS',
                contexto: codigoAlvo ? { codigoEncontro: codigoAlvo, dataAulaISO: dataAlvoISO } : null
            });
        });

        btnFocarLinha.addEventListener('click', async () => {
            if (!codigoAlvo) return;
            const matches = await varrerListaVirtualizada(codigoAlvo);
            if (matches.length > 0) {
                destacarMatches(matches);
                matches[0].row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                status.textContent = `✅ Encontrado (${matches.length}): ${matches[0].nomeArquivo}`;
            } else {
                status.textContent = `⚠️ "${codigoAlvo}" não encontrado nesta pasta. Tente "🔎 Buscar na barra do OneDrive".`;
            }
        });

        btnBaixar.addEventListener('click', async () => {
            const docInfo = extrairInfoDocAspx();
            if (docInfo) {
                const nomeDoc = docInfo.nomeArquivo || (codigoAlvo ? `${codigoAlvo}.xls` : 'relatorio-faltas.xls');
                status.textContent = `⬇️ Baixando ${nomeDoc}...`;
                const resDoc = await baixarArquivoViaUrlDireta(docInfo.urlDownload, nomeDoc);
                if (resDoc.ok) {
                    status.textContent = `✅ Baixado: ${resDoc.nomeArquivo}! Arraste para a Central de Faltas.`;
                    return;
                }
                const aFallback = document.createElement('a');
                aFallback.href = docInfo.urlDownload;
                aFallback.download = nomeDoc;
                aFallback.style.display = 'none';
                document.body.appendChild(aFallback);
                aFallback.click();
                aFallback.remove();
                status.textContent = `⬇️ Download solicitado (${nomeDoc}). Verifique os downloads do navegador.`;
                return;
            }

            if (!codigoAlvo) {
                status.textContent = 'Informe o código do encontro acima para baixar o arquivo correspondente.';
                return;
            }
            let matches = obterLinhasCorrespondentes(codigoAlvo);
            if (matches.length === 0) {
                matches = await varrerListaVirtualizada(codigoAlvo);
            }
            if (matches.length === 0) {
                status.textContent = `⚠️ "${codigoAlvo}" não encontrado nesta pasta para baixar.`;
                return;
            }
            destacarMatches(matches);
            await acionarDownloadLinha(matches[0].row, status, matches[0].nomeArquivo);
        });

        acoes.appendChild(btnFocarLinha);
        acoes.appendChild(btnBaixar);

        const corpo = document.createElement('div');
        corpo.style.cssText = 'display:flex; flex-direction:column; gap:8px;';
        corpo.appendChild(inp);
        corpo.appendChild(status);
        corpo.appendChild(acoes);
        corpo.appendChild(btnPesquisarOD);
        corpo.appendChild(btnCentral);

        let controleArraste = null;

        function aplicarMinimizacao(minimizado) {
            const min = Boolean(minimizado);
            corpo.style.display = min ? 'none' : 'flex';
            btnMin.textContent = min ? '➕' : '—';
            btnMin.title = min ? 'Expandir painel' : 'Minimizar painel';
            box.style.padding = min ? '6px 10px' : '10px 12px';
        }

        let minSalvo = false;
        try { minSalvo = localStorage.getItem(CHAVE_ONEDRIVE_PAINEL_MIN) === '1'; } catch (e) {}
        aplicarMinimizacao(minSalvo);

        btnMin.addEventListener('click', () => {
            const novoMinimizado = corpo.style.display !== 'none';
            aplicarMinimizacao(novoMinimizado);
            try { localStorage.setItem(CHAVE_ONEDRIVE_PAINEL_MIN, novoMinimizado ? '1' : '0'); } catch (e) {}
            if (controleArraste) controleArraste.ajustarLimites();
        });

        box.appendChild(cab);
        box.appendChild(corpo);
        document.body.appendChild(box);
        if (window.DEMA_PANEL_DRAG && typeof window.DEMA_PANEL_DRAG.ativar === 'function') {
            controleArraste = window.DEMA_PANEL_DRAG.ativar(box, cab, 'dema_onedrive_painel_pos_v1');
        }
        return box;
    }

    function escanearLinhasOneDrive() {
        if (varreduraEmCurso) return;
        const box = document.getElementById('dema-onedrive-helper');
        if (!box) return;
        const statusEl = document.getElementById('dema-od-status');
        const btnFocar = document.getElementById('dema-od-focar');
        const btnBaixar = document.getElementById('dema-od-baixar');
        const btnPesquisar = document.getElementById('dema-od-pesquisar');

        limparDestaques();

        const docInfo = extrairInfoDocAspx();
        if (docInfo) {
            const nomeAberto = docInfo.nomeArquivo || 'arquivo aberto no Excel Online';
            statusEl.textContent = `📄 Excel Online: ${nomeAberto}. Clique em "⬇️ Baixar" para baixar o original.`;
            btnFocar.disabled = true;
            btnBaixar.disabled = false;
            btnPesquisar.disabled = true;
            return;
        }

        if (!codigoAlvo) {
            statusEl.textContent = 'Aguardando código do encontro para destacar na pasta.';
            btnFocar.disabled = true;
            btnBaixar.disabled = true;
            btnPesquisar.disabled = true;
            return;
        }

        btnFocar.disabled = false;
        btnBaixar.disabled = false;
        btnPesquisar.disabled = false;

        const matches = obterLinhasCorrespondentes();
        if (matches.length === 0) {
            statusEl.textContent = `🔍 "${codigoAlvo}" não visível na janela atual. Clique em "🎯 Localizar na pasta" ou "⬇️ Baixar" para varrer a lista.`;
            return;
        }

        destacarMatches(matches);
        statusEl.textContent = `✅ Encontrado (${matches.length}): ${matches[0].nomeArquivo}`;
    }

    async function inicializar() {
        try {
            const res = await chrome.storage.local.get(CHAVE_CONTEXTO_MOODLE);
            const ctx = res && res[CHAVE_CONTEXTO_MOODLE];
            if (ctx) {
                codigoAlvo = ctx.codigoEncontro || '';
                dataAlvoISO = ctx.dataAulaISO || '';
            }
        } catch (e) {}

        if (deveExibirHelper()) {
            construirWidget();
            escanearLinhasOneDrive();
        }

        if (!observerGrid) {
            observerGrid = new MutationObserver(() => {
                if (varreduraEmCurso) return;
                if (timerScan) clearTimeout(timerScan);
                timerScan = setTimeout(() => {
                    if (deveExibirHelper()) {
                        construirWidget();
                        escanearLinhasOneDrive();
                    }
                }, 400);
            });
            observerGrid.observe(document.body, { childList: true, subtree: true });
        }
    }

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[CHAVE_CONTEXTO_MOODLE] && changes[CHAVE_CONTEXTO_MOODLE].newValue) {
            const ctx = changes[CHAVE_CONTEXTO_MOODLE].newValue;
            codigoAlvo = ctx.codigoEncontro || '';
            dataAlvoISO = ctx.dataAulaISO || '';
            painelFechadoManual = false;
            if (deveExibirHelper()) {
                const box = construirWidget();
                const inp = box.querySelector('#dema-od-codigo');
                if (inp) inp.value = codigoAlvo;
                escanearLinhasOneDrive();
            }
        }
    });

    try {
        window.DEMA_ONEDRIVE_HELPER = Object.freeze({
            extrairInfoDocAspx,
            construirUrlDownloadPastaOneDrive,
            baixarArquivoViaUrlDireta,
            encontrarComandoDownload
        });
    } catch (e) {}

    inicializar();
})();
