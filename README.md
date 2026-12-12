# 🏛️ Cota parlamentar em dados

[![pipeline](https://github.com/brunosuassuna/deputados-dashboard/actions/workflows/pipeline.yml/badge.svg)](https://github.com/brunosuassuna/deputados-dashboard/actions/workflows/pipeline.yml)
![SQL](https://img.shields.io/badge/SQL-modelo_estrela-003b57)
![Python](https://img.shields.io/badge/Python-só_biblioteca_padrão-3776ab)

**Com o que os deputados federais gastam?**

Um pipeline que coleta os arquivos abertos da Câmara, modela mais de 790 mil despesas em um esquema estrela no SQLite e publica um dashboard, sozinho, toda semana.

### 👉 [Ver o dashboard no ar](https://brunosuassuna.github.io/deputados-dashboard/)

[![Panorama com total gasto e série mensal](docs/preview.jpg)](https://brunosuassuna.github.io/deputados-dashboard/)

## 📋 Cinco abas

| Aba | Pergunta |
|---|---|
| **Panorama** | Quanto se gasta, quando e com o quê? |
| **Deputados** | Como se comparam, no total e na média por mês? |
| **Um deputado** | Como é o gasto de cada um frente aos colegas do mesmo estado? |
| **Fornecedores** | Quais empresas mais recebem? |
| **SQL e qualidade** | Quais consultas geram os números e o que ficou de fora? |

## 🗄️ Modelo de dados

```mermaid
erDiagram
    dim_deputado   ||--o{ fato_despesa : ""
    dim_categoria  ||--o{ fato_despesa : ""
    dim_fornecedor ||--o{ fato_despesa : ""
    dim_tempo      ||--o{ fato_despesa : ""
    fato_despesa {
        int tempo_id FK
        int deputado_id FK
        int categoria_id FK
        int fornecedor_id FK
        int valor_centavos
    }
    dim_deputado { int deputado_id PK
        text nome
        text partido
        text uf }
    dim_categoria { int categoria_id PK
        text nome }
    dim_fornecedor { int fornecedor_id PK
        text nome
        text cnpj
        text tipo }
    dim_tempo { int tempo_id PK
        int ano
        int mes }
```

As consultas estão em [`sql/`](sql): o [esquema](sql/esquema.sql) e um arquivo por pergunta. O ranking de fornecedores, por exemplo, usa [CTE e função de janela](sql/maiores_fornecedores.sql).

## 🏗️ Fluxo

```mermaid
flowchart LR
    A[Câmara<br>CSV anual] -->|zip| B[Coleta]
    B --> C[Limpeza]
    C --> D[(SQLite<br>modelo estrela)]
    D -->|arquivos .sql| E[dados/painel.json]
    E --> F[GitHub Pages]
    G((GitHub Actions<br>toda segunda)) -.-> B
```

## 🧠 Decisões de projeto

- **Dinheiro em centavos inteiros:** somar centenas de milhares de valores em ponto flutuante acumula erro.
- **Reconciliação:** a soma do modelo precisa bater com a soma do que foi lido, ou nada é publicado.
- **Privacidade:** pessoas físicas entram somadas, sem nome nem documento. O CPF dos deputados não é carregado, e o CPF que aparece dentro de nomes de empresas individuais é removido.
- **Comparação justa:** a média mensal acompanha o total, porque suplentes exercem o mandato por menos tempo, e cada deputado é comparado com o próprio estado, já que o limite da cota varia.
- **Recorte:** só a legislatura 57 (desde 2023). Lideranças partidárias ficam de fora, por não serem deputados. O painel mostra quantas linhas saíram por cada motivo.
- **Estornos:** valores negativos são mantidos e abatem o total.
- **Só biblioteca padrão:** `sqlite3`, `csv` e `zipfile`. Nada para instalar.

## ▶️ Rodar no seu computador

```bash
python -m unittest discover -s tests -t .
python -m pipeline            # baixa uns 26 MB e gera dados/painel.json
python -m http.server 8000    # abra http://localhost:8000
```

## Fonte

[Dados Abertos da Câmara dos Deputados — Cota para o Exercício da Atividade Parlamentar](https://dadosabertos.camara.leg.br/). A cota é um direito previsto em norma: gastar mais não indica irregularidade. Projeto pessoal, sem vínculo com a Câmara.
