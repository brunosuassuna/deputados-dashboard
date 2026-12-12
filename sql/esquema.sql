-- Modelo estrela: uma tabela fato (cada documento de despesa) e quatro dimensões.
-- Valores em centavos, inteiros, para a soma não acumular erro de ponto flutuante.

CREATE TABLE dim_deputado (
    deputado_id INTEGER PRIMARY KEY,
    nome        TEXT NOT NULL,
    partido     TEXT NOT NULL,
    uf          TEXT NOT NULL
);

CREATE TABLE dim_categoria (
    categoria_id INTEGER PRIMARY KEY,
    nome         TEXT NOT NULL
);

CREATE TABLE dim_fornecedor (
    fornecedor_id INTEGER PRIMARY KEY,
    nome          TEXT NOT NULL,
    cnpj          TEXT,           -- vazio para quem não é empresa
    tipo          TEXT NOT NULL CHECK (tipo IN ('empresa', 'pessoa'))
);

CREATE TABLE dim_tempo (
    tempo_id INTEGER PRIMARY KEY, -- AAAAMM
    ano      INTEGER NOT NULL,
    mes      INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12)
);

CREATE TABLE fato_despesa (
    tempo_id       INTEGER NOT NULL REFERENCES dim_tempo,
    deputado_id    INTEGER NOT NULL REFERENCES dim_deputado,
    categoria_id   INTEGER NOT NULL REFERENCES dim_categoria,
    fornecedor_id  INTEGER NOT NULL REFERENCES dim_fornecedor,
    valor_centavos INTEGER NOT NULL   -- negativo quando é estorno
);
