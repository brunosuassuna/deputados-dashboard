"""Download dos arquivos anuais da cota parlamentar."""

import csv
import io
import time
import urllib.error
import urllib.request
import zipfile

URL = "https://www.camara.leg.br/cotas/Ano-{ano}.csv.zip"
AGENTE = "painel-cota-parlamentar/1.0"


def baixar(ano, tentativas=3):
    """Bytes do zip do ano, ou None se o arquivo ainda não existe."""
    pedido = urllib.request.Request(URL.format(ano=ano), headers={"User-Agent": AGENTE})
    for tentativa in range(1, tentativas + 1):
        try:
            with urllib.request.urlopen(pedido, timeout=300) as resposta:
                return resposta.read()
        except urllib.error.HTTPError as erro:
            if erro.code == 404:
                return None
            if tentativa == tentativas:
                raise
        except OSError:
            if tentativa == tentativas:
                raise
        time.sleep(5 * tentativa)


def ler_zip(conteudo):
    """Percorre as linhas do CSV que está dentro do zip, sem carregar tudo de uma vez."""
    with zipfile.ZipFile(io.BytesIO(conteudo)) as pacote:
        with pacote.open(pacote.namelist()[0]) as arquivo:
            texto = io.TextIOWrapper(arquivo, encoding="utf-8-sig", newline="")
            yield from csv.DictReader(texto, delimiter=";")
