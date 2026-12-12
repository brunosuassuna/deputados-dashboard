-- Quanto cada deputado gastou, por ano e categoria.
SELECT f.deputado_id,
       t.ano,
       f.categoria_id,
       SUM(f.valor_centavos) / 100.0 AS valor
FROM fato_despesa f
JOIN dim_tempo t USING (tempo_id)
GROUP BY f.deputado_id, t.ano, f.categoria_id;
