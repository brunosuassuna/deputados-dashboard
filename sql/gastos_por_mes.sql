-- Série mensal de cada deputado. Também diz em quantos meses houve despesa.
SELECT deputado_id,
       tempo_id,
       SUM(valor_centavos) / 100.0 AS valor
FROM fato_despesa
GROUP BY deputado_id, tempo_id
ORDER BY deputado_id, tempo_id;
