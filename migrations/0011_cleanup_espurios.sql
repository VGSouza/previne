
BEGIN TRANSACTION;

DELETE FROM metas WHERE id = 11;

UPDATE cartoes SET setor_id = NULL WHERE setor_id = 99;

DELETE FROM unidade_setor_cargo WHERE setor_id = 99;

DELETE FROM setores WHERE id = 99;

UPDATE cartoes SET cargo_id = NULL WHERE cargo_id = 205;

DELETE FROM unidade_setor_cargo WHERE cargo_id = 205;

UPDATE usuarios SET cargo_id = NULL WHERE cargo_id = 205;

DELETE FROM cargos WHERE id = 205;

UPDATE cartoes SET local_id = NULL WHERE local_id = 397;

DELETE FROM unidade_local WHERE local_id = 397;

DELETE FROM locais WHERE id = 397;

COMMIT;
