const reviewParams=new URLSearchParams(location.search);
const secretParam=new URLSearchParams(location.hash.slice(1)).get("revisao");
if(secretParam && /^[A-Za-z0-9_-]{43}$/.test(secretParam)){
  sessionStorage.setItem("edutecReviewKey",secretParam);
  history.replaceState(null,"",location.pathname+location.search);
}
function courseReviewURL(id){return location.pathname+"?edicao=jan27&ava="+encodeURIComponent(id);}
let reviewDownload=null; async function openReview(id){
  if(!Object.hasOwn(edutecCatalog,id)) return;
  const encoded=sessionStorage.getItem("edutecReviewKey");
  if(!encoded){
    status("Para abrir a prévia da equipe, use o arquivo de acesso entregue com os AVAs. Você também pode abrir seu .mbz abaixo.");
    return;
  }
  const load=beginLoad("Abrindo a prévia de "+edutecCatalog[id].title+"…");
  try{
    const response=await fetch("./mostruario/"+id+".bin?v=2",{signal:load.signal,cache:"no-cache"});
    if(!response.ok) throw Error("Não foi possível carregar este ambiente.");
    const sealed=new Uint8Array(await response.arrayBuffer());
    status('Conferindo o acesso da equipe…'); const raw=Uint8Array.from(atob(encoded.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
    const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:sealed.slice(0,12)},key,sealed.slice(12));
    status('Lendo as atividades e os materiais…');const item=edutecCatalog[id];
    await presentInput(await openArchive(new Blob([data]),item.file,0,load),load.id);
    if(load.id===loadGeneration){document.title=item.title+" · Pré-visualizador";$("catalogReturn").hidden=false;
      if(reviewDownload)URL.revokeObjectURL(reviewDownload);
      reviewDownload=URL.createObjectURL(new Blob([data],{type:"application/octet-stream"}));
      const download=$("catalogDownload");download.href=reviewDownload;download.download=item.file;}
  }catch(error){if(load.id===loadGeneration) status(error.name==="OperationError"?"A chave de revisão não corresponde à edição publicada. Abra o acesso entregue com os AVAs.":error.message,true);}
}
for(const [id,item] of Object.entries(edutecCatalog)){
 const a=element("a",item.title,"action");a.href=courseReviewURL(id);$("reviewList").append(a);
}
openReview(reviewParams.get("ava"));
