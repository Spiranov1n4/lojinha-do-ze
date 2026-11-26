// ==========================================================================
// MÓDULO DA TELA DE ABERTURA COMERCIAL E CADASTRO (LANDING MODULE)
// ==========================================================================
// Renderização dinâmica dos planos configurados em APP_CONFIG,
// alternância de mensalidades (mensal/anual) e envio direto de contratos
// ==========================================================================

const LandingModule = {
    pages: ['objetivo', 'mensalidades', 'quem-somos', 'cadastro', 'cliente'],
    currentCycle: 'mensal', // 'mensal' | 'anual'

    // Renderiza os cards de planos dinamicamente a partir do APP_CONFIG
    renderPlans() {
        const container = document.getElementById('plans-cards-container');
        if (!container) return;
        container.replaceChildren();

        const isAnnual = this.currentCycle === 'anual';

        APP_CONFIG.plans.forEach(plan => {
            const card = document.createElement('div');
            const isFeatured = Boolean(plan.featured);

            card.className = isFeatured
                ? "bg-white rounded-xl p-7 border-2 border-teal-700 shadow-sm flex flex-col justify-between"
                : "bg-slate-50 rounded-xl p-7 border border-slate-200 flex flex-col justify-between";

            // Topo do Card
            const topDiv = document.createElement('div');

            const headerRow = document.createElement('div');
            headerRow.className = "flex justify-between items-center mb-2";

            const titleH3 = document.createElement('h3');
            titleH3.className = "text-base font-bold text-slate-800";
            titleH3.textContent = plan.name;

            const badgeSpan = document.createElement('span');
            badgeSpan.className = isFeatured
                ? "text-xs bg-teal-50 text-teal-800 border border-teal-200 font-bold px-2.5 py-0.5 rounded"
                : "text-xs bg-slate-200 text-slate-800 font-bold px-2.5 py-0.5 rounded";
            badgeSpan.textContent = plan.badge;

            headerRow.append(titleH3, badgeSpan);

            const descP = document.createElement('p');
            descP.className = "text-xs text-slate-500 mb-5";
            descP.textContent = plan.description;

            // Bloco de Preço
            const priceBlock = document.createElement('div');
            priceBlock.className = "pb-5 mb-5 border-b border-slate-200";

            const priceRow = document.createElement('div');
            priceRow.className = "flex items-baseline gap-1";

            const currSpan = document.createElement('span');
            currSpan.className = "text-sm font-semibold text-slate-500";
            currSpan.textContent = "R$";

            const valSpan = document.createElement('span');
            valSpan.className = isFeatured
                ? "text-3xl font-bold text-teal-800"
                : "text-3xl font-bold text-slate-800";
            valSpan.textContent = (isAnnual ? plan.priceAnnualMonthly : plan.priceMonthly).toFixed(2).replace('.', ',');

            const perMonthSpan = document.createElement('span');
            perMonthSpan.className = "text-xs text-slate-500";
            perMonthSpan.textContent = "/mês";

            priceRow.append(currSpan, valSpan, perMonthSpan);

            const infoP = document.createElement('p');
            infoP.className = isFeatured
                ? "text-[11px] text-teal-700 font-medium mt-1"
                : "text-[11px] text-slate-500 mt-1";
            infoP.textContent = isAnnual ? plan.savingAnnualText : plan.infoMonthlyText;

            priceBlock.append(priceRow, infoP);

            // Lista de Benefícios
            const ul = document.createElement('ul');
            ul.className = "space-y-2.5 text-xs text-slate-600 mb-6";

            plan.features.forEach((feature, idx) => {
                const li = document.createElement('li');
                if (idx === 0) {
                    li.className = isFeatured ? "font-bold text-teal-900" : "font-bold text-slate-800";
                }
                li.textContent = `• ${feature}`;
                ul.appendChild(li);
            });

            topDiv.append(headerRow, descP, priceBlock, ul);

            // Botão de Seleção
            const btn = document.createElement('button');
            btn.type = "button";
            btn.className = isFeatured
                ? "w-full bg-teal-700 hover:bg-teal-800 text-white font-semibold py-3 rounded-lg text-xs transition"
                : "w-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold py-3 rounded-lg text-xs transition";
            btn.textContent = `Selecionar ${plan.name}`;
            btn.addEventListener('click', () => {
                const priceFormatted = (isAnnual ? plan.priceAnnualMonthly : plan.priceMonthly).toFixed(2).replace('.', ',');
                const cycleText = isAnnual ? "Anual" : "Mensal";
                const label = `${plan.name} (${plan.badge}) - R$ ${priceFormatted}/mês [${cycleText}]`;
                this.choosePlanAndRegister(label);
            });

            card.append(topDiv, btn);
            container.appendChild(card);
        });

        this.populatePlanSelect();
    },

    // Preenche as opções do select de cadastro de acordo com os planos
    populatePlanSelect() {
        const select = document.getElementById('cad-plano');
        if (!select) return;

        const currentVal = select.value;
        select.replaceChildren();

        APP_CONFIG.plans.forEach(plan => {
            const opt = document.createElement('option');
            opt.value = `${plan.name} (${plan.badge}) - R$ ${plan.priceMonthly.toFixed(2).replace('.', ',')}/mês`;
            opt.textContent = `${plan.name} (${plan.badge}) — R$ ${plan.priceMonthly.toFixed(2).replace('.', ',')}/mês`;
            if (plan.featured) opt.selected = true;
            select.appendChild(opt);
        });

        if (currentVal) select.value = currentVal;
    },

    // Alterna o ciclo de cobrança (Mensal x Anual)
    setCycle(cycle) {
        this.currentCycle = cycle;

        const btnMensal = document.getElementById('btn-ciclo-mensal');
        const btnAnual = document.getElementById('btn-ciclo-anual');

        if (cycle === 'anual') {
            if (btnAnual) btnAnual.className = "px-4 py-1.5 rounded-md text-xs font-semibold bg-slate-700 text-white transition";
            if (btnMensal) btnMensal.className = "px-4 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-800 transition";
        } else {
            if (btnMensal) btnMensal.className = "px-4 py-1.5 rounded-md text-xs font-semibold bg-slate-700 text-white transition";
            if (btnAnual) btnAnual.className = "px-4 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-800 transition";
        }

        this.renderPlans();
    },

    // Navega entre as páginas da abertura
    navigateTo(activePage) {
        const landingScreen = document.getElementById('landing-screen');
        const loginScreen = document.getElementById('login-screen');

        if (landingScreen && landingScreen.classList.contains('hidden')) {
            landingScreen.classList.remove('hidden');
        }
        if (loginScreen && !loginScreen.classList.contains('hidden')) {
            loginScreen.classList.add('hidden');
        }

        this.pages.forEach(p => {
            const sec = document.getElementById('page-' + p);
            if (sec) {
                if (p === activePage) {
                    sec.classList.remove('hidden');
                } else {
                    sec.classList.add('hidden');
                }
            }
        });

        ['objetivo', 'mensalidades', 'quem-somos'].forEach(p => {
            const btn = document.getElementById('nav-' + p);
            if (!btn) return;
            if (p === activePage) {
                btn.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-slate-600 text-white";
            } else {
                btn.className = "px-4 py-2 rounded-md text-xs font-semibold transition text-slate-300 hover:text-white hover:bg-slate-700";
            }
        });

        const btnCadastro = document.getElementById('nav-cadastro');
        const btnCliente = document.getElementById('nav-cliente');
        if (btnCadastro && btnCliente) {
            if (activePage === 'cadastro') {
                btnCadastro.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-teal-600 text-white ring-1 ring-teal-300";
                btnCliente.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-500";
            } else if (activePage === 'cliente') {
                btnCliente.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-teal-600 text-white ring-1 ring-teal-300";
                btnCadastro.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-500";
            } else {
                btnCadastro.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-teal-700 hover:bg-teal-600 text-slate-100";
                btnCliente.className = "px-4 py-2 rounded-md text-xs font-semibold transition bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-500";
            }
        }
    },

    choosePlanAndRegister(planString) {
        this.navigateTo('cadastro');
        const select = document.getElementById('cad-plano');
        if (select) {
            let matched = false;
            for (let i = 0; i < select.options.length; i++) {
                if (select.options[i].value === planString || planString.includes(select.options[i].text.split('—')[0].trim())) {
                    select.selectedIndex = i;
                    matched = true;
                    break;
                }
            }
            if (!matched) {
                const opt = document.createElement('option');
                opt.value = planString;
                opt.textContent = planString;
                opt.selected = true;
                select.appendChild(opt);
            }
        }
        setTimeout(() => {
            const inputCnpj = document.getElementById('cad-cnpj');
            if (inputCnpj) inputCnpj.focus();
        }, 150);
    },

    // Processa o cadastro automático e abre WhatsApp + E-mail
    handleLeadRegistration(e) {
        e.preventDefault();

        const cnpj = document.getElementById('cad-cnpj').value.trim();
        const loja = document.getElementById('cad-loja').value.trim();
        const responsavel = document.getElementById('cad-responsavel').value.trim();
        const telefone = document.getElementById('cad-telefone').value.trim();
        const email = document.getElementById('cad-email').value.trim().toLowerCase();
        const senha = document.getElementById('cad-senha').value.trim();
        const repetirSenha = document.getElementById('cad-repetir-senha').value.trim();
        const plano = document.getElementById('cad-plano').value;
        const erroSenha = document.getElementById('erro-cadastro-senha');

        if (senha !== repetirSenha) {
            if (erroSenha) erroSenha.classList.remove('hidden');
            document.getElementById('cad-repetir-senha').focus();
            return;
        }

        if (erroSenha) erroSenha.classList.add('hidden');

        // Formatação das mensagens comerciais
        const mensagemWhatsApp =
            `*NOVO CADASTRO DE CLIENTE - SISTEMA DE VENDAS*\n\n` +
            `*CNPJ:* ${cnpj}\n` +
            `*Nome da Empresa:* ${loja}\n` +
            `*Nome do Responsável:* ${responsavel}\n` +
            `*Telefone:* ${telefone}\n` +
            `*E-mail:* ${email}\n` +
            `*Plano Escolhido:* ${plano}\n\n` +
            `_Solicitação enviada para assinatura de contrato e liberação em até 48 horas._`;

        const assuntoEmail = `Novo Cadastro de Cliente - ${loja} (CNPJ: ${cnpj})`;
        const corpoEmail =
            `NOVO CADASTRO DE CLIENTE - SISTEMA DE VENDAS\n\n` +
            `CNPJ: ${cnpj}\n` +
            `Nome da Empresa: ${loja}\n` +
            `Nome do Responsável: ${responsavel}\n` +
            `Número de Telefone: ${telefone}\n` +
            `E-mail: ${email}\n` +
            `Plano Escolhido: ${plano}\n\n` +
            `Observação: Tudo será feito mediante assinatura de contrato e o sistema será liberado em até 48 horas.`;

        const urlWhatsApp = `https://wa.me/${APP_CONFIG.company.whatsapp}?text=${encodeURIComponent(mensagemWhatsApp)}`;
        const urlEmail = `mailto:${APP_CONFIG.company.email}?subject=${encodeURIComponent(assuntoEmail)}&body=${encodeURIComponent(corpoEmail)}`;

        document.getElementById('form-cadastro-auto').classList.add('hidden');
        document.getElementById('box-carregando').classList.remove('hidden');

        // Disparo opcional em background via FormSubmit
        try {
            fetch(`https://formsubmit.co/ajax/${APP_CONFIG.company.email}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify({
                    _subject: assuntoEmail,
                    CNPJ: cnpj,
                    Empresa: loja,
                    Responsavel: responsavel,
                    Telefone: telefone,
                    Email: email,
                    Plano: plano
                })
            }).catch(() => {});
        } catch (err) {}

        setTimeout(() => {
            document.getElementById('box-carregando').classList.add('hidden');
            document.getElementById('box-sucesso').classList.remove('hidden');

            document.getElementById('res-cnpj').textContent = cnpj;
            document.getElementById('res-loja').textContent = loja;
            document.getElementById('res-responsavel').textContent = responsavel;
            document.getElementById('res-telefone').textContent = telefone;
            document.getElementById('res-plano').textContent = plano;
            document.getElementById('res-email').textContent = email;

            const btnWhats = document.getElementById('btn-enviar-whatsapp-direto');
            if (btnWhats) btnWhats.href = urlWhatsApp;

            const btnMail = document.getElementById('btn-enviar-email-direto');
            if (btnMail) btnMail.href = urlEmail;

            // Salva credencial local para teste imediato de login
            try {
                const customUsers = JSON.parse(localStorage.getItem('app_custom_users') || '{}');
                customUsers[email] = {
                    pass: senha,
                    role: 'admin',
                    cnpj: cnpj,
                    storeName: loja,
                    responsible: responsavel,
                    phone: telefone,
                    plan: plano
                };
                localStorage.setItem('app_custom_users', JSON.stringify(customUsers));
            } catch (err) {}

            window.open(urlWhatsApp, '_blank');
            setTimeout(() => {
                window.location.href = urlEmail;
            }, 600);
        }, 900);
    },

    openLoginScreen() {
        const landingScreen = document.getElementById('landing-screen');
        const loginScreen = document.getElementById('login-screen');
        if (landingScreen) landingScreen.classList.add('hidden');
        if (loginScreen) loginScreen.classList.remove('hidden');
        setTimeout(() => {
            const emailInput = document.getElementById('email');
            if (emailInput) emailInput.focus();
        }, 100);
    },

    backToLanding() {
        const landingScreen = document.getElementById('landing-screen');
        const loginScreen = document.getElementById('login-screen');
        if (loginScreen) loginScreen.classList.add('hidden');
        if (landingScreen) landingScreen.classList.remove('hidden');
        this.navigateTo('objetivo');
    }
};

// Aliases para compatibilidade
const navegarPara = (p) => LandingModule.navigateTo(p);
const alterarCicloPreco = (c) => LandingModule.setCycle(c);
const escolherPlanoECadastrar = (p) => LandingModule.choosePlanAndRegister(p);
const processarCadastroAutomatico = (e) => LandingModule.handleLeadRegistration(e);
const abrirTelaLoginSistema = () => LandingModule.openLoginScreen();
const voltarParaAbertura = () => LandingModule.backToLanding();
