// ==========================================================================
// CONFIGURAÇÃO CENTRAL DO SISTEMA (APP_CONFIG)
// ==========================================================================
// Edite as informações abaixo para atualizar a loja, preços, WhatsApp,
// planilha ou chaves de pagamento sem precisar mexer no restante do código!
// ==========================================================================

const APP_CONFIG = {
    // 1. INFORMAÇÕES DA SUA EMPRESA / SISTEMA
    company: {
        systemName: "Tecnologia de Vendas e Gestão para Lojas Locais",
        shortName: "Lojinha do Zé",
        whatsapp: "5511999990000",                  // Formato internacional: DDI + DDD + Número
        whatsappDisplay: "(11) 99999-0000",         // Como aparece na tela
        phone: "0800 123 4567",
        email: "contato@sistemapdvlocal.com.br",
        businessHours: "Segunda a Sábado, das 08h às 20h",
        coverage: "Atendimento Nacional"
    },

    // 2. PLANOS COMERCIAIS E PREÇOS (Atualize valores e limites de máquinas aqui)
    // A única diferença entre os planos é a quantidade de máquinas (caixas) atendidas.
    plans: [
        {
            id: "basico",
            name: "Plano Básico",
            badge: "1 Máquina (1 Caixa)",
            machinesText: "Capacidade: 1 Máquina (1 Caixa)",
            description: "Mesmas condições completas do sistema, liberado para 1 máquina de atendimento.",
            priceMonthly: 69.90,
            priceAnnualMonthly: 55.90,
            savingAnnualText: "Atende 1 máquina • Economia de R$ 168/ano",
            infoMonthlyText: "Atende 1 máquina • Sistema completo",
            featured: false,
            features: [
                "Capacidade: 1 Máquina (1 Caixa)",
                "Operadores ilimitados com PIN individual",
                "Trava de desconto (>10% exige PIN do Supervisor)",
                "Todos os módulos de auditoria, estornos e segurança",
                "Configuração completa da planilha e relatórios CSV/Excel",
                "Pagamentos PIX, Dinheiro, Cartão e Cupom Térmico 80mm",
                "Implantação assistida, treinamento e suporte prioritário",
                "Zeramento diário automático às 00:00"
            ]
        },
        {
            id: "medio",
            name: "Plano Médio",
            badge: "Até 3 Máquinas",
            machinesText: "Capacidade: Até 3 Máquinas (3 Caixas)",
            description: "Mesmas condições completas do sistema, liberado para até 3 máquinas simultâneas.",
            priceMonthly: 119.90,
            priceAnnualMonthly: 95.90,
            savingAnnualText: "Atende até 3 máquinas • Economia de R$ 288/ano",
            infoMonthlyText: "Atende até 3 máquinas • Sistema completo",
            featured: true, // Destaque visual
            features: [
                "Capacidade: Até 3 Máquinas (3 Caixas)",
                "Operadores ilimitados com PIN individual",
                "Trava de desconto (>10% exige PIN do Supervisor)",
                "Todos os módulos de auditoria, estornos e segurança",
                "Configuração completa da planilha e relatórios CSV/Excel",
                "Pagamentos PIX, Dinheiro, Cartão e Cupom Térmico 80mm",
                "Implantação assistida, treinamento e suporte prioritário",
                "Zeramento diário automático às 00:00"
            ]
        },
        {
            id: "multi",
            name: "Plano Família Multi-Unidade",
            badge: "Máquinas Ilimitadas",
            machinesText: "Capacidade: Máquinas e Caixas Ilimitados",
            description: "Mesmas condições completas do sistema, sem limite de máquinas ou unidades.",
            priceMonthly: 189.90,
            priceAnnualMonthly: 151.90,
            savingAnnualText: "Máquinas ilimitadas • Economia de R$ 456/ano",
            infoMonthlyText: "Atende máquinas ilimitadas • Sistema completo",
            featured: false,
            features: [
                "Capacidade: Máquinas e Caixas Ilimitados",
                "Operadores ilimitados com PIN individual",
                "Trava de desconto (>10% exige PIN do Supervisor)",
                "Todos os módulos de auditoria, estornos e segurança",
                "Configuração completa da planilha e relatórios CSV/Excel",
                "Pagamentos PIX, Dinheiro, Cartão e Cupom Térmico 80mm",
                "Implantação assistida, treinamento e suporte prioritário",
                "Zeramento diário automático às 00:00"
            ]
        }
    ],

    // 3. PLANILHA GOOGLE DE PRODUTOS (ID da Planilha compartilhada publicamente)
    spreadsheet: {
        defaultSheetId: "1z5E45nm-7Rb3eZpkUPleDkKWgOWG1j46FXrBVKHloEI",
        syncIntervalMs: 10000 // Sincroniza catálogo a cada 10 segundos
    },

    // 4. CONFIGURAÇÃO DE PAGAMENTO PIX
    pix: {
        pixKey: "00020126580014br.gov.bcb.pix0136suachavepixaqui@instituicao.com.br5204000053039865802BR5925NOME%20DA%20INSTITUICAO6009SAO%20PAULO62070503***6304E2CA",
        qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=00020126580014br.gov.bcb.pix0136suachavepixaqui@instituicao.com.br5204000053039865802BR5925NOME%20DA%20INSTITUICAO6009SAO%20PAULO62070503***6304E2CA"
    },

    // 5. POLÍTICAS DE SEGURANÇA E OPERAÇÃO DO CAIXA
    security: {
        maxOperatorDiscountPercent: 10,     // Desconto máximo livre do operador (acima disso exige supervisor)
        supervisorPin: "1234",              // PIN gerencial do supervisor (ou senha de administrador)
        maxLoginAttempts: 5,                // Bloqueia temporariamente após 5 tentativas incorretas
        lockoutDurationMs: 60 * 1000,       // Tempo de bloqueio: 60 segundos
        sessionTimeoutMs: 15 * 60 * 1000,   // Logout automático após 15 minutos sem uso
        minCancelReasonLength: 5,           // Mínimo de caracteres para registrar cancelamento
        integritySalt: "PDV-CORP-SEC-2026"  // Chave criptográfica para validação antifraude
    },

    // 6. USUÁRIOS E OPERADORES PADRÃO
    defaultUsers: {
        "admin@empresa.com.br": { pass: "123", role: "admin" },
        "funcionario@empresa.com.br": { pass: "123", role: "employee" },
        "admteste@seutoba.com.br": { pass: "123", role: "admin" },
        "funteste@seutoba.com.br": { pass: "123", role: "employee" }
    },

    defaultOperators: [
        { code: 1, name: "Luiz", pin: "1111", email: "" },
        { code: 2, name: "Gustavo", pin: "2222", email: "" },
        { code: 3, name: "Guilherme", pin: "3333", email: "" },
        { code: 4, name: "Horacio", pin: "4444", email: "" },
        { code: 5, name: "Vinicius", pin: "5555", email: "" }
    ]
};
