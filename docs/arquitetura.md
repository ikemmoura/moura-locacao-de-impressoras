# Arquitetura

Sistema interno da Moura para clientes, impressoras, contratos e finanças. Este documento explica como as partes se encaixam e onde colocar código novo.

## 1. Visão geral

Tudo roda na Cloudflare, em um único Worker. Ninguém chega ao sistema sem passar pelo login do Access.

```mermaid
flowchart LR
  equipe["Equipe<br/>computador ou celular"] --> access["Cloudflare Access<br/>login por e-mail autorizado"]
  subgraph cf["Cloudflare"]
    access --> worker
    subgraph worker["Worker"]
      front["Frontend<br/>React"]
      back["Backend<br/>API em /api"]
      front -->|JSON| back
    end
    back --> d1[("D1<br/>banco SQL")]
    back -.-> r2[("R2<br/>contratos e fotos")]
    cron["Rotina diária"] -.-> back
  end
  back -.-> email["E-mails de aviso"]
```

Linhas tracejadas são partes planejadas, ainda não construídas.

## 2. Camadas do backend

A regra da clean architecture: **as setas apontam para dentro**. O domínio não sabe que existe banco, HTTP ou Cloudflare.

```mermaid
flowchart TB
  index["index.ts<br/>monta o sistema"]
  subgraph externo["Detalhes que podem ser trocados"]
    http["http<br/>rotas e status HTTP"]
    infra["infra<br/>D1 e Cloudflare Access"]
  end
  subgraph app["aplicacao"]
    casos["casos de uso<br/>cadastrar, alterar, importar"]
    portas["portas<br/>interfaces dos repositórios"]
  end
  contratos["shared/contratos<br/>formato e validação dos dados"]
  dominio["shared/dominio<br/>regras do negócio, sem dependências"]

  index --> http
  index --> infra
  http --> casos
  http --> contratos
  casos --> portas
  infra -->|implementa| portas
  casos --> dominio
  contratos --> dominio
```

| Camada              | Responde a                      | Exemplo                                |
| ------------------- | ------------------------------- | -------------------------------------- |
| `shared/dominio`    | O que é verdade no negócio?     | CPF válido, quem pode editar o quê     |
| `shared/contratos`  | Que dados são aceitos?          | Contador é inteiro e não negativo      |
| `backend/aplicacao` | O que o sistema faz?            | Importar clientes, ignorando repetidos |
| `backend/infra`     | Como falar com o mundo externo? | SQL do D1, token do Access             |
| `backend/http`      | Como a internet chega aqui?     | `POST /api/clientes`                   |

O teste `testes/arquitetura.test.ts` falha se uma camada importar o que não deve.

## 3. Caminho de uma requisição

Exemplo: cadastrar um cliente.

```mermaid
sequenceDiagram
  actor P as Pessoa
  participant F as Frontend
  participant H as http
  participant A as aplicacao
  participant I as infra
  participant D as D1
  P->>F: Preenche e salva
  F->>H: POST /api/clientes
  H->>I: Confere o token do Access
  I-->>H: E-mail autenticado
  H->>A: entrar(e-mail)
  A-->>H: Usuário e perfil
  H->>H: Valida os dados pelo contrato
  H->>A: cadastrar(usuário, dados)
  A->>A: Confere a permissão
  A->>I: inserir(cliente, auditoria)
  I->>D: Grava os dois em uma transação
  D-->>F: 201, cliente criado
  Note over A,F: Se algo falha, a mensagem volta com o campo a corrigir
```

## 4. Frontend

Organizado por funcionalidade. Uma funcionalidade nunca importa outra; o que é comum fica em `compartilhado`.

```mermaid
flowchart TB
  app["app<br/>menu, rotas e tela de entrada"]
  app --> painel & clientes & impressoras & importacao & usuarios
  painel & clientes & impressoras & importacao & usuarios --> comp["compartilhado<br/>API, sessão, botões, tabelas"]
  comp --> shared["shared<br/>mesmas regras do backend"]
  app --> marca["marca<br/>logo e fita"]
```

## 5. Dados

**Construído na fase 1:**

```mermaid
erDiagram
  CLIENTES ||--o{ CLIENTE_CONTATOS : tem
  CLIENTES ||--o{ CLIENTE_ENDERECOS : "instala em"
  USUARIOS ||--o{ LOG_AUDITORIA : gera
  CLIENTES {
    text documento UK
    text nome
    boolean ativo
  }
  IMPRESSORAS {
    text numero_serie UK
    text status
    int contador_pb
    int contador_cor
  }
  USUARIOS {
    text email UK
    text papel
  }
  LOG_AUDITORIA {
    text acao
    json dados
  }
```

**Planejado para as próximas fases:**

```mermaid
erDiagram
  CLIENTES ||--o{ CONTRATOS : assina
  CONTRATOS ||--|{ CONTRATO_IMPRESSORAS : inclui
  IMPRESSORAS ||--o{ CONTRATO_IMPRESSORAS : "é locada em"
  CONTRATO_IMPRESSORAS ||--o{ LEITURAS : recebe
  CONTRATOS ||--o{ COBRANCAS : gera
  COBRANCAS ||--|{ COBRANCA_ITENS : detalha
  DESPESAS_RECORRENTES ||--o{ CONTAS_A_PAGAR : gera
  PRODUTOS ||--o{ MOVIMENTOS_ESTOQUE : movimenta
  IMPRESSORAS ||--o{ MANUTENCOES : recebe
```

## 6. Testes

| Tipo        | O que verifica                                        | Onde                           |
| ----------- | ----------------------------------------------------- | ------------------------------ |
| Unitários   | Cada regra e caso de uso, com repositórios em memória | Ao lado do código, `*.test.ts` |
| Interface   | Cada tela, com uma API simulada                       | `frontend/**/*.test.tsx`       |
| Arquitetura | Se as camadas respeitam as setas                      | `testes/arquitetura.test.ts`   |
| Integração  | A API completa com um D1 local                        | `testes/integracao`            |

## 7. Como criar uma funcionalidade

1. Regras em `shared/dominio` e formato dos dados em `shared/contratos`.
2. Interface do repositório em `backend/aplicacao/portas.ts` e o caso de uso ao lado.
3. Tabela em `backend/infra/d1/tabelas.ts`, `npm run db:generate` e o repositório D1.
4. Rota em `backend/http/rotas` e conexão em `backend/index.ts`.
5. Tela em `frontend/src/funcionalidades`.
6. Testes unitários em cada passo. A mudança só está pronta com `npm run verificar` passando.
