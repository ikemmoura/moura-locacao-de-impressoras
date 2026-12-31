# Moura · Locação de impressoras

Sistema interno (sem acesso de clientes) em React, Hono e Cloudflare D1. Código, commits e textos em português.

- Leia `docs/arquitetura.md` antes de criar algo; siga as camadas e o passo a passo da seção "Como criar".
- Toda funcionalidade tem testes unitários no domínio, no caso de uso e na tela. Nada está pronto sem `npm run verificar` passando.
- Clean code: nomes que explicam, funções pequenas, sem duplicação, comentário só para o porquê.
- Clean architecture: o domínio não importa nada de fora; os casos de uso só conhecem as portas.
- Dinheiro em centavos (inteiro); preço por página em centésimos de centavo. Registros não são apagados: são desativados ou cancelados, e toda gravação leva auditoria.
- Visual conforme `docs/identidade-visual.md`; cores só pelos nomes do tema.
