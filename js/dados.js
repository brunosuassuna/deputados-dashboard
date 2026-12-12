"use strict";

// transforma o JSON (listas compactas) em índices fáceis de consultar
function indexar(j) {
  const deputados = new Map(j.deputados.map(([id, nome, partido, uf]) =>
    [id, { id, nome, partido, uf, busca: semAcento(nome) }]));
  const gastos = j.gastos.map(([dep, ano, categoria, valor]) => ({ dep, ano, categoria, valor }));
  const meses = j.meses.map(([dep, tempo, valor]) => ({ dep, tempo, ano: Math.floor(tempo / 100), valor }));
  return { ...j, deputados, gastos, meses };
}

const noAno = r => !estado.ano || r.ano === estado.ano;
const doRecorte = dep => (!estado.uf || dep.uf === estado.uf) && (!estado.partido || dep.partido === estado.partido);

// quantos meses cada deputado teve despesa, no ano escolhido
function mesesAtivos() {
  const n = new Map();
  for (const r of D.meses) if (noAno(r)) n.set(r.dep, (n.get(r.dep) || 0) + 1);
  return n;
}

// soma os gastos agrupando por uma chave
function agrupar(linhas, chave) {
  const g = new Map();
  for (const r of linhas) g.set(chave(r), (g.get(chave(r)) || 0) + r.valor);
  return g;
}

const gastosFiltrados = () => D.gastos.filter(r =>
  noAno(r) && (!estado.categoria || r.categoria === estado.categoria) && doRecorte(D.deputados.get(r.dep)));

function ranking() {
  const ativos = mesesAtivos();
  return [...agrupar(gastosFiltrados(), r => r.dep)]
    .map(([id, total]) => ({ ...D.deputados.get(id), total, meses: ativos.get(id), media: total / ativos.get(id) }))
    .sort((a, b) => b[estado.ordem] - a[estado.ordem]);
}
