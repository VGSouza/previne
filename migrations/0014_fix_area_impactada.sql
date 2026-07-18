UPDATE cartoes
SET area_impactada = 'seguranca_saude'
WHERE categoria_id IN (1, 2, 4, 5)
  AND area_impactada = 'meio_ambiente';

UPDATE cartoes
SET area_impactada = 'meio_ambiente'
WHERE categoria_id = 3
  AND area_impactada = 'seguranca_saude';
