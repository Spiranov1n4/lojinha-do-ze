// ==========================================================================
// INICIALIZADOR PRINCIPAL DA APLICAÇÃO (APP.JS)
// ==========================================================================
// Registro centralizado de eventos, atalhos de teclado e ciclo de vida
// (Zero JavaScript inline nos arquivos HTML)
// ==========================================================================

function bindClick(id, handler) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', handler);
}

function initApplication() {
    // 1. Inicializa o Relógio e Zeramento Automático 24h
    Utils.updateClock();
    setInterval(() => Utils.updateClock(), 1000);

    // 2. Renderiza os Planos Comerciais na Abertura a partir de APP_CONFIG
    LandingModule.renderPlans();

    // 3. Monitor de Inatividade de Sessão (Reinicia timer a cada interação)
    ['click', 'keydown', 'mousemove', 'touchstart'].forEach(evt => {
        document.addEventListener(evt, () => AuthModule.resetInactivityTimer(), { passive: true });
    });

    // 4. Atalho de Teclado Global (Tecla ESC para Cancelamento)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const cancelModal = document.getElementById('cancel-modal');
            const checkoutModal = document.getElementById('checkout-modal');

            const isCancelOpen = cancelModal && !cancelModal.classList.contains('hidden');
            const isCheckoutOpen = checkoutModal && !checkoutModal.classList.contains('hidden');

            if (isCancelOpen) {
                PosModule.closeCancelModal();
            } else if (isCheckoutOpen) {
                PosModule.promptCancellation();
            }
        }
    });

    // ----------------------------------------------------------------------
    // 5. REGISTRO DE EVENTOS DA TELA DE ABERTURA COMERCIAL
    // ----------------------------------------------------------------------
    bindClick('brand-logo-nav', () => LandingModule.navigateTo('objetivo'));
    bindClick('nav-objetivo', () => LandingModule.navigateTo('objetivo'));
    bindClick('nav-mensalidades', () => LandingModule.navigateTo('mensalidades'));
    bindClick('nav-quem-somos', () => LandingModule.navigateTo('quem-somos'));
    bindClick('nav-cadastro', () => LandingModule.navigateTo('cadastro'));
    bindClick('nav-cliente', () => LandingModule.navigateTo('cliente'));

    bindClick('btn-hero-mensalidades', () => LandingModule.navigateTo('mensalidades'));
    bindClick('btn-hero-cadastro', () => LandingModule.navigateTo('cadastro'));

    bindClick('btn-ciclo-mensal', () => LandingModule.setCycle('mensal'));
    bindClick('btn-ciclo-anual', () => LandingModule.setCycle('anual'));

    bindClick('btn-quem-somos-cadastro', () => LandingModule.navigateTo('cadastro'));
    bindClick('btn-cadastro-voltar-planos', () => LandingModule.navigateTo('mensalidades'));

    bindClick('btn-entrar-tela-login', () => LandingModule.openLoginScreen());
    bindClick('btn-cliente-ir-cadastro', () => LandingModule.navigateTo('cadastro'));

    bindClick('footer-nav-objetivo', () => LandingModule.navigateTo('objetivo'));
    bindClick('footer-nav-mensalidades', () => LandingModule.navigateTo('mensalidades'));
    bindClick('footer-nav-quem-somos', () => LandingModule.navigateTo('quem-somos'));

    // Formulário de Cadastro da Empresa com Máscaras
    const formCadastro = document.getElementById('form-cadastro-auto');
    if (formCadastro) {
        formCadastro.addEventListener('submit', (e) => LandingModule.handleLeadRegistration(e));
    }

    const inputCnpj = document.getElementById('cad-cnpj');
    if (inputCnpj) {
        inputCnpj.addEventListener('input', (e) => {
            e.target.value = Utils.formatCNPJ(e.target.value);
        });
    }

    const inputTelefone = document.getElementById('cad-telefone');
    if (inputTelefone) {
        inputTelefone.addEventListener('input', (e) => {
            e.target.value = Utils.formatPhone(e.target.value);
        });
    }

    // ----------------------------------------------------------------------
    // 6. REGISTRO DE EVENTOS DE LOGIN E NAVEGAÇÃO SUPERIOR
    // ----------------------------------------------------------------------
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => AuthModule.handleLogin(e));
    }
    bindClick('btn-voltar-abertura', () => LandingModule.backToLanding());
    bindClick('btn-logout', () => AuthModule.logout());

    // ----------------------------------------------------------------------
    // 7. REGISTRO DE EVENTOS DO PAINEL DO ADMINISTRADOR
    // ----------------------------------------------------------------------
    bindClick('btn-export-excel', () => AdminModule.exportToExcel());
    bindClick('btn-export-gsheets', () => AdminModule.exportToGoogleSheets());
    bindClick('btn-add-emp-email', () => AdminModule.addEmployeeAccountEmail());
    bindClick('btn-add-operator', () => AdminModule.addOperator());
    bindClick('btn-save-quick-settings', () => AdminModule.saveQuickSettings());
    bindClick('btn-sync-now', () => SheetsService.fetchProducts(false));

    // ----------------------------------------------------------------------
    // 8. REGISTRO DE EVENTOS DO CAIXA / FRENTE DE VENDAS
    // ----------------------------------------------------------------------
    const operatorSelect = document.getElementById('active-operator-select');
    if (operatorSelect) {
        operatorSelect.addEventListener('change', () => PosModule.onSelectOperatorName());
    }

    const operatorPinInput = document.getElementById('operator-inline-pin');
    if (operatorPinInput) {
        operatorPinInput.addEventListener('input', () => PosModule.handleInlineOperatorPinInput());
        operatorPinInput.addEventListener('keydown', (e) => PosModule.handleInlineOperatorPinKey(e));
    }

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('keyup', () => PosModule.filterProducts());
        searchInput.addEventListener('keydown', (e) => PosModule.handleBarcodeScannerKey(e));
    }

    bindClick('btn-open-checkout', () => PosModule.openCheckoutModal());

    // ----------------------------------------------------------------------
    // 9. REGISTRO DE EVENTOS DO CHECKOUT, PAGAMENTO E CANCELAMENTO
    // ----------------------------------------------------------------------
    const discountInput = document.getElementById('checkout-discount-input');
    if (discountInput) {
        discountInput.addEventListener('keyup', () => PosModule.handleGeneralDiscountChange(false));
        discountInput.addEventListener('change', () => PosModule.handleGeneralDiscountChange(true));
    }

    bindClick('btn-pay-pix', () => PosModule.selectPaymentMethod('pix'));
    bindClick('btn-pay-dinheiro', () => PosModule.selectPaymentMethod('dinheiro'));
    bindClick('btn-pay-debito', () => PosModule.selectPaymentMethod('debito'));
    bindClick('btn-pay-credito', () => PosModule.selectPaymentMethod('credito'));
    bindClick('btn-copy-pix', () => PosModule.copyPixKey());

    const cashGivenInput = document.getElementById('cash-given');
    if (cashGivenInput) {
        cashGivenInput.addEventListener('keyup', () => PosModule.calculateChange());
        cashGivenInput.addEventListener('change', () => PosModule.calculateChange());
    }

    bindClick('btn-prompt-cancel', () => PosModule.promptCancellation());
    bindClick('btn-confirm-payment', () => PosModule.confirmPayment());

    // ----------------------------------------------------------------------
    // 10. MODAIS DE SUCESSO E CANCELAMENTO AUDITADO
    // ----------------------------------------------------------------------
    bindClick('btn-print-current-receipt', () => ReceiptModule.printCurrent());
    bindClick('btn-close-success-modal', () => PosModule.closeSuccessModal());

    bindClick('btn-close-cancel-modal', () => PosModule.closeCancelModal());
    bindClick('btn-confirm-cancellation', () => PosModule.confirmCancellation());
}

document.addEventListener('DOMContentLoaded', initApplication);
