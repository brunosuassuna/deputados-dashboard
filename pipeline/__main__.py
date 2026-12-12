"""Executa o pipeline:  python -m pipeline [--pasta CAMINHO]"""

import argparse
import json
from datetime import date, datetime, timezone
from pathlib import Path

from . import fontes, modelo, transformar

SAIDA = Path(__file__).resolve().parent.parent / "dados" / "painel.json"
PRIMEIRO_ANO = 2023
ULTIMO_ANO = 2026              # fim da legislatura 57
MIN_LINHAS = 100_000
MAX_ILEGIVEIS = 0.005


def conteudo_do_ano(ano, pasta):
    if pasta:
        arquivo = pasta / f"Ano-{ano}.csv.zip"
        return arquivo.read_bytes() if arquivo.exists() else None
    print("baixando", ano)
    return fontes.baixar(ano)


def carregar(pasta=None):
    carga = modelo.Carga()
    anos = []
    for ano in range(PRIMEIRO_ANO, min(date.today().year, ULTIMO_ANO) + 1):
        conteudo = conteudo_do_ano(ano, pasta)
        if conteudo is None:
            if ano < date.today().year:
                raise ValueError(f"arquivo de {ano} não encontrado")
            continue
        linhas = fontes.ler_zip(conteudo)
        primeira = next(linhas, None)
        faltando = [c for c in transformar.COLUNAS if c not in (primeira or {})]
        if faltando:
            raise ValueError(f"{ano}: colunas ausentes: {', '.join(faltando)}")
        carga.adicionar([primeira])
        carga.adicionar(linhas)
        anos.append(ano)

    if carga.lidas < MIN_LINHAS:
        raise ValueError(f"poucas linhas: {carga.lidas}")
    if carga.descartes["linha ilegível"] / carga.lidas > MAX_ILEGIVEIS:
        raise ValueError(f"linhas ilegíveis demais: {carga.descartes['linha ilegível']}")
    return carga, anos


def montar(carga, anos):
    """Roda as consultas e monta o JSON que o site lê."""
    banco = carga.fechar()
    fornecedores_por_deputado = {}
    for deputado, *resto in modelo.linhas(banco, "fornecedores_do_deputado"):
        fornecedores_por_deputado.setdefault(deputado, []).append(resto)
    ultimo = banco.execute("SELECT MAX(tempo_id) FROM fato_despesa").fetchone()[0]
    return {
        "gerado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "ate": f"{ultimo // 100}-{ultimo % 100:02d}",
        "anos": anos,
        "categorias": dict(banco.execute("SELECT categoria_id, nome FROM dim_categoria")),
        "deputados": modelo.linhas(banco, "deputados"),
        "gastos": modelo.linhas(banco, "gastos_por_categoria"),
        "meses": modelo.linhas(banco, "gastos_por_mes"),
        "fornecedores": modelo.linhas(banco, "maiores_fornecedores"),
        "fornecedores_por_deputado": fornecedores_por_deputado,
        "qualidade": {
            "linhas_lidas": carga.lidas,
            "linhas_no_modelo": carga.validas,
            "descartes": dict(carga.descartes),
            "total": carga.centavos / 100,
        },
    }


def main():
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument("--pasta", type=Path,
                            help="usa zips já baixados em vez de baixar")
    opcoes = argumentos.parse_args()

    dados = montar(*carregar(opcoes.pasta))
    SAIDA.parent.mkdir(exist_ok=True)
    temporario = SAIDA.with_suffix(".tmp")
    temporario.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")),
                          encoding="utf-8")
    temporario.replace(SAIDA)
    print("pronto:", json.dumps(dados["qualidade"], ensure_ascii=False))


if __name__ == "__main__":
    main()
