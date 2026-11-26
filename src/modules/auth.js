// ==========================================================================
// MÓDULO DE AUTENTICAÇÃO E SESSÃO (AUTH MODULE)
// ==========================================================================
// Login seguro multi-e-mail, proteção brute-force e timeout por inatividade
// ==========================================================================

const AuthModule = {
    // Monitora inatividade do operador e encerra a sessão após o tempo configurado
    resetInactivityTimer() {
        if (Store.state.inactivityTimer) clearTimeout(Store.state.inactivityTimer);
        if (!Store.state.currentUser) return;

        Store.state.inactivityTimer = setTimeout(() => {
            if (Store.state.currentUser) {
                Store.logSecurityEvent("SESSION_TIMEOUT", `Sessão encerrada por inatividade (${Store.state.currentUser.email})`, "warning");
                alert("Sessão encerrada automaticamente por inatividade para proteção do terminal.");
                this.logout();
            }
        }, APP_CONFIG.security.sessionTimeoutMs);
    },

    // Processa a tentativa de login
    handleLogin(e) {
        if (e && e.preventDefault) e.preventDefault();

        const emailInput = document.getElementById('email');
        const passInput = document.getElementById('password');
        const errorElement = document.getElementById('login-error');

        const email = emailInput ? emailInput.value.trim().toLowerCase() : '';
        const password = passInput ? passInput.value.trim() : '';

        // 1. Verificação de Bloqueio Temporário (Anti Brute-Force)
        const nowMs = Date.now();
        if (Store.state.lockoutUntil > nowMs) {
            const remainingSec = Math.ceil((Store.state.lockoutUntil - nowMs) / 1000);
            if (errorElement) {
                errorElement.textContent = `Muitas tentativas falhas! Aguarde ${remainingSec}s para tentar novamente.`;
                errorElement.classList.remove('hidden');
            }
            return;
        }

        // 2. Busca o usuário correspondente
        let matchedUser = APP_CONFIG.defaultUsers[email] || null;
        let matchedOperator = null;

        // Verifica na lista de e-mails de funcionários adicionados pelo ADM
        const empAccounts = Store.getEmployeeAccountsList();
        const foundEmpAcc = empAccounts.find(a => a.email && a.email.toLowerCase() === email);
        if (foundEmpAcc) {
            matchedUser = { pass: foundEmpAcc.pass, role: 'employee' };
        }

        // Verifica nos operadores individuais
        const operators = Store.getOperators();
        const opByEmail = operators.find(o => o.email && o.email.toLowerCase() === email);
        if (opByEmail) {
            matchedOperator = opByEmail;
            if (!matchedUser) {
                matchedUser = { pass: String(opByEmail.pin || '123'), role: 'employee' };
            }
        }

        // Verifica nos usuários cadastrados na contratação
        try {
            const customUsers = JSON.parse(localStorage.getItem('app_custom_users') || '{}');
            if (customUsers[email]) {
                matchedUser = customUsers[email];
            }
        } catch (err) {}

        // 3. Validação da Senha
        if (matchedUser && String(matchedUser.pass) === password) {
            Store.state.loginAttempts = 0;
            Store.state.lockoutUntil = 0;

            const requestedRole = matchedUser.role || 'admin';
            Store.state.currentUser = { email: email, role: requestedRole };
            currentUser = Store.state.currentUser;

            if (errorElement) errorElement.classList.add('hidden');

            if (matchedOperator) {
                Store.state.activeOperator = matchedOperator;
                activeOperator = matchedOperator;
                localStorage.setItem('active_operator_code', matchedOperator.code);
            }

            Store.logSecurityEvent("LOGIN_SUCCESS", `Acesso com perfil: ${requestedRole.toUpperCase()} (${email})`, "info");
            this.resetInactivityTimer();
            this.setupViews();
        } else {
            Store.state.loginAttempts++;
            Store.logSecurityEvent("LOGIN_FAILED", `Tentativa de login falha: ${email} (${Store.state.loginAttempts}/${APP_CONFIG.security.maxLoginAttempts})`, "warning");

            if (Store.state.loginAttempts >= APP_CONFIG.security.maxLoginAttempts) {
                Store.state.lockoutUntil = Date.now() + APP_CONFIG.security.lockoutDurationMs;
                Store.logSecurityEvent("LOGIN_LOCKOUT", `Terminal bloqueado temporariamente após ${Store.state.loginAttempts} falhas`, "danger");
                if (errorElement) {
                    errorElement.textContent = "Terminal bloqueado por 60 segundos devido a múltiplas tentativas incorretas!";
                    errorElement.classList.remove('hidden');
                }
            } else {
                if (errorElement) {
                    errorElement.textContent = `E-mail ou senha incorretos! (${APP_CONFIG.security.maxLoginAttempts - Store.state.loginAttempts} tentativa(s) restante(s))`;
                    errorElement.classList.remove('hidden');
                }
            }
        }
    },

    // Configura a visualização de acordo com o papel do usuário (Admin x Caixa)
    setupViews() {
        const landingScreen = document.getElementById('landing-screen');
        const loginScreen = document.getElementById('login-screen');
        const appScreen = document.getElementById('app-screen');

        if (landingScreen) landingScreen.classList.add('hidden');
        if (loginScreen) loginScreen.classList.add('hidden');
        if (appScreen) appScreen.classList.remove('hidden');

        const userEmailEl = document.getElementById('user-email');
        const dateBadgeEl = document.getElementById('Date-badge');

        if (userEmailEl) userEmailEl.textContent = Store.state.currentUser.email;
        if (dateBadgeEl) dateBadgeEl.textContent = Utils.getTodayStr();

        Utils.checkAutomaticMidnightReset();

        // Carrega operador ativo e catálogo
        const savedOpCode = localStorage.getItem('active_operator_code');
        const operators = Store.getOperators();
        if (savedOpCode) {
            Store.state.activeOperator = operators.find(o => o.code == savedOpCode) || null;
            activeOperator = Store.state.activeOperator;
        }

        if (typeof PosModule !== 'undefined') {
            PosModule.loadOperatorsToSelect();
            Store.state.cart = Store.getSavedCart();
            cart = Store.state.cart;
            PosModule.renderCart();
        }

        // Alterna entre tela de Administrador ou tela de Vendas do Funcionário
        const adminView = document.getElementById('admin-view');
        const vendasView = document.getElementById('vendas-view');

        if (Store.state.currentUser.role === 'admin') {
            if (adminView) adminView.classList.remove('hidden');
            if (vendasView) vendasView.classList.add('hidden');
            if (typeof AdminModule !== 'undefined') {
                AdminModule.updateReports();
                AdminModule.renderOperators();
                AdminModule.loadQuickSettings();
            }
        } else {
            if (adminView) adminView.classList.add('hidden');
            if (vendasView) vendasView.classList.remove('hidden');
        }

        // Inicia sincronização e configura o PIX
        SheetsService.startAutoSync();

        const pixConfig = Store.getPixConfig();
        const qrImg = document.getElementById('pix-qrcode-img');
        const pixKeyInput = document.getElementById('pix-key-input');
        if (qrImg) qrImg.src = pixConfig.qrCodeUrl;
        if (pixKeyInput) pixKeyInput.value = pixConfig.pixKey;
    },

    // Encerra a sessão
    logout() {
        if (Store.state.currentUser) {
            Store.logSecurityEvent("LOGOUT", `Usuário ${Store.state.currentUser.email} saiu do sistema`, "info");
        }
        Store.state.currentUser = null;
        currentUser = null;

        SheetsService.stopAutoSync();
        if (Store.state.inactivityTimer) clearTimeout(Store.state.inactivityTimer);

        const appScreen = document.getElementById('app-screen');
        const landingScreen = document.getElementById('landing-screen');
        const loginForm = document.getElementById('login-form');

        if (appScreen) appScreen.classList.add('hidden');
        if (landingScreen) {
            landingScreen.classList.remove('hidden');
            LandingModule.navigateTo('objetivo');
        }

        if (loginForm) loginForm.reset();
    }
};

// Aliases para compatibilidade
const handleLogin = (e) => AuthModule.handleLogin(e);
const setupViews = () => AuthModule.setupViews();
const logout = () => AuthModule.logout();
