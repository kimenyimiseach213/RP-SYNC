CREATE INDEX `notices_unit_id_idx` ON `notices`(`unit_id`);

ALTER TABLE `notices`
ADD CONSTRAINT `notices_unit_id_fkey`
FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`)
ON DELETE RESTRICT ON UPDATE CASCADE;
