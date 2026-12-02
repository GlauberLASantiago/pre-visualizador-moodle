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
    const url = new URL("./mostruario/" + encodeURIComponent(item.file), location.href);
    url.searchParams.set("edicao", item.edicao || "1");
    const response = await fetch(url, {signal: load.signal, cache: "no-cache"});
    if (!response.ok) throw Error("Não foi possível carregar " + item.title + ". Tente novamente.");
    const archive = await response.blob();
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
const offers = new Map();
for (const [id,item] of Object.entries(edutecCatalog)) {
  if (id === "comunidade" || item.vinculadoA) continue;
  const month = item.oferta || "";
  if (!offers.has(month)) offers.set(month,[]);
  offers.get(month).push([id,item]);
}
for (const month of [...offers.keys()].sort((a,b)=>(a||"9999-99").localeCompare(b||"9999-99"))) {
  const section = element("section");
  section.append(element("h3",reviewGroup(month)));
  const links = element("ul");
  for(const [id,item] of offers.get(month).sort((a,b)=>a[1].title.localeCompare(b[1].title,"pt-BR",{numeric:true}))){
    const row=element("li");row.append(reviewLink(id,item));
    for(const [childID,child] of Object.entries(edutecCatalog)){
      if(child.vinculadoA===id)row.append(reviewLink(childID,child));
    }
    links.append(row);
  }
  section.append(links);reviewList.append(section);
}

if (new URLSearchParams(location.hash.slice(1)).has("revisao")) {
  history.replaceState(null, "", location.pathname + location.search);
}
openReview(new URLSearchParams(location.search).get("ava"));
