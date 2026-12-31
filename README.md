# Moura · Locação de impressoras

Sistema interno de gestão da Moura. Tem login, clientes, impressoras, contratos (cada impressora com valor fixo ou por páginas com franquia), cobranças do mês em uma tela só (contadores, geração e recebimento), ordens de serviço e vendas com impressão, despesas fixas e avulsas com avisos de vencimento, estoque, importação de planilhas, usuários e painel.

- [Arquitetura, com diagramas](docs/arquitetura.md)
- [Identidade visual](docs/identidade-visual.md)

## Rodar no computador

Precisa do Node 22 ou mais novo.

```bash
npm install
```

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run dev
```

Abra http://localhost:5173. No computador o login é simulado pelo e-mail em `.dev.vars`, e o banco é uma cópia local.

## Comandos

| Comando               | O que faz                                  |
| --------------------- | ------------------------------------------ |
| `npm run verificar`   | Formatação, tipos e todos os testes        |
| `npm run test:unit`   | Só os testes unitários e de interface      |
| `npm run formatar`    | Formata o código                           |
| `npm run db:generate` | Cria a migração depois de mudar as tabelas |
| `npm run deploy`      | Compila, atualiza o banco e publica        |

## Primeira publicação

1. Entre na conta Cloudflare com `npx wrangler login`.
2. Crie o banco com `npx wrangler d1 create locadora` e copie o `database_id` para `wrangler.jsonc`.
3. No painel da Cloudflare, em Zero Trust > Access, crie uma aplicação para o endereço do sistema e libere os e-mails da equipe.
4. Preencha `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` e `ADMIN_EMAIL` em `wrangler.jsonc`. Sem os dois primeiros, a API recusa todos os acessos.
5. Publique com `npm run deploy`. O primeiro acesso com o `ADMIN_EMAIL` cria o administrador; os demais usuários são cadastrados em Configurações, Usuários.

## Avisos por e-mail

Os avisos na tela funcionam sem configurar nada. Para receber também por e-mail, com um domínio que use o DNS da Cloudflare:

1. No painel da Cloudflare, abra Email Service e ative o envio (Email Sending) para o seu domínio.
2. No plano gratuito, cadastre em Destination addresses o e-mail de cada administrador e do financeiro. Cada pessoa confirma pelo link que recebe.
3. Em `wrangler.jsonc`, tire o comentário da linha `send_email` e preencha `EMAIL_REMETENTE` com um endereço do domínio.
4. Publique com `npm run deploy`.

A rotina roda todo dia às 7h de Brasília. Para testar no computador, com `npm run dev` ligado:

```bash
curl http://localhost:8787/cdn-cgi/handler/scheduled
```
