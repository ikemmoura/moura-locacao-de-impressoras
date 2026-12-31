-- Os chamados saem; o que cada um registrou continua no log de auditoria.
UPDATE impressoras SET status = 'disponivel' WHERE status = 'manutencao';--> statement-breakpoint
-- O SQLite não apaga uma coluna com chave estrangeira: a tabela é refeita sem o chamado, com todos os movimentos.
CREATE TABLE `novos_movimentos_estoque` (
	`id` text PRIMARY KEY NOT NULL,
	`ordem` integer NOT NULL,
	`produto_id` text NOT NULL,
	`tipo` text NOT NULL,
	`quantidade` integer NOT NULL,
	`custo_centavos` integer NOT NULL,
	`data` text NOT NULL,
	`impressora_id` text,
	`devolucao_de` text,
	`observacao` text,
	FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`impressora_id`) REFERENCES `impressoras`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO novos_movimentos_estoque (id, ordem, produto_id, tipo, quantidade, custo_centavos, data,
  impressora_id, devolucao_de, observacao)
SELECT id, ordem, produto_id, tipo, quantidade, custo_centavos, data,
  impressora_id, devolucao_de, observacao
FROM movimentos_estoque;--> statement-breakpoint
DROP TABLE movimentos_estoque;--> statement-breakpoint
ALTER TABLE novos_movimentos_estoque RENAME TO movimentos_estoque;--> statement-breakpoint
CREATE UNIQUE INDEX `movimentos_estoque_devolucao_de_unique` ON `movimentos_estoque` (`devolucao_de`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_produto` ON `movimentos_estoque` (`produto_id`,`data`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_ordem` ON `movimentos_estoque` (`ordem`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_impressora` ON `movimentos_estoque` (`impressora_id`);--> statement-breakpoint
DROP TABLE manutencoes;
