// The history holds view identifiers only. Local files stay in the current tab.
const localSources = new Map();
const scrollPositions = new Map();
let activeSource = "";
let currentVisit = null;
history.scrollRestoration = "manual";

function firstView() {
  return course?.sectors.length ? "section:" + course.sectors[0].id : "overview";
}

function validView(view) {
  return view === "overview" || course?.activities.has(view) ||
    course?.sectors.some(section => view === "section:" + section.id);
}

function catalogView() {
  const query = new URLSearchParams(location.search);
  const view = query.get("vista");
  if (validView(view)) return view;
  const step = query.get("etapa");
  if (step && /^\d+\.\d+$/.test(step)) {
    const activity = [...course.activities.values()].find(item => item.title.startsWith(step + " ·"));
    if (activity) return activity.id;
    const previous = edutecCatalog[activeSource]?.atalhos?.[step];
    if (course.activities.has(previous)) return previous;
  }
  return firstView();
}

function visitURL(view, part) {
  const url = new URL(location.href);
  for (const key of ["vista", "etapa", "parte"]) url.searchParams.delete(key);
  if (!Object.hasOwn(edutecCatalog, activeSource)) {
    url.searchParams.delete("ava");
    url.searchParams.delete("edicao");
    return url.href;
  }
  url.searchParams.set("ava", activeSource);
  if (view !== firstView()) url.searchParams.set("vista", view);
  if (part) url.searchParams.set("parte", part);
  return url.href;
}

function rememberScroll() {
  if (currentVisit) scrollPositions.set(currentVisit.key, window.scrollY);
}

function writeVisit(view, part = "", mode = "push", answer = "") {
  if (mode === "restore") return;
  if (currentVisit?.source === activeSource && currentVisit.view === view &&
      currentVisit.part === part && currentVisit.answer === answer) return;
  rememberScroll();
  currentVisit = {source:activeSource, view, part, answer, key:crypto.randomUUID()};
  history[mode === "replace" ? "replaceState" : "pushState"](
    {moodlePreview:currentVisit}, "", visitURL(view, part));
}

async function openLocalSource(read) {
  const source = "local:" + crypto.randomUUID();
  const load = beginLoad("Lendo o arquivo…");
  try {
    const input = await read(load);
    if (load.id !== loadGeneration) return;
    localSources.set(source, read);
    await presentInput(input, load.id, source, "push");
  } catch (error) {
    if (load.id === loadGeneration) status(error.message || "O arquivo não pôde ser lido.", true);
  }
}

function welcome() {
  course = null;
  activeSource = selected = "";
  ++detailGeneration;
  activePlayer = null;
  frameSources.clear();
  clearPreviewMedia();
  $("detail").replaceChildren();
  $("courseBlocks").replaceChildren();
  for (const id of ["workspace", "topActions", "catalogReturn", "exportStatus"]) $(id).hidden = true;
  $("welcome").hidden = false;
  document.title = viewerTitle;
}

const viewerTitle = document.title;
window.addEventListener("popstate", async event => {
  rememberScroll();
  const visit = event.state?.moodlePreview;
  currentVisit = visit || null;
  const load = beginLoad("");
  try {
    if (visit && visit.source === activeSource && course && validView(visit.view)) {
      await show(visit.view, "restore");
    } else if (visit && localSources.has(visit.source)) {
      await presentInput(await localSources.get(visit.source)(load), load.id, visit.source, "restore");
    } else if (Object.hasOwn(edutecCatalog, new URLSearchParams(location.search).get("ava"))) {
      await openReview(new URLSearchParams(location.search).get("ava"));
    } else {
      welcome();
    }
    requestAnimationFrame(() => {
      if (currentVisit?.key === visit?.key) window.scrollTo(0, scrollPositions.get(visit?.key) || 0);
    });
  } catch (error) {
    if (load.id === loadGeneration) status(error.message, true);
  }
});
