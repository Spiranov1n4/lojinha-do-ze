// ==========================================================================
// MÓDULO DO PAINEL DO ADMINISTRADOR (ADMIN MODULE)
// ==========================================================================
// Relatórios de faturamento, controle de colaboradores e senhas,
// estornos auditados, exportação para Excel/Google Planilhas e Configurações
// ==========================================================================

const AdminModule = {
    // ----------------------------------------------------------------------
    // 1. MÉTRICAS E INDICADORES EM TEMPO REAL
    // ----------------------------------------------------------------------
    updateReports() {
        const salesHistory = Store.getSalesHistory();
        const summary = Store.calculateSalesSummary(salesHistory);

        const hojeEl = document.getElementById('admin-vendas-hoje');
        const mesEl = document.getElementById('admin-vendas-mes');
        const qtdEl = document.getElementById('admin-qtd-mes');
        const ticketEl = document.getElementById('admin-ticket-mes');

        if (hojeEl) hojeEl.textContent = Utils.formatMoney(summary.vendasHoje);
        if (mesEl) mesEl.textContent = Utils.formatMoney(summary.vendasMes);
        if (qtdEl) qtdEl.textContent = String(summary.qtdMes);
        if (ticketEl) ticketEl.textContent = Utils.formatMoney(summary.ticketMedio);

        const pixEl = document.getElementById('pay-summary-pix');
        const dinEl = document.getElementById('pay-summary-dinheiro');
        const debEl = document.getElementById('pay-summary-debito');
        const credEl = document.getElementById('pay-summary-credito');

        if (pixEl) pixEl.textContent = Utils.formatMoney(summary.payPix);
        if (dinEl) dinEl.textContent = Utils.formatMoney(summary.payDinheiro);
        if (debEl) debEl.textContent = Utils.formatMoney(summary.payDebito);
        if (credEl) credEl.textContent = Utils.formatMoney(summary.payCredito);

        // Verificação de Integridade Antifraude
        const integrity = Store.checkSalesHistoryIntegrity();
        const integrityBadge = document.getElementById('integrity-status-badge');
        if (integrityBadge) {
            integrityBadge.replaceChildren();
            const icon = document.createElement('i');

            if (integrity.isIntact) {
                integrityBadge.className = "text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1";
                icon.className = "fas fa-shield-alt";
                integrityBadge.append(icon, document.createTextNode(` Integridade OK (${integrity.totalRecords} reg.)`));
            } else {
                integrityBadge.className = "text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 animate-pulse";
                icon.className = "fas fa-exclamation-triangle";
                integrityBadge.append(icon, document.createTextNode(` Alerta: ${integrity.tamperedCount} registro(s) adulterado(s)!`));
            }
        }

        this.renderRecentSalesTable(salesHistory);
        this.renderAuditLogsTable();
    },

    renderRecentSalesTable(salesHistory) {
        const tbodyRecent = document.getElementById('recent-sales-table');
        if (!tbodyRecent) return;
        tbodyRecent.replaceChildren();

        const recentSales = [...salesHistory].reverse().slice(0, 20);
        if (recentSales.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 6;
            td.className = "p-3 text-center text-slate-400 text-xs";
            td.textContent = "Nenhuma venda realizada ainda.";
            tr.appendChild(td);
            tbodyRecent.appendChild(tr);
            return;
        }

        recentSales.forEach(s => {
            const isTampered = s.signature && !Utils.verifySaleSignature(s);
            const tr = document.createElement('tr');
            tr.className = s.refunded
                ? "border-b border-slate-100 bg-rose-50/40 text-xs opacity-75"
                : "border-b border-slate-100 hover:bg-slate-50 text-xs";

            const tdDate = document.createElement('td');
            tdDate.className = "p-2 text-slate-700 font-medium";
            tdDate.textContent = `${s.dateStr || ''} ${s.timeStr || ''}`.trim();

            const tdOp = document.createElement('td');
            tdOp.className = "p-2 text-slate-800 font-semibold";
            tdOp.textContent = `${s.operatorCode} - ${s.operatorName}`;

            const tdPay = document.createElement('td');
            tdPay.className = "p-2 uppercase font-bold text-slate-600";
            tdPay.textContent = s.paymentMethod || '';

            const tdTotal = document.createElement('td');
            tdTotal.className = `p-2 font-bold ${s.refunded ? 'line-through text-rose-600' : 'text-emerald-700'}`;
            tdTotal.textContent = Utils.formatMoney(s.total);

            const tdStatus = document.createElement('td');
            tdStatus.className = "p-2 text-center";
            const badge = document.createElement('span');
            if (s.refunded) {
                badge.className = "bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded text-[10px] font-bold";
                badge.textContent = "ESTORNADA";
            } else if (isTampered) {
                badge.className = "bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold";
                badge.title = "Assinatura divergente";
                badge.textContent = "ADULTERADA";
            } else {
                badge.className = "bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded text-[10px] font-semibold";
                badge.textContent = "OK";
            }
            tdStatus.appendChild(badge);

            const tdActions = document.createElement('td');
            tdActions.className = "p-2 text-center flex justify-center gap-1";

            const reprintBtn = document.createElement('button');
            reprintBtn.type = "button";
            reprintBtn.className = "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 px-2 py-0.5 rounded text-[10px] font-semibold";
            reprintBtn.textContent = "Comprovante";
            reprintBtn.addEventListener('click', () => ReceiptModule.reprint(Number(s.id)));
            tdActions.appendChild(reprintBtn);

            if (!s.refunded) {
                const refundBtn = document.createElement('button');
                refundBtn.type = "button";
                refundBtn.className = "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-2 py-0.5 rounded text-[10px] font-semibold";
                refundBtn.textContent = "Estornar";
                refundBtn.addEventListener('click', () => this.refundSale(Number(s.id)));
                tdActions.appendChild(refundBtn);
            }

            tr.append(tdDate, tdOp, tdPay, tdTotal, tdStatus, tdActions);
            tbodyRecent.appendChild(tr);
        });
    },

    refundSale(saleId) {
        const salesHistory = Store.getSalesHistory();
        const sale = salesHistory.find(s => s.id == saleId);
        if (!sale || sale.refunded) return;

        const reason = prompt(`Estorno de Venda #${sale.id} (${Utils.formatMoney(sale.total)})\nInforme o motivo do estorno:`);
        if (!reason || reason.trim().length < APP_CONFIG.security.minCancelReasonLength) {
            alert(`Estorno cancelado. É obrigatório informar um motivo com ao menos ${APP_CONFIG.security.minCancelReasonLength} caracteres.`);
            return;
        }

        if (!Store.verifySupervisorCredentials("Confirme a senha do Administrador ou PIN Gerencial para efetivar o estorno:")) {
            alert("Credencial inválida! Estorno não autorizado.");
            return;
        }

        sale.refunded = true;
        sale.refundReason = reason.trim();
        sale.refundedAt = new Date().toISOString();
        Store.saveSalesHistory(salesHistory);

        Store.logSecurityEvent(
            "SALE_REFUNDED",
            `Venda #${sale.id} (${Utils.formatMoney(sale.total)}) estornada pelo ADM. Motivo: "${reason.trim()}"`,
            "danger",
            { saleId: sale.id, total: sale.total, reason: reason.trim() }
        );

        this.updateReports();
        this.renderOperators();
        alert(`Venda #${sale.id} estornada com sucesso!`);
    },

    renderAuditLogsTable() {
        const tbodyAudit = document.getElementById('security-audit-table');
        if (!tbodyAudit) return;
        tbodyAudit.replaceChildren();

        const logs = [...Store.getAuditLogs()].reverse().slice(0, 30);
        if (logs.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = "p-3 text-center text-slate-400 text-xs";
            td.textContent = "Nenhum evento de segurança registrado até o momento.";
            tr.appendChild(td);
            tbodyAudit.appendChild(tr);
            return;
        }

        logs.forEach(log => {
            let badgeClass = "bg-slate-100 text-slate-700 border-slate-200";
            if (log.severity === 'danger') {
                badgeClass = "bg-rose-100 text-rose-800 border-rose-200";
            } else if (log.severity === 'warning') {
                badgeClass = "bg-amber-100 text-amber-800 border-amber-200";
            }

            const tr = document.createElement('tr');
            tr.className = "border-b border-slate-100 hover:bg-slate-50 text-xs";

            const tdDate = document.createElement('td');
            tdDate.className = "p-2 text-slate-600 whitespace-nowrap";
            tdDate.textContent = `${log.dateStr || ''} ${log.timeStr || ''}`.trim();

            const tdEvent = document.createElement('td');
            tdEvent.className = "p-2";
            const eventBadge = document.createElement('span');
            eventBadge.className = `px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeClass}`;
            eventBadge.textContent = log.eventType || '';
            tdEvent.appendChild(eventBadge);

            const tdOp = document.createElement('td');
            tdOp.className = "p-2 text-slate-700 font-medium";
            tdOp.textContent = log.operator || '';

            const tdDesc = document.createElement('td');
            tdDesc.className = "p-2 text-slate-800";
            tdDesc.textContent = log.description || '';

            const tdTerm = document.createElement('td');
            tdTerm.className = "p-2 text-slate-500 font-mono text-[10px]";
            tdTerm.textContent = log.terminalId || '';

            tr.append(tdDate, tdEvent, tdOp, tdDesc, tdTerm);
            tbodyAudit.appendChild(tr);
        });
    },

    // ----------------------------------------------------------------------
    // 2. GESTÃO DE E-MAILS AUTORIZADOS PARA LOGIN DE FUNCIONÁRIOS
    // ----------------------------------------------------------------------
    renderEmployeeEmails() {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') return;
        const container = document.getElementById('employee-emails-list-container');
        if (!container) return;

        const accounts = Store.getEmployeeAccountsList();
        container.replaceChildren();

        accounts.forEach((acc, idx) => {
            const row = document.createElement('div');
            row.className = "bg-white border border-slate-200 px-3 py-2 rounded-lg flex flex-wrap justify-between items-center gap-2 text-xs";

            const leftGroup = document.createElement('div');
            leftGroup.className = "flex flex-wrap items-center gap-2";

            const emailSpan = document.createElement('span');
            emailSpan.className = "font-mono font-bold text-slate-800";
            emailSpan.textContent = acc.email;

            const sepSpan = document.createElement('span');
            sepSpan.className = "text-slate-400";
            sepSpan.textContent = "|";

            const passLabelSpan = document.createElement('span');
            passLabelSpan.className = "text-slate-600";
            passLabelSpan.textContent = "Senha: ";

            const passValueStrong = document.createElement('strong');
            passValueStrong.className = "font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-300 text-slate-800";
            passValueStrong.textContent = acc.pass;
            passLabelSpan.appendChild(passValueStrong);

            leftGroup.append(emailSpan, sepSpan, passLabelSpan);

            const rightGroup = document.createElement('div');
            rightGroup.className = "flex items-center gap-1.5";

            const editPassBtn = document.createElement('button');
            editPassBtn.type = "button";
            editPassBtn.className = "bg-slate-200 hover:bg-slate-300 text-slate-700 px-2.5 py-1 rounded text-[10px] font-semibold transition";
            editPassBtn.textContent = "Editar Senha";
            editPassBtn.addEventListener('click', () => this.editEmployeeAccountPassword(idx));
            rightGroup.appendChild(editPassBtn);

            const isDefault = acc.email === 'funcionario@empresa.com.br';
            if (!isDefault) {
                const removeBtn = document.createElement('button');
                removeBtn.type = "button";
                removeBtn.className = "bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 px-2 py-1 rounded text-[10px] transition";
                removeBtn.textContent = "Remover";
                removeBtn.addEventListener('click', () => this.removeEmployeeAccountEmail(idx));
                rightGroup.appendChild(removeBtn);
            }

            row.append(leftGroup, rightGroup);
            container.appendChild(row);
        });
    },

    addEmployeeAccountEmail() {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Somente o Administrador pode adicionar novos e-mails de funcionários.");
            return;
        }

        const emailInput = document.getElementById('new-emp-login-email');
        const passInput = document.getElementById('new-emp-login-pass');
        if (!emailInput || !passInput) return;

        const email = emailInput.value.trim().toLowerCase();
        const pass = passInput.value.trim();

        if (!email || !email.includes('@')) {
            alert("Informe um e-mail válido para o funcionário.");
            emailInput.focus();
            return;
        }

        if (!pass || pass.length < 3) {
            alert("Informe uma senha com pelo menos 3 caracteres.");
            passInput.focus();
            return;
        }

        const accounts = Store.getEmployeeAccountsList();
        if (accounts.some(a => a.email.toLowerCase() === email)) {
            alert("Este e-mail já está cadastrado.");
            return;
        }

        accounts.push({ email, pass });
        Store.saveEmployeeAccountsList(accounts);

        emailInput.value = '';
        passInput.value = '';

        Store.logSecurityEvent("EMPLOYEE_EMAIL_ADDED", `Novo e-mail de funcionário adicionado: ${email}`, "info");
        this.renderEmployeeEmails();
    },

    editEmployeeAccountPassword(index) {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Acesso negado! Somente o Administrador pode alterar a senha.");
            return;
        }

        const accounts = Store.getEmployeeAccountsList();
        const target = accounts[index];
        if (!target) return;

        const newPass = prompt(
            `Editar Senha do E-mail (${target.email}):\n\nSenha Atual: ${target.pass}\nDigite a nova senha:`,
            target.pass
        );

        if (newPass === null) return;
        const cleaned = newPass.trim();
        if (cleaned.length < 3) {
            alert("A senha deve conter pelo menos 3 caracteres.");
            return;
        }

        accounts[index].pass = cleaned;
        Store.saveEmployeeAccountsList(accounts);

        Store.logSecurityEvent("EMPLOYEE_PASSWORD_CHANGED", `Senha alterada para: ${target.email}`, "info");
        this.renderEmployeeEmails();
    },

    removeEmployeeAccountEmail(index) {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') return;
        const accounts = Store.getEmployeeAccountsList();
        const target = accounts[index];
        if (!target) return;

        if (!confirm(`Deseja remover o e-mail "${target.email}"?`)) return;

        accounts.splice(index, 1);
        Store.saveEmployeeAccountsList(accounts);
        Store.logSecurityEvent("EMPLOYEE_EMAIL_REMOVED", `E-mail removido: ${target.email}`, "warning");
        this.renderEmployeeEmails();
    },

    // ----------------------------------------------------------------------
    // 3. GESTÃO DE OPERADORES INDIVIDUAIS DE CAIXA
    // ----------------------------------------------------------------------
    renderOperators() {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') return;

        this.renderEmployeeEmails();

        const tbody = document.getElementById('operators-admin-table');
        if (!tbody) return;
        tbody.replaceChildren();

        const operators = Store.getOperators();
        const salesHistory = Store.getSalesHistory();
        const currentMonthKey = Utils.getMonthKey(new Date());

        operators.forEach(op => {
            let monthSales = 0;
            let totalSales = 0;
            let salesCount = 0;

            salesHistory.forEach(s => {
                if (s.refunded) return;
                if (s.operatorCode === op.code) {
                    totalSales += s.total;
                    salesCount++;
                    if (s.monthKey === currentMonthKey) {
                        monthSales += s.total;
                    }
                }
            });

            const tr = document.createElement('tr');
            tr.className = "border-b border-slate-100 hover:bg-slate-50";

            const tdCode = document.createElement('td');
            tdCode.className = "p-2.5 text-xs font-bold text-slate-700";
            tdCode.textContent = String(op.code);

            const tdName = document.createElement('td');
            tdName.className = "p-2.5 text-xs font-semibold text-slate-800";
            tdName.textContent = op.name;

            const tdEmail = document.createElement('td');
            tdEmail.className = "p-2.5 text-xs";
            const emailWrapper = document.createElement('div');
            emailWrapper.className = "flex items-center gap-2";

            const emailSpan = document.createElement('span');
            if (op.email) {
                emailSpan.className = "font-mono text-slate-700 text-xs";
                emailSpan.textContent = op.email;
            } else {
                emailSpan.className = "text-[11px] text-slate-400 italic";
                emailSpan.textContent = "Sem e-mail";
            }

            const editEmailBtn = document.createElement('button');
            editEmailBtn.type = "button";
            editEmailBtn.className = "bg-slate-200 hover:bg-slate-300 text-slate-700 px-2 py-1 rounded text-[10px] font-semibold transition";
            editEmailBtn.textContent = op.email ? "Editar E-mail" : "+ E-mail";
            editEmailBtn.addEventListener('click', () => this.editOperatorEmail(Number(op.code)));

            emailWrapper.append(emailSpan, editEmailBtn);
            tdEmail.appendChild(emailWrapper);

            const tdPass = document.createElement('td');
            tdPass.className = "p-2.5 text-xs";
            const passWrapper = document.createElement('div');
            passWrapper.className = "flex items-center gap-2";

            const passSpan = document.createElement('span');
            if (op.pin) {
                passSpan.className = "font-mono font-bold text-slate-800 bg-slate-100 border border-slate-300 px-2.5 py-1 rounded text-xs";
                passSpan.textContent = String(op.pin);
            } else {
                passSpan.className = "text-[11px] text-rose-600 font-semibold";
                passSpan.textContent = "Não definida";
            }

            const editPassBtn = document.createElement('button');
            editPassBtn.type = "button";
            editPassBtn.className = "bg-slate-200 hover:bg-slate-300 text-slate-700 px-2 py-1 rounded text-[10px] font-semibold transition";
            editPassBtn.textContent = "Editar Senha";
            editPassBtn.addEventListener('click', () => this.editOperatorPassword(Number(op.code)));

            passWrapper.append(passSpan, editPassBtn);
            tdPass.appendChild(passWrapper);

            const tdMonth = document.createElement('td');
            tdMonth.className = "p-2.5 text-xs font-bold text-emerald-700";
            tdMonth.textContent = Utils.formatMoney(monthSales);

            const tdTotal = document.createElement('td');
            tdTotal.className = "p-2.5 text-xs font-bold text-slate-700";
            tdTotal.textContent = Utils.formatMoney(totalSales);

            const tdCount = document.createElement('td');
            tdCount.className = "p-2.5 text-xs text-slate-600";
            tdCount.textContent = String(salesCount);

            const tdActions = document.createElement('td');
            tdActions.className = "p-2.5 text-xs text-center";
            const removeOpBtn = document.createElement('button');
            removeOpBtn.type = "button";
            removeOpBtn.className = "bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 px-2 py-1 rounded transition text-[10px]";
            removeOpBtn.textContent = "Remover";
            removeOpBtn.addEventListener('click', () => this.removeOperator(Number(op.code)));
            tdActions.appendChild(removeOpBtn);

            tr.append(tdCode, tdName, tdEmail, tdPass, tdMonth, tdTotal, tdCount, tdActions);
            tbody.appendChild(tr);
        });
    },

    addOperator() {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Apenas o Administrador pode cadastrar funcionários.");
            return;
        }

        const codeInput = document.getElementById('new-op-code');
        const nameInput = document.getElementById('new-op-name');
        const emailInput = document.getElementById('new-op-email');
        const pinInput = document.getElementById('new-op-pin');

        const code = parseInt(codeInput ? codeInput.value : 0, 10);
        const name = nameInput ? nameInput.value.trim() : '';
        const email = emailInput ? emailInput.value.trim().toLowerCase() : '';
        const pin = pinInput ? pinInput.value.trim() : '';

        if (!code || code <= 0 || !name) {
            alert("Informe um código numérico válido e o nome do funcionário.");
            return;
        }

        if (!pin || pin.length < 3) {
            alert("Informe uma senha/PIN para o funcionário (mínimo de 3 caracteres).");
            return;
        }

        const operators = Store.getOperators();
        if (operators.some(o => o.code === code)) {
            alert("Já existe um funcionário com este código.");
            return;
        }

        operators.push({ code, name, email, pin });
        Store.saveOperators(operators);

        if (email && email.includes('@')) {
            const accounts = Store.getEmployeeAccountsList();
            if (!accounts.some(a => a.email.toLowerCase() === email)) {
                accounts.push({ email, pass: pin });
                Store.saveEmployeeAccountsList(accounts);
            }
        }

        Store.logSecurityEvent("OPERATOR_ADDED", `Novo funcionário: [${code}] ${name} (${email || 'sem e-mail'})`, "info");

        if (codeInput) codeInput.value = '';
        if (nameInput) nameInput.value = '';
        if (emailInput) emailInput.value = '';
        if (pinInput) pinInput.value = '';

        this.renderOperators();
        if (typeof PosModule !== 'undefined') {
            PosModule.loadOperatorsToSelect();
        }
    },

    editOperatorEmail(code) {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Acesso restrito! Somente o Administrador pode cadastrar ou editar o e-mail do funcionário.");
            return;
        }

        const operators = Store.getOperators();
        const opIndex = operators.findIndex(o => o.code === code);
        if (opIndex === -1) return;

        const currentOp = operators[opIndex];
        const newEmail = prompt(
            `Cadastrar / Editar E-mail de "${currentOp.name}" (Cód. ${currentOp.code}):\n\nDigite o e-mail:`,
            currentOp.email || ""
        );

        if (newEmail === null) return;
        const cleaned = newEmail.trim().toLowerCase();
        if (cleaned && !cleaned.includes('@')) {
            alert("Por favor, informe um endereço de e-mail válido.");
            return;
        }

        operators[opIndex].email = cleaned;
        Store.saveOperators(operators);

        if (cleaned) {
            const accounts = Store.getEmployeeAccountsList();
            const existingIdx = accounts.findIndex(a => a.email.toLowerCase() === cleaned);
            if (existingIdx === -1) {
                accounts.push({ email: cleaned, pass: currentOp.pin || '123' });
                Store.saveEmployeeAccountsList(accounts);
            }
        }

        Store.logSecurityEvent("OPERATOR_EMAIL_UPDATED", `E-mail atualizado para [${currentOp.code}] ${currentOp.name}: ${cleaned}`, "info");
        this.renderOperators();
    },

    editOperatorPassword(code) {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Acesso restrito! Somente o Administrador pode visualizar ou editar a senha.");
            return;
        }

        const operators = Store.getOperators();
        const opIndex = operators.findIndex(o => o.code === code);
        if (opIndex === -1) return;

        const currentOp = operators[opIndex];
        const newPin = prompt(
            `Editar Senha / PIN de "${currentOp.name}" (Cód. ${currentOp.code}):\n\nSenha Atual: ${currentOp.pin || 'Sem senha'}\nDigite a nova senha:`,
            currentOp.pin || ""
        );

        if (newPin === null) return;
        const cleaned = newPin.trim();
        if (!cleaned || cleaned.length < 3) {
            alert("A senha deve ter no mínimo 3 caracteres.");
            return;
        }

        operators[opIndex].pin = cleaned;
        Store.saveOperators(operators);

        if (currentOp.email) {
            const accounts = Store.getEmployeeAccountsList();
            const accIdx = accounts.findIndex(a => a.email.toLowerCase() === currentOp.email.toLowerCase());
            if (accIdx !== -1) {
                accounts[accIdx].pass = cleaned;
                Store.saveEmployeeAccountsList(accounts);
            }
        }

        if (Store.state.activeOperator && Store.state.activeOperator.code === code) {
            Store.state.activeOperator.pin = cleaned;
        }

        Store.logSecurityEvent("OPERATOR_PIN_UPDATED", `Senha alterada para [${currentOp.code}] ${currentOp.name}`, "info");
        this.renderOperators();
        if (typeof PosModule !== 'undefined') {
            PosModule.loadOperatorsToSelect();
        }
    },

    removeOperator(code) {
        if (!Store.state.currentUser || Store.state.currentUser.role !== 'admin') {
            alert("Apenas o Administrador pode remover funcionários.");
            return;
        }

        if (!confirm(`Deseja remover o funcionário de código ${code}?`)) return;

        let operators = Store.getOperators();
        const removedOp = operators.find(o => o.code === code);
        operators = operators.filter(o => o.code !== code);
        Store.saveOperators(operators);

        if (Store.state.activeOperator && Store.state.activeOperator.code === code) {
            Store.state.activeOperator = null;
            activeOperator = null;
            localStorage.removeItem('active_operator_code');
        }

        Store.logSecurityEvent("OPERATOR_REMOVED", `Operador removido: [${code}] ${removedOp ? removedOp.name : ''}`, "warning");

        this.renderOperators();
        if (typeof PosModule !== 'undefined') {
            PosModule.loadOperatorsToSelect();
        }
    },

    // ----------------------------------------------------------------------
    // 4. EXPORTAÇÃO PARA EXCEL (.CSV) E GOOGLE PLANILHAS
    // ----------------------------------------------------------------------
    exportToExcel() {
        const sales = Store.getSalesHistory();
        const summary = Store.calculateSalesSummary(sales);

        const sanitizeCell = (v) => {
            const str = String(v === null || v === undefined ? '' : v).replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
            return `"${str}"`;
        };

        const lines = [];
        lines.push('sep=;');
        lines.push([
            sanitizeCell('RELATÓRIO DE VENDAS DO SISTEMA'),
            sanitizeCell('DATA: ' + summary.todayStr),
            sanitizeCell('VENDAS DE HOJE: ' + Utils.formatMoney(summary.vendasHoje)),
            sanitizeCell('VENDAS NO MÊS: ' + Utils.formatMoney(summary.vendasMes)),
            sanitizeCell('ATENDIMENTOS NO MÊS: ' + summary.qtdMes)
        ].join(';'));
        lines.push('');

        const headers = [
            'Pedido', 'Data da Compra', 'Hora', 'Atendido Por', 'Como Foi Pago',
            'Produtos', 'Subtotal', 'Desconto', 'Valor Total', 'Status'
        ];
        lines.push(headers.map(sanitizeCell).join(';'));

        if (sales.length === 0) {
            lines.push(sanitizeCell('Nenhuma venda registrada até o momento (' + summary.todayStr + ').'));
        } else {
            sales.forEach(s => {
                const itemsDesc = (s.items || []).map(i => `${i.qtd}x ${i.nome}`).join(' | ');
                const row = [
                    '#' + s.id,
                    s.dateStr || summary.todayStr,
                    s.timeStr || '',
                    s.operatorName || '',
                    (s.paymentMethod || '').toUpperCase(),
                    itemsDesc,
                    Utils.formatMoney(s.subtotal || 0),
                    Utils.formatMoney(s.discount || 0),
                    Utils.formatMoney(s.total || 0),
                    s.refunded ? 'ESTORNADA' : 'CONCLUÍDA'
                ];
                lines.push(row.map(sanitizeCell).join(';'));
            });
        }

        const csvContent = '\uFEFF' + lines.join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `Planilha_Vendas_${summary.todayStr.replace(/\//g, '-')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        Store.logSecurityEvent('EXPORT_SALES_EXCEL', `Exportação de vendas para Excel (${sales.length} registros)`, 'info');
    },

    exportToGoogleSheets() {
        const sales = Store.getSalesHistory();
        const summary = Store.calculateSalesSummary(sales);

        const headers = [
            'Pedido', 'Data da Compra', 'Hora', 'Atendido Por', 'Como Foi Pago',
            'Produtos', 'Subtotal', 'Desconto', 'Valor Total', 'Status'
        ];

        const tsvRows = sales.map(s => {
            const itemsDesc = (s.items || []).map(i => `${i.qtd}x ${i.nome}`).join(' | ');
            return [
                '#' + s.id,
                s.dateStr || summary.todayStr,
                s.timeStr || '',
                s.operatorName || '',
                (s.paymentMethod || '').toUpperCase(),
                itemsDesc,
                Utils.formatMoney(s.subtotal || 0),
                Utils.formatMoney(s.discount || 0),
                Utils.formatMoney(s.total || 0),
                s.refunded ? 'ESTORNADA' : 'CONCLUÍDA'
            ].join('\t');
        });

        const tsvContent = headers.join('\t') + '\r\n' + tsvRows.join('\r\n');

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(tsvContent).catch(() => {});
        }

        this.exportToExcel();
        window.open('https://docs.google.com/spreadsheets/create', '_blank');
        Store.logSecurityEvent('EXPORT_GOOGLE_SHEETS', `Exportação de vendas para Google Planilhas (${sales.length} registros)`, 'info');
    },

    // ----------------------------------------------------------------------
    // 5. CONFIGURAÇÕES RÁPIDAS DA LOJA (PLANILHA & PIX)
    // ----------------------------------------------------------------------
    loadQuickSettings() {
        const sheetInput = document.getElementById('setting-sheet-id');
        const pixInput = document.getElementById('setting-pix-key');

        if (sheetInput) sheetInput.value = Store.getSheetId();
        if (pixInput) pixInput.value = Store.getPixConfig().pixKey;
    },

    saveQuickSettings() {
        const sheetInput = document.getElementById('setting-sheet-id');
        const pixInput = document.getElementById('setting-pix-key');

        if (sheetInput) {
            const cleanId = Store.setSheetId(sheetInput.value);
            sheetInput.value = cleanId;
        }

        if (pixInput) {
            Store.setPixKey(pixInput.value);
            const pixConfig = Store.getPixConfig();
            const qrImg = document.getElementById('pix-qrcode-img');
            const pixKeyInput = document.getElementById('pix-key-input');
            if (qrImg) qrImg.src = pixConfig.qrCodeUrl;
            if (pixKeyInput) pixKeyInput.value = pixConfig.pixKey;
        }

        Store.logSecurityEvent('SETTINGS_UPDATED', 'Administrador atualizou configurações de Planilha/PIX', 'info');
        SheetsService.fetchProducts(false);
        alert('Configurações da Loja atualizadas com sucesso!');
    }
};

// Aliases para compatibilidade
const updateAdminReports = () => AdminModule.updateReports();
const renderOperatorsAdmin = () => AdminModule.renderOperators();
const addOperator = () => AdminModule.addOperator();
const addEmployeeAccountEmail = () => AdminModule.addEmployeeAccountEmail();
const exportSalesToExcel = () => AdminModule.exportToExcel();
const exportSalesToGoogleSheets = () => AdminModule.exportToGoogleSheets();
