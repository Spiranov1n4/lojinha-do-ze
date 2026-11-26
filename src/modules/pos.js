// ==========================================================================
// MÓDULO DO CAIXA / FRENTE DE VENDAS (POS MODULE)
// ==========================================================================
// Catálogo de produtos, leitor de código de barras, carrinho de compras,
// controle de operador com PIN, checkout e travas de segurança
// ==========================================================================

const PosModule = {
    // ----------------------------------------------------------------------
    // 1. SELEÇÃO E AUTENTICAÇÃO DO OPERADOR NO TOPO DO CAIXA
    // ----------------------------------------------------------------------
    loadOperatorsToSelect() {
        const select = document.getElementById('active-operator-select');
        if (!select) return;

        const currentVal = select.value;
        select.replaceChildren();

        const defaultOpt = document.createElement('option');
        defaultOpt.value = '';
        defaultOpt.textContent = '-- Selecione seu Nome --';
        select.appendChild(defaultOpt);

        const operators = Store.getOperators();
        operators.forEach(op => {
            const opt = document.createElement('option');
            opt.value = op.code;
            opt.textContent = op.name;
            select.appendChild(opt);
        });

        if (Store.state.activeOperator) {
            select.value = Store.state.activeOperator.code;
        } else if (currentVal) {
            select.value = currentVal;
        }

        this.updateOperatorAuthStatusUI();
    },

    updateOperatorAuthStatusUI() {
        const statusEl = document.getElementById('operator-auth-status');
        const select = document.getElementById('active-operator-select');
        if (!statusEl) return;

        if (Store.state.activeOperator) {
            statusEl.className = "text-[11px] font-bold px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200";
            statusEl.textContent = `✓ Ativo: ${Store.state.activeOperator.name}`;
        } else if (select && select.value) {
            statusEl.className = "text-[11px] font-semibold px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 border border-amber-200";
            statusEl.textContent = "Aguardando senha...";
        } else {
            statusEl.className = "text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-500";
            statusEl.textContent = "Selecione o funcionário";
        }
    },

    onSelectOperatorName() {
        const select = document.getElementById('active-operator-select');
        const pinInput = document.getElementById('operator-inline-pin');
        const code = select ? select.value : '';

        const operators = Store.getOperators();
        const targetOperator = operators.find(o => o.code == code) || null;

        Store.state.activeOperator = null;
        activeOperator = null;
        localStorage.removeItem('active_operator_code');

        if (pinInput) pinInput.value = '';

        if (!targetOperator) {
            this.updateOperatorAuthStatusUI();
            return;
        }

        // Se o operador não tiver PIN configurado, libera diretamente
        if (!targetOperator.pin) {
            Store.state.activeOperator = targetOperator;
            activeOperator = targetOperator;
            localStorage.setItem('active_operator_code', targetOperator.code);
            this.updateOperatorAuthStatusUI();
            const searchInput = document.getElementById('search-input');
            if (searchInput) searchInput.focus();
            return;
        }

        this.updateOperatorAuthStatusUI();

        // Foca automaticamente no campo de senha ao lado
        if (pinInput) {
            setTimeout(() => pinInput.focus(), 50);
        }
    },

    handleInlineOperatorPinInput() {
        const select = document.getElementById('active-operator-select');
        const pinInput = document.getElementById('operator-inline-pin');
        if (!select || !pinInput) return;

        const code = select.value;
        if (!code) return;

        const operators = Store.getOperators();
        const targetOperator = operators.find(o => o.code == code) || null;
        if (!targetOperator) return;

        const enteredPin = pinInput.value.trim();
        if (!enteredPin) {
            Store.state.activeOperator = null;
            activeOperator = null;
            localStorage.removeItem('active_operator_code');
            this.updateOperatorAuthStatusUI();
            return;
        }

        if (enteredPin === String(targetOperator.pin) || enteredPin === APP_CONFIG.security.supervisorPin) {
            Store.state.activeOperator = targetOperator;
            activeOperator = targetOperator;
            localStorage.setItem('active_operator_code', targetOperator.code);
            Store.logSecurityEvent("OPERATOR_ACTIVE", `Operador assumiu o terminal: ${targetOperator.code} - ${targetOperator.name}`, "info");
            this.updateOperatorAuthStatusUI();

            pinInput.value = '';
            const searchInput = document.getElementById('search-input');
            if (searchInput) searchInput.focus();
        }
    },

    handleInlineOperatorPinKey(event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();

        const select = document.getElementById('active-operator-select');
        const pinInput = document.getElementById('operator-inline-pin');
        const statusEl = document.getElementById('operator-auth-status');
        if (!select || !pinInput) return;

        const code = select.value;
        const operators = Store.getOperators();
        const targetOperator = operators.find(o => o.code == code) || null;
        if (!targetOperator) return;

        const enteredPin = pinInput.value.trim();
        if (enteredPin === String(targetOperator.pin) || enteredPin === APP_CONFIG.security.supervisorPin) {
            this.handleInlineOperatorPinInput();
        } else {
            Store.logSecurityEvent("OPERATOR_SWITCH_DENIED", `Tentativa de acesso falha para ${targetOperator.code} - ${targetOperator.name}`, "warning");
            pinInput.value = '';
            if (statusEl) {
                statusEl.className = "text-[11px] font-bold px-2.5 py-1 rounded-md bg-rose-100 text-rose-700 border border-rose-200";
                statusEl.textContent = "Senha incorreta!";
            }
            pinInput.focus();
        }
    },

    // ----------------------------------------------------------------------
    // 2. CATÁLOGO DE PRODUTOS E LEITOR DE CÓDIGO DE BARRAS
    // ----------------------------------------------------------------------
    getAvailableStock(product) {
        if (!product || product.estoqueAtual === '' || product.estoqueAtual === undefined || product.estoqueAtual === null) {
            return null;
        }
        const parsed = parseInt(product.estoqueAtual, 10);
        return isNaN(parsed) ? null : parsed;
    },

    renderProducts(products) {
        const tbody = document.getElementById('products-table-body');
        if (!tbody) return;
        tbody.replaceChildren();

        const list = Array.isArray(products) ? products : Store.state.productsDatabase;

        if (list.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 4;
            td.className = "p-4 text-center text-slate-400 text-xs";
            td.textContent = "Nenhum produto localizado na planilha.";
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        list.forEach(p => {
            const stock = this.getAvailableStock(p);
            const isOutOfStock = stock !== null && stock <= 0;
            const isInvalidPrice = !p.preco || p.preco <= 0;
            const isDisabled = isOutOfStock || isInvalidPrice;

            const tr = document.createElement('tr');
            tr.className = isDisabled ? "bg-slate-50 opacity-60 transition text-center" : "hover:bg-slate-50 transition text-center";

            // Nome do Produto + Badge de Estoque
            const tdName = document.createElement('td');
            tdName.className = "p-2.5 text-xs font-semibold text-slate-800 text-center";
            tdName.appendChild(document.createTextNode(p.nome || ''));

            if (stock !== null) {
                const badge = document.createElement('span');
                if (stock <= 0) {
                    badge.className = "ml-1.5 bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded text-[10px] font-bold";
                    badge.textContent = "Sem Estoque";
                } else if (stock <= (parseInt(p.estoqueMinimo, 10) || 3)) {
                    badge.className = "ml-1.5 bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-semibold";
                    badge.textContent = `Restam ${stock}`;
                }
                tdName.appendChild(badge);
            }

            // Características (sem exibir código de barras visível)
            const tdFeatures = document.createElement('td');
            tdFeatures.className = "p-2.5 text-xs text-slate-500 text-center";
            tdFeatures.textContent = p.caracteristicas || '';

            // Preço
            const tdPrice = document.createElement('td');
            tdPrice.className = "p-2.5 text-xs font-bold text-slate-800 text-center";
            tdPrice.textContent = Utils.formatMoney(p.preco);

            // Ação (+ Adicionar)
            const btnTd = document.createElement('td');
            btnTd.className = "p-2.5 text-xs text-center";

            const btn = document.createElement('button');
            btn.type = "button";
            if (isOutOfStock) {
                btn.disabled = true;
                btn.className = "bg-slate-300 text-slate-500 px-3 py-1 rounded text-[11px] font-medium cursor-not-allowed";
                btn.textContent = "Esgotado";
            } else if (isInvalidPrice) {
                btn.disabled = true;
                btn.className = "bg-rose-100 text-rose-600 px-3 py-1 rounded text-[11px] font-medium cursor-not-allowed";
                btn.textContent = "Preço Inválido";
            } else {
                btn.className = "bg-slate-700 hover:bg-slate-800 text-white px-3 py-1 rounded text-[11px] font-medium transition shadow-sm";
                btn.textContent = "+ Adicionar";
                btn.addEventListener('click', () => this.addToCart(p.codigo));
            }
            btnTd.appendChild(btn);

            tr.append(tdName, tdFeatures, tdPrice, btnTd);
            tbody.appendChild(tr);
        });
    },

    filterProducts() {
        const searchInput = document.getElementById('search-input');
        const query = Utils.normalizeText(searchInput ? searchInput.value : '');
        const filtered = Store.state.productsDatabase.filter(p => {
            return Utils.normalizeText(p.codigo).includes(query) ||
                   Utils.normalizeText(p.ean).includes(query) ||
                   Utils.normalizeText(p.nome).includes(query) ||
                   Utils.normalizeText(p.caracteristicas).includes(query) ||
                   Utils.normalizeText(p.categoria).includes(query);
        });
        this.renderProducts(filtered);
    },

    // Suporte a Maquininha / Leitor de Código de Barras (envia Enter automaticamente)
    handleBarcodeScannerKey(event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();

        const searchInput = document.getElementById('search-input');
        if (!searchInput) return;

        const raw = searchInput.value.trim();
        if (!raw) return;

        const norm = Utils.normalizeText(raw);

        // Busca exata por código de barras ou SKU
        let matched = Store.state.productsDatabase.find(
            p => Utils.normalizeText(p.ean) === norm || Utils.normalizeText(p.codigo) === norm
        );

        if (!matched) {
            const candidates = Store.state.productsDatabase.filter(p =>
                Utils.normalizeText(p.codigo).includes(norm) ||
                Utils.normalizeText(p.ean).includes(norm) ||
                Utils.normalizeText(p.nome).includes(norm)
            );
            if (candidates.length === 1) matched = candidates[0];
        }

        if (matched) {
            this.addToCart(matched.codigo);
            searchInput.value = '';
            this.renderProducts(Store.state.productsDatabase);
            searchInput.focus();
        }
    },

    // ----------------------------------------------------------------------
    // 3. CARRINHO DE ATENDIMENTO
    // ----------------------------------------------------------------------
    addToCart(code) {
        if (!Store.state.activeOperator) {
            const select = document.getElementById('active-operator-select');
            const pinInput = document.getElementById('operator-inline-pin');
            if (select && select.value && pinInput) {
                alert("Digite a senha do funcionário selecionado no topo para liberar o caixa!");
                pinInput.focus();
            } else {
                alert("Por favor, selecione o Funcionário e informe a senha no topo antes de adicionar produtos!");
                if (select) select.focus();
            }
            return;
        }

        const product = Store.state.productsDatabase.find(p => p.codigo === code);
        if (!product) return;

        if (!product.preco || product.preco <= 0) {
            alert("Operação bloqueada: Este produto está com preço zerado ou inválido.");
            return;
        }

        const maxStock = this.getAvailableStock(product);
        const existingItem = Store.state.cart.find(item => item.codigo === code);
        const currentQty = existingItem ? existingItem.qtd : 0;

        if (maxStock !== null && currentQty + 1 > maxStock) {
            alert(`Estoque insuficiente!\n"${product.nome}" possui apenas ${maxStock} unidade(s) em estoque.`);
            return;
        }

        if (existingItem) {
            existingItem.qtd++;
        } else {
            Store.state.cart.push({ ...product, qtd: 1, itemDiscount: 0 });
        }

        cart = Store.state.cart;
        this.renderCart();
    },

    changeCartQuantity(code, delta) {
        const item = Store.state.cart.find(i => i.codigo === code);
        if (!item) return;

        const newQty = item.qtd + delta;
        if (newQty < 1) return;

        const product = Store.state.productsDatabase.find(p => p.codigo === code) || item;
        const maxStock = this.getAvailableStock(product);

        if (delta > 0 && maxStock !== null && newQty > maxStock) {
            alert(`Estoque máximo atingido (${maxStock} un.) para "${item.nome}".`);
            return;
        }

        item.qtd = newQty;
        this.renderCart();
    },

    updateItemQuantity(code, val) {
        const item = Store.state.cart.find(i => i.codigo === code);
        if (!item) return;

        let newQty = Math.max(1, parseInt(val, 10) || 1);
        const product = Store.state.productsDatabase.find(p => p.codigo === code) || item;
        const maxStock = this.getAvailableStock(product);

        if (maxStock !== null && newQty > maxStock) {
            alert(`Quantidade ajustada para o limite em estoque (${maxStock} un.).`);
            newQty = maxStock;
        }

        item.qtd = newQty;
        this.renderCart();
    },

    updateItemDiscount(code, val, inputElement) {
        const item = Store.state.cart.find(i => i.codigo === code);
        if (!item) return;

        let requestedDiscount = Math.min(Math.max(parseFloat(val) || 0, 0), 100);

        // Trava: Desconto acima de 10% exige autorização do Supervisor
        if (requestedDiscount > APP_CONFIG.security.maxOperatorDiscountPercent && !Store.state.supervisorDiscountAuthorized) {
            const authorized = Store.verifySupervisorCredentials(
                `Desconto de ${requestedDiscount}% no item "${item.nome}" excede o limite do operador (${APP_CONFIG.security.maxOperatorDiscountPercent}%).\n\nInforme o PIN Gerencial ou senha do Administrador para autorizar:`
            );
            if (!authorized) {
                alert(`Desconto não autorizado! Limite sem supervisor: ${APP_CONFIG.security.maxOperatorDiscountPercent}%.`);
                Store.logSecurityEvent("DISCOUNT_BLOCKED", `Desconto de ${requestedDiscount}% bloqueado no item ${item.codigo}`, "warning");
                requestedDiscount = item.itemDiscount || 0;
                if (inputElement) inputElement.value = requestedDiscount;
                return;
            }
            Store.state.supervisorDiscountAuthorized = true;
            Store.logSecurityEvent("SUPERVISOR_DISCOUNT_AUTH", `Supervisor autorizou desconto acima de ${APP_CONFIG.security.maxOperatorDiscountPercent}%`, "info");
        }

        item.itemDiscount = requestedDiscount;
        Store.saveCart();
        this.recalculateCheckout();
    },

    removeItem(code) {
        const item = Store.state.cart.find(i => i.codigo === code);
        if (item) {
            Store.logSecurityEvent("CART_ITEM_REMOVED", `Item removido do carrinho: ${item.qtd}x ${item.nome} (${item.codigo})`, "info");
        }
        Store.state.cart = Store.state.cart.filter(i => i.codigo !== code);
        cart = Store.state.cart;
        this.renderCart();
    },

    renderCart() {
        Store.saveCart();

        const container = document.getElementById('cart-items');
        if (!container) return;
        container.replaceChildren();

        const subtotalEl = document.getElementById('subtotal-val');

        if (Store.state.cart.length === 0) {
            const emptyP = document.createElement('p');
            emptyP.className = "text-slate-400 text-center py-6 text-xs";
            emptyP.textContent = "Nenhum produto selecionado.";
            container.appendChild(emptyP);
            if (subtotalEl) subtotalEl.textContent = 'R$ 0,00';
            return;
        }

        let subtotal = 0;
        Store.state.cart.forEach(item => {
            const itemTotal = Utils.roundCurrency(item.preco * item.qtd);
            subtotal = Utils.roundCurrency(subtotal + itemTotal);

            const div = document.createElement('div');
            div.className = "flex flex-col bg-slate-50 p-2 rounded border border-slate-200 text-xs";

            const topRow = document.createElement('div');
            topRow.className = "flex justify-between items-center mb-1";

            const titleSpan = document.createElement('span');
            titleSpan.className = "font-bold text-slate-800";
            titleSpan.textContent = item.nome;

            const removeBtn = document.createElement('button');
            removeBtn.type = "button";
            removeBtn.className = "text-rose-500 hover:text-rose-700 text-[10px]";
            const trashIcon = document.createElement('i');
            trashIcon.className = "fas fa-trash";
            removeBtn.appendChild(trashIcon);
            removeBtn.addEventListener('click', () => this.removeItem(item.codigo));

            topRow.append(titleSpan, removeBtn);

            const bottomRow = document.createElement('div');
            bottomRow.className = "flex justify-between items-center text-[11px] text-slate-600 gap-2";

            const qtyControls = document.createElement('div');
            qtyControls.className = "flex items-center gap-1";

            const qtyLabel = document.createElement('span');
            qtyLabel.textContent = "Qtd:";

            const minusBtn = document.createElement('button');
            minusBtn.type = "button";
            minusBtn.className = "bg-slate-200 hover:bg-slate-300 px-1.5 py-0.5 rounded font-bold";
            minusBtn.textContent = "-";
            minusBtn.addEventListener('click', () => this.changeCartQuantity(item.codigo, -1));

            const qtyInput = document.createElement('input');
            qtyInput.type = "number";
            qtyInput.value = item.qtd;
            qtyInput.min = "1";
            qtyInput.className = "w-10 border border-slate-300 rounded text-center font-semibold p-0.5 bg-white";
            qtyInput.addEventListener('change', (e) => this.updateItemQuantity(item.codigo, e.target.value));

            const plusBtn = document.createElement('button');
            plusBtn.type = "button";
            plusBtn.className = "bg-slate-200 hover:bg-slate-300 px-1.5 py-0.5 rounded font-bold";
            plusBtn.textContent = "+";
            plusBtn.addEventListener('click', () => this.changeCartQuantity(item.codigo, 1));

            qtyControls.append(qtyLabel, minusBtn, qtyInput, plusBtn);

            const totalSpan = document.createElement('span');
            totalSpan.className = "font-bold text-slate-800";
            totalSpan.textContent = Utils.formatMoney(itemTotal);

            bottomRow.append(qtyControls, totalSpan);
            div.append(topRow, bottomRow);
            container.appendChild(div);
        });

        if (subtotalEl) subtotalEl.textContent = Utils.formatMoney(subtotal);
    },

    // ----------------------------------------------------------------------
    // 4. CHECKOUT E PAGAMENTO
    // ----------------------------------------------------------------------
    openCheckoutModal() {
        if (!Store.state.activeOperator) {
            alert("Por favor, selecione qual funcionário está operando a máquina no momento!");
            const select = document.getElementById('active-operator-select');
            if (select) select.focus();
            return;
        }

        if (Store.state.cart.length === 0) {
            alert("O carrinho está vazio.");
            return;
        }

        Store.state.isProcessingSale = false;
        Store.state.supervisorDiscountAuthorized = false;

        const opDisplay = document.getElementById('checkout-operator-display');
        const discInput = document.getElementById('checkout-discount-input');

        if (opDisplay) opDisplay.textContent = `${Store.state.activeOperator.code} - ${Store.state.activeOperator.name}`;
        if (discInput) discInput.value = 0;

        this.renderCheckoutProductsList();
        this.recalculateCheckout();
        this.selectPaymentMethod('pix');

        const modal = document.getElementById('checkout-modal');
        if (modal) modal.classList.remove('hidden');
    },

    closeCheckoutModal() {
        const modal = document.getElementById('checkout-modal');
        if (modal) modal.classList.add('hidden');
    },

    renderCheckoutProductsList() {
        const container = document.getElementById('checkout-products-list');
        if (!container) return;
        container.replaceChildren();

        Store.state.cart.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = "flex flex-col bg-slate-50 p-2 rounded border border-slate-200 text-xs gap-1";

            const headerDiv = document.createElement('div');
            headerDiv.className = "flex justify-between items-center";

            const nameP = document.createElement('p');
            nameP.className = "font-bold text-slate-800";
            nameP.textContent = item.nome;

            const priceSpan = document.createElement('span');
            priceSpan.className = "font-bold text-slate-800";
            priceSpan.textContent = Utils.formatMoney(Utils.roundCurrency(item.preco * item.qtd));

            headerDiv.append(nameP, priceSpan);

            const detailsDiv = document.createElement('div');
            detailsDiv.className = "flex justify-between items-center text-slate-500 border-t border-slate-100 pt-1 text-[11px]";

            const qtySpan = document.createElement('span');
            qtySpan.textContent = `Qtd: ${item.qtd} x ${Utils.formatMoney(item.preco)}`;

            const discWrapper = document.createElement('div');
            discWrapper.className = "flex items-center gap-1";

            const discLabel = document.createElement('span');
            discLabel.textContent = "Desc (%):";

            const discInput = document.createElement('input');
            discInput.type = "number";
            discInput.value = item.itemDiscount || 0;
            discInput.min = "0";
            discInput.max = "100";
            discInput.className = "w-12 border border-slate-300 rounded text-center font-bold p-0.5 bg-white text-slate-800";
            discInput.addEventListener('change', (e) => this.updateItemDiscount(item.codigo, e.target.value, discInput));

            discWrapper.append(discLabel, discInput);
            detailsDiv.append(qtySpan, discWrapper);
            itemDiv.append(headerDiv, detailsDiv);

            container.appendChild(itemDiv);
        });
    },

    calculateCheckoutTotals() {
        let subtotalBruto = 0;
        let totalDescontoItens = 0;

        Store.state.cart.forEach(item => {
            const itemBruto = Utils.roundCurrency(item.preco * item.qtd);
            const descVal = Utils.roundCurrency(itemBruto * ((item.itemDiscount || 0) / 100));
            subtotalBruto = Utils.roundCurrency(subtotalBruto + itemBruto);
            totalDescontoItens = Utils.roundCurrency(totalDescontoItens + descVal);
        });

        const subtotalComDescItens = Utils.roundCurrency(subtotalBruto - totalDescontoItens);
        const discInput = document.getElementById('checkout-discount-input');
        let generalDiscountPercent = Math.min(Math.max(parseFloat(discInput ? discInput.value : 0) || 0, 0), 100);

        if (generalDiscountPercent > APP_CONFIG.security.maxOperatorDiscountPercent && !Store.state.supervisorDiscountAuthorized) {
            generalDiscountPercent = APP_CONFIG.security.maxOperatorDiscountPercent;
        }

        const generalDiscountVal = Utils.roundCurrency(subtotalComDescItens * (generalDiscountPercent / 100));
        const totalDescontoGeral = Utils.roundCurrency(totalDescontoItens + generalDiscountVal);
        const totalFinal = Math.max(Utils.roundCurrency(subtotalBruto - totalDescontoGeral), 0);

        return {
            subtotalBruto,
            totalDescontoItens,
            generalDiscountPercent,
            totalDescontoGeral,
            totalFinal
        };
    },

    recalculateCheckout() {
        const totals = this.calculateCheckoutTotals();

        const subEl = document.getElementById('checkout-subtotal');
        const descEl = document.getElementById('checkout-discount');
        const totEl = document.getElementById('checkout-total');

        if (subEl) subEl.textContent = Utils.formatMoney(totals.subtotalBruto);
        if (descEl) descEl.textContent = Utils.formatMoney(totals.totalDescontoGeral);
        if (totEl) totEl.textContent = Utils.formatMoney(totals.totalFinal);

        if (Store.state.selectedPaymentMethod === 'dinheiro') {
            this.calculateChange();
        }
    },

    handleGeneralDiscountChange(forcePrompt = false) {
        const discountInput = document.getElementById('checkout-discount-input');
        if (!discountInput) return;

        let generalDiscountPercent = Math.min(Math.max(parseFloat(discountInput.value) || 0, 0), 100);

        if (generalDiscountPercent > APP_CONFIG.security.maxOperatorDiscountPercent && !Store.state.supervisorDiscountAuthorized) {
            if (forcePrompt) {
                const authorized = Store.verifySupervisorCredentials(
                    `Desconto geral de ${generalDiscountPercent}% excede o limite do operador (${APP_CONFIG.security.maxOperatorDiscountPercent}%).\n\nInforme o PIN Gerencial ou senha do Administrador para autorizar:`
                );
                if (!authorized) {
                    alert(`Desconto não autorizado! Limite sem supervisor: ${APP_CONFIG.security.maxOperatorDiscountPercent}%.`);
                    Store.logSecurityEvent("DISCOUNT_BLOCKED", `Desconto geral de ${generalDiscountPercent}% bloqueado`, "warning");
                    discountInput.value = APP_CONFIG.security.maxOperatorDiscountPercent;
                } else {
                    Store.state.supervisorDiscountAuthorized = true;
                    Store.logSecurityEvent("SUPERVISOR_DISCOUNT_AUTH", `Supervisor autorizou desconto geral de ${generalDiscountPercent}%`, "info");
                }
            } else {
                return;
            }
        }
        this.recalculateCheckout();
    },

    selectPaymentMethod(method) {
        Store.state.selectedPaymentMethod = method;
        selectedPaymentMethod = method;

        const btnPix = document.getElementById('btn-pay-pix');
        const btnDinheiro = document.getElementById('btn-pay-dinheiro');
        const btnDebito = document.getElementById('btn-pay-debito');
        const btnCredito = document.getElementById('btn-pay-credito');

        const areaPix = document.getElementById('pay-area-pix');
        const areaDinheiro = document.getElementById('pay-area-dinheiro');
        const areaCard = document.getElementById('pay-area-card');

        [btnPix, btnDinheiro, btnDebito, btnCredito].forEach(btn => {
            if (btn) btn.className = "p-2.5 border rounded-lg font-semibold text-xs flex flex-col items-center justify-center transition border-slate-200 text-slate-600 hover:bg-slate-50";
        });

        if (areaPix) areaPix.classList.add('hidden');
        if (areaDinheiro) areaDinheiro.classList.add('hidden');
        if (areaCard) areaCard.classList.add('hidden');

        if (method === 'pix') {
            if (btnPix) btnPix.className = "p-2.5 border rounded-lg font-semibold text-xs flex flex-col items-center justify-center transition border-slate-400 bg-slate-100 text-slate-800";
            if (areaPix) areaPix.classList.remove('hidden');
        } else if (method === 'dinheiro') {
            if (btnDinheiro) btnDinheiro.className = "p-2.5 border rounded-lg font-semibold text-xs flex flex-col items-center justify-center transition border-emerald-400 bg-emerald-50 text-emerald-800";
            if (areaDinheiro) {
                areaDinheiro.classList.remove('hidden');
                const cashInput = document.getElementById('cash-given');
                if (cashInput) cashInput.value = '';
                this.calculateChange();
            }
        } else {
            const targetBtn = method === 'debito' ? btnDebito : btnCredito;
            if (targetBtn) targetBtn.className = "p-2.5 border rounded-lg font-semibold text-xs flex flex-col items-center justify-center transition border-indigo-300 bg-indigo-50 text-indigo-800";
            if (areaCard) areaCard.classList.remove('hidden');
        }
    },

    calculateChange() {
        const totals = this.calculateCheckoutTotals();
        const cashGivenInput = document.getElementById('cash-given');
        const cashGiven = Utils.roundCurrency(parseFloat(cashGivenInput ? cashGivenInput.value : 0) || 0);
        const change = Math.max(Utils.roundCurrency(cashGiven - totals.totalFinal), 0);

        const changeEl = document.getElementById('cash-change');
        if (changeEl) changeEl.textContent = Utils.formatMoney(change);
    },

    copyPixKey() {
        const pixKeyInput = document.getElementById('pix-key-input');
        const key = pixKeyInput ? pixKeyInput.value : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(key).then(() => {
                const btn = document.getElementById('btn-copy-pix');
                if (btn) {
                    btn.textContent = 'Copiado!';
                    setTimeout(() => { btn.textContent = 'Copiar'; }, 2000);
                }
            });
        }
    },

    confirmPayment() {
        if (Store.state.isProcessingSale) return;

        if (!Store.state.activeOperator) {
            alert("Operador não autenticado!");
            return;
        }

        const totals = this.calculateCheckoutTotals();

        // Validação de desconto total acumulado
        const effectiveDiscountPercent = totals.subtotalBruto > 0
            ? (totals.totalDescontoGeral / totals.subtotalBruto) * 100
            : 0;

        if (effectiveDiscountPercent > APP_CONFIG.security.maxOperatorDiscountPercent + 0.01 && !Store.state.supervisorDiscountAuthorized) {
            const authorized = Store.verifySupervisorCredentials(
                `O desconto acumulado (${effectiveDiscountPercent.toFixed(1)}%) ultrapassa o limite (${APP_CONFIG.security.maxOperatorDiscountPercent}%).\n\nDigite o PIN Gerencial ou senha do Administrador:`
            );
            if (!authorized) {
                alert("Venda bloqueada: Desconto acumulado não autorizado pelo Supervisor.");
                return;
            }
            Store.state.supervisorDiscountAuthorized = true;
        }

        let cashGiven = 0;
        let changeVal = 0;

        if (Store.state.selectedPaymentMethod === 'dinheiro') {
            const cashInput = document.getElementById('cash-given');
            cashGiven = Utils.roundCurrency(parseFloat(cashInput ? cashInput.value : 0) || 0);
            if (cashGiven < totals.totalFinal) {
                alert(`O valor entregue (${Utils.formatMoney(cashGiven)}) é menor que o valor total (${Utils.formatMoney(totals.totalFinal)}).`);
                return;
            }
            changeVal = Utils.roundCurrency(cashGiven - totals.totalFinal);
        }

        Store.state.isProcessingSale = true;

        const now = new Date();
        const saleRecord = {
            id: Date.now(),
            timestamp: now.toISOString(),
            dateStr: now.toLocaleDateString('pt-BR'),
            timeStr: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
            monthKey: Utils.getMonthKey(now),
            operatorCode: Store.state.activeOperator.code,
            operatorName: Store.state.activeOperator.name,
            terminalId: Store.getMachineId(),
            subtotal: totals.subtotalBruto,
            discount: totals.totalDescontoGeral,
            total: totals.totalFinal,
            paymentMethod: Store.state.selectedPaymentMethod,
            cashGiven: cashGiven,
            change: changeVal,
            supervisorAuthorized: Store.state.supervisorDiscountAuthorized,
            refunded: false,
            items: Store.state.cart.map(i => ({ ...i }))
        };

        saleRecord.signature = Utils.generateSaleSignature(saleRecord);

        // Abate o estoque local
        saleRecord.items.forEach(soldItem => {
            const dbProd = Store.state.productsDatabase.find(p => p.codigo === soldItem.codigo);
            if (dbProd && dbProd.estoqueAtual !== '' && dbProd.estoqueAtual !== undefined) {
                const currentStock = parseInt(dbProd.estoqueAtual, 10);
                if (!isNaN(currentStock)) {
                    dbProd.estoqueAtual = String(Math.max(0, currentStock - soldItem.qtd));
                    dbProd.caracteristicas = [
                        dbProd.categoria ? `${dbProd.categoria}` : '',
                        `Estoque: ${dbProd.estoqueAtual}`
                    ].filter(Boolean).join(' • ');
                }
            }
        });

        const salesHistory = Store.getSalesHistory();
        salesHistory.push(saleRecord);
        Store.saveSalesHistory(salesHistory);

        Store.logSecurityEvent(
            "SALE_COMPLETED",
            `Venda #${saleRecord.id} (${saleRecord.paymentMethod.toUpperCase()}) - Total: ${Utils.formatMoney(saleRecord.total)}`,
            "info",
            { saleId: saleRecord.id, total: saleRecord.total }
        );

        Store.state.lastCompletedSale = saleRecord;
        lastCompletedSale = saleRecord;

        if (typeof ReceiptModule !== 'undefined') {
            ReceiptModule.render(saleRecord);
        }

        this.closeCheckoutModal();

        const successModal = document.getElementById('success-modal');
        if (successModal) successModal.classList.remove('hidden');

        Store.state.cart = [];
        cart = [];
        this.renderCart();
        this.filterProducts();
        Store.state.isProcessingSale = false;
    },

    closeSuccessModal() {
        const modal = document.getElementById('success-modal');
        if (modal) modal.classList.add('hidden');
    },

    // ----------------------------------------------------------------------
    // 5. CANCELAMENTO AUDITADO
    // ----------------------------------------------------------------------
    promptCancellation() {
        const reasonInput = document.getElementById('cancel-reason');
        if (reasonInput) reasonInput.value = '';
        const modal = document.getElementById('cancel-modal');
        if (modal) modal.classList.remove('hidden');
    },

    closeCancelModal() {
        const modal = document.getElementById('cancel-modal');
        if (modal) modal.classList.add('hidden');
    },

    confirmCancellation() {
        const reasonInput = document.getElementById('cancel-reason');
        const reason = reasonInput ? reasonInput.value.trim() : '';

        if (!reason || reason.length < APP_CONFIG.security.minCancelReasonLength) {
            alert(`Informe uma justificativa detalhada (mínimo de ${APP_CONFIG.security.minCancelReasonLength} caracteres).`);
            return;
        }

        const totals = this.calculateCheckoutTotals();
        const itemsSummary = Store.state.cart.map(i => `${i.qtd}x ${i.nome} (${i.codigo})`).join(', ');

        Store.logSecurityEvent(
            "CHECKOUT_CANCELLED",
            `Cancelamento de atendimento (${Utils.formatMoney(totals.totalFinal)}) - Motivo: "${reason}" | Itens: [${itemsSummary}]`,
            "danger",
            {
                canceledTotal: totals.totalFinal,
                reason: reason,
                items: Store.state.cart.map(i => ({ codigo: i.codigo, nome: i.nome, qtd: i.qtd, preco: i.preco }))
            }
        );

        Store.state.cart = [];
        cart = [];
        this.renderCart();

        alert(`Venda cancelada e registrada na auditoria do sistema!\nMotivo: ${reason}`);
        this.closeCancelModal();
        this.closeCheckoutModal();
    }
};

// Aliases para compatibilidade
const addToCart = (code) => PosModule.addToCart(code);
const filterProducts = () => PosModule.filterProducts();
const handleBarcodeScannerKey = (e) => PosModule.handleBarcodeScannerKey(e);
const onSelectOperatorName = () => PosModule.onSelectOperatorName();
const handleInlineOperatorPinInput = () => PosModule.handleInlineOperatorPinInput();
const handleInlineOperatorPinKey = (e) => PosModule.handleInlineOperatorPinKey(e);
const openCheckoutModal = () => PosModule.openCheckoutModal();
const closeCheckoutModal = () => PosModule.closeCheckoutModal();
const selectPaymentMethod = (m) => PosModule.selectPaymentMethod(m);
const calculateChange = () => PosModule.calculateChange();
const copyPixKey = () => PosModule.copyPixKey();
const confirmPayment = () => PosModule.confirmPayment();
const closeSuccessModal = () => PosModule.closeSuccessModal();
const promptCancellation = () => PosModule.promptCancellation();
const closeCancelModal = () => PosModule.closeCancelModal();
const confirmCancellation = () => PosModule.confirmCancellation();
const handleGeneralDiscountChange = (f) => PosModule.handleGeneralDiscountChange(f);
