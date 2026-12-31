DROP INDEX `cobrancas_venda`;--> statement-breakpoint
ALTER TABLE `cobrancas` ADD `parcela` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `cobrancas` ADD `parcelas` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `cobrancas_venda` ON `cobrancas` (`venda_id`,`parcela`) WHERE status <> 'cancelada';