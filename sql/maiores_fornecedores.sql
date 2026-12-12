-- As 30 empresas que mais receberam, em cada ano e no período todo (ano = 0).
WITH por_ano AS (
    SELECT t.ano, f.fornecedor_id, f.deputado_id, f.valor_centavos
    FROM fato_despesa f
    JOIN dim_tempo t USING (tempo_id)
    UNION ALL
    SELECT 0, fornecedor_id, deputado_id, valor_centavos
    FROM fato_despesa
),
totais AS (
    SELECT ano,
           fornecedor_id,
           SUM(valor_centavos)         AS centavos,
           COUNT(*)                    AS documentos,
           COUNT(DISTINCT deputado_id) AS deputados
    FROM por_ano
    GROUP BY ano, fornecedor_id
),
ordenados AS (
    SELECT totais.*,
           d.nome,
           d.cnpj,
           ROW_NUMBER() OVER (PARTITION BY ano ORDER BY centavos DESC) AS posicao
    FROM totais
    JOIN dim_fornecedor d USING (fornecedor_id)
    WHERE d.tipo = 'empresa'
)
SELECT ano, nome, cnpj, centavos / 100.0 AS valor, documentos, deputados
FROM ordenados
WHERE posicao <= 30
ORDER BY ano, posicao;
