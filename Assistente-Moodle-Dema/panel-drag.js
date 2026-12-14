(function (root) {
    'use strict';

    function obterPosicaoSalva(chaveStorage) {
        if (!chaveStorage) return null;
        try {
            const bruto = localStorage.getItem(chaveStorage);
            if (!bruto) return null;
            const parsed = JSON.parse(bruto);
            if (parsed && Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
                return { left: parsed.left, top: parsed.top };
            }
        } catch (e) {}
        return null;
    }

    function salvarPosicao(chaveStorage, left, top) {
        if (!chaveStorage) return;
        try {
            localStorage.setItem(chaveStorage, JSON.stringify({
                left: Math.round(left),
                top: Math.round(top)
            }));
        } catch (e) {}
    }

    function limparPosicaoSalva(chaveStorage) {
        if (!chaveStorage) return;
        try { localStorage.removeItem(chaveStorage); } catch (e) {}
    }

    function limitarNaTela(painel, left, top, margem = 8) {
        const rect = painel.getBoundingClientRect();
        const largura = rect.width || painel.offsetWidth || 320;
        const altura = rect.height || painel.offsetHeight || 120;
        const maxLeft = Math.max(margem, (window.innerWidth || document.documentElement.clientWidth || 1280) - largura - margem);
        const maxTop = Math.max(margem, (window.innerHeight || document.documentElement.clientHeight || 800) - altura - margem);
        return {
            left: Math.min(Math.max(margem, left), maxLeft),
            top: Math.min(Math.max(margem, top), maxTop)
        };
    }

    function ativar(painel, alca, chaveStorage) {
        if (!painel || !alca || painel.dataset.demaDragAtivo === '1') {
            return { ajustarLimites: () => {}, resetarPosicao: () => {} };
        }
        painel.dataset.demaDragAtivo = '1';

        const posInicial = {
            top: painel.style.top || '',
            right: painel.style.right || '',
            bottom: painel.style.bottom || '',
            left: painel.style.left || ''
        };

        let posicionadoManual = false;
        let arrastando = false;
        let moveu = false;
        let startX = 0;
        let startY = 0;
        let baseLeft = 0;
        let baseTop = 0;
        let prevUserSelect = '';

        alca.style.cursor = 'grab';
        alca.style.userSelect = 'none';
        alca.style.touchAction = 'none';
        if (!alca.title) {
            alca.title = 'Arraste para mover esta caixa (duplo clique restaura a posição padrão)';
        }

        function aplicarCoordenadas(left, top, salvar) {
            const clamped = limitarNaTela(painel, left, top);
            painel.style.right = 'auto';
            painel.style.bottom = 'auto';
            painel.style.left = `${clamped.left}px`;
            painel.style.top = `${clamped.top}px`;
            posicionadoManual = true;
            if (salvar) salvarPosicao(chaveStorage, clamped.left, clamped.top);
            return clamped;
        }

        function ajustarLimites() {
            if (!posicionadoManual || !document.body.contains(painel)) return;
            const curLeft = parseFloat(painel.style.left);
            const curTop = parseFloat(painel.style.top);
            if (Number.isFinite(curLeft) && Number.isFinite(curTop)) {
                aplicarCoordenadas(curLeft, curTop, false);
            }
        }

        function resetarPosicao() {
            limparPosicaoSalva(chaveStorage);
            posicionadoManual = false;
            painel.style.top = posInicial.top;
            painel.style.right = posInicial.right;
            painel.style.bottom = posInicial.bottom;
            painel.style.left = posInicial.left;
        }

        const salva = obterPosicaoSalva(chaveStorage);
        if (salva) {
            if (document.body && document.body.contains(painel)) {
                aplicarCoordenadas(salva.left, salva.top, false);
            }
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => aplicarCoordenadas(salva.left, salva.top, false));
            }
        }

        function ehControleInterativo(alvo) {
            return Boolean(alvo && alvo.closest && alvo.closest('button, a, input, select, textarea, label, [role="button"]'));
        }

        function iniciarArraste(clientX, clientY) {
            const rect = painel.getBoundingClientRect();
            arrastando = true;
            moveu = false;
            startX = clientX;
            startY = clientY;
            baseLeft = rect.left;
            baseTop = rect.top;
            alca.style.cursor = 'grabbing';
            try {
                prevUserSelect = document.body.style.userSelect || '';
                document.body.style.userSelect = 'none';
            } catch (e) {}
        }

        function moverArraste(clientX, clientY) {
            if (!arrastando) return;
            const dx = clientX - startX;
            const dy = clientY - startY;
            if (!moveu && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
            moveu = true;
            aplicarCoordenadas(baseLeft + dx, baseTop + dy, false);
        }

        function finalizarArraste() {
            if (!arrastando) return;
            arrastando = false;
            alca.style.cursor = 'grab';
            try { document.body.style.userSelect = prevUserSelect; } catch (e) {}
            if (moveu) {
                const left = parseFloat(painel.style.left);
                const top = parseFloat(painel.style.top);
                if (Number.isFinite(left) && Number.isFinite(top)) {
                    aplicarCoordenadas(left, top, true);
                }
            }
        }

        alca.addEventListener('mousedown', (ev) => {
            if (ev.button !== 0 || ehControleInterativo(ev.target)) return;
            ev.preventDefault();
            iniciarArraste(ev.clientX, ev.clientY);
        });

        window.addEventListener('mousemove', (ev) => {
            if (arrastando) moverArraste(ev.clientX, ev.clientY);
        });

        window.addEventListener('mouseup', () => {
            if (arrastando) finalizarArraste();
        });

        alca.addEventListener('touchstart', (ev) => {
            if (!ev.touches || ev.touches.length !== 1 || ehControleInterativo(ev.target)) return;
            const t = ev.touches[0];
            iniciarArraste(t.clientX, t.clientY);
        }, { passive: true });

        window.addEventListener('touchmove', (ev) => {
            if (!arrastando || !ev.touches || ev.touches.length !== 1) return;
            ev.preventDefault();
            const t = ev.touches[0];
            moverArraste(t.clientX, t.clientY);
        }, { passive: false });

        window.addEventListener('touchend', () => {
            if (arrastando) finalizarArraste();
        });

        alca.addEventListener('dblclick', (ev) => {
            if (ehControleInterativo(ev.target)) return;
            resetarPosicao();
        });

        window.addEventListener('resize', ajustarLimites);

        return { ajustarLimites, resetarPosicao };
    }

    root.DEMA_PANEL_DRAG = Object.freeze({ ativar });
})(typeof globalThis !== 'undefined' ? globalThis : self);
