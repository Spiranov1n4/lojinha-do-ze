// ==========================================================================
// SERVIÇO DE SINCRONIZAÇÃO COM PLANILHA GOOGLE (SHEETS SERVICE)
// ==========================================================================
// Sincronização em 2 etapas (GViz API + Fallback CSV + Cache Local) a cada 10s
// ==========================================================================

window.google = window.google || {};
window.google.visualization = window.google.visualization || {};

const SheetsService = {
    syncTimer: null,
    jsonpTimeoutTimer: null,

    // Inicia a sincronização automática em segundo plano
    startAutoSync() {
        if (this.syncTimer) clearInterval(this.syncTimer);
        this.fetchProducts(true);

        this.syncTimer = setInterval(() => {
            this.fetchProducts(true);
            if (typeof PosModule !== 'undefined') {
                PosModule.loadOperatorsToSelect();
            }
            if (typeof AdminModule !== 'undefined' && Store.state.currentUser && Store.state.currentUser.role === 'admin') {
                AdminModule.updateReports();
                AdminModule.renderOperators();
            }
        }, APP_CONFIG.spreadsheet.syncIntervalMs);
    },

    stopAutoSync() {
        if (this.syncTimer) {
            clearInterval(this.syncTimer);
            this.syncTimer = null;
        }
    },

    getCellValue(cell) {
        if (!cell) return '';
        if (cell.f !== null && cell.f !== undefined && cell.f !== '') {
            return String(cell.f);
        }
        if (cell.v !== null && cell.v !== undefined) {
            return String(cell.v);
        }
        return '';
    },

    createProductFromRecord(record) {
        const codigo = String(record.sku || record.codigo || record.code || '').trim();
        const nome = String(record.nome_produto || record.nome || record.produto || '').trim();

        if (!codigo || !nome) return null;

        const ean = String(record.codigo_barras_ean || record.ean || record.codigo_barras || '').trim();
        const categoria = String(record.categoria || '').trim();
        const estoqueAtual = String(record.estoque_atual || '').trim();
        const estoqueMinimo = String(record.estoque_minimo || '').trim();
        const status = String(record.status || '').trim();
        const ultimaAtualizacao = String(record.ultima_atualizacao || '').trim();

        // Monta características sem exibir o código de barras ou SKU visivelmente na tela
        const caracteristicas = [
            categoria ? `${categoria}` : '',
            estoqueAtual !== '' ? `Estoque: ${estoqueAtual}` : ''
        ].filter(Boolean).join(' • ');

        return {
            codigo,
            nome,
            categoria,
            preco: Utils.parsePrice(record.preco_venda || record.preco || 0),
            caracteristicas,
            ean,
            precoCusto: Utils.parsePrice(record.preco_custo || 0),
            margem: String(record.margem || '').trim(),
            estoqueAtual,
            estoqueMinimo,
            status,
            ultimaAtualizacao
        };
    },

    // ETAPA 1: Conexão via Google Visualization (GViz)
    fetchProducts(isAuto = false) {
        const sheetId = Store.getSheetId();

        if (!isAuto) {
            this.updateSyncStatus("Etapa 1/2: Conectando à Planilha Google...", "loading");
        }

        if (this.jsonpTimeoutTimer) clearTimeout(this.jsonpTimeoutTimer);

        const processGvizResponse = (response) => {
            if (this.jsonpTimeoutTimer) clearTimeout(this.jsonpTimeoutTimer);

            try {
                if (!response || response.status !== 'ok' || !response.table || !response.table.rows) {
                    throw new Error("Resposta inválida do GViz");
                }

                const columns = response.table.cols || [];
                const headers = columns.map((col, index) => {
                    const label = col && col.label ? col.label : `col_${index}`;
                    return Utils.normalizeHeader(label);
                });

                if (!headers.includes('sku') || !headers.includes('nome_produto')) {
                    throw new Error(`Cabeçalhos não reconhecidos pelo GViz: ${headers.join(', ')}`);
                }

                const parsed = [];
                response.table.rows.forEach(row => {
                    if (!row || !row.c) return;
                    const record = {};
                    headers.forEach((header, index) => {
                        if (!header || header.startsWith('col_')) return;
                        record[header] = this.getCellValue(row.c[index]);
                    });
                    const product = this.createProductFromRecord(record);
                    if (product) parsed.push(product);
                });

                if (parsed.length === 0) {
                    throw new Error("Planilha sem registros válidos");
                }

                Store.state.productsDatabase = parsed;
                productsDatabase = parsed;
                localStorage.setItem('cached_products_db', JSON.stringify(parsed));
                localStorage.setItem('cached_products_updated_at', new Date().toISOString());

                if (typeof PosModule !== 'undefined') {
                    PosModule.filterProducts();
                }
                this.updateSyncStatus(
                    `${parsed.length} produtos carregados • sincronização automática a cada 10s`,
                    "success"
                );
            } catch (e) {
                console.warn("Etapa 1 GViz falhou, ativando Etapa 2 (CSV Fallback)...", e);
                this.fetchCSVFallback(sheetId);
            }
        };

        window.google.visualization.Query = { setResponse: processGvizResponse };
        window.handleGvizDataResponse = processGvizResponse;

        this.jsonpTimeoutTimer = setTimeout(() => {
            console.warn("GViz timeout: Ativando Etapa 2 (CSV Fallback)");
            this.fetchCSVFallback(sheetId);
        }, 3500);

        const oldScript = document.getElementById('gviz-script-loader');
        if (oldScript) oldScript.remove();

        const script = document.createElement('script');
        script.id = 'gviz-script-loader';
        script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?headers=1&t_=${Date.now()}`;

        script.onerror = () => {
            if (this.jsonpTimeoutTimer) clearTimeout(this.jsonpTimeoutTimer);
            this.fetchCSVFallback(sheetId);
        };

        document.body.appendChild(script);
    },

    // ETAPA 2: Fallback direto via exportação CSV
    fetchCSVFallback(sheetId) {
        this.updateSyncStatus("Etapa 2/2: Carregando via Exportação CSV...", "loading");

        const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&t_=${Date.now()}`;

        fetch(csvUrl, { cache: 'no-store' })
            .then(res => {
                if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
                return res.text();
            })
            .then(csvText => {
                const lines = this.parseCSV(csvText);
                if (!lines || lines.length < 2) {
                    throw new Error("CSV vazio ou sem produtos");
                }

                let headerRowIndex = -1;
                let headers = [];

                for (let i = 0; i < Math.min(lines.length, 10); i++) {
                    const candidate = lines[i].map(h => Utils.normalizeHeader(h));
                    if (candidate.includes('sku') && candidate.includes('nome_produto') && candidate.includes('preco_venda')) {
                        headerRowIndex = i;
                        headers = candidate;
                        break;
                    }
                }

                if (headerRowIndex === -1) {
                    throw new Error("Não encontrei os cabeçalhos SKU, Nome_Produto e Preco_Venda no CSV");
                }

                const parsed = [];
                for (let i = headerRowIndex + 1; i < lines.length; i++) {
                    const cols = lines[i];
                    if (!cols || cols.length === 0) continue;
                    const record = {};
                    headers.forEach((header, index) => {
                        if (!header) return;
                        record[header] = (cols[index] || '').trim();
                    });
                    const product = this.createProductFromRecord(record);
                    if (product) parsed.push(product);
                }

                if (parsed.length === 0) {
                    throw new Error("Sem produtos válidos no CSV");
                }

                Store.state.productsDatabase = parsed;
                productsDatabase = parsed;
                localStorage.setItem('cached_products_db', JSON.stringify(parsed));
                localStorage.setItem('cached_products_updated_at', new Date().toISOString());

                if (typeof PosModule !== 'undefined') {
                    PosModule.filterProducts();
                }
                this.updateSyncStatus(
                    `${parsed.length} produtos carregados via CSV • sincronização a cada 10s`,
                    "success"
                );
            })
            .catch(error => {
                console.error("Falha na sincronização:", error);
                this.loadFromLocalStorageCache();
            });
    },

    // ETAPA 3: Modo de segurança offline (Cache Local)
    loadFromLocalStorageCache() {
        const cached = localStorage.getItem('cached_products_db');
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                if (parsed.length > 0) {
                    Store.state.productsDatabase = parsed;
                    productsDatabase = parsed;
                    if (typeof PosModule !== 'undefined') {
                        PosModule.filterProducts();
                    }
                    this.updateSyncStatus(`${parsed.length} produtos (Cache Salvo)`, "warning");
                    return;
                }
            } catch (e) {}
        }
        this.updateSyncStatus("Erro ao Conectar à Planilha", "error");
        if (typeof PosModule !== 'undefined') {
            PosModule.renderProducts([]);
        }
    },

    parseCSV(text) {
        const lines = [];
        let row = [''];
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            const next = text[i + 1];

            if (c === '"') {
                if (inQuotes && next === '"') {
                    row[row.length - 1] += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c === ',' && !inQuotes) {
                row.push('');
            } else if ((c === '\r' || c === '\n') && !inQuotes) {
                if (c === '\r' && next === '\n') i++;
                lines.push(row);
                row = [''];
            } else {
                row[row.length - 1] += c;
            }
        }
        if (row.length > 1 || row[0] !== '') {
            lines.push(row);
        }
        return lines;
    },

    updateSyncStatus(message, state) {
        const statusElem = document.getElementById('sync-status');
        const detailsElem = document.getElementById('sync-details');
        if (detailsElem) detailsElem.textContent = message;

        if (statusElem) {
            statusElem.replaceChildren();
            const icon = document.createElement('i');

            if (state === 'success') {
                statusElem.className = "bg-emerald-100 text-emerald-800 font-medium px-2 py-0.5 rounded text-[11px] flex items-center gap-1";
                icon.className = "fas fa-check-circle";
                statusElem.append(icon, document.createTextNode(" Conectado"));
            } else if (state === 'warning') {
                statusElem.className = "bg-amber-100 text-amber-800 font-medium px-2 py-0.5 rounded text-[11px] flex items-center gap-1";
                icon.className = "fas fa-database";
                statusElem.append(icon, document.createTextNode(" Cache Local"));
            } else if (state === 'loading') {
                statusElem.className = "bg-slate-200 text-slate-700 font-medium px-2 py-0.5 rounded text-[11px] flex items-center gap-1";
                icon.className = "fas fa-sync-alt animate-spin";
                statusElem.append(icon, document.createTextNode(" Lendo..."));
            } else {
                statusElem.className = "bg-rose-100 text-rose-800 font-medium px-2 py-0.5 rounded text-[11px] flex items-center gap-1";
                icon.className = "fas fa-exclamation-circle";
                statusElem.append(icon, document.createTextNode(" Erro de Leitura"));
            }
        }
    }
};

const fetchProducts = (sheetId, isAuto) => SheetsService.fetchProducts(isAuto);
const reloadSpreadsheetManual = () => SheetsService.fetchProducts(false);
const startAutoSync = () => SheetsService.startAutoSync();
