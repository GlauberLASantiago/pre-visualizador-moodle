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
    await presentInput(await openArchive(archive, item.file, 0, load), load.id);
    if (load.id !== loadGeneration) return;
    const step = new URLSearchParams(location.search).get("etapa");
    if (step && /^\d+\.\d+$/.test(step)) {
      const activity = [...course.activities.values()].find(a => a.title.startsWith(step + " ·"));
      if (activity) await show(activity.id);
    }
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

for (const [id, item] of Object.entries(edutecCatalog)) {
  const link = element("a", item.title, "action");
  link.href = courseReviewURL(id);
  $("reviewList").append(link);
}

if (new URLSearchParams(location.hash.slice(1)).has("revisao")) {
  history.replaceState(null, "", location.pathname + location.search);
}
openReview(new URLSearchParams(location.search).get("ava"));
