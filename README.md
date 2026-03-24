# ServicePro SaaS

Sistema SaaS de Ordem de Serviço multi-empresa (multi-tenant) construído com React, Node.js (Express), SQLite e Tailwind CSS.

## Pré-requisitos

- [Node.js](https://nodejs.org/) (versão 18 ou superior recomendada)
- npm (geralmente vem com o Node.js)

## Instalação

1.  **Clone ou baixe este repositório** para sua máquina local.

2.  **Instale as dependências**:
    Abra o terminal na pasta do projeto e execute:
    ```bash
    npm install
    ```

3.  **Configure as variáveis de ambiente**:
    Crie um arquivo `.env` na raiz do projeto (você pode copiar o `.env.example`):
    ```bash
    cp .env.example .env
    ```
    O arquivo `.env` deve conter pelo menos:
    ```env
    GEMINI_API_KEY="sua_chave_aqui" # Opcional se não usar recursos de IA
    JWT_SECRET="seu_segredo_jwt"
    ```

## Executando em Desenvolvimento

Para rodar a aplicação em modo de desenvolvimento (com hot-reload):

```bash
npm run dev
```

O servidor iniciará em `http://localhost:3000`.

## Executando em Produção

Para simular o ambiente de produção ou implantar:

1.  **Gere o build do frontend**:
    ```bash
    npm run build
    ```

2.  **Inicie o servidor em modo de produção**:
    (No Windows)
    ```bash
    set NODE_ENV=production && npx tsx server.ts
    ```
    (No Linux/Mac)
    ```bash
    NODE_ENV=production npx tsx server.ts
    ```

## Credenciais de Acesso (Demo)

O banco de dados é inicializado automaticamente com dados de exemplo na primeira execução.

-   **Usuário Admin**: `admin@tech.com`
-   **Senha**: `password123`

## Estrutura do Projeto

-   `/src`: Código fonte do frontend (React) e backend.
-   `/src/db.ts`: Configuração do banco de dados SQLite.
-   `/server.ts`: Ponto de entrada do servidor Express.
-   `database.sqlite`: Arquivo do banco de dados (criado automaticamente).

## Funcionalidades

-   Multi-tenancy (isolamento de dados por empresa)
-   Autenticação JWT
-   CRUD de Clientes e Ordens de Serviço
-   Geração de PDF de Ordens de Serviço
-   Dashboard com estatísticas
