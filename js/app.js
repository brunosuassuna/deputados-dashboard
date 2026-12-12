"use strict";

const $ = id => document.getElementById(id);
const PAGINAS = [pPanorama, pDeputados, pDeputado, pFornecedores, pSql];
// filtros que cada aba usa
const FILTROS = [
  ["ano", "uf", "partido", "categoria"],
  ["busca", "ano", "uf", "partido", "categoria", "ordem"],
  ["deputado", "ano"],
  ["ano"],
  []
];

function seletor(id, rotulo, pares) {
  return `<label>${rotulo}<select id="${id}">${pares.map(([v, r]) =>
    `<option value="${esc(v)}"${String(v) === String(estado[id]) ? " selected" : ""}>${esc(r)}</option>`).join("")}</select></label>`;
}

function filtro(id) {
  const unicos = campo => [...new Set([...D.deputados.values()].map(d => d[campo]))].sort();
  const porNome = (a, b) => a[1].localeCompare(b[1], "pt-BR");
  switch (id) {
    case "busca": return `<label>Buscar pelo nome<input type="search" id="busca" value="${esc(estado.busca)}"></label>`;
    case "ano": return seletor(id, "Ano", [[0, "Todos"], ...D.anos.map(a => [a, a])]);
    case "uf": return seletor(id, "Estado", [["", "Todos"], ...unicos("uf").map(u => [u, u])]);
    case "partido": return seletor(id, "Partido", [["", "Todos"], ...unicos("partido").map(p => [p, p])]);
    case "categoria": return seletor(id, "Categoria", [[0, "Todas"], ...Object.entries(D.categorias).sort(porNome)]);
    case "ordem": return seletor(id, "Ordenar por", [["total", "Total"], ["media", "Média mensal"]]);
    case "deputado": return seletor(id, "Deputado",
      [...D.deputados.values()].map(d => [d.id, `${d.nome} (${d.partido}-${d.uf})`]).sort(porNome));
  }
}

function gravarEndereco() {
  const q = new URLSearchParams({ aba: estado.aba });
  for (const id of FILTROS[estado.aba]) if (id !== "busca" && estado[id]) q.set(id, estado[id]);
  history.replaceState(null, "", "#" + q);
}

function lerEndereco() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (ABAS[Number(q.get("aba"))]) estado.aba = Number(q.get("aba"));
  if (D.anos.includes(Number(q.get("ano")))) estado.ano = Number(q.get("ano"));
  if (D.categorias[q.get("categoria")]) estado.categoria = Number(q.get("categoria"));
  estado.uf = q.get("uf") || "";
  estado.partido = q.get("partido") || "";
  if (q.get("ordem") === "media") estado.ordem = "media";
  if (D.deputados.has(Number(q.get("deputado")))) estado.deputado = Number(q.get("deputado"));
}

function desenharPagina() {
  $("pagina").innerHTML = PAGINAS[estado.aba]();
  gravarEndereco();
}

function desenhar() {
  $("abas").innerHTML = ABAS.map((a, i) => `<button data-aba="${i}" aria-pressed="${i === estado.aba}">${a}</button>`).join("");
  $("filtros").innerHTML = FILTROS[estado.aba].map(filtro).join("");
  desenharPagina();
}

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !D) return;
  if (b.dataset.aba !== undefined) { estado.aba = Number(b.dataset.aba); estado.mostrar = 30; desenhar(); }
  else if (b.dataset.dep) { estado.deputado = Number(b.dataset.dep); estado.aba = 2; desenhar(); scrollTo(0, 0); }
  else if (b.id === "mais") { estado.mostrar += 50; desenharPagina(); }
  else if (b.id === "baixar") baixarCsv();
});

document.addEventListener("change", e => {
  const { id, value } = e.target;
  if (!D || id === "busca" || !(id in estado)) return;
  estado[id] = ["ano", "categoria", "deputado"].includes(id) ? Number(value) : value;
  estado.mostrar = 30;
  desenharPagina();
});

document.addEventListener("input", e => {
  if (e.target.id !== "busca") return;
  estado.busca = e.target.value;
  estado.mostrar = 30;
  desenharPagina(); // os filtros ficam, para o campo não perder o foco
});

// carrega o .sql só quando a pessoa abre
document.addEventListener("toggle", async e => {
  const nome = e.target.dataset?.sql;
  if (!nome || !e.target.open) return;
  const pre = e.target.querySelector("pre");
  const r = await fetch(`sql/${nome}.sql`).catch(() => null);
  pre.textContent = r?.ok ? await r.text() : "Não foi possível carregar o arquivo.";
}, true);

document.addEventListener("pointermove", e => {
  const dica = $("dica"), texto = e.target.dataset?.dica;
  if (!texto) { dica.style.display = "none"; return; }
  dica.textContent = texto;
  dica.style.display = "block";
  dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + "px";
  dica.style.top = e.clientY + 14 + "px";
});

async function carregar() {
  $("pagina").innerHTML = '<div class="cartao carregando"></div>';
  try {
    const r = await fetch("dados/painel.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    D = indexar(await r.json());
  } catch {
    $("status").textContent = "Não foi possível carregar os dados.";
    $("pagina").innerHTML = cartao("Dados indisponíveis",
      "Abra a página por um servidor web (como o GitHub Pages): o navegador não lê arquivos JSON direto do disco.", "");
    return;
  }
  $("status").textContent = `Despesas até ${MESES[Number(D.ate.slice(5)) - 1]}/${D.ate.slice(0, 4)}. Atualizado em ${D.gerado_em.slice(0, 10).split("-").reverse().join("/")}.`;
  estado.deputado = [...D.deputados.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))[0].id;
  lerEndereco();
  desenhar();
}

carregar();
