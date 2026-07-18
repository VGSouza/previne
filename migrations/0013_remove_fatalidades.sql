
BEGIN TRANSACTION;

DELETE FROM planos_acao
WHERE cartao_id IN (
  SELECT id FROM cartoes WHERE categoria_id = 5 AND gravidade_acidente = 'fatal'
);

DELETE FROM historico
WHERE cartao_id IN (
  SELECT id FROM cartoes WHERE categoria_id = 5 AND gravidade_acidente = 'fatal'
);

DELETE FROM anexos
WHERE cartao_id IN (
  SELECT id FROM cartoes WHERE categoria_id = 5 AND gravidade_acidente = 'fatal'
);

DELETE FROM cartoes WHERE categoria_id = 5 AND gravidade_acidente = 'fatal';

COMMIT;
