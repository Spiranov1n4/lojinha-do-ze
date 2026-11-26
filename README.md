# Sistema de PDV e Gestão Comercial - Lojinha do Zé

Arquitetura simplificada, reestruturada e modular em **Vanilla JavaScript puro**, projetada para manutenção rápida no **Visual Studio Code**, máxima performance e total conformidade com a regra de ouro: **nenhum arquivo mistura duas linguagens**.

---

## 📁 Estrutura de Arquivos e Pastas

```text
LOJINHA DO ZÉ/
├── assets/
│   └── css/
│       ├── styles.css              # (CSS Puro) Estilos visuais globais, paleta suave e regras de impressão
│       └── receipt.css             # (CSS Puro) Formatação e layout térmico do comprovante de pagamento
├── src/
│   ├── app.js                      # (JS Puro) Ponto de entrada: registro de eventos (addEventListener) e inicialização
│   ├── config/
│   │   └── app.config.js           # (JS Puro) Central de configurações: planos, preços, dados da loja, PIX e segurança
│   ├── core/
│   │   ├── utils.js                # (JS Puro) Formatadores (moeda, data, telefone, CNPJ), hash de integridade e cálculos
│   │   ├── store.js                # (JS Puro) Gerenciamento de estado reativo, LocalStorage, auditoria e integridade
│   │   └── sheets.service.js       # (JS Puro) Sincronização automática (10s) com Google Planilhas (GViz + CSV + Cache)
│   └── modules/
│       ├── landing.js              # (JS Puro) Landing page comercial, renderização dinâmica de planos e envio de cadastro
│       ├── auth.js                 # (JS Puro) Autenticação multi-e-mail, bloqueio contra força bruta e timeout de inatividade
│       ├── pos.js                  # (JS Puro) Caixa / Frente de Vendas unificado (operador + PIN, bipagem, carrinho e checkout)
│       ├── admin.js                # (JS Puro) Painel do Administrador (relatórios, senhas, estornos, exportações e ajustes rápidos)
│       └── receipt.js              # (JS Puro) Geração de comprovante via DOM seguro (sem innerHTML) e impressão
├── index.html                      # (HTML Puro) Estrutura semântica completa (zero inline CSS, zero inline JS)
├── comprovante.html                # (HTML Puro) Janela dedicada para impressão e emissão do comprovante térmico
└── README.md                       # (Markdown) Guia de arquitetura e atualizações do sistema
```

---

## 🚀 Como Fazer Atualizações Frequentes (Fácil e Rápido)

### 1. Alterar Preços, Planos ou Capacidade de Máquinas
Todas as informações comerciais ficam centralizadas em um único lugar: [`src/config/app.config.js`](src/config/app.config.js).
Para alterar os preços ou adicionar novos recursos a qualquer plano, basta editar o objeto `APP_CONFIG.plans`:
```javascript
plans: [
    {
        id: 'starter',
        name: 'Plano Básico',
        monthlyPrice: 69.90,       // Preço mensal
        machines: 1,               // Limite de maquininhas
        features: ['1 Maquininha inclusa', 'Catálogo de Produtos', ...]
    },
    ...
]
```
> **Nota:** Ao alterar o preço mensal em `app.config.js`, o valor anual com 20% de desconto e a economia são recalculados automaticamente na tela da Landing Page sem precisar mexer no HTML!

### 2. Alterar o ID da Planilha Google ou a Chave PIX
Existem duas formas simples:
1. **Pela Interface Visual (Recomendado):** Acesse o Painel do Administrador (`adm@loja.com` / `123456`) e use o cartão **"Configurações Rápidas da Loja (Google Planilhas e Chave PIX)"**. Cole o novo link/ID ou a nova chave PIX e clique em **Salvar Configurações**.
2. **Diretamente no Código:** Altere os campos `googleSheets.defaultSheetId` e `pix.defaultKey` em [`src/config/app.config.js`](src/config/app.config.js).

### 3. Gerenciar Funcionários, E-mails e Senhas
No Painel do Administrador, o gestor pode:
- Cadastrar novos e-mails autorizados para entrar na tela de vendas.
- Cadastrar e editar os códigos, nomes, e-mails e senhas/PINs de cada colaborador.
- As senhas dos funcionários ficam visíveis e editáveis **exclusivamente** para o Administrador.

### 4. Frente de Caixa e Bipagem de Produtos
- O funcionário escolhe o seu nome na caixa seletora e o foco vai direto para o campo de senha.
- A barra de busca suporta leitura por leitor de código de barras (bipagem) com confirmação via `Enter`.
- O código do produto não fica poluindo a visualização da tela, mantendo o visual limpo e centralizado.
- O catálogo de produtos é atualizado de forma 100% automática a cada 10 segundos diretamente da planilha do Google.

### 5. Exportação de Vendas para Planilhas
No topo do Painel do Administrador há dois botões dedicados:
- **Exportar para Excel (.CSV):** Faz o download de uma planilha formatada com separador `;` e codificação UTF-8 com BOM, pronta para abrir no Microsoft Excel sem desconfigurar acentuação ou valores monetários.
- **Abrir no Google Planilhas:** Copia os dados tabulados para a área de transferência e abre uma nova planilha em branco no Google Drive para colagem imediata (`Ctrl+V`).

### 6. Comprovante de Pagamento Completo
O comprovante de pagamento foi implementado respeitando a identidade térmica e exibe:
- Data e hora exatas da transação.
- Nome do funcionário / operador que atendeu o cliente.
- Forma de pagamento utilizada (PIX, Dinheiro, Débito ou Crédito).
- Lista completa dos produtos com quantidade e valores.
- Subtotal, Desconto aplicado e Valor Total.
- Valor recebido em dinheiro e Troco calculado (quando aplicável).
- Autenticação e assinatura antifraude.

---

## 🛡️ Regra de Ouro: Separação Estrita de Linguagens

O código respeita rigorosamente o isolamento de camadas:
- **HTML puro (`.html`):** Não possui atributos inline como `onclick`, `onchange`, `style=`, nem tags `<style>` ou `<script>` embutidas. Todos os eventos são registrados via `addEventListener` em [`src/app.js`](src/app.js).
- **CSS puro (`.css`):** Contém todas as classes utilitárias, tipografia térmica e regras `@media print`.
- **JavaScript puro (`.js`):** Monta elementos de forma segura via DOM API (`document.createElement`, `replaceChildren`, `append`), eliminando o uso de `innerHTML` e riscos de injeção XSS.
