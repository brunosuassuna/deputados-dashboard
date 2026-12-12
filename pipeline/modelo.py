"""Carga do modelo estrela no SQLite e execução das consultas."""

import sqlite3
from collections import Counter
from pathlib import Path

from . import transformar

SQL = Path(__file__).resolve().parent.parent / "sql"


class Carga:
    """Recebe linhas cruas, grava os fatos e, no fim, as dimensões."""

    def __init__(self):
        self.banco = sqlite3.connect(":memory:")
        self.banco.row_factory = sqlite3.Row
        self.banco.executescript(consulta("esquema"))
        self.lidas = 0
        self.validas = 0
        self.centavos = 0
        self.descartes = Counter()
        self._deputados = {}    # id -> (tempo, nome, partido, uf): vale o mais recente
        self._categorias = {}
        self._fornecedores = {} # chave -> [id, Counter de nomes, cnpj, tipo]
        self._tempos = {}

    def adicionar(self, linhas):
        fatos = []
        for linha in linhas:
            self.lidas += 1
            r, motivo = transformar.limpar(linha)
            if motivo:
                self.descartes[motivo] += 1
                continue
            atual = self._deputados.get(r["deputado"])
            if not atual or r["tempo"] >= atual[0]:
                self._deputados[r["deputado"]] = (r["tempo"], r["nome"], r["partido"], r["uf"])
            self._categorias[r["categoria"]] = r["categoria_nome"]
            fornecedor = self._fornecedores.setdefault(
                r["fornecedor"], [len(self._fornecedores) + 1, Counter(), r["cnpj"], r["tipo"]])
            fornecedor[1][r["fornecedor_nome"]] += 1
            self._tempos[r["tempo"]] = (r["ano"], r["mes"])
            fatos.append((r["tempo"], r["deputado"], r["categoria"], fornecedor[0], r["centavos"]))
            self.validas += 1
            self.centavos += r["centavos"]
        self.banco.executemany("INSERT INTO fato_despesa VALUES (?, ?, ?, ?, ?)", fatos)

    def fechar(self):
        """Grava as dimensões e confere se o modelo bate com o que foi lido."""
        self.banco.executemany("INSERT INTO dim_deputado VALUES (?, ?, ?, ?)",
                               [(i, n, p, u) for i, (_, n, p, u) in self._deputados.items()])
        self.banco.executemany("INSERT INTO dim_categoria VALUES (?, ?)", self._categorias.items())
        self.banco.executemany(
            "INSERT INTO dim_fornecedor VALUES (?, ?, ?, ?)",
            [(i, nomes.most_common(1)[0][0], cnpj, tipo)
             for i, nomes, cnpj, tipo in self._fornecedores.values()])
        self.banco.executemany("INSERT INTO dim_tempo VALUES (?, ?, ?)",
                               [(t, a, m) for t, (a, m) in self._tempos.items()])

        if self.banco.execute("PRAGMA foreign_key_check").fetchall():
            raise ValueError("fato sem dimensão correspondente")
        linhas, total = self.banco.execute(
            "SELECT COUNT(*), COALESCE(SUM(valor_centavos), 0) FROM fato_despesa").fetchone()
        if (linhas, total) != (self.validas, self.centavos):
            raise ValueError("o total do modelo não bate com o total lido")
        return self.banco


def consulta(nome):
    return (SQL / f"{nome}.sql").read_text(encoding="utf-8")


def linhas(banco, nome):
    return [list(r) for r in banco.execute(consulta(nome))]
