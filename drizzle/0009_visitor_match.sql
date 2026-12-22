ALTER TABLE `attempts` ADD `schoolKey` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `nameKey` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `quizScope` text;--> statement-breakpoint
CREATE INDEX `visitor_match` ON `attempts` (`schoolKey`,`nameKey`);--> statement-breakpoint
UPDATE attempts SET
 schoolKey=lower(replace(replace(replace(school,' ',''),char(12288),''),char(8203),'')),
 nameKey=lower(replace(replace(replace(name,' ',''),char(12288),''),char(8203),'')),
 quizScope=CASE WHEN source='phone' THEN 'all'
 WHEN json_extract(questions,'$[0].mission') IS NULL THEN 'common'
 ELSE coalesce((SELECT json_extract(m.value,'$.tag') FROM quiz q,json_each(q.missions) m WHERE q.id=1 AND m.key=json_extract(attempts.questions,'$[0].mission')),'legacy') END;
