# Arquitetura

Sistema interno da Moura para clientes, impressoras, contratos, finanças e estoque. Este documento explica como as partes se encaixam e onde colocar código novo.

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

O menu, em `app/paginas.ts`, tem Painel, Clientes, Contratos, Cobranças, Ordens de serviço, Vendas, Despesas, Estoque e Configurações. Estoque e Configurações são grupos de abas: Impressoras e Produtos; Usuários e Importar. Há dois perfis: o administrador usa tudo; o funcionário, tudo menos Usuários e o faturamento (os totais de dinheiro do Painel). A regra fica em `shared/dominio/usuario.ts` (`podeUsar`) e é conferida em cada caso de uso. Quem junta as funcionalidades em abas é o `app`.

Organizado por funcionalidade. Uma funcionalidade nunca importa outra; o que é comum fica em `compartilhado`.

```mermaid
flowchart TB
  app["app<br/>menu, rotas e tela de entrada"]
  app --> painel & clientes & impressoras & contratos & cobrancas & ordens & vendas & despesas & estoque & importacao & usuarios
  painel & clientes & impressoras & contratos & cobrancas & ordens & vendas & despesas & estoque & importacao & usuarios --> comp["compartilhado<br/>API, sessão, tabelas, folha impressa"]
  comp --> shared["shared<br/>mesmas regras do backend"]
  app & comp --> marca["marca<br/>logo e fita"]
```

## 5. Dados

```mermaid
erDiagram
  CLIENTES ||--o{ CLIENTE_CONTATOS : tem
  CLIENTES ||--o{ CLIENTE_ENDERECOS : tem
  CLIENTES ||--o{ CONTRATOS : assina
  CONTRATOS ||--o{ CONTRATO_IMPRESSORAS : inclui
  MODELOS ||--o{ IMPRESSORAS : "tem máquinas"
  IMPRESSORAS ||--o{ CONTRATO_IMPRESSORAS : "é locada em"
  CONTRATO_IMPRESSORAS ||--o{ LEITURAS : recebe
  CONTRATOS |o--o{ COBRANCAS : gera
  CLIENTES ||--o{ ORDENS : traz
  ORDENS |o--o{ COBRANCAS : gera
  CLIENTES |o--o{ VENDAS : compra
  VENDAS |o--o{ COBRANCAS : gera
  COBRANCAS ||--o{ COBRANCA_IMPRESSORAS : cobra
  CONTRATO_IMPRESSORAS ||--o{ COBRANCA_IMPRESSORAS : "uma vez por mês"
  DESPESAS_FIXAS |o--o{ CONTAS : lança
  PRODUTOS ||--o{ MOVIMENTOS_ESTOQUE : movimenta
  USUARIOS ||--o{ LOG_AUDITORIA : gera
  CONTRATOS {
    int numero UK
    int dia_vencimento
  }
  CONTRATO_IMPRESSORAS {
    text setor
    int valor_mensal_centavos
    int contador_inicial
    int franquia
    int preco
    text instalada_em
    text retirada_em
  }
  LEITURAS {
    text competencia
    int contador
  }
  COBRANCAS {
    text competencia
    text vencimento
    int parcela
    int parcelas
    text status
    json itens
  }
  ORDENS {
    int numero UK
    text equipamento
    text status
    json pecas
    int mao_de_obra_centavos
    int versao
  }
  VENDAS {
    int numero UK
    json itens
    int desconto_centavos
    text cancelada_em
    int versao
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
  PRODUTOS {
    text nome UK
    int saldo
    int avisar_em
  }
  MOVIMENTOS_ESTOQUE {
    text tipo
    int quantidade
    text data
  }
  MODELOS {
    text chave UK
    int quantidade
  }
  IMPRESSORAS {
    text numero_serie UK
  }
```

O próprio banco impede o que mais daria prejuízo: a mesma impressora em dois contratos, o mesmo mês cobrado duas vezes (cobrança ou despesa fixa) e estoque negativo.

**Modelo e máquina:** o cadastro é do modelo, com a quantidade. Uma linha em `impressoras` é uma máquina com número de série e nasce ao entrar em um contrato. Não há status: está locada a que tem uma instalação sem data de retirada, e disponível é a quantidade menos as locadas. Dar baixa é diminuir a quantidade, que nunca fica menor que as locadas. Um número de série conhecido reaproveita a máquina, com o histórico. A regra está em `shared/dominio/modelo.ts`.

## 6. Do contrato ao recebimento

**Contrato de uma vez:** `POST /api/contratos` recebe o cliente, o vencimento e a lista de impressoras, instaladas no dia em que o contrato começa. Tudo vai em uma gravação só: se uma impressora não pode entrar, nada é gravado, e o erro aponta qual é (`impressoras.1.numeroSerie`). Quem confere os números de série e as quantidades é `backend/aplicacao/maquinas.ts`, também usado ao instalar uma impressora depois.

```mermaid
flowchart TB
  gerar["Gerar cobranças do mês"] --> tipo{"Como a impressora<br/>é cobrada?"}
  tipo -->|valor fixo| fixo["Valor inteiro de cada<br/>impressora instalada"]
  tipo -->|por páginas| lida{"Para cada impressora:<br/>tem o contador do mês?"}
  lida -->|não| pend["Fica marcada na tela<br/>e pode ser gerada depois"]
  lida -->|sim| paginas["Valor mínimo + páginas<br/>acima da franquia dela"]
  fixo --> aberta["Aberta"]
  paginas --> aberta
  aberta -->|receber| paga["Paga"]
  paga -->|desfazer| aberta
  aberta -->|cancelar, com motivo| cancelada["Cancelada<br/>o mês pode ser cobrado de novo"]
```

As regras, em `shared/dominio/cobranca.ts` e `contrato.ts`:

- **Valor e franquia:** são de cada impressora. O que sobra na franquia de uma não vale para outra. Há um contador só por impressora.
- **Tipo de cobrança:** também é de cada impressora, e o mesmo contrato pode ter valor fixo e por páginas. Só as de páginas têm leitura. Ao passar de valor fixo para páginas, informa-se o contador atual, e o que foi impresso antes não é cobrado.
- **Mês inteiro:** a conta não usa dias. Quem ficou instalada em qualquer dia do mês paga o valor, o mínimo e a franquia inteiros. Quem sai no dia 1º não paga aquele mês.
- **Troca no mês:** se outra impressora entra no mesmo setor, no dia da retirada ou depois, só a que ficou é cobrada. Por páginas, as impressas das duas se somam em uma franquia.
- **Gerar aos poucos:** a mesma impressora é cobrada uma vez por mês, e a tabela `cobranca_impressoras` garante isso. As que ficaram de fora geram outra cobrança do mesmo mês, sem mexer na primeira.
- **Vencimento:** no dia combinado do mês seguinte ao cobrado. Dia 31 vira o último dia em meses mais curtos.
- **Ordem:** por páginas, uma impressora só é cobrada em um mês depois de cobrada no anterior.
- **Cobrança gerada não muda:** ela guarda os valores do dia em que foi gerada. O que alteraria um mês já cobrado é recusado até a cobrança ser cancelada.
- **Reajuste:** liberado um ano depois do início ou do último reajuste, e só vale para cobranças futuras.

**Uma tela só:** Cobranças mostra o mês de cada cliente. Ali se digitam os contadores, se geram as cobranças prontas e se marca o recebimento. Os valores antes de gerar vêm do mesmo cálculo que gera (`calcularCobranca`), por `GET /api/cobrancas/mes`. A lista de todos os meses fica em Cobranças, "Todas as cobranças".

**Setores:** um cliente pode ter várias impressoras no mesmo contrato, cada uma em um setor, como Educação ou Segurança em uma prefeitura. O setor fica na instalação, não na impressora, e pode mudar sem retirá-la. A cobrança traz o subtotal de cada setor. A regra está em `shared/dominio/setor.ts`.

## 7. Ordem de serviço

```mermaid
flowchart LR
  chega["Equipamento chega"] --> aberta["Aberta"]
  aberta <-->|serviço feito| pronta["Pronta"]
  aberta & pronta -->|entregar| entregue["Entregue"]
  entregue -->|pago agora| paga["Cobrança paga"]
  entregue -->|vai pagar depois| receber["Cobrança a receber,<br/>uma por parcela"]
  entregue -->|reabrir| pronta
  aberta & pronta -->|cancelar| cancelada["Cancelada<br/>as peças voltam"]
```

As regras, em `shared/dominio/ordem.ts` e `backend/aplicacao/ordens.ts`:

- **Peças:** saem do estoque ao salvar, e só a diferença é movimentada. A ordem guarda o nome e o preço do dia, então excluir o produto depois não a altera.
- **Entregar gera a cobrança**, ou uma por parcela, na mesma tabela das dos contratos. Assim ela entra nos totais do Painel e em "Todas as cobranças". Sem valor, não há cobrança.
- **Reabrir** cancela o que há a receber. Se alguma parcela já foi recebida, é preciso desfazer o recebimento antes.
- **Duas pessoas ao mesmo tempo:** cada gravação confere a `versao` lida. A segunda é recusada, e as peças não saem nem voltam em dobro.
- **Imprimir ou salvar em PDF:** `compartilhado/FolhaImpressa.tsx` é um papel timbrado escondido na tela. Na impressão, só ele aparece. Não há geração de PDF no servidor.

## 8. Vendas

```mermaid
flowchart LR
  venda["Nova venda"] --> grava["Em uma gravação só"]
  grava --> estoque["Produtos saem<br/>do estoque"]
  grava --> quando{"Pago agora?"}
  quando -->|sim| paga["Cobrança paga"]
  quando -->|não, com cliente| receber["Cobrança a receber,<br/>uma por parcela"]
  paga & receber -->|cancelar a venda| volta["Produtos voltam e<br/>as cobranças são canceladas"]
```

As regras, em `shared/dominio/venda.ts` e `backend/aplicacao/vendas.ts`:

- **Registrada de uma vez:** a venda não é editada. Para corrigir, cancela-se e registra-se outra.
- **Cliente opcional:** sem ele, é venda de balcão. Para pagar depois, o cliente é obrigatório.
- **Parcelas:** até 12, mensais. Cada uma é uma cobrança com vencimento próprio, recebida em separado. Os centavos que sobram da divisão vão na primeira (`shared/dominio/parcela.ts`).
- **Preço:** vem do preço de venda do produto e pode ser mudado na hora. A venda guarda o nome e o preço do dia.
- **Cancelar vale também para a venda paga.** O valor sai do recebido, e o pagamento apagado fica na auditoria.
- **Comprovante:** usa a mesma folha impressa da ordem de serviço. Não é nota fiscal.

**O que é igual em ordens e vendas** fica em um lugar só: `shared/dominio/item.ts` (produto, quantidade e preço), `backend/aplicacao/itens.ts` (estoque), `backend/aplicacao/recebimento.ts` (cobranças e parcelas), `backend/infra/d1/documento.ts` (gravação) e, nas telas, `compartilhado/CamposDoPrazo.tsx` e `compartilhado/Pagamento.tsx`.

## 9. Despesas e avisos

```mermaid
flowchart TB
  fixa["Despesa fixa<br/>aluguel, água, luz"] -->|ao cadastrar| conta["Conta a pagar<br/>deste mês e do próximo"]
  cron["Rotina diária<br/>7h"] -->|lança o que falta| conta
  avulsa["Conta avulsa"] --> conta
  conta --> prazo{"Falta quanto<br/>para vencer?"}
  prazo -->|7 dias ou menos, ou atrasada| tela["Aviso no Painel<br/>e no menu"]
  prazo -->|7 dias, 3 dias, hoje ou atrasada| email["E-mail para<br/>todos os usuários ativos"]
  conta -->|pagar| paga["Paga<br/>o aviso some"]
```

As regras, em `shared/dominio/despesa.ts`:

- **Valor previsto:** em despesas que variam, como luz, a conta nasce com uma estimativa, e quem paga digita o valor real.
- **Mudar a despesa fixa** atualiza as contas em aberto que ainda não venceram, menos as que alguém já editou.
- **Desativar** cancela essas mesmas contas; reativar as traz de volta.
- **Cancelar uma conta** vale só para aquele mês, e a rotina não a lança de novo.
- **A rotina pode falhar ou repetir** sem duplicar contas. O que ela faz fica na auditoria sem usuário.

## 10. Estoque

```mermaid
flowchart LR
  entrou["Entrou"] -->|soma| saldo[("Quantidade<br/>do produto")]
  saiu["Saiu"] -->|tira| saldo
  editar["Editar"] -->|corrige a diferença| saldo
  saldo -->|chegou no mínimo| aviso["Aviso no Painel<br/>e na lista"]
```

As regras, em `shared/dominio/estoque.ts` e `backend/aplicacao/estoque.ts`:

- **Só quantidades:** o estoque não guarda custo. O dinheiro das compras é lançado só em Despesas.
- **Toda mudança vira movimento**, inclusive a correção feita ao editar. A janela do produto mostra os últimos.
- **Duas pessoas ao mesmo tempo:** o banco soma a diferença e recusa quantidade negativa.

## 11. Testes

| Tipo        | O que verifica                                        | Onde                           |
| ----------- | ----------------------------------------------------- | ------------------------------ |
| Unitários   | Cada regra e caso de uso, com repositórios em memória | Ao lado do código, `*.test.ts` |
| Interface   | Cada tela, com uma API simulada                       | `frontend/**/*.test.tsx`       |
| Arquitetura | Se as camadas respeitam as setas                      | `testes/arquitetura.test.ts`   |
| Integração  | A API completa com um D1 local                        | `testes/integracao`            |

## 12. Como criar uma funcionalidade

1. Regras em `shared/dominio` e formato dos dados em `shared/contratos`.
2. Interface do repositório em `backend/aplicacao/portas.ts` e o caso de uso ao lado.
3. Tabela em `backend/infra/d1/tabelas.ts`, `npm run db:generate` e o repositório D1.
4. Rota em `backend/http/rotas` e conexão em `backend/index.ts`.
5. Tela em `frontend/src/funcionalidades`.
6. Testes unitários em cada passo. A mudança só está pronta com `npm run verificar` passando.
