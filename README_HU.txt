STREAMFINDER – első Androidra telepíthető változat

MI EZ?
Egy telepíthető webalkalmazás (PWA). HTTPS-en közzétéve Androidon a böngésző menüjéből
„Telepítés” vagy „Hozzáadás a kezdőképernyőhöz” paranccsal saját ikont kap.

FONTOS: A keresés TMDB API-kulcsot igényel.
1. Hozz létre fiókot: https://www.themoviedb.org/
2. Nyisd meg: https://www.themoviedb.org/settings/api
3. Igényelj API-kulcsot (API Key / v3 auth).
4. Az alkalmazásban a fogaskeréknél illeszd be a kulcsot és mentsd el.

A kulcs a böngésző helyi tárhelyén tárolódik. Ne oszd meg másokkal.
A TMDB adatbázis film- és sorozatkeresést, valamint HU régióra vonatkozó
streaming-szolgáltatói adatokat ad. A kínálat nem minden szolgáltatónál teljes,
és az adatok változhatnak. Ez a prototípus nem végez automatikus foglalást vagy vásárlást.

TELEPÍTÉS
A PWA telepítéséhez HTTPS-es webtárhely szükséges. A csomag statikus fájlokból áll;
feltehető például GitHub Pagesre vagy más HTTPS tárhelyre. Ez a ZIP önmagában
nem APK, és még nincs közzétéve a Play Áruházban.

A TMDB használati feltételei és attribúciója:
https://www.themoviedb.org/documentation/api/terms-of-use
