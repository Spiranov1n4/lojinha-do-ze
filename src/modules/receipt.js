// ==========================================================================
// MÓDULO DO COMPROVANTE DE PAGAMENTO (RECEIPT MODULE)
// ==========================================================================
// Geração via DOM puro (Data, Atendente, Forma de Pagto, Produtos e Valores)
// e impressão térmica 80mm / A4 sem folha em branco
// ==========================================================================

const ReceiptModule = {
    formatPaymentMethodLabel(method) {
        const map = {
            pix: 'PIX',
            dinheiro: 'DINHEIRO',
            debito: 'CARTÃO DE DÉBITO',
            credito: 'CARTÃO DE CRÉDITO'
        };
        const key = String(method || '').toLowerCase();
        return map[key] || String(method || '-').toUpperCase();
    },

    createMetaRow(label, value) {
        const row = document.createElement('div');
        row.className = 'receipt-meta-row';

        const strong = document.createElement('span');
        strong.className = 'receipt-meta-label';
        strong.textContent = label + ' ';

        const valSpan = document.createElement('span');
        valSpan.textContent = value;

        row.append(strong, valSpan);
        return row;
    },

    createTotalRow(label, value, customClass) {
        const row = document.createElement('div');
        row.className = customClass || 'receipt-total-row';

        const left = document.createElement('span');
        left.textContent = label;

        const right = document.createElement('span');
        right.textContent = value;

        row.append(left, right);
        return row;
    },

    buildReceiptDOM(sale) {
        const wrapper = document.createElement('div');
        wrapper.className = 'receipt-container';

        const title = document.createElement('div');
        title.className = 'receipt-title';
        title.textContent = 'COMPROVANTE DE PAGAMENTO';
        wrapper.appendChild(title);

        if (sale.refunded) {
            const banner = document.createElement('div');
            banner.className = 'receipt-status-banner';
            banner.textContent = '*** VENDA ESTORNADA / CANCELADA ***';
            wrapper.appendChild(banner);
        }

        const paymentLabel = this.formatPaymentMethodLabel(sale.paymentMethod);
        const metaSection = document.createElement('div');
        metaSection.className = 'receipt-meta';

        const dateTimeStr = [sale.dateStr || '-', sale.timeStr || ''].filter(Boolean).join(' às ');
        metaSection.appendChild(this.createMetaRow('Data da Compra:', dateTimeStr));
        metaSection.appendChild(this.createMetaRow('Atendido por:', sale.operatorName || '-'));
        metaSection.appendChild(this.createMetaRow('Como foi pago:', paymentLabel));
        metaSection.appendChild(this.createMetaRow('Nº do Pedido:', '#' + String(sale.id || '-')));
        wrapper.appendChild(metaSection);

        const itemsSection = document.createElement('div');
        itemsSection.className = 'receipt-items-section';

        const itemsHeader = document.createElement('div');
        itemsHeader.className = 'receipt-items-header';
        itemsHeader.textContent = 'PRODUTOS ADQUIRIDOS:';
        itemsSection.appendChild(itemsHeader);

        const items = Array.isArray(sale.items) ? sale.items : [];
        if (items.length === 0) {
            const emptyRow = document.createElement('div');
            emptyRow.textContent = 'Nenhum item registrado';
            itemsSection.appendChild(emptyRow);
        } else {
            items.forEach(item => {
                const qtd = Number(item.qtd) || 1;
                const unitPrice = Number(item.preco) || 0;
                const itemSubtotal = unitPrice * qtd;
                const descPercent = Number(item.itemDiscount) || 0;
                const itemFinal = descPercent > 0 ? itemSubtotal * (1 - descPercent / 100) : itemSubtotal;
                const descInfo = descPercent > 0 ? ' (-' + descPercent + '%)' : '';

                const itemRow = document.createElement('div');
                itemRow.className = 'receipt-item-row';

                const nameSpan = document.createElement('span');
                nameSpan.className = 'receipt-item-name';
                nameSpan.textContent = qtd + 'x ' + (item.nome || 'Produto') + descInfo;

                const priceSpan = document.createElement('span');
                priceSpan.className = 'receipt-item-price';
                priceSpan.textContent = Utils.formatMoney(itemFinal);

                itemRow.append(nameSpan, priceSpan);
                itemsSection.appendChild(itemRow);
            });
        }
        wrapper.appendChild(itemsSection);

        const totalsSection = document.createElement('div');
        totalsSection.className = 'receipt-totals-section';
        totalsSection.appendChild(this.createTotalRow('Subtotal:', Utils.formatMoney(sale.subtotal || 0), 'receipt-total-row'));
        totalsSection.appendChild(this.createTotalRow('Desconto:', Utils.formatMoney(sale.discount || 0), 'receipt-total-row'));
        totalsSection.appendChild(this.createTotalRow('VALOR TOTAL:', Utils.formatMoney(sale.total || 0), 'receipt-grand-total-row'));
        wrapper.appendChild(totalsSection);

        if (String(sale.paymentMethod || '').toLowerCase() === 'dinheiro') {
            const cashSection = document.createElement('div');
            cashSection.className = 'receipt-cash-section';
            cashSection.appendChild(this.createTotalRow('Valor Recebido:', Utils.formatMoney(sale.cashGiven || 0), 'receipt-total-row'));
            cashSection.appendChild(this.createTotalRow('Troco:', Utils.formatMoney(sale.change || 0), 'receipt-cash-bold'));
            wrapper.appendChild(cashSection);
        }

        const footer = document.createElement('div');
        footer.className = 'receipt-footer';

        const authLine = document.createElement('div');
        authLine.textContent = 'Autenticação: ' + (sale.signature || 'N/A');

        const thanksLine = document.createElement('div');
        thanksLine.className = 'receipt-footer-thanks';
        thanksLine.textContent = 'Obrigado pela preferência!';

        footer.append(authLine, thanksLine);
        wrapper.appendChild(footer);

        return wrapper;
    },

    render(sale) {
        if (!sale) return;

        try {
            localStorage.setItem('app_current_print_sale', JSON.stringify(sale));
        } catch (e) {}

        const container = document.getElementById('printable-receipt');
        if (container) {
            container.replaceChildren(this.buildReceiptDOM(sale));
        }

        const previewBox = document.getElementById('receipt-preview-box');
        if (previewBox) {
            previewBox.replaceChildren(this.buildReceiptDOM(sale));
        }
    },

    openPrintWindow(sale) {
        if (!sale) return;
        this.render(sale);

        const printWin = window.open('comprovante.html', '_blank', 'width=420,height=640');
        if (!printWin) {
            window.print();
        }
    },

    printCurrent() {
        if (!Store.state.lastCompletedSale) return;
        this.openPrintWindow(Store.state.lastCompletedSale);
    },

    reprint(saleId) {
        const salesHistory = Store.getSalesHistory();
        const sale = salesHistory.find(s => s.id == saleId);
        if (sale) {
            Store.logSecurityEvent('RECEIPT_REPRINT', 'Reimpressão de comprovante da venda #' + sale.id, 'info');
            this.openPrintWindow(sale);
        }
    }
};

// Aliases para compatibilidade
const renderPrintableReceipt = (s) => ReceiptModule.render(s);
const printCurrentReceipt = () => ReceiptModule.printCurrent();
const reprintReceipt = (id) => ReceiptModule.reprint(id);

// Suporte para execução na página dedicada comprovante.html
document.addEventListener('DOMContentLoaded', () => {
    const standaloneTarget = document.getElementById('standalone-receipt-target');
    if (!standaloneTarget) return;

    try {
        const raw = localStorage.getItem('app_current_print_sale');
        if (raw) {
            const sale = JSON.parse(raw);
            document.title = 'Comprovante de Pagamento - Pedido #' + (sale.id || '');
            standaloneTarget.replaceChildren(ReceiptModule.buildReceiptDOM(sale));
        }
    } catch (e) {}

    const btnPrint = document.getElementById('btn-standalone-print');
    if (btnPrint) {
        btnPrint.addEventListener('click', () => window.print());
    }

    const btnClose = document.getElementById('btn-standalone-close');
    if (btnClose) {
        btnClose.addEventListener('click', () => window.close());
    }

    setTimeout(() => {
        window.focus();
        window.print();
    }, 250);
});
