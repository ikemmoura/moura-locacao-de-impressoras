CREATE TABLE `cobranca_impressoras` (
	`instalacao_id` text NOT NULL,
	`competencia` text NOT NULL,
	`cobranca_id` text NOT NULL,
	PRIMARY KEY(`instalacao_id`, `competencia`),
	FOREIGN KEY (`instalacao_id`) REFERENCES `contrato_impressoras`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cobranca_id`) REFERENCES `cobrancas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cobranca_impressoras_cobranca` ON `cobranca_impressoras` (`cobranca_id`);--> statement-breakpoint
-- Antes a cobrança era do contrato: ela cobrou todas as impressoras em uso no mês.
INSERT INTO cobranca_impressoras (instalacao_id, competencia, cobranca_id)
SELECT ci.id, co.competencia, co.id FROM cobrancas co
JOIN contrato_impressoras ci ON ci.contrato_id = co.contrato_id
WHERE co.status <> 'cancelada' AND substr(ci.instalada_em, 1, 7) <= co.competencia
  AND (ci.retirada_em IS NULL OR ci.retirada_em > co.competencia || '-01');--> statement-breakpoint
DROP INDEX `cobrancas_contrato_competencia`;--> statement-breakpoint
CREATE INDEX `cobrancas_contrato` ON `cobrancas` (`contrato_id`,`competencia`);