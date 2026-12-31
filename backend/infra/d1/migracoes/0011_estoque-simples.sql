-- "Serve em" passa a fazer parte do nome, para não se perder: "Toner 26A (HP M402)".
-- `busca` já é o nome e o "serve em" normalizados.
UPDATE produtos SET nome = nome || ' (' || serve_em || ')',
  chave = chave || ' (' || substr(busca, length(chave) + 2) || ')'
WHERE serve_em IS NOT NULL;--> statement-breakpoint
-- O SQLite não apaga uma coluna com chave estrangeira: a tabela é refeita só com as quantidades.
CREATE TABLE `novos_movimentos_estoque` (
	`id` text PRIMARY KEY NOT NULL,
	`ordem` integer NOT NULL,
	`produto_id` text NOT NULL,
	`tipo` text NOT NULL,
	`quantidade` integer NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO novos_movimentos_estoque (id, ordem, produto_id, tipo, quantidade, data)
SELECT id, ordem, produto_id, iif(tipo = 'devolucao', 'entrada', tipo), quantidade, data
FROM movimentos_estoque;--> statement-breakpoint
DROP TABLE movimentos_estoque;--> statement-breakpoint
ALTER TABLE novos_movimentos_estoque RENAME TO movimentos_estoque;--> statement-breakpoint
CREATE INDEX `movimentos_estoque_produto` ON `movimentos_estoque` (`produto_id`,`data`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_ordem` ON `movimentos_estoque` (`ordem`);--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN categoria;--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN serve_em;--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN custo_centavos;--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN observacoes;--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN ativo;--> statement-breakpoint
ALTER TABLE produtos DROP COLUMN busca;
