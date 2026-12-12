"use strict";

const ABAS = ["Panorama", "Deputados", "Um deputado", "Fornecedores", "SQL e qualidade"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const CONSULTAS = ["esquema", "deputados", "gastos_por_categoria", "gastos_por_mes",
  "maiores_fornecedores", "fornecedores_do_deputado"];

const estado = { aba: 0, ano: 0, categoria: 0, uf: "", partido: "", deputado: 0, ordem: "total", busca: "", mostrar: 30 };
let D = null; // painel.json, já indexado

const num = (v, casas = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const reais = v => "R$ " + num(v);
const curto = v => Math.abs(v) >= 1e6 ? `R$ ${num(v / 1e6, 1)} mi` : Math.abs(v) >= 1e3 ? `R$ ${num(v / 1e3, 1)} mil` : reais(v);
const mesNome = t => `${MESES[t % 100 - 1]}/${String(Math.floor(t / 100)).slice(2)}`;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const semAcento = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const soma = lista => lista.reduce((a, b) => a + b, 0);

const cartao = (nome, nota, corpo) => `<div class="cartao"><h2>${nome}</h2><p class="nota">${nota}</p>${corpo}</div>`;
const kpis = itens => `<div class="kpis">${itens.map(([r, v, n]) =>
  `<div class="cartao"><span>${r}</span><b>${v}</b><small>${n}</small></div>`).join("")}</div>`;

// itens: [{rotulo (HTML), valor, texto}] — barras a partir de zero
function barras(itens) {
  const max = Math.max(1, ...itens.map(i => i.valor));
  return itens.map(i => `<div class="grupo">${i.rotulo}
    <span><div style="width:${(Math.max(0, i.valor) / max * 100).toFixed(1)}%"></div></span>
    <em>${i.texto}</em></div>`).join("");
}

// colunas por mês: meses (AAAAMM) e valores
function colunas(meses, valores) {
  const estreito = innerWidth < 640;
  const W = estreito ? 400 : 1100, A = estreito ? 220 : 300, E = 72, T = 10, B = 24;
  const bruto = Math.max(1, ...valores);
  const base = 10 ** Math.floor(Math.log10(bruto / 4));
  const passo = [1, 2, 2.5, 5, 10].map(f => f * base).find(p => bruto / p <= 4);
  const max = Math.ceil(bruto / passo) * passo;
  const y = v => T + (1 - v / max) * (A - T - B);
  const largura = (W - E) / meses.length;

  let s = "";
  for (let v = 0; v <= max + 1e-6; v += passo)
    s += `<line x1="${E}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(${v ? "--grid" : "--line"})"/>
      <text x="${E - 8}" y="${y(v) + 4}" text-anchor="end">${curto(v)}</text>`;
  meses.forEach((m, i) => {
    const x = E + i * largura, v = Math.max(0, valores[i]);
    s += `<rect x="${x + 1}" y="${y(v)}" width="${Math.max(1, largura - 2)}" height="${y(0) - y(v)}" fill="var(--s1)" data-dica="${mesNome(m)}: ${reais(valores[i])}"/>`;
    // em períodos curtos rotula os meses; nos longos, só os janeiros
    const rotular = meses.length <= 14 ? i % (estreito ? 3 : 1) === 0 : m % 100 === 1;
    if (rotular) s += `<text x="${x}" y="${A - 6}">${mesNome(m)}</text>`;
  });
  const tabela = `<details><summary>Ver os números em tabela</summary><table><thead><tr><th>Mês</th><th>Valor</th></tr></thead><tbody>${
    meses.map((m, i) => `<tr><td>${mesNome(m)}</td><td>${reais(valores[i])}</td></tr>`).reverse().join("")}</tbody></table></details>`;
  return `<svg viewBox="0 0 ${W} ${A}" role="img" aria-label="Valor por mês">${s}</svg>${tabela}`;
}
