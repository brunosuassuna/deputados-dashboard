"use strict";

const periodo = () => estado.ano ? `em ${estado.ano}` : `de ${D.anos[0]} a ${D.anos[D.anos.length - 1]}`;
const AVISO_RECENTES = "Os meses mais recentes ainda podem aumentar, porque os comprovantes podem ser apresentados depois.";

const linkDeputado = d =>
  `<button data-dep="${d.id}">${esc(d.nome)}<small>${esc(d.partido)}-${d.uf}</small></button>`;

function pPanorama() {
  const gastos = gastosFiltrados();
  if (!gastos.length) return cartao("Sem dados", "Nenhuma despesa com esses filtros.", "");
  const total = soma(gastos.map(r => r.valor));
  const quem = new Set(gastos.map(r => r.dep));
  const ativos = mesesAtivos();
  const mesesDep = soma([...quem].map(id => ativos.get(id)));

  const porCategoria = [...agrupar(gastos, r => r.categoria)].sort((a, b) => b[1] - a[1]);
  const [maiorId, maiorValor] = porCategoria[0];
  const estornos = porCategoria.filter(([, v]) => v < 0);

  const mensal = agrupar(D.meses.filter(r => noAno(r) && doRecorte(D.deputados.get(r.dep))), r => r.tempo);
  const eixo = [...mensal.keys()].sort();

  const porUf = new Map();
  for (const d of ranking()) {
    const u = porUf.get(d.uf) || { total: 0, meses: 0 };
    porUf.set(d.uf, { total: u.total + d.total, meses: u.meses + d.meses });
  }

  return kpis([
    ["Total gasto", curto(total), periodo()],
    ["Deputados com despesa", num(quem.size), "inclui suplentes que assumiram"],
    ["Média por deputado ao mês", curto(total / mesesDep), "nos meses em que houve despesa"],
    ["Maior categoria", `${num(maiorValor / total * 100)}%`, esc(D.categorias[maiorId])]
  ]) +
    (estado.categoria ? "" : cartao("Gasto por mês", AVISO_RECENTES, colunas(eixo, eixo.map(m => mensal.get(m))))) +
    cartao("Com o que se gasta", estornos.length
      ? `Categorias com saldo negativo, por estornos, ficam com a barra vazia.` : "Valor líquido por categoria.",
      barras(porCategoria.map(([id, v]) => ({ rotulo: `<span>${esc(D.categorias[id])}</span>`, valor: v, texto: curto(v) })))) +
    (estado.uf ? "" : cartao("Média mensal por deputado, em cada estado",
      "O limite da cota é diferente em cada estado, principalmente por causa do preço das passagens.",
      barras([...porUf].map(([uf, u]) => ({ uf, v: u.total / u.meses })).sort((a, b) => b.v - a.v)
        .map(e => ({ rotulo: `<span>${e.uf}</span>`, valor: e.v, texto: curto(e.v) })))));
}

function pDeputados() {
  const todos = ranking().map((d, i) => ({ ...d, posicao: i + 1 }));
  const busca = semAcento(estado.busca);
  const lista = busca ? todos.filter(d => d.busca.includes(busca)) : todos;
  const visiveis = lista.slice(0, estado.mostrar);
  const media = estado.ordem === "media";
  const corpo = visiveis.length
    ? barras(visiveis.map(d => ({
      rotulo: linkDeputado({ ...d, nome: `${d.posicao}. ${d.nome}` }),
      valor: d[estado.ordem],
      texto: `${curto(d[estado.ordem])}<small>${media ? `${d.meses} meses` : `${curto(d.media)}/mês`}</small>`
    })))
    : "<p>Nenhum deputado encontrado.</p>";
  const mais = lista.length > visiveis.length
    ? `<button id="mais">Mostrar mais (${num(lista.length - visiveis.length)})</button>` : "";
  return cartao(`${num(lista.length)} deputados ${periodo()}`,
    `Ordenados por ${media ? "média mensal" : "total"}. Clique no nome para ver os detalhes. Quem assumiu por pouco tempo tem total menor: compare também a média.`,
    corpo + mais);
}

function pDeputado() {
  const d = D.deputados.get(estado.deputado);
  const meus = D.gastos.filter(r => r.dep === d.id && noAno(r));
  if (!meus.length) return cartao(esc(d.nome), `Sem despesas ${periodo()}.`, "");
  const ativos = mesesAtivos();
  const total = soma(meus.map(r => r.valor));
  const media = total / ativos.get(d.id);

  const colegas = D.gastos.filter(r => noAno(r) && D.deputados.get(r.dep).uf === d.uf);
  const idsColegas = new Set(colegas.map(r => r.dep));
  const mesesColegas = soma([...idsColegas].map(id => ativos.get(id)));
  const mediaUf = soma(colegas.map(r => r.valor)) / mesesColegas;
  const catUf = agrupar(colegas, r => r.categoria);
  const dif = (media / mediaUf - 1) * 100;

  const mensal = agrupar(D.meses.filter(r => r.dep === d.id && noAno(r)), r => r.tempo);
  const eixo = [...mensal.keys()].sort();
  const categorias = [...agrupar(meus, r => r.categoria)].sort((a, b) => b[1] - a[1]);
  const fornecedores = D.fornecedores_por_deputado[d.id] || [];

  return `<h2>${esc(d.nome)} — ${esc(d.partido)}-${d.uf}</h2>
    <p class="nota"><a href="https://www.camara.leg.br/deputados/${d.id}" target="_blank" rel="noopener">Página oficial na Câmara</a></p>` +
    kpis([
      ["Total", curto(total), periodo()],
      ["Média mensal", curto(media), `em ${ativos.get(d.id)} meses com despesa`],
      ["Comparado ao estado", `${dif >= 0 ? "+" : "−"}${num(Math.abs(dif))}%`, `média mensal em ${d.uf}: ${curto(mediaUf)}`]
    ]) +
    cartao("Gasto por mês", AVISO_RECENTES, colunas(eixo, eixo.map(m => mensal.get(m)))) +
    cartao("Por categoria", `Média mensal, ao lado da média dos deputados de ${d.uf}.`,
      `<table><thead><tr><th>Categoria</th><th>Deputado</th><th>Média ${d.uf}</th></tr></thead><tbody>${categorias.map(([id, v]) =>
        `<tr><td>${esc(D.categorias[id])}</td><td>${reais(v / ativos.get(d.id))}</td><td>${reais(catUf.get(id) / mesesColegas)}</td></tr>`).join("")}</tbody></table>`) +
    cartao("Maiores fornecedores", "Empresas que mais receberam, na legislatura toda.",
      fornecedores.length ? barras(fornecedores.map(([nome, valor, n]) =>
        ({ rotulo: `<span>${esc(nome)}<small>${num(n)} documentos</small></span>`, valor, texto: curto(valor) })))
        : "<p>Sem fornecedores empresariais.</p>");
}

function pFornecedores() {
  const lista = D.fornecedores.filter(f => f[0] === estado.ano);
  return cartao(`As 30 empresas que mais receberam ${periodo()}`,
    "Somando todos os deputados. Pessoas físicas ficam de fora, para não expor ninguém.",
    barras(lista.map(([, nome, cnpj, valor, documentos, deputados]) => ({
      rotulo: `<span>${esc(nome)}<small>${cnpj} · ${num(deputados)} deputados · ${num(documentos)} documentos</small></span>`,
      valor, texto: curto(valor)
    }))));
}

function pSql() {
  const q = D.qualidade;
  return kpis([
    ["Linhas lidas", num(q.linhas_lidas), "nos arquivos anuais da Câmara"],
    ["Linhas no modelo", num(q.linhas_no_modelo), `${num(q.linhas_no_modelo / q.linhas_lidas * 100, 1)}% do total`],
    ["Soma no modelo", curto(q.total), "conferida contra a soma da leitura"]
  ]) + cartao("O que ficou de fora e por quê", "Contado a cada execução.",
    `<table><thead><tr><th>Motivo</th><th>Linhas</th></tr></thead><tbody>${Object.entries(q.descartes).map(([m, n]) =>
      `<tr><td>${m}</td><td>${num(n)}</td></tr>`).join("")}</tbody></table>
     <p><button id="baixar">Baixar CSV do ranking</button></p>`) +
    cartao("As consultas que geram este painel", "São os mesmos arquivos .sql que o pipeline executa.",
      CONSULTAS.map(c => `<details data-sql="${c}"><summary>${c}.sql</summary><pre>carregando…</pre></details>`).join(""));
}

function baixarCsv() {
  const linhas = ["nome;partido;uf;total;meses;media_mensal"];
  for (const d of ranking())
    linhas.push([`"${d.nome.replace(/"/g, '""')}"`, d.partido, d.uf, num(d.total, 2), d.meses, num(d.media, 2)].join(";"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `cota_parlamentar_${D.ate}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
