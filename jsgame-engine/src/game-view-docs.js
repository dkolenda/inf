// Dokumentacja widoków gry (menu Pomoc › Dokumentacja › karta „Widok 2D i 3D”): czym różni się widok 2D
// od widoku 3D (raycasting jak w Wolfenstein 3D, game-runtime.js › renderRaycast), jak zbudować poziom 3D,
// jak sterować postacią i co zrobić, gdy coś nie działa. Pisane krótko, w punktach — widok 3D bywa
// nieintuicyjny, więc każda rzecz ma jedno zdanie i przykład.

const geViewTip = (html) => `<p class="ge-doc-tip">💡 ${html}</p>`;
const geViewWarn = (html) => `<p class="ge-doc-warn">⚠ ${html}</p>`;

// Rysunek: ta sama mapa z góry (edytor) i to, co widzi gracz (gra).
const GE_VIEW_SVG = `<svg class="ge-doc-svg" viewBox="0 0 560 210" role="img" aria-label="Po lewej mapa z góry z graczem i stożkiem widzenia, po prawej ten sam fragment widziany oczami gracza">
  <text x="100" y="16" fill="#c8c8c8" font-size="12" text-anchor="middle">🛠 Edytor: mapa Z GÓRY</text>
  <rect x="10" y="26" width="180" height="176" fill="#2a2620" stroke="#444" />
  <rect x="10" y="26" width="180" height="22" fill="#6f86b8" />
  <rect x="10" y="26" width="22" height="176" fill="#6f86b8" />
  <rect x="168" y="26" width="22" height="176" fill="#6f86b8" />
  <rect x="110" y="70" width="34" height="34" fill="#c4643c" />
  <path d="M60 170 L20 60 L160 60 Z" fill="#ffd34d" opacity="0.16" />
  <text x="60" y="178" font-size="20" text-anchor="middle">➡️</text>
  <text x="60" y="198" fill="#ffd34d" font-size="10" text-anchor="middle">gracz (obrót = −90)</text>
  <text x="78" y="88" font-size="16" text-anchor="middle">👻</text>
  <text x="280" y="120" fill="#e0702a" font-size="30" text-anchor="middle" font-weight="800">→</text>
  <text x="440" y="16" fill="#c8c8c8" font-size="12" text-anchor="middle">🎮 Gra: OCZAMI gracza</text>
  <rect x="330" y="26" width="220" height="88" fill="#20243a" />
  <rect x="330" y="114" width="220" height="88" fill="#6b5a48" />
  <rect x="330" y="60" width="220" height="108" fill="#5a6c94" />
  <rect x="330" y="40" width="26" height="148" fill="#6f86b8" />
  <rect x="524" y="40" width="26" height="148" fill="#6f86b8" />
  <rect x="440" y="76" width="44" height="76" fill="#c4643c" />
  <text x="405" y="132" font-size="30" text-anchor="middle">👻</text>
  <text x="440" y="200" fill="#9a9a9a" font-size="10" text-anchor="middle">niebo = Kolor tła · podłoga = Kolor podłogi</text>
</svg>`;

const GE_DOC_VIEW = [
  { cat: 'Wstęp', html: `<h4>Dwa sposoby pokazania gry</h4>
    <p>Ta sama gra może wyglądać na dwa sposoby. Wybierasz to w <b>Ustawieniach świata › Widok gry › Widok</b>.</p>
    <table class="ge-doc-table">
      <tr><th></th><th>🟦 2D</th><th>🧊 3D oczami gracza</th></tr>
      <tr><td><b>Co widzi gracz</b></td><td>Płaski świat z boku albo z góry. Widzi swoją postać.</td><td>Korytarze i ściany „od środka”, jak przez własne oczy. Swojej postaci nie widzi.</td></tr>
      <tr><td><b>Jak budujesz poziom</b></td><td>Z boku albo z góry — tak, jak będzie wyglądał.</td><td><b>Zawsze z góry</b>, jak plan mieszkania. Gra sama zamienia go w 3D.</td></tr>
      <tr><td><b>Pasuje do</b></td><td>Platformówki, gry z góry (RPG, wyścigi), łamigłówki.</td><td>Labirynty, gry „z pierwszej osoby” (np. łapanie duszków).</td></tr>
      <tr><td><b>Szablon na start</b></td><td>Strzelanka (z boku), RPG z widokiem z góry, Wyścigi</td><td>Strzelanka 3D (jak Wolfenstein 3D)</td></tr>
    </table>
    ${geViewTip('Nie wiesz, który wybrać? Zacznij od <b>2D</b>. Widok 3D najłatwiej poznać, otwierając szablon <b>Strzelanka 3D</b> i bawiąc się nim.')}` },

  { cat: 'Widok 2D', html: `<h4>Widok 2D</h4>
    <p>Ekran to okno, przez które patrzysz na płaską planszę. To, co ułożysz na Widoku w edytorze, wygląda tak samo w grze.</p>
    <h4>Z boku czy z góry?</h4>
    <p>Silnik nie ma osobnego przełącznika — decyduje o tym <b>Grawitacja</b> aktora.</p>
    <div class="ge-doc-flow">
      <div><b>⬇ Z boku (platformówka)</b><span>Grawitacja aktora <b>włączona</b>. Postać spada w dół, stoi na podłodze, skacze (węzeł Jump). Strzałki ↑/↓ nic nie robią.</span></div>
      <div><b>🗺 Z góry (RPG, wyścigi)</b><span>Grawitacja aktora <b>wyłączona</b>. Nic nie spada, postać chodzi we wszystkie 4 strony.</span></div>
    </div>
    <h4>Najważniejsze zasady</h4>
    <ul class="ge-doc-list">
      <li><b>Pozycja</b> to środek aktora w pikselach. <b>X</b> rośnie w prawo, <b>Y</b> rośnie <b>w dół</b>.</li>
      <li><b>Kamera</b> sama podąża za postacią gracza (Default Pawn). Inny aktor? Węzeł <b>Set View Target with Blend</b>.</li>
      <li><b>Kolejność rysowania</b> — aktor z większym <b>Z</b> jest rysowany na wierzchu.</li>
      <li><b>Kolor tła</b> (Ustawienia świata › Ekran gry) to wszystko, gdzie nie ma aktorów.</li>
      <li><b>Kill Y</b> — aktor, który spadnie niżej tej linii, znika (przydatne w platformówkach).</li>
      <li>Widgety (HUD), napisy z Print String i punkty są zawsze na wierzchu, w obu widokach.</li>
    </ul>` },

  { cat: 'Widok 3D — w skrócie', html: `<h4>Widok 3D w 30 sekund</h4>
    <p>Jedno zdanie do zapamiętania: <b>budujesz z góry, grasz od środka.</b></p>
    <ol class="ge-steps">
      <li>🗺 Poziom to dalej <b>płaska mapa z góry</b>. Tak ją układasz w edytorze.</li>
      <li>👀 Gra pokazuje tę mapę <b>oczami postaci gracza</b> (Default Pawn).</li>
      <li>🧭 Postać patrzy tam, gdzie jest <b>obrócona</b>. Obrót 0 = w prawo na mapie, 90 = w dół, −90 = w górę, 180 = w lewo.</li>
      <li>🧱 <b>Ściana</b> = aktor z kolizją <b>Blokuje</b> i kształtem prostokąta, obrazka albo sprite’a. Wszystkie ściany mają tę samą wysokość.</li>
      <li>🖼 <b>Cała reszta</b> (duszki, monety, klucze) to płaskie obrazki, które zawsze odwracają się przodem do gracza.</li>
    </ol>
    ${GE_VIEW_SVG}
    ${geViewTip('Wyobraź sobie, że układasz klocki na podłodze, a potem kładziesz się obok nich i patrzysz na wysokości podłogi. To właśnie robi widok 3D.')}` },

  { cat: 'Pierwszy poziom 3D', html: `<h4>Pierwszy poziom 3D — krok po kroku</h4>
    <p>Najszybciej: <b>Nowy projekt › Strzelanka 3D (jak Wolfenstein 3D)</b> i zmieniaj. Od zera — tak:</p>
    <ol class="ge-steps">
      <li><b>Ustawienia świata › Widok gry › Widok</b> → <i>3D oczami gracza</i>.</li>
      <li><b>Ustawienia świata › Fizyka › Grawitacja</b> → <b>0</b>. (Dlaczego? Patrz ramka niżej.)</li>
      <li>Zrób Blueprint <b>BP_Sciana</b>: kształt prostokąt 64 × 64, kolor, <b>Kolizja: Blokuje</b>.</li>
      <li>Ułóż ściany na Widoku dookoła — jak mury labiryntu narysowane na kartce. Siatka 32 albo 64 px bardzo pomaga.</li>
      <li>Zrób Blueprint gracza (kolizja <b>Blokuje</b>, Grawitacja wyłączona) i ustaw go jako <b>Default Pawn</b> w Ustawieniach świata.</li>
      <li>Ustaw graczowi <b>obrót</b> — w tę stronę będzie patrzył na starcie.</li>
      <li>Dodaj sterowanie (dział <b>Sterowanie w 3D</b>) i kliknij ▶ Graj.</li>
    </ol>
    ${geViewWarn('W widoku 3D wyłącz grawitację. Grawitacja ciągnie w dół <b>mapy</b> (Y rośnie w dół), a nie „do podłogi”. Z grawitacją gracz zjeżdżałby po mapie jak po zjeżdżalni.')}
    <h4>Ściana z obrazkiem</h4>
    <p>Zamiast koloru możesz dać ścianie teksturę: komponent <b>Obrazek</b> (albo kształt sprite’a). Obrazek powtarza się wzdłuż ściany co jedną <b>Wysokość ścian</b>, więc kwadratowy obrazek 64 × 64 wygląda najlepiej.</p>
    ${geViewTip('Ściana może mieć kilka komponentów, ale <b>wszystkie</b> widoczne muszą być Prostokątem albo Obrazkiem. Gdy dodasz np. Koło, aktor przestaje być ścianą i staje się obrazkiem-naklejką.')}` },

  { cat: 'Sterowanie w 3D', html: `<h4>Sterowanie w 3D — dlaczego „W” nie idzie w górę</h4>
    <p>W 2D klawisz ↑ zawsze rusza postać w górę ekranu. W 3D <b>„do przodu” znaczy: tam, gdzie patrzę</b>. A to się zmienia, kiedy się obracasz.</p>
    <div class="ge-doc-flow">
      <div><b>W / S</b><span>do przodu / do tyłu — w stronę patrzenia</span></div>
      <div><b>A / D</b><span>krok w bok (bez obracania)</span></div>
      <div><b>← / →</b><span>obrót w miejscu (zmienia, gdzie patrzysz)</span></div>
    </div>
    <h4>Jak to zrobić w Blueprincie (Player Controller, Event Tick)</h4>
    <ol class="ge-steps">
      <li><b>Get Actor Forward Vector</b> (gracza) — strzałka „przed siebie”.</li>
      <li><b>Get Actor Right Vector</b> — strzałka „w prawą rękę”.</li>
      <li>Pomnóż przód przez oś W/S, bok przez oś A/D i dodaj oba wektory.</li>
      <li>Wynik podłącz do <b>Add Movement Input</b> (World Direction).</li>
      <li>Obrót: <b>Add Actor World Rotation</b> o <i>oś ←/→ × 150 × Delta Seconds</i> (150 stopni na sekundę).</li>
    </ol>
    <p>Gotowy graf jest w szablonie <b>Strzelanka 3D</b> — otwórz <b>BP_KontrolerGracza</b>. Ten sam wektor do przodu wystrzeliwuje pocisk prosto przed gracza (Spawn Actor + Set Velocity).</p>
    ${geViewTip('W TypeScripcie: <code>pawn.forwardVector</code>, <code>pawn.rightVector</code>, <code>pawn.addMovementInput(kierunek, 1)</code>, <code>pawn.addRotation(stopnie)</code>.')}` },

  { cat: 'Ustawienia 3D', html: `<h4>Ustawienia widoku 3D</h4>
    <p>Pojawiają się w <b>Ustawieniach świata › Widok gry</b> dopiero po wybraniu widoku 3D.</p>
    <table class="ge-doc-table">
      <tr><th>Ustawienie</th><th>Co robi</th></tr>
      <tr><td><b>Kolor tła</b> (Ekran gry)</td><td>Kolor <b>nieba / sufitu</b> — górna połowa ekranu.</td></tr>
      <tr><td><b>Kolor podłogi</b></td><td>Dolna połowa ekranu.</td></tr>
      <tr><td><b>Wysokość ścian</b></td><td>Jak wysokie są ściany, w pikselach świata. Ustaw tyle, ile ma kratka twojej mapy (zwykle 64).</td></tr>
      <tr><td><b>Minimapa</b></td><td>Mała mapa z góry w lewym dolnym rogu: ściany, kropki dla innych aktorów i strzałka gracza.</td></tr>
    </table>
    <h4>Co silnik robi sam</h4>
    <ul class="ge-doc-list">
      <li>🌫 <b>Mgła</b> — im dalej, tym ciemniej. Dzięki temu łatwiej ocenić odległość.</li>
      <li>🌗 Ściany „poziome” na mapie są trochę ciemniejsze od „pionowych” — narożniki są lepiej widoczne.</li>
      <li>🪙 <b>Małe</b> rzeczy (pociski, monety) unoszą się na wysokości oczu. <b>Duże</b> (przeciwnicy) stoją na podłodze.</li>
      <li>🙈 Obrazek schowany za ścianą jest zasłonięty — tak jak w prawdziwym świecie.</li>
      <li>🚪 Zniszczony aktor-ściana znika z widoku — tak robi się <b>drzwi</b> (Destroy Actor po zebraniu klucza).</li>
    </ul>` },

  { cat: 'Żeby gracz się nie zgubił', html: `<h4>Żeby gracz się nie zgubił</h4>
    <p>W 3D łatwo stracić orientację: wszystkie korytarze wyglądają podobnie, a za plecami nic nie widać. Kilka prostych sztuczek:</p>
    <ul class="ge-doc-list">
      <li>🗺 Włącz <b>Minimapę</b>. To najprostsza pomoc.</li>
      <li>🎨 Każda część labiryntu w <b>innym kolorze albo teksturze</b> (kamień, cegły, deski). Gracz zapamięta: „wyjście jest za ceglaną ścianą”.</li>
      <li>⭐ Stawiaj <b>punkty orientacyjne</b> — gwiazdki, serca, znaki na rozwidleniach.</li>
      <li>📝 Na starcie pokaż sterowanie: <b>Print String</b> w Event BeginPlay („W/S — chodzenie, ←/→ — obrót”).</li>
      <li>🧭 Ustaw graczowi obrót na starcie <b>w stronę korytarza</b>, nie w ścianę.</li>
      <li>🐢 Nie przesadzaj z prędkością: chodzenie ok. 150–200, obrót ok. 120–180 stopni na sekundę. Za szybko = kręci się w głowie.</li>
      <li>📏 Korytarze co najmniej 2 kratki szerokie na początek — łatwiej się w nich poruszać.</li>
    </ul>` },

  { cat: 'Gdy coś nie działa', html: `<h4>Gdy coś nie działa</h4>
    <table class="ge-doc-table">
      <tr><th>Co widzę</th><th>Dlaczego</th><th>Co zrobić</th></tr>
      <tr><td>Gra jest dalej płaska, z góry</td><td>Kamera nie śledzi żadnego aktora albo gracz został zniszczony.</td><td>Ustaw <b>Default Pawn</b> w Ustawieniach świata (albo węzeł Set View Target with Blend).</td></tr>
      <tr><td>Gracz sam „jedzie” w jedną stronę</td><td>Włączona grawitacja.</td><td>Grawitacja świata 0 i wyłączona Grawitacja w klasie gracza.</td></tr>
      <tr><td>Ściany nie ma, za to wisi płaski obrazek</td><td>Aktor nie jest ścianą.</td><td>Kolizja <b>Blokuje</b> i tylko Prostokąt / Obrazek / sprite (bez koła, emoji, tekstu).</td></tr>
      <tr><td>Przechodzę przez ściany</td><td>Gracz nie zderza się z niczym.</td><td>Kolizja gracza: <b>Blokuje</b>.</td></tr>
      <tr><td>W idzie w złą stronę</td><td>Ruch jest „w górę mapy”, a nie „przed siebie”.</td><td>Użyj <b>Get Actor Forward Vector</b> (dział Sterowanie w 3D).</td></tr>
      <tr><td>Nie widzę swojej postaci</td><td>To normalne — patrzysz jej oczami.</td><td>Ręce, broń, celownik dodaj jako <b>Widget</b> (HUD).</td></tr>
      <tr><td>Ściany są za niskie / za wysokie</td><td>Wysokość ścian nie pasuje do kratki mapy.</td><td>Ustaw <b>Wysokość ścian</b> = rozmiar kratki (np. 64).</td></tr>
    </table>` }
];

function geDocViewEntries() {
  return GE_DOC_VIEW.map((sec) => ({ cat: sec.cat, search: (sec.cat + ' ' + sec.html.replace(/<[^>]+>/g, ' ')).toLowerCase(), html: `<section class="ge-doc-sec ge-doc-zd">${sec.html}</section>` }));
}
