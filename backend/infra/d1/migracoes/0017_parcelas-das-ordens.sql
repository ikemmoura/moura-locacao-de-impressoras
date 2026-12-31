DROP INDEX `cobrancas_ordem`;--> statement-breakpoint
CREATE UNIQUE INDEX `cobrancas_ordem` ON `cobrancas` (`ordem_id`,`parcela`) WHERE status <> 'cancelada';