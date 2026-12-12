-- Cadastro dos deputados que aparecem nas despesas.
SELECT deputado_id, nome, partido, uf
FROM dim_deputado
ORDER BY nome;
