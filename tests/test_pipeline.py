import io
import unittest
import zipfile

from pipeline import fontes, modelo, transformar


def linha(**mudancas):
    base = {
        "txNomeParlamentar": "Fulana de Tal", "ideCadastro": "10", "sgUF": "PB",
        "sgPartido": "ABC", "codLegislatura": "57", "numSubCota": "3",
        "txtDescricao": "COMBUSTÍVEIS E LUBRIFICANTES.", "txtFornecedor": "Posto  Azul",
        "txtCNPJCPF": "085.324.290/0013-1", "vlrLiquido": "100.10",
        "numMes": "3", "numAno": "2025",
    }
    return {**base, **mudancas}


def carregar(*linhas_cruas):
    carga = modelo.Carga()
    carga.adicionar(linhas_cruas)
    return carga, carga.fechar()


class Limpeza(unittest.TestCase):
    def test_converte_valor_em_centavos_e_formata_cnpj(self):
        r, motivo = transformar.limpar(linha())
        self.assertIsNone(motivo)
        self.assertEqual(r["centavos"], 10010)
        self.assertEqual(r["cnpj"], "08.532.429/0001-31")
        self.assertEqual(r["fornecedor_nome"], "POSTO AZUL")
        self.assertEqual(r["categoria_nome"], "Combustíveis e lubrificantes")

    def test_pessoa_fisica_nao_leva_nome_nem_documento(self):
        r, _ = transformar.limpar(
            linha(txtFornecedor="Beltrano da Silva", txtCNPJCPF="123.456.789/09  -"))
        self.assertEqual((r["tipo"], r["cnpj"]), ("pessoa", None))
        self.assertNotIn("Beltrano", str(r))

    def test_tira_o_cpf_de_dentro_do_nome_da_empresa(self):
        for nome in ("Fulano de Tal 123.456.789-09", "FULANO DE TAL 12345678909"):
            with self.subTest(nome):
                r, _ = transformar.limpar(linha(txtFornecedor=nome))
                self.assertEqual(r["fornecedor_nome"], "FULANO DE TAL")

    def test_motivos_de_descarte(self):
        casos = {
            "legislatura anterior": linha(codLegislatura="56"),
            "liderança partidária": linha(ideCadastro=""),
            "linha ilegível": linha(vlrLiquido="muito"),
        }
        for esperado, crua in casos.items():
            with self.subTest(esperado):
                self.assertEqual(transformar.limpar(crua), (None, esperado))


class Modelo(unittest.TestCase):
    def test_estorno_abate_do_total(self):
        carga, banco = carregar(linha(), linha(vlrLiquido="-0.10"))
        self.assertEqual(carga.centavos, 10000)
        self.assertEqual(modelo.linhas(banco, "gastos_por_categoria"), [[10, 2025, 3, 100.0]])

    def test_vale_o_partido_mais_recente(self):
        _, banco = carregar(linha(numMes="5", sgPartido="NOVO"), linha(sgPartido="VELHO"))
        self.assertEqual(modelo.linhas(banco, "deputados"), [[10, "Fulana de Tal", "NOVO", "PB"]])

    def test_ranking_de_fornecedores_so_tem_empresas(self):
        _, banco = carregar(linha(), linha(txtCNPJCPF="123.456.789/09  -", vlrLiquido="999"))
        ranking = modelo.linhas(banco, "maiores_fornecedores")
        self.assertEqual({r[1] for r in ranking}, {"POSTO AZUL"})
        self.assertEqual({r[0] for r in ranking}, {0, 2025})

    def test_le_o_csv_de_dentro_do_zip(self):
        pacote = io.BytesIO()
        with zipfile.ZipFile(pacote, "w") as z:
            z.writestr("Ano.csv", "﻿a;b\n1;á\n".encode("utf-8"))
        self.assertEqual(list(fontes.ler_zip(pacote.getvalue())), [{"a": "1", "b": "á"}])


if __name__ == "__main__":
    unittest.main()
