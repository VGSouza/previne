
UPDATE categorias SET ordem = 5 WHERE id = 4;

INSERT INTO categorias (id, nome, codigo, icone, cor, ordem, ativo)
VALUES (5, 'Acidente', 'ACID', 'ambulance', '#dc2626', 4, 1);

INSERT INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (5, 'Acidente com perfurocortante (agulha, bisturi, lanceta)',  1,  0),
  (5, 'Exposição a sangue ou fluido corporal (contato direto)',   2,  0),
  (5, 'Queda de colaborador em área interna',                     3,  0),
  (5, 'Queda de colaborador em área externa / estacionamento',    4,  0),
  (5, 'Queda de paciente sob responsabilidade do colaborador',    5,  0),
  (5, 'Acidente com equipamento médico em operação',              6,  0),
  (5, 'Queimadura por esterilização / autoclave / fluido quente', 7,  0),
  (5, 'Esmagamento / aprisionamento de membro',                   8,  0),
  (5, 'Ergonômico — lesão por esforço ao movimentar paciente',   9,  0),
  (5, 'Ergonômico — lesão por postura ou esforço repetitivo',    10, 0),
  (5, 'Inalação de produto químico / gás / vapor',               11, 0),
  (5, 'Contato dérmico com produto químico / desinfetante',      12, 0),
  (5, 'Acidente de trajeto (ida/volta ao trabalho)',              13, 0),
  (5, 'Agressão física por paciente ou acompanhante',            14, 0),
  (5, 'Acidente com equipamento de transporte (maca, cadeira)',  15, 0),
  (5, 'Outros (descreva)',                                        16, 1);
