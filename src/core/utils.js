// ==========================================================================
// UTILITÁRIOS GERAIS DO SISTEMA (CORE UTILS)
// ==========================================================================
// Funções puras de formatação, sanitização, relógio e validação matemática
// ==========================================================================

const Utils = {
    // Retorna a data no formato brasileiro DD/MM/AAAA
    getTodayStr(d = new Date()) {
        return d.toLocaleDateString('pt-BR');
    },

    // Formata valor numérico para Moeda Brasileira (R$ 0,00)
    formatMoney(val) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(val || 0);
    },

    // Arredonda valores monetários com precisão de 2 casas decimais (evita 0.00000001)
    roundCurrency(val) {
        return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
    },

    // Normaliza texto para busca insensível a maiúsculas e acentos
    normalizeText(text) {
        return text ? text.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : '';
    },

    // Retorna a chave do mês atual no formato AAAA-MM
    getMonthKey(date = new Date()) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    },

    // Sanitiza strings para exibição segura evitando ataques XSS
    escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    // Converte textos e formatos de preço da planilha em número float seguro
    parsePrice(val) {
        if (val === null || val === undefined || val === '') return 0;
        if (typeof val === 'number') return val;
        let s = String(val).trim().replace(/R\$/gi, '').replace(/\s/g, '');
        if (s.includes(',') && s.includes('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (s.includes(',')) {
            s = s.replace(',', '.');
        }
        const parsed = parseFloat(s);
        return isNaN(parsed) || parsed < 0 ? 0 : this.roundCurrency(parsed);
    },

    // Extrai o ID da Planilha Google caso o usuário cole a URL completa
    extractSheetId(input) {
        if (!input) return APP_CONFIG.spreadsheet.defaultSheetId;
        input = input.trim();
        const match = input.match(/\/d\/([a-zA-Z0-9-_]+)/);
        if (match && match[1] && match[1] !== 'e') {
            return match[1];
        }
        const pubMatch = input.match(/\/d\/e\/([a-zA-Z0-9-_]+)/);
        if (pubMatch && pubMatch[1]) {
            return pubMatch[1];
        }
        if (/^[a-zA-Z0-9-_]{20,}$/.test(input)) {
            return input;
        }
        return APP_CONFIG.spreadsheet.defaultSheetId;
    },

    // Normaliza cabeçalhos da planilha
    normalizeHeader(value) {
        return this.normalizeText(value || '')
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    },

    // Máscara dinâmica de CNPJ (00.000.000/0001-00)
    formatCNPJ(value) {
        let v = String(value || '').replace(/\D/g, '').slice(0, 14);
        if (v.length > 12) {
            v = v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{1,2}).*/, '$1.$2.$3/$4-$5');
        } else if (v.length > 8) {
            v = v.replace(/^(\d{2})(\d{3})(\d{3})(\d{1,4}).*/, '$1.$2.$3/$4');
        } else if (v.length > 5) {
            v = v.replace(/^(\d{2})(\d{3})(\d{1,3}).*/, '$1.$2.$3');
        } else if (v.length > 2) {
            v = v.replace(/^(\d{2})(\d{1,3}).*/, '$1.$2');
        }
        return v;
    },

    // Máscara dinâmica de Telefone ((11) 99999-9999)
    formatPhone(value) {
        let v = String(value || '').replace(/\D/g, '').slice(0, 11);
        if (v.length > 10) {
            v = v.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
        } else if (v.length > 6) {
            v = v.replace(/^(\d{2})(\d{4})(\d{1,4}).*/, '($1) $2-$3');
        } else if (v.length > 2) {
            v = v.replace(/^(\d{2})(\d{1,5}).*/, '($1) $2');
        } else if (v.length > 0) {
            v = v.replace(/^(\d{1,2}).*/, '($1');
        }
        return v;
    },

    // Assinatura digital de integridade para impedir adulteração de vendas no navegador
    generateSaleSignature(sale) {
        const payload = `${sale.id}|${sale.dateStr}|${sale.operatorCode}|${this.roundCurrency(sale.total)}|${sale.paymentMethod}|${APP_CONFIG.security.integritySalt}`;
        let hash = 5381;
        for (let i = 0; i < payload.length; i++) {
            hash = ((hash << 5) + hash) + payload.charCodeAt(i);
            hash = hash & hash;
        }
        return 'SIG-' + Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
    },

    verifySaleSignature(sale) {
        if (!sale || !sale.signature) return false;
        return sale.signature === this.generateSaleSignature(sale);
    },

    // Verifica a virada do dia para zeramento automático às 00:00
    checkAutomaticMidnightReset(now = new Date()) {
        const currentDateStr = now.toLocaleDateString('pt-BR');
        const lastResetDate = localStorage.getItem('sys_last_daily_reset_date');

        if (!lastResetDate) {
            localStorage.setItem('sys_last_daily_reset_date', currentDateStr);
            return false;
        }

        if (lastResetDate !== currentDateStr) {
            localStorage.setItem('sys_last_daily_reset_date', currentDateStr);

            // Limpa carrinho e registra na auditoria
            if (typeof Store !== 'undefined') {
                Store.state.cart = [];
                localStorage.removeItem('app_cart');
                Store.logSecurityEvent(
                    "AUTO_RESET_24H",
                    `Fechamento automático das 24h (00:00): Vendas do dia zeradas para início do dia ${currentDateStr}`,
                    "info"
                );
            }

            if (typeof AdminModule !== 'undefined' && Store.state.currentUser && Store.state.currentUser.role === 'admin') {
                AdminModule.updateReports();
                AdminModule.renderOperators();
            }
            return true;
        }
        return false;
    },

    // Atualiza o relógio no topo da tela a cada segundo
    updateClock() {
        const now = new Date();
        const hora = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const data = now.toLocaleDateString('pt-BR');

        const hourBadge = document.getElementById('Hour-badge');
        const dateBadge = document.getElementById('Date-badge');

        if (hourBadge) hourBadge.textContent = hora;
        if (dateBadge) dateBadge.textContent = data;

        this.checkAutomaticMidnightReset(now);
    }
};

// Aliases globais para total compatibilidade
const formatMoney = (v) => Utils.formatMoney(v);
const roundCurrency = (v) => Utils.roundCurrency(v);
const normalizeText = (v) => Utils.normalizeText(v);
const getTodayStr = () => Utils.getTodayStr();
const getMonthKey = (d) => Utils.getMonthKey(d);
const escapeHtml = (v) => Utils.escapeHtml(v);
const parsePrice = (v) => Utils.parsePrice(v);
const extractSheetId = (v) => Utils.extractSheetId(v);
const normalizeHeader = (v) => Utils.normalizeHeader(v);
const verifySaleSignature = (s) => Utils.verifySaleSignature(s);
const generateSaleSignature = (s) => Utils.generateSaleSignature(s);
