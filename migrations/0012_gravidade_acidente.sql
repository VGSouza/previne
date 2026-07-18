
ALTER TABLE cartoes ADD COLUMN gravidade_acidente TEXT DEFAULT NULL
  CHECK (gravidade_acidente IS NULL OR gravidade_acidente IN ('leve','grave','fatal'));

UPDATE cartoes
SET gravidade_acidente = CASE
  WHEN (id % 20) < 14 THEN 'leve'
  WHEN (id % 20) < 19 THEN 'grave'
  ELSE 'fatal'
END
WHERE categoria_id = 5;
