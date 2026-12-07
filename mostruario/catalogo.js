function courseReviewURL(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("ava", id);
  return url.href;
}

let downloadURL;

async function openReview(id) {
  if (!Object.hasOwn(edutecCatalog, id)) return;
  const item = edutecCatalog[id];
  const load = beginLoad("Abrindo " + item.title + "…");
  try {
    const files = item.parts || [item.file];
    const parts = await Promise.all(files.map(async name => {
      const url = new URL("./mostruario/" + encodeURIComponent(name), location.href);
      url.searchParams.set("edicao", item.edicao || "1");
      const response = await fetch(url, {signal: load.signal, cache: "no-cache"});
      if (!response.ok) throw Error("Não foi possível carregar " + item.title + ". Tente novamente.");
      return response.blob();
    }));
    const archive = parts.length === 1 ? parts[0] : new Blob(parts, {type: "application/zip"});
    await presentInput(await openArchive(archive, item.file, 0, load), load.id, id, "replace");
    if (load.id !== loadGeneration) return;
    document.title = item.title + " · Pré-visualizador";
    const download = $("catalogDownload");
    if (downloadURL) URL.revokeObjectURL(downloadURL);
    downloadURL = URL.createObjectURL(archive);
    download.href = downloadURL;
    download.download = item.file;
    $("catalogReturn").hidden = false;
  } catch (error) {
    if (load.id === loadGeneration) status(error.message, true);
  }
}

function reviewLink(id, item) {
  const link = element("a", item.title, "action");
  link.href = courseReviewURL(id);
  return link;
}
function reviewGroup(month) {
  if (!month) return "Sem data definida";
  const [year,number] = month.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR",{month:"long", year:"numeric",timeZone:"UTC"}).format(Date.UTC(year,number-1,1));
  return label.charAt(0).toUpperCase()+label.slice(1);
}
const reviewList = $("reviewList");
if (edutecCatalog.comunidade) {
  const community = reviewLink("comunidade",edutecCatalog.comunidade);
  community.classList.add("review-community");
  reviewList.append(community);
}
function scheduleMonths(item, entries, visited = new Set()) {
  if (!item || visited.has(item.numero)) return [];
  if (item.acompanhaOfertaDe) {
    visited.add(item.numero);
    return scheduleMonths(entries.find(c => c.numero === item.acompanhaOfertaDe), entries, visited);
  }
  return [...new Set((item.ofertas || []).filter(month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month)))];
}
function availablePreviews(number) {
  return Object.entries(edutecCatalog).filter(([id,item]) => id !== "comunidade" && !item.vinculadoA && item.numero === number);
}
function appendPreview(row, id, item) {
  row.append(reviewLink(id, item));
  for (const [childID, child] of Object.entries(edutecCatalog)) {
    if (child.vinculadoA === id) row.append(reviewLink(childID, child));
  }
}
const schedule = typeof edutecSchedule === "object" ? edutecSchedule : null;
const entries = schedule?.componentes || [];
const offers = new Map();
const includedPreviews = new Set();
reviewList.append(element("p", schedule
  ? "Calendário de ofertas de 2027. Os links abrem as prévias já disponíveis. Os componentes com a indicação ‘Prévia em preparação’ ainda não têm ambiente disponível neste mostruário."
  : "O calendário não ficou disponível neste acesso. Abaixo estão as prévias já publicadas.", "review-caption"));
for (const item of entries) {
  for (const month of scheduleMonths(item, entries)) {
    if (!offers.has(month)) offers.set(month, []);
    offers.get(month).push(item);
  }
}
for (const month of [...offers.keys()].sort()) {
  const section = element("section");
  section.dataset.month = month;
  const details = element("details", "", "review-month");
  details.open = month === [...offers.keys()].sort()[0];
  const summary = element("summary");
  const readyCount = offers.get(month).filter(c => availablePreviews(c.numero).length).length;
  summary.append(element("h3", reviewGroup(month)), element("small", offers.get(month).length + " componentes · " + (readyCount ? readyCount + " com prévia disponível" : "Prévias em preparação")));
  details.append(summary);
  const content = element("div", "", "review-month-body");
  if (offers.get(month).some(c => c.numero === 20)) {
    content.append(element("p", "Metodologia de Pesquisa e Produção Científica 1 e 2 acompanham a oferta de Desenvolvimento do Projeto Integrador. Cada componente mantém sua própria prévia e seu arquivo de backup.", "review-offer-note"));
  }
  const list = element("ul");
  for (const item of offers.get(month).sort((a,b) => a.titulo.localeCompare(b.titulo,"pt-BR",{numeric:true,sensitivity:"base"}))) {
    const row = element("li");
    row.dataset.component = item.numero;
    const ready = availablePreviews(item.numero);
    if (ready.length) {
      for (const [id, preview] of ready) {
        appendPreview(row, id, preview);
        includedPreviews.add(id);
      }
    } else {
      const planned = element("div", "", "review-planned");
      planned.append(element("span", item.titulo), element("small", "Prévia em preparação"));
      row.append(planned);
    }
    list.append(row);
  }
  content.append(list);
  details.append(content);
  section.append(details);
  reviewList.append(section);
}
const unassigned = Object.entries(edutecCatalog).filter(([id,item]) => id !== "comunidade" && !item.vinculadoA && !includedPreviews.has(id));
if (unassigned.length) {
  const section = element("section");
  section.append(element("h3", "Sem data definida"));
  const list = element("ul");
  for (const [id,item] of unassigned.sort((a,b) => a[1].title.localeCompare(b[1].title,"pt-BR",{numeric:true}))) {
    const row = element("li");
    appendPreview(row, id, item);
    list.append(row);
  }
  section.append(list);
  reviewList.append(section);
}

if (new URLSearchParams(location.hash.slice(1)).has("revisao")) {
  history.replaceState(null, "", location.pathname + location.search);
}
openReview(new URLSearchParams(location.search).get("ava"));
