const API="https://api.themoviedb.org/3";
const IMG="https://image.tmdb.org/t/p/w342";
const form=document.querySelector("#searchForm");
const query=document.querySelector("#query");
const statusEl=document.querySelector("#status");
const results=document.querySelector("#results");
const dialog=document.querySelector("#settings");
const keyInput=document.querySelector("#apiKey");
const typeButtons=[...document.querySelectorAll("[data-type]")];
let selectedType="movie";
let apiKey=localStorage.getItem("sf_tmdb_key")||"";
keyInput.value=apiKey;

document.querySelector("#settingsBtn").onclick=()=>dialog.showModal();
document.querySelector("#saveKey").onclick=()=>{
  apiKey=keyInput.value.trim();
  localStorage.setItem("sf_tmdb_key",apiKey);
  dialog.close();
  statusEl.textContent=apiKey?"API-kulcs elmentve. Már kereshetsz is.":"Add meg a TMDB API-kulcsot a kereséshez.";
};
typeButtons.forEach(btn=>btn.addEventListener("click",()=>{
  selectedType=btn.dataset.type;
  typeButtons.forEach(b=>{b.classList.toggle("active",b===btn);b.setAttribute("aria-pressed",b===btn?"true":"false");});
  query.placeholder=selectedType==="movie"?"Film címe…":"Sorozat címe…";
  results.innerHTML="";
  statusEl.textContent=selectedType==="movie"?"Filmek keresése Magyarországon.":"Sorozatok keresése Magyarországon.";
}));

function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function tmdb(path){
  const r=await fetch(API+path+(path.includes("?")?"&":"?")+"api_key="+encodeURIComponent(apiKey)+"&language=hu-HU");
  if(!r.ok)throw new Error(r.status===401?"Érvénytelen API-kulcs. Ellenőrizd a beállításokat.":`A filmes adatbázis hibát jelzett (${r.status}).`);
  return r.json();
}
function providerList(items,label){
  if(!items?.length)return "";
  return `<div class="kind">${label}</div><div class="providers">${items.map(p=>`<div class="provider">${p.logo_path?`<img src="${IMG.replace("w342","w92")+p.logo_path}" alt="">`:""}<span>${esc(p.provider_name)}</span></div>`).join("")}</div>`;
}
async function showItem(item){
  const detail=await tmdb(`/${selectedType}/${item.id}/watch/providers`);
  const hu=detail.results?.HU;
  const title=item.title||item.name;
  const year=(item.release_date||item.first_air_date||"").slice(0,4);
  const poster=item.poster_path?IMG+item.poster_path:"";
  const offers=hu ? [
    providerList(hu.flatrate,"Előfizetéssel"),
    providerList(hu.rent,"Kölcsönzés"),
    providerList(hu.buy,"Vásárlás")
  ].filter(Boolean).join("") : "";
  const card=document.createElement("article");
  card.className="movie";
  card.innerHTML=`${poster?`<img class="poster" src="${poster}" alt="A(z) ${esc(title)} plakátja">`:`<div class="poster"></div>`}
    <div><h2>${esc(title)}</h2><div class="meta">${year||"Évszám nélkül"} · ${selectedType==="movie"?"Film":"Sorozat"}</div>
    ${offers||`<div class="none">Jelenleg nincs feltüntetett magyarországi streamingajánlat.</div>`}
    <div class="kind">Az adatok forrása: TMDB</div></div>`;
  results.append(card);
}
form.addEventListener("submit",async e=>{
  e.preventDefault();
  const term=query.value.trim();
  if(!term)return;
  results.innerHTML="";
  if(!apiKey){
    statusEl.textContent="A kereséshez előbb add meg a TMDB API-kulcsodat a ⚙ beállításokban.";
    dialog.showModal();
    return;
  }
  statusEl.textContent="Keresés…";
  try{
    // Külön keresés filmekre vagy sorozatokra: nem keverjük a két tartalomtípust.
    const data=await tmdb(`/search/${selectedType}?query=${encodeURIComponent(term)}&include_adult=false&page=1`);
    const items=(data.results||[]).filter(x=>x.poster_path||x.title||x.name).slice(0,10);
    if(!items.length){
      statusEl.textContent="Nem találtam ilyen címet. Próbáld meg az eredeti címmel.";
      return;
    }
    statusEl.textContent=`${items.length} ${selectedType==="movie"?"filmtalálat":"sorozattalálat"} – magyarországi elérhetőség:`;
    for(const item of items){
      try{await showItem(item);}
      catch(err){
        const p=document.createElement("p");
        p.className="none";
        p.textContent=`${item.title||item.name}: az elérhetőség most nem tölthető be.`;
        results.append(p);
      }
    }
  }catch(err){statusEl.textContent=err.message;}
});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
