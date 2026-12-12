-- Os 8 maiores fornecedores (empresas) de cada deputado no período.
WITH totais AS (
    SELECT f.deputado_id,
           d.nome,
           SUM(f.valor_centavos) AS centavos,
           COUNT(*)              AS documentos
    FROM fato_despesa f
    JOIN dim_fornecedor d USING (fornecedor_id)
    WHERE d.tipo = 'empresa'
    GROUP BY f.deputado_id, f.fornecedor_id
),
ordenados AS (
    SELECT totais.*,
           ROW_NUMBER() OVER (PARTITION BY deputado_id ORDER BY centavos DESC) AS posicao
    FROM totais
)
SELECT deputado_id, nome, centavos / 100.0 AS valor, documentos
FROM ordenados
WHERE posicao <= 8 AND centavos > 0
ORDER BY deputado_id, posicao;
