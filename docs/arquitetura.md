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
    cron["Rotina diária<br/>7h"] --> back
  end
  back --> email["E-mails de aviso<br/>para a equipe"]
```

Linhas tracejadas são partes planejadas, ainda não construídas.

## 2. Camadas do backend

A regra da clean architecture: **as setas apontam para dentro**. O domínio não sabe que existe banco, HTTP ou Cloudflare.

```mermaid
flowchart TB
  index["index.ts<br/>monta o sistema"]
  subgraph externo["Detalhes que podem ser trocados"]
    http["http<br/>rotas e status HTTP"]
    infra["infra<br/>D1, Access e e-mail"]
  end
  subgraph app["aplicacao"]
    casos["casos de uso<br/>cadastrar, alterar, importar"]
    portas["portas<br/>interfaces do banco, e-mail e relógio"]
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
  app --> painel & clientes & impressoras & contratos & leituras & cobrancas & despesas & importacao & usuarios
  painel & clientes & impressoras & contratos & leituras & cobrancas & despesas & importacao & usuarios --> comp["compartilhado<br/>API, sessão, botões, tabelas"]
  comp --> shared["shared<br/>mesmas regras do backend"]
  app --> marca["marca<br/>logo e fita"]
```

## 5. Dados

**Construído:**

```mermaid
erDiagram
  CLIENTES ||--o{ CLIENTE_CONTATOS : tem
  CLIENTES ||--o{ CLIENTE_ENDERECOS : "instala em"
  CLIENTES ||--o{ CONTRATOS : assina
  CONTRATOS ||--o{ CONTRATO_IMPRESSORAS : inclui
  IMPRESSORAS ||--o{ CONTRATO_IMPRESSORAS : "é locada em"
  CLIENTE_ENDERECOS |o--o{ CONTRATO_IMPRESSORAS : abriga
  CONTRATO_IMPRESSORAS ||--o{ LEITURAS : recebe
  CONTRATOS ||--o{ COBRANCAS : gera
  DESPESAS_FIXAS |o--o{ CONTAS : lança
  USUARIOS ||--o{ LOG_AUDITORIA : gera
  CONTRATOS {
    int numero UK
    text modalidade
    int valor_minimo_centavos
    int franquia_pb
    int preco_pb
  }
  CONTRATO_IMPRESSORAS {
    text setor
    int valor_mensal_centavos
    text instalada_em
    text retirada_em
  }
  LEITURAS {
    text competencia
    int contador_pb
    int contador_cor
  }
  COBRANCAS {
    text competencia
    text vencimento
    text status
    json itens
  }
  DESPESAS_FIXAS {
    int dia_vencimento
    int valor_centavos
    boolean valor_varia
  }
  CONTAS {
    text competencia
    text vencimento
    text status
  }
  IMPRESSORAS {
    text numero_serie UK
    text status
  }
```

O próprio banco impede o que mais daria prejuízo: a mesma impressora em dois contratos e o mesmo mês cobrado duas vezes, seja uma cobrança ou uma despesa fixa.

**Planejado para as próximas fases:**

```mermaid
erDiagram
  PRODUTOS ||--o{ MOVIMENTOS_ESTOQUE : movimenta
  IMPRESSORAS ||--o{ MANUTENCOES : recebe
```

## 6. Do contrato ao recebimento

```mermaid
flowchart TB
  gerar["Gerar cobranças do mês"] --> tipo{"Tipo do contrato"}
  tipo -->|valor fixo| fixo["Soma o valor de cada<br/>impressora instalada"]
  tipo -->|por páginas| lida{"Todas as leituras<br/>foram feitas?"}
  lida -->|não| pend["Fica pendente, com o motivo"]
  lida -->|sim| paginas["Valor mínimo +<br/>páginas acima da franquia"]
  fixo --> aberta["Aberta"]
  paginas --> aberta
  aberta -->|receber| paga["Paga"]
  paga -->|desfazer| aberta
  aberta -->|cancelar, com motivo| cancelada["Cancelada<br/>o mês pode ser cobrado de novo"]
```

As regras, em `shared/dominio/cobranca.ts` e `contrato.ts`:

- **Franquia:** vale para o contrato todo. As páginas de todas as impressoras são somadas; P&B e coloridas têm franquias separadas.
- **Mês incompleto:** valor fixo, mínimo e franquia são proporcionais aos dias. O dia da retirada não é cobrado.
- **Vencimento:** no dia combinado do mês seguinte ao cobrado. Dia 31 vira o último dia em meses mais curtos.
- **Ordem:** um contrato por páginas só cobra um mês depois de cobrar o anterior.
- **Cobrança gerada não muda:** ela guarda os valores do dia em que foi gerada. O que alteraria um mês já cobrado é recusado até a cobrança ser cancelada.
- **Reajuste:** liberado um ano depois do início ou do último reajuste, e só vale para cobranças futuras.

**Setores:** um cliente pode ter várias impressoras no mesmo contrato, cada uma em um setor, como Educação ou Segurança em uma prefeitura. O setor fica na instalação, não na impressora, e pode mudar sem retirá-la. No contrato fixo, a cobrança traz o subtotal de cada setor. No contrato por páginas, a franquia é do contrato todo, então o valor não é dividido. A regra está em `shared/dominio/setor.ts`.

## 7. Despesas e avisos

```mermaid
flowchart TB
  fixa["Despesa fixa<br/>aluguel, água, luz"] -->|ao cadastrar| conta["Conta a pagar<br/>deste mês e do próximo"]
  cron["Rotina diária<br/>7h"] -->|lança o que falta| conta
  avulsa["Conta avulsa"] --> conta
  conta --> prazo{"Falta quanto<br/>para vencer?"}
  prazo -->|7 dias ou menos, ou atrasada| tela["Aviso no Painel<br/>e no menu"]
  prazo -->|7 dias, 3 dias, hoje ou atrasada| email["E-mail para<br/>administradores e financeiro"]
  conta -->|pagar| paga["Paga<br/>o aviso some"]
```

As regras, em `shared/dominio/despesa.ts`:

- **Valor previsto:** em despesas que variam, como luz, a conta nasce com uma estimativa, e quem paga digita o valor real.
- **Mudar a despesa fixa** atualiza as contas em aberto que ainda não venceram, menos as que alguém já editou.
- **Desativar** cancela essas mesmas contas; reativar as traz de volta.
- **Cancelar uma conta** vale só para aquele mês, e a rotina não a lança de novo.
- **A rotina pode falhar ou repetir** sem duplicar contas. O que ela faz fica na auditoria sem usuário.

## 8. Testes

| Tipo        | O que verifica                                        | Onde                           |
| ----------- | ----------------------------------------------------- | ------------------------------ |
| Unitários   | Cada regra e caso de uso, com repositórios em memória | Ao lado do código, `*.test.ts` |
| Interface   | Cada tela, com uma API simulada                       | `frontend/**/*.test.tsx`       |
| Arquitetura | Se as camadas respeitam as setas                      | `testes/arquitetura.test.ts`   |
| Integração  | A API completa com um D1 local                        | `testes/integracao`            |

## 9. Como criar uma funcionalidade

1. Regras em `shared/dominio` e formato dos dados em `shared/contratos`.
2. Interface do repositório em `backend/aplicacao/portas.ts` e o caso de uso ao lado.
3. Tabela em `backend/infra/d1/tabelas.ts`, `npm run db:generate` e o repositório D1.
4. Rota em `backend/http/rotas` e conexão em `backend/index.ts`.
5. Tela em `frontend/src/funcionalidades`.
6. Testes unitários em cada passo. A mudança só está pronta com `npm run verificar` passando.
