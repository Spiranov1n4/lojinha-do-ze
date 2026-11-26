// ==========================================================================
// GERENCIADOR DE ESTADO E PERSISTÊNCIA LOCAL (CORE STORE)
// ==========================================================================
// Centraliza LocalStorage, Trilha de Auditoria Antifraude e Estado Ativo
// ==========================================================================

const Store = {
    // Estado volátil da aplicação em tempo de execução
    state: {
        currentUser: null,
        activeOperator: null,
        productsDatabase: [],
        cart: [],
        selectedPaymentMethod: 'pix',
        lastCompletedSale: null,
        isProcessingSale: false,
        supervisorDiscountAuthorized: false,
        loginAttempts: 0,
        lockoutUntil: 0,
        inactivityTimer: null,
        syncInterval: null
    },

    // Identificador único do terminal atual
    getMachineId() {
        let mId = localStorage.getItem('sys_machine_id');
        if (!mId) {
            mId = 'M-' + Math.random().toString(36).substring(2, 11).toUpperCase();
            localStorage.setItem('sys_machine_id', mId);
        }
        return mId;
    },

    // ----------------------------------------------------------------------
    // CONFIGURAÇÕES DINÂMICAS (Salvas no navegador com fallback para app.config.js)
    // ----------------------------------------------------------------------
    getSheetId() {
        const saved = localStorage.getItem('app_setting_sheet_id');
        return saved ? saved.trim() : APP_CONFIG.spreadsheet.defaultSheetId;
    },

    setSheetId(newId) {
        const clean = Utils.extractSheetId(newId);
        localStorage.setItem('app_setting_sheet_id', clean);
        return clean;
    },

    getPixConfig() {
        const customKey = localStorage.getItem('app_setting_pix_key');
        if (customKey && customKey.trim()) {
            return {
                pixKey: customKey.trim(),
                qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(customKey.trim())}`
            };
        }
        return APP_CONFIG.pix;
    },

    setPixKey(newKey) {
        if (!newKey || !newKey.trim()) {
            localStorage.removeItem('app_setting_pix_key');
        } else {
            localStorage.setItem('app_setting_pix_key', newKey.trim());
        }
    },

    // ----------------------------------------------------------------------
    // TRILHA DE AUDITORIA DE SEGURANÇA (AUDIT LOGS)
    // ----------------------------------------------------------------------
    getAuditLogs() {
        try {
            const saved = localStorage.getItem('app_security_audit_logs');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    },

    logSecurityEvent(eventType, description, severity = "info", extraData = {}) {
        try {
            const logs = this.getAuditLogs();
            const now = new Date();
            const entry = {
                id: Date.now() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
                timestamp: now.toISOString(),
                dateStr: now.toLocaleDateString('pt-BR'),
                timeStr: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                eventType,
                description,
                severity,
                userEmail: this.state.currentUser ? this.state.currentUser.email : 'não-autenticado',
                operator: this.state.activeOperator ? `${this.state.activeOperator.code} - ${this.state.activeOperator.name}` : 'Nenhum',
                terminalId: this.getMachineId(),
                ...extraData
            };
            logs.push(entry);
            if (logs.length > 500) {
                logs.splice(0, logs.length - 500);
            }
            localStorage.setItem('app_security_audit_logs', JSON.stringify(logs));
        } catch (e) {
            console.error("Erro ao registrar auditoria:", e);
        }
    },

    // ----------------------------------------------------------------------
    // OPERADORES / FUNCIONÁRIOS E SENHAS
    // ----------------------------------------------------------------------
    getOperators() {
        try {
            const saved = localStorage.getItem('app_operators');
            return saved ? JSON.parse(saved) : APP_CONFIG.defaultOperators;
        } catch (e) {
            return APP_CONFIG.defaultOperators;
        }
    },

    saveOperators(ops) {
        localStorage.setItem('app_operators', JSON.stringify(ops));
    },

    // E-mails autorizados para funcionários
    getEmployeeAccountsList() {
        let list = [];
        try {
            const raw = localStorage.getItem('app_employee_accounts');
            if (raw) list = JSON.parse(raw);
        } catch (e) {
            list = [];
        }

        if (!Array.isArray(list) || list.length === 0) {
            list = [
                { email: 'funcionario@empresa.com.br', pass: '123' }
            ];
            localStorage.setItem('app_employee_accounts', JSON.stringify(list));
        }
        return list;
    },

    saveEmployeeAccountsList(list) {
        localStorage.setItem('app_employee_accounts', JSON.stringify(list));
    },

    // ----------------------------------------------------------------------
    // HISTÓRICO DE VENDAS E INTEGRIDADE
    // ----------------------------------------------------------------------
    getSalesHistory() {
        try {
            const saved = localStorage.getItem('app_sales_history');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    },

    saveSalesHistory(sales) {
        localStorage.setItem('app_sales_history', JSON.stringify(sales));
    },

    calculateSalesSummary(salesList) {
        const sales = Array.isArray(salesList) ? salesList : this.getSalesHistory();
        const todayStr = Utils.getTodayStr();
        const currentMonthKey = Utils.getMonthKey(new Date());

        let vendasHoje = 0;
        let vendasMes = 0;
        let qtdMes = 0;
        let payPix = 0;
        let payDinheiro = 0;
        let payDebito = 0;
        let payCredito = 0;

        sales.forEach(sale => {
            if (sale.refunded) return;

            const total = Number(sale.total) || 0;

            if (sale.dateStr === todayStr) {
                vendasHoje = Utils.roundCurrency(vendasHoje + total);
            }

            if (sale.monthKey === currentMonthKey) {
                vendasMes = Utils.roundCurrency(vendasMes + total);
                qtdMes++;

                if (sale.paymentMethod === 'pix') payPix = Utils.roundCurrency(payPix + total);
                else if (sale.paymentMethod === 'dinheiro') payDinheiro = Utils.roundCurrency(payDinheiro + total);
                else if (sale.paymentMethod === 'debito') payDebito = Utils.roundCurrency(payDebito + total);
                else if (sale.paymentMethod === 'credito') payCredito = Utils.roundCurrency(payCredito + total);
            }
        });

        return {
            todayStr,
            currentMonthKey,
            vendasHoje,
            vendasMes,
            qtdMes,
            ticketMedio: qtdMes > 0 ? Utils.roundCurrency(vendasMes / qtdMes) : 0,
            payPix,
            payDinheiro,
            payDebito,
            payCredito
        };
    },

    checkSalesHistoryIntegrity() {
        const sales = this.getSalesHistory();
        let tamperedCount = 0;
        sales.forEach(s => {
            if (s.signature && !Utils.verifySaleSignature(s)) {
                tamperedCount++;
            }
        });
        return {
            totalRecords: sales.length,
            tamperedCount,
            isIntact: tamperedCount === 0
        };
    },

    // ----------------------------------------------------------------------
    // CARRINHO SALVO
    // ----------------------------------------------------------------------
    getSavedCart() {
        try {
            const saved = localStorage.getItem('app_cart');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    },

    saveCart(items) {
        localStorage.setItem('app_cart', JSON.stringify(items || this.state.cart));
    },

    // ----------------------------------------------------------------------
    // VALIDAÇÃO DE AUTORIZAÇÃO DO SUPERVISOR / GERENTE
    // ----------------------------------------------------------------------
    verifySupervisorCredentials(promptMessage) {
        const input = prompt(promptMessage || "Autorização do Supervisor necessária.\nDigite o PIN Gerencial ou a senha do Administrador:");
        if (input === null) return false;
        const cleanInput = input.trim();

        if (cleanInput === APP_CONFIG.security.supervisorPin) {
            return true;
        }

        // Verifica nos usuários padrão
        for (const email in APP_CONFIG.defaultUsers) {
            if (APP_CONFIG.defaultUsers[email].role === 'admin' && APP_CONFIG.defaultUsers[email].pass === cleanInput) {
                return true;
            }
        }

        // Verifica em usuários customizados cadastrados
        try {
            const customUsers = JSON.parse(localStorage.getItem('app_custom_users') || '{}');
            for (const email in customUsers) {
                if (customUsers[email].role === 'admin' && customUsers[email].pass === cleanInput) {
                    return true;
                }
            }
        } catch (e) {}

        return false;
    }
};

// Aliases para manter compatibilidade com códigos legados
let currentUser = Store.state.currentUser;
let activeOperator = Store.state.activeOperator;
let productsDatabase = Store.state.productsDatabase;
let cart = Store.state.cart;
let selectedPaymentMethod = Store.state.selectedPaymentMethod;
let lastCompletedSale = Store.state.lastCompletedSale;
let isProcessingSale = Store.state.isProcessingSale;
let supervisorDiscountAuthorized = Store.state.supervisorDiscountAuthorized;

const getOperators = () => Store.getOperators();
const saveOperators = (ops) => Store.saveOperators(ops);
const getSalesHistory = () => Store.getSalesHistory();
const saveSalesHistory = (s) => Store.saveSalesHistory(s);
const getAuditLogs = () => Store.getAuditLogs();
const logSecurityEvent = (evt, desc, sev, extra) => Store.logSecurityEvent(evt, desc, sev, extra);
const checkSalesHistoryIntegrity = () => Store.checkSalesHistoryIntegrity();
const calculateSalesSummary = (s) => Store.calculateSalesSummary(s);
const verifySupervisorCredentials = (msg) => Store.verifySupervisorCredentials(msg);
