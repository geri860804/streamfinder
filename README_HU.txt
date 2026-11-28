STREAMFINDER – PWA és központi TMDB-kapcsolat

MI EZ?
Telepíthető webalkalmazás (PWA), saját StreamFinder ikonnal.
Éles oldal: https://geri860804.github.io/streamfinder/

KÖZPONTI API-KULCS – FELHASZNÁLÓNKÉNTI KULCS NÉLKÜL
A GitHub Pages statikus tárhely, ezért a TMDB API-kulcsot nem szabad az app.js fájlba tenni.
A worker.js egy Cloudflare Worker háttérproxy. A TMDB-kulcs Cloudflare Secretként marad,
és a böngésző csak a proxyt hívja.

EGYSZERI ÜZEMBE HELYEZÉS
1. Hozz létre egy ingyenes Cloudflare-fiókot: https://dash.cloudflare.com/sign-up
2. A Cloudflare Dashboardban nyisd meg: Workers & Pages → Create → Worker.
3. Nevezd el például: streamfinder-api.
4. Nyisd meg a Worker szerkesztőjét, és a teljes tartalmát cseréld le a GitHub-repó
   worker.js fájljának tartalmára, majd Deploy.
5. A Worker Settings → Variables and Secrets résznél adj hozzá egy Secretet:
   Név: TMDB_API_KEY
   Érték: a saját TMDB v3 API-kulcsod.
   Mentsd el, majd szükség esetén redeploy.
6. A Worker URL-je ilyen formájú lesz:
   https://streamfinder-api.<a-te-cloudflare-azonosítód>.workers.dev
7. Ezt a pontos URL-t küldd el az alkalmazás fejlesztőjének, hogy beállítsa a webappban.
   A TMDB-kulcsot NE küldd el senkinek és NE tedd GitHubra.

FONTOS
- A Worker jelenleg kizárólag a StreamFinder GitHub Pages eredetéről fogad böngészős kéréseket.
- A Worker csak film/sorozat keresési és watch-provider végpontokat enged át.
- Nyilvános szolgáltatásként érdemes Cloudflare rate limiting szabályt is beállítani.
- A TMDB adatok elérhetősége és pontossága változhat.
- A TMDB használati feltételei és attribúciója:
  https://www.themoviedb.org/documentation/api/terms-of-use
