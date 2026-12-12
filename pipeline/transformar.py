"""Regras de limpeza de cada linha. Funções puras, sem rede nem banco."""

import re
from decimal import Decimal, InvalidOperation

# empresário individual costuma ter o CPF dentro do nome registrado: não é publicado
CPF = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}[-.]?\d{2}(?!\d)")

LEGISLATURA = "57"  # 2023 a 2026
COLUNAS = (
    "txNomeParlamentar", "ideCadastro", "sgUF", "sgPartido", "codLegislatura",
    "numSubCota", "txtDescricao", "txtFornecedor", "txtCNPJCPF", "vlrLiquido",
    "numMes", "numAno",
)
SIGLAS = {"sigepa": "SIGEPA", "rpa": "RPA", "distrito federal": "Distrito Federal"}


def nome_categoria(texto):
    # a origem traz "HOSPEDAGEM ,EXCETO": a vírgula precisa trocar de lado
    nome = " ".join(texto.replace(",", ", ").split()).rstrip(".").replace(" ,", ",").capitalize()
    for de, para in SIGLAS.items():
        nome = nome.replace(de, para)
    return nome


def identificar_fornecedor(nome, documento):
    """(chave, nome, cnpj, tipo). Quem não é empresa fica agrupado, sem identificação."""
    digitos = "".join(c for c in documento if c.isdigit())
    if len(digitos) != 14:
        return ("pessoa", "Pessoas físicas e outros", None, "pessoa")
    cnpj = f"{digitos[:2]}.{digitos[2:5]}.{digitos[5:8]}/{digitos[8:12]}-{digitos[12:]}"
    return (digitos, " ".join(CPF.sub(" ", nome).split()).upper(), cnpj, "empresa")


def limpar(linha):
    """Devolve (registro, None) ou (None, motivo do descarte)."""
    if linha["codLegislatura"] != LEGISLATURA:
        return None, "legislatura anterior"
    if not linha["ideCadastro"]:
        return None, "liderança partidária"
    try:
        valor = Decimal(linha["vlrLiquido"])
        ano, mes = int(linha["numAno"]), int(linha["numMes"])
        deputado = int(linha["ideCadastro"])
        categoria = int(linha["numSubCota"])
    except (InvalidOperation, ValueError):
        return None, "linha ilegível"
    if not 1 <= mes <= 12:
        return None, "linha ilegível"
    chave, nome, cnpj, tipo = identificar_fornecedor(
        linha["txtFornecedor"], linha["txtCNPJCPF"])
    return {
        "tempo": ano * 100 + mes,
        "ano": ano,
        "mes": mes,
        "deputado": deputado,
        "nome": linha["txNomeParlamentar"].strip(),
        "partido": linha["sgPartido"].strip() or "Sem partido",
        "uf": linha["sgUF"].strip(),
        "categoria": categoria,
        "categoria_nome": nome_categoria(linha["txtDescricao"]),
        "fornecedor": chave,
        "fornecedor_nome": nome,
        "cnpj": cnpj,
        "tipo": tipo,
        "centavos": int((valor * 100).to_integral_value()),
    }, None
