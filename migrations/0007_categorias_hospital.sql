
DELETE FROM subcategorias;

UPDATE categorias SET
  nome  = 'Comportamento Inseguro',
  icone = 'user-shield',
  cor   = '#FDB913',
  ordem = 1
WHERE id = 1;

UPDATE categorias SET
  nome  = 'Condição Insegura / Inadequada',
  icone = 'exclamation-triangle',
  cor   = '#ef4444',
  ordem = 2
WHERE id = 2;

UPDATE categorias SET
  nome  = 'Meio Ambiente',
  icone = 'leaf',
  cor   = '#009A44',
  ordem = 3
WHERE id = 3;

UPDATE categorias SET
  nome  = 'Quase Acidente',
  icone = 'bolt',
  cor   = '#f97316',
  ordem = 4
WHERE id = 4;

INSERT INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (1, 'Não utilizou EPI adequado ao procedimento',                   1,  0),
  (1, 'Utilizou EPI incorretamente (posicionamento errado)',          2,  0),
  (1, 'Não realizou higienização das mãos conforme protocolo',       3,  0),
  (1, 'Descartou material perfurocortante em local indevido',        4,  0),
  (1, 'Realizou reencape de agulha manualmente',                     5,  0),
  (1, 'Não seguiu protocolo de segurança do paciente',               6,  0),
  (1, 'Manipulou medicamento sem autorização/treinamento',           7,  0),
  (1, 'Não utilizou técnica asséptica no procedimento',              8,  0),
  (1, 'Transportou paciente de forma inadequada',                    9,  0),
  (1, 'Operou equipamento médico sem treinamento',                   10, 0),
  (1, 'Não sinalizou/isolou área de risco biológico',               11, 0),
  (1, 'Acesso indevido a área restrita ou controlada',              12, 0),
  (1, 'Não fez checagem dupla de medicamento/dose',                 13, 0),
  (1, 'Dispensou resíduo de saúde em saco de cor errada',           14, 0),
  (1, 'Outros (descreva)',                                           15, 1);

INSERT INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (2, 'Piso molhado ou escorregadio sem sinalização',               1,  0),
  (2, 'Piso danificado ou com desnível',                            2,  0),
  (2, 'Iluminação insuficiente ou lâmpada queimada',               3,  0),
  (2, 'Equipamento médico com manutenção vencida ou defeituoso',   4,  0),
  (2, 'Maca/cadeira de rodas com defeito estrutural',              5,  0),
  (2, 'Extintor vencido ou ausente no local',                       6,  0),
  (2, 'Saída de emergência bloqueada ou sem sinalização',           7,  0),
  (2, 'Fiação elétrica exposta ou tomada danificada',              8,  0),
  (2, 'Falta de barreira de proteção em área de risco',            9,  0),
  (2, 'Contentor de resíduos infectantes sem tampa ou danificado', 10, 0),
  (2, 'Coletor de perfurocortantes cheio ou malposicionado',       11, 0),
  (2, 'Ausência ou falha de sinalização de segurança',             12, 0),
  (2, 'Ventilação/climatização inadequada no ambiente',            13, 0),
  (2, 'Bancada/mobiliário hospitalar danificado ou instável',      14, 0),
  (2, 'Armazenamento inadequado de medicamentos/materiais',        15, 0),
  (2, 'Outros (descreva)',                                          16, 1);

INSERT INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (3, 'Descarte incorreto de resíduo infectante (Grupo A)',         1,  0),
  (3, 'Descarte incorreto de resíduo químico/farmacológico (Grupo B)', 2, 0),
  (3, 'Descarte incorreto de perfurocortante (Grupo E)',            3,  0),
  (3, 'Descarte incorreto de resíduo radioativo (Grupo C)',         4,  0),
  (3, 'Mistura de resíduos de grupos diferentes',                   5,  0),
  (3, 'Vazamento de efluente líquido contaminado',                  6,  0),
  (3, 'Derramamento de produto químico/desinfetante',               7,  0),
  (3, 'Desperdício excessivo de água',                              8,  0),
  (3, 'Desperdício excessivo de energia elétrica',                  9,  0),
  (3, 'Uso indevido de material de uso único (reaproveitamento)',   10, 0),
  (3, 'Emissão de odor/vapor de produto químico sem controle',     11, 0),
  (3, 'Descarte irregular de resíduo comum em local público',      12, 0),
  (3, 'Outros (descreva)',                                          13, 1);

INSERT INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (4, 'Quase me perfurei com agulha/material cortante',             1,  0),
  (4, 'Quase tive contato com sangue/fluido corporal',              2,  0),
  (4, 'Quase caí em piso molhado/escorregadio',                    3,  0),
  (4, 'Quase tropeçei em cabo/obstáculo no corredor',              4,  0),
  (4, 'Quase fui atingido por objeto em queda',                    5,  0),
  (4, 'Quase me queimei com esterilizador/equipamento quente',     6,  0),
  (4, 'Quase administrei medicamento errado ao paciente',           7,  0),
  (4, 'Quase houve troca de identificação de paciente',             8,  0),
  (4, 'Quase sofri acidente ao movimentar paciente',               9,  0),
  (4, 'Quase tive choque elétrico com equipamento',                10, 0),
  (4, 'Quase inalei produto químico/vapor tóxico',                 11, 0),
  (4, 'Quase ocorreu queda de paciente',                           12, 0),
  (4, 'Outros (descreva)',                                          13, 1);
