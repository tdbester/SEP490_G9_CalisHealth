-- Apply the demo scoring threshold to rules introduced by the newer seeds.
-- V108 remains unchanged because it has already been applied to existing databases.
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy > 70.000;
