// Seria tutoriali dla początkujących (menu Pomoc › Dokumentacja › karta „Pierwsza gra”): od pustego projektu
// do gotowej platformówki — podłoga, postać, gwiazdki, licznik punktów, meta, ponowny start, własne grafiki
// i eksport. Każdy dział to jedna lekcja, która korzysta z tego, co powstało w poprzedniej.

const geTutTip = (html) => `<p class="ge-doc-tip">💡 ${html}</p>`;
const geTutWarn = (html) => `<p class="ge-doc-warn">⚠ ${html}</p>`;
// Łańcuch węzłów: [['Event Tick', 'co klatkę'], ['Add Movement Input', 'idź w bok']] → kafelki ze strzałkami.
const geTutChain = (nodes) => `<div class="ge-doc-flow">${nodes.map(([name, note]) => `<div><b>${name}</b>${note ? `<span>${note}</span>` : ''}</div>`).join('<i>→</i>')}</div>`;
const geTutGoal = (html) => `<p class="ge-tut-goal">🎯 <b>Cel lekcji:</b> ${html}</p>`;
const geTutDone = (html) => `<p class="ge-tut-done">✅ <b>Sprawdź:</b> ${html}</p>`;

const GE_DOC_TUT = [
  { cat: 'Wstęp', html: `<h4>Twoja pierwsza gra — seria tutoriali</h4>
    <p>W tej serii krok po kroku zrobisz małą <b>platformówkę</b>: postać biega i skacze po platformach, zbiera gwiazdki, a gdy zbierze wszystkie i dojdzie do mety — wygrywa. Nie musisz umieć programować. Wszystko ułożysz z <b>bloczków</b> (Blueprintów), a edytor sam zamieni je w kod.</p>
    <div class="ge-doc-flow">
      <div><b>1–2</b><span>projekt, podłoga i platformy</span></div><i>→</i>
      <div><b>3</b><span>postać, która biega i skacze</span></div><i>→</i>
      <div><b>4–6</b><span>gwiazdki, punkty i meta</span></div><i>→</i>
      <div><b>7–9</b><span>spadanie, grafiki, eksport</span></div>
    </div>
    <h4>Jak korzystać z tutoriali</h4>
    <ul class="ge-doc-list">
      <li>Rób lekcje <b>po kolei</b> — każda korzysta z tego, co zrobisz w poprzedniej. Jedna lekcja to około 10–15 minut.</li>
      <li>Okno dokumentacji możesz zamknąć (<kbd>Esc</kbd>) i otworzyć ponownie: <b>Pomoc › 🎓 Pierwsza gra (tutoriale)</b>.</li>
      <li>Na końcu każdej lekcji jest <b>✅ Sprawdź</b> — kliknij ▶ i zobacz, czy gra działa tak, jak opisano. Jeśli nie, zajrzyj do działu <b>Gdy coś nie działa</b>.</li>
      <li>Nazwy w <b>pogrubieniu</b> to przyciski i pola w edytorze, a zapis <b>A › B</b> znaczy: kliknij A, a potem B.</li>
    </ul>
    <h4>Trzy słowa, które musisz znać</h4>
    <ul class="ge-doc-list">
      <li><b>Poziom</b> — plansza gry. Układasz na niej rzeczy jak klocki na stole.</li>
      <li><b>Klasa Blueprint</b> (przedrostek BP_) — przepis na rzecz w grze: jak wygląda i co robi. Np. <i>BP_Gwiazdka</i>.</li>
      <li><b>Aktor</b> — jedna rzecz postawiona na poziomie według przepisu. Z jednej klasy <i>BP_Gwiazdka</i> możesz postawić dziesięć gwiazdek — każda to osobny aktor.</li>
    </ul>
    ${geTutTip('Chcesz najpierw zobaczyć gotową grę? <b>Plik › Nowy projekt › 🐱 Platformówka</b> tworzy przykład podobny do tego z tutoriali. Pobaw się nim, a potem wróć tutaj i zrób własną grę od zera.')}` },

  { cat: '1. Pierwszy projekt', html: `<h4>Lekcja 1. Pierwszy projekt i rozejrzenie się po edytorze</h4>
    ${geTutGoal('utworzyć pusty projekt i poznać panele edytora.')}
    <ol class="ge-steps">
      <li>Kliknij <b>Plik › 📄 Nowy projekt…</b> i wybierz kafelek <b>📄 Pusty projekt</b>.</li>
      <li>Wpisz nazwę, np. <i>Moja platformówka</i>, kliknij <b>Dalej — wybierz miejsce</b> i wskaż folder na dysku. Edytor utworzy w nim folder projektu.</li>
    </ol>
    <h4>Co widzisz na ekranie</h4>
    <table class="ge-doc-table">
      <tr><th>Panel</th><th>Do czego służy</th></tr>
      <tr><td><b>Widok</b> (duży, na środku)</td><td>Twój poziom. Tu układasz aktorów. Przeciąganie tła albo prawy przycisk — przesuwanie widoku, kółko myszy — przybliżanie.</td></tr>
      <tr><td><b>Przeglądarka zawartości</b> (na dole)</td><td>Wszystkie „przepisy” i pliki gry: klasy Blueprint, obrazki, dźwięki, widgety. Przycisk <b>＋ Dodaj</b> tworzy nowe.</td></tr>
      <tr><td><b>Outliner</b> (po prawej u góry)</td><td>Lista aktorów postawionych na poziomie.</td></tr>
      <tr><td><b>Szczegóły</b> (po prawej)</td><td>Ustawienia zaznaczonego aktora: położenie, obrót, skala.</td></tr>
      <tr><td><b>⚙ Ustawienia świata</b> (pasek u góry)</td><td>Zasady całej gry: kto jest graczem, wielkość ekranu, kolor nieba, grawitacja.</td></tr>
      <tr><td><b>▶</b> / <b>■</b> (pasek u góry)</td><td>Graj w edytorze / zatrzymaj (albo <kbd>Esc</kbd>).</td></tr>
    </table>
    <h4>Zmień kolor nieba</h4>
    <ol class="ge-steps">
      <li>Kliknij <b>⚙ Ustawienia świata</b>.</li>
      <li>W kategorii <b>Ekran gry</b> zmień <b>Kolor tła</b> na jasnoniebieski albo różowy — jak lubisz.</li>
      <li>Kliknij <b>▶</b>.</li>
    </ol>
    ${geTutDone('po kliknięciu ▶ widzisz pusty ekran w wybranym kolorze. Na razie nic się nie dzieje — i tak ma być. <kbd>Esc</kbd> kończy grę.')}
    ${geTutTip('Projekt zapisuje się sam co kilka minut, a od razu po <kbd>Ctrl+S</kbd> (przycisk <b>💾 Zapisz</b>). Zapisuj często!')}` },

  { cat: '2. Podłoga i platformy', html: `<h4>Lekcja 2. Podłoga i platformy</h4>
    ${geTutGoal('zrobić pierwszą klasę Blueprint i ułożyć z niej podłogę oraz platformy.')}
    <h4>Klasa BP_Podloga</h4>
    <ol class="ge-steps">
      <li>W Przeglądarce zawartości kliknij <b>＋ Dodaj › 📘 Klasa Blueprint…</b>.</li>
      <li>Wpisz nazwę <b>BP_Podloga</b>, klasa nadrzędna: <b>Actor (od zera)</b>, i kliknij <b>Utwórz</b>.</li>
      <li>Kliknij kafelek BP_Podloga <b>dwukrotnie</b> — otworzy się edytor klasy w nowej karcie.</li>
      <li>Na karcie <b>Viewport</b> widać komponent <b>Prostokąt</b> — to wygląd klasy. Zaznacz go i w Szczegółach ustaw <b>szerokość 256</b>, <b>wysokość 32</b> i zielony albo brązowy <b>kolor</b>.</li>
      <li>Kliknij <b>⚙ Ustawienia klasy</b> i sprawdź, że <b>Kolizja</b> to <b>Blokuje</b>. Dzięki temu nikt nie przeleci przez podłogę.</li>
      <li>Kliknij <b>Kompiluj</b> (<kbd>F7</kbd>), a potem wróć na kartę poziomu.</li>
    </ol>
    <h4>Układanie poziomu</h4>
    <ol class="ge-steps">
      <li>Przeciągnij kafelek <b>BP_Podloga</b> z Przeglądarki zawartości na <b>Widok</b>. Powstał pierwszy aktor!</li>
      <li>Postaw podłogę na dole ekranu gry. Kilka kawałków ułożonych obok siebie da długą podłogę.</li>
      <li>Zrób platformy wyżej. Najszybciej: chwyć aktora z wciśniętym <kbd>Alt</kbd> — przeciągasz <b>kopię</b>.</li>
      <li>Platformę różnej długości zrobisz skalą: zaznacz aktora, naciśnij <kbd>R</kbd> i pociągnij uchwyt (albo wpisz <b>Skalę</b> w Szczegółach). <kbd>W</kbd> wraca do przesuwania.</li>
    </ol>
    ${geTutTip('Platformy układaj tak, żeby dało się na nie doskoczyć: najwyżej ok. <b>120 px</b> wyżej od poprzedniej i nie dalej niż ok. <b>200 px</b> w bok. Siatka pomaga — każda kratka ma tyle pikseli, ile wybrano w polu ▦ na pasku Widoku.')}
    ${geTutDone('kliknij ▶ — widzisz podłogę i platformy. Nic się jeszcze nie rusza, bo nie ma gracza.')}` },

  { cat: '3. Postać gracza', html: `<h4>Lekcja 3. Postać, która biega i skacze</h4>
    ${geTutGoal('zrobić postać gracza sterowaną klawiszami ← → (albo A, D) i Spacją.')}
    <h4>Wygląd i ruch</h4>
    <ol class="ge-steps">
      <li><b>＋ Dodaj › 📘 Klasa Blueprint…</b>, nazwa <b>BP_Gracz</b>. Otwórz ją dwukrotnym kliknięciem.</li>
      <li>Na karcie Viewport zaznacz Prostokąt i ustaw rozmiar <b>40 × 56</b>. Chcesz zabawniej? <b>＋ Dodaj komponent › Emoji</b> i wybierz np. 🐱 (Prostokąt możesz wtedy usunąć klawiszem <kbd>Delete</kbd>).</li>
      <li><b>⚙ Ustawienia klasy › Ruch</b>: zaznacz <b>Grawitacja</b> ✓. <b>Prędkość ruchu</b> (np. 260) to szybkość biegu, <b>Siła skoku</b> (np. 680) — wysokość skoku.</li>
    </ol>
    <h4>Bieganie: Event Tick</h4>
    <p>Otwórz kartę <b>Event Graph</b>. Nowa klasa ma już trzy czerwone zdarzenia: <i>Event BeginPlay</i>, <i>Event ActorBeginOverlap</i> i <i>Event Tick</i>. <b>Event Tick</b> działa w każdej klatce gry — około 60 razy na sekundę. To dobre miejsce na ruch.</p>
    ${geTutChain([['Event Tick', 'co klatkę'], ['Add Movement Input', 'Scale Value ← oś'], ['Get Input Axis Value', 'Oś: horizontal']])}
    <ol class="ge-steps">
      <li>Chwyć biały pin (trójkąt) po prawej stronie <b>Event Tick</b>, przeciągnij w puste miejsce i puść. W menu wpisz <b>Add Movement Input</b> i kliknij go.</li>
      <li>Z pinu <b>Scale Value</b> węzła Add Movement Input przeciągnij kabel w lewo, puść i wybierz <b>Get Input Axis Value</b>. Oś zostaw <b>horizontal</b> (poziomo).</li>
      <li>Pin <b>World Direction</b> zostaw: X = 1, Y = 0 — czyli „w prawo”.</li>
    </ol>
    <p>Jak to działa? Oś daje <b>1</b>, gdy trzymasz → (albo D), <b>−1</b>, gdy trzymasz ← (albo A), i <b>0</b>, gdy nic nie trzymasz. Kierunek „w prawo” razy −1 to „w lewo” — więc postać idzie tam, gdzie wciskasz strzałkę.</p>
    <h4>Skok: zdarzenie klawisza</h4>
    ${geTutChain([['Spacja (Pressed)', 'zdarzenie klawisza'], ['Jump', 'skok z Siłą skoku']])}
    <ol class="ge-steps">
      <li>Kliknij <b>prawym przyciskiem</b> w pustym miejscu grafu, wpisz <b>Klawisz</b> i dodaj zdarzenie klawisza. W węźle wybierz klawisz <b>Spacja</b>.</li>
      <li>Z białego pinu <b>Pressed</b> przeciągnij kabel i dodaj węzeł <b>Jump</b>. Pin Target zostaw pusty — pusty znaczy „ja”, czyli ta postać.</li>
      <li>Kliknij <b>Kompiluj</b>. W panelu <b>Kod TypeScript</b> zobaczysz, co powstało z bloczków:</li>
    </ol>
    <pre>${geHighlight(`tick(deltaSeconds: number) {
  this.addMovementInput(vec(1, 0), G.axis('horizontal'));
}

onKeyPressed_Space() {
  this.jump();
}`)}</pre>
    <h4>Kto jest graczem?</h4>
    <ol class="ge-steps">
      <li>Wróć na kartę poziomu i kliknij <b>⚙ Ustawienia świata</b>.</li>
      <li>W <b>Tryb gry › Default Pawn</b> wybierz <b>BP_Gracz</b>. Teraz silnik wie, że to Twoja postać, a <b>kamera</b> będzie za nią sama podążać.</li>
      <li>Przeciągnij BP_Gracz na Widok, nad podłogę — tam postać zacznie grę.</li>
    </ol>
    ${geTutDone('▶ — postać spada na podłogę, biega strzałkami i skacze Spacją. Doskocz do każdej platformy. Za trudno? Zwiększ Siłę skoku albo obniż platformy.')}
    ${geTutTip('Postać skacze tylko, gdy stoi na czymś blokującym. Dlatego w powietrzu nie da się skoczyć drugi raz — tak ma być.')}` },

  { cat: '4. Gwiazdki do zebrania', html: `<h4>Lekcja 4. Gwiazdki do zebrania</h4>
    ${geTutGoal('zrobić gwiazdkę, która znika z dźwiękiem, gdy dotknie jej gracz.')}
    <h4>Klasa BP_Gwiazdka</h4>
    <ol class="ge-steps">
      <li><b>＋ Dodaj › 📘 Klasa Blueprint…</b>, nazwa <b>BP_Gwiazdka</b>. Otwórz ją.</li>
      <li>Usuń Prostokąt i dodaj <b>＋ Dodaj komponent › Emoji</b> — domyślnie to ⭐.</li>
      <li>Dodaj też <b>＋ Dodaj komponent › Obracanie</b> — gwiazdka będzie się kręcić. Szybkość zmienisz w Szczegółach komponentu.</li>
      <li><b>⚙ Ustawienia klasy › Kolizja</b>: wybierz <b>Nakłada się</b>. Przez taką rzecz można przejść, ale silnik zauważy, że ktoś jej dotknął.</li>
    </ol>
    <h4>Zbieranie: Event ActorBeginOverlap</h4>
    <p>To zdarzenie działa, gdy <b>coś najdzie</b> na gwiazdkę. Ale „coś” to może być każdy aktor — sprawdźmy, czy to na pewno gracz. Służy do tego węzeł <b>Cast To</b>: „jeśli to jest BP_Gracz, idź dalej”.</p>
    ${geTutChain([['Event ActorBeginOverlap', 'Other Actor'], ['Cast To BP_Gracz', 'czy to gracz?'], ['Play Sound 2D', 'dźwięk coin'], ['Destroy Actor', 'gwiazdka znika']])}
    <ol class="ge-steps">
      <li>W Event Graph z białego pinu <b>Event ActorBeginOverlap</b> dodaj <b>Cast To</b> i w węźle wybierz klasę <b>BP_Gracz</b>.</li>
      <li>Połącz niebieski pin <b>Other Actor</b> zdarzenia z pinem <b>Object</b> węzła Cast To.</li>
      <li>Z górnego białego pinu Cast To dodaj <b>Play Sound 2D</b> i wybierz dźwięk <b>coin</b>.</li>
      <li>Dalej dodaj <b>Destroy Actor</b>. Pin Target zostaw pusty — pusty znaczy „ja”, czyli ta gwiazdka.</li>
      <li><b>Kompiluj</b>, wróć na poziom i postaw kilka gwiazdek — na platformach i w powietrzu.</li>
    </ol>
    ${geTutDone('▶ — gwiazdki się kręcą, a gdy wbiegniesz w gwiazdkę, słychać „dzyń” i gwiazdka znika.')}
    ${geTutTip('Pin <b>Cast Failed</b> (gdy to nie gracz) zostaw niepodłączony — wtedy nic się nie dzieje. Gdyby go nie było, gwiazdkę mogłoby „zebrać” cokolwiek, co na nią spadnie.')}` },

  { cat: '5. Licznik punktów', html: `<h4>Lekcja 5. Licznik punktów — zmienne i widget</h4>
    ${geTutGoal('liczyć zebrane gwiazdki i pokazywać wynik na ekranie.')}
    <h4>Zmienna Punkty w graczu</h4>
    <p><b>Zmienna</b> to pudełko z nazwą, w którym gra coś pamięta — np. liczbę. Punkty należą do gracza, więc zmienną dodamy w BP_Gracz.</p>
    <ol class="ge-steps">
      <li>Otwórz <b>BP_Gracz</b>. W panelu <b>Mój Blueprint</b> przy <b>Zmienne</b> kliknij <b>＋</b>.</li>
      <li>Nazwij zmienną <b>Punkty</b> i w Szczegółach ustaw typ <b>Integer</b> (liczba całkowita). Wartość na start: <b>0</b>. Kliknij <b>Kompiluj</b>.</li>
    </ol>
    <h4>Gwiazdka dodaje punkt</h4>
    ${geTutChain([['Cast To BP_Gracz', 'As BP_Gracz'], ['Set Punkty (BP_Gracz)', 'Punkty + 1'], ['Play Sound 2D'], ['Destroy Actor']])}
    <ol class="ge-steps">
      <li>Otwórz <b>BP_Gwiazdka</b>. Kliknij kabel między <b>Cast To</b> a <b>Play Sound 2D</b> z <kbd>Alt</kbd>, żeby go rozłączyć — wstawimy coś pomiędzy.</li>
      <li>Z pinu <b>As BP_Gracz</b> przeciągnij kabel, puść i wybierz <b>Get Punkty (BP_Gracz)</b>. Z tego samego pinu dodaj też <b>Set Punkty (BP_Gracz)</b>.</li>
      <li>Z wyjścia Get Punkty dodaj węzeł <b>+</b> (Dodaj) — drugie pole ma już <b>1</b> — i podłącz wynik do wartości w <b>Set Punkty</b>.</li>
      <li>Połącz białe piny po kolei: <b>Cast To → Set Punkty → Play Sound 2D → Destroy Actor</b>.</li>
    </ol>
    ${geTutTip('Czytaj to tak: „weź Punkty gracza, dodaj 1 i zapisz z powrotem do Punktów gracza”. To najczęstszy wzór w grach — tak samo liczy się życia, monety i czas.')}
    <h4>Wynik na ekranie: Widget Blueprint</h4>
    <p><b>Widget</b> to napis albo przycisk przyklejony do ekranu — nie rusza się razem z kamerą.</p>
    <ol class="ge-steps">
      <li><b>＋ Dodaj › 🪟 Widget Blueprint…</b>, nazwa <b>WBP_Wynik</b>. Otwórz go — zobaczysz <b>Projektanta</b> z napisem „Witaj!”.</li>
      <li>Przesuń napis w lewy górny róg. Zapamiętaj jego nazwę z Szczegółów — to <b>Tekst1</b>.</li>
      <li>Przejdź do <b>Event Graph</b> widgetu i ułóż ten łańcuch od <b>Event Tick</b>:</li>
    </ol>
    ${geTutChain([['Event Tick'], ['Get Player Pawn', '→ Cast To BP_Gracz'], ['Append', '„Gwiazdki: ” + Punkty'], ['Set Text (Widget)', 'Element: Tekst1']])}
    <ol class="ge-steps">
      <li>Event Tick → <b>Cast To BP_Gracz</b>; do jego pinu Object podłącz <b>Get Player Pawn</b>.</li>
      <li>Z <b>As BP_Gracz</b> wyciągnij <b>Get Punkty (BP_Gracz)</b> i podłącz do pinu <b>B</b> węzła <b>Append</b>. W pinie <b>A</b> wpisz <i>Gwiazdki: </i> (ze spacją na końcu).</li>
      <li>Z Cast To dodaj <b>Set Text (Widget)</b>: Element = <b>Tekst1</b>, a do <b>In Text</b> podłącz wynik Append.</li>
      <li><b>Kompiluj</b>. W <b>⚙ Ustawienia świata › HUD</b> wybierz <b>WBP_Wynik</b> — wtedy widget jest na ekranie od początku gry.</li>
    </ol>
    ${geTutDone('▶ — w rogu ekranu widać „Gwiazdki: 0”, a po każdej zebranej gwiazdce liczba rośnie o 1.')}` },

  { cat: '6. Meta i wygrana', html: `<h4>Lekcja 6. Meta i wygrana</h4>
    ${geTutGoal('zrobić metę, która ogłasza wygraną, ale tylko gdy zebrano wszystkie gwiazdki.')}
    <ol class="ge-steps">
      <li><b>＋ Dodaj › 📘 Klasa Blueprint…</b>, nazwa <b>BP_Meta</b>. Wygląd: komponent <b>Emoji</b> 🏁, trochę większy (np. 64 × 64).</li>
      <li><b>⚙ Ustawienia klasy › Kolizja</b>: <b>Nakłada się</b>.</li>
      <li>Postaw metę na końcu poziomu — najlepiej na najwyższej albo najdalszej platformie.</li>
    </ol>
    <h4>Czy zostały jeszcze gwiazdki?</h4>
    <p>Gra musi policzyć gwiazdki, które jeszcze są na poziomie. <b>Get All Actors Of Class</b> daje listę (tablicę) wszystkich gwiazdek, a <b>Length</b> mówi, ile ich jest. Zero — wszystkie zebrane!</p>
    ${geTutChain([['Event ActorBeginOverlap'], ['Cast To BP_Gracz'], ['Get All Actors Of Class', 'BP_Gwiazdka'], ['Branch', 'Length == 0 ?']])}
    <ol class="ge-steps">
      <li>W Event Graph BP_Meta: <b>Event ActorBeginOverlap → Cast To BP_Gracz</b> (Other Actor do Object) — jak w gwiazdce.</li>
      <li>Dalej <b>Get All Actors Of Class</b> z klasą <b>BP_Gwiazdka</b>.</li>
      <li>Z pinu <b>Out Actors</b> wyciągnij <b>Length</b>, z niego <b>Równe</b> (==) z liczbą <b>0</b>, a wynik podłącz do <b>Condition</b> węzła <b>Branch</b>.</li>
      <li>Z pinu <b>True</b> Branch: <b>Show Message</b> z tekstem <i>WYGRANA! 🎉</i>, potem <b>Play Sound 2D</b> z dźwiękiem <b>win</b>.</li>
      <li>Z pinu <b>False</b>: <b>Print String</b> z tekstem <i>Zbierz wszystkie gwiazdki!</i></li>
    </ol>
    ${geTutDone('▶ — wbiegnij na metę od razu: pojawia się podpowiedź. Zbierz wszystkie gwiazdki i wróć — na środku ekranu jest „WYGRANA!”.')}
    ${geTutTip('<b>Branch</b> to „jeżeli” — najważniejszy bloczek do podejmowania decyzji. Zapamiętaj go: True — warunek spełniony, False — nie.')}` },

  { cat: '7. Spadanie i od nowa', html: `<h4>Lekcja 7. Spadanie z planszy i gra od nowa</h4>
    ${geTutGoal('gdy postać spadnie z planszy, poziom ma zacząć się od początku.')}
    <p>Silnik sam pilnuje linii <b>Kill Y</b> (⚙ Ustawienia świata › Fizyka): aktor, który spadnie niżej, znika. Wtedy w nim działa zdarzenie <b>Event Destroyed</b>. Wykorzystamy je w graczu.</p>
    ${geTutChain([['Event Destroyed', 'w BP_Gracz'], ['Print String', '„Ups! Jeszcze raz”'], ['Delay', '1 s'], ['Open Level (by Name)', '← Get Current Level Name']])}
    <ol class="ge-steps">
      <li>Zrób w podłodze <b>dziurę</b> — rozsuń dwa kawałki BP_Podloga, żeby dało się spaść.</li>
      <li>Otwórz <b>BP_Gracz</b>. Prawy przycisk w pustym miejscu › <b>Event Destroyed</b>.</li>
      <li>Dalej: <b>Print String</b> z tekstem <i>Ups! Jeszcze raz</i>, potem <b>Delay</b> z <b>Duration 1</b>.</li>
      <li>Z pinu <b>Completed</b> dodaj <b>Open Level (by Name)</b>, a do jego pinu <b>Level Name</b> podłącz <b>Get Current Level Name</b>. To znaczy: „otwórz jeszcze raz ten sam poziom”.</li>
      <li><b>Kompiluj</b>.</li>
    </ol>
    ${geTutDone('▶ — wskocz w dziurę. Po chwili napis i gra startuje od nowa, z gwiazdkami na swoich miejscach i licznikiem 0.')}
    ${geTutTip('Linia Kill Y ma domyślnie 1200 px. Jeśli Twój poziom jest bardzo wysoki albo podłoga leży nisko, zwiększ ją — inaczej postać zniknie, zanim dotknie ziemi.')}
    <h4>Zadanie dodatkowe: ruchoma chmurka</h4>
    <p>Zrób <b>BP_Chmurka</b> (Emoji ☁️, kolizja <b>Blokuje</b>) i w jej Event Tick dodaj <b>Add Actor World Offset</b> z <b>Delta Location</b> X = 1. Chmurka będzie płynąć w prawo. Umiesz sprawić, żeby wracała? Podpowiedź: <b>Set Timer by Function Name</b> albo <b>FlipFlop</b> i zmienna z kierunkiem.</p>` },

  { cat: '8. Własne obrazki i dźwięki', html: `<h4>Lekcja 8. Własne obrazki i dźwięki</h4>
    ${geTutGoal('zamienić emoji i prostokąty na własne rysunki i dodać własny dźwięk.')}
    <h4>Obrazek</h4>
    <ol class="ge-steps">
      <li>Narysuj postać w dowolnym programie (np. <b>Piskel</b> w przeglądarce, <b>Krita</b>, <b>LibreSprite</b>) i zapisz jako <b>PNG z przezroczystym tłem</b>.</li>
      <li>Przeciągnij plik na <b>Przeglądarkę zawartości</b> (albo <b>＋ Dodaj › 🖼 Tekstura (obrazek) — importuj plik…</b>). Powstanie tekstura <i>T_…</i>.</li>
      <li>Otwórz BP_Gracz i dodaj <b>＋ Dodaj komponent › Obrazek</b>. W Szczegółach komponentu wybierz swoją teksturę i ustaw rozmiar. Stary wygląd (Emoji / Prostokąt) usuń.</li>
    </ol>
    ${geTutTip('Kolizja zależy od <b>Szerokości i Wysokości</b> w Ustawieniach klasy, nie od obrazka. Jeśli postać „wisi” nad podłogą albo w nią wchodzi, dopasuj te liczby do rysunku.')}
    <h4>Podłoga z kafelków</h4>
    <p>W Szczegółach komponentu Obrazek zaznacz <b>Kafelkowanie</b> — obrazek powtórzy się na całej długości platformy, zamiast się rozciągać. Dobre do trawy, cegieł i drewna.</p>
    <h4>Dźwięk</h4>
    <ol class="ge-steps">
      <li>Przeciągnij plik <b>MP3</b>, <b>WAV</b> albo <b>OGG</b> na Przeglądarkę zawartości. Powstanie zasób <i>SFX_…</i>.</li>
      <li>W węźle <b>Play Sound 2D</b> (np. w BP_Gwiazdka) wybierz swój dźwięk zamiast „coin”.</li>
    </ol>
    ${geTutWarn('Używaj tylko obrazków i dźwięków, które zrobiłeś sam albo które są oznaczone jako darmowe do użytku (np. licencja CC0). Cudze rysunki z internetu mogą być chronione prawem autorskim.')}
    <h4>Animowana postać</h4>
    <p>Chcesz, żeby postać przebierała nogami w biegu i machała łapkami w skoku? To następny krok — karta <b>🏃 Animacje postaci</b> w tej dokumentacji prowadzi przez Flipbooki, Anim Source i Animation Blueprint. Możesz też zrobić animację z nagrania telefonem: <b>＋ Dodaj › 🎬 Animacja z wideo (rotoskopia)</b>.</p>` },

  { cat: '9. Udostępnij grę', html: `<h4>Lekcja 9. Zagraj i pokaż innym</h4>
    ${geTutGoal('zapisać grę jako stronę WWW, w którą zagra każdy — bez instalowania edytora.')}
    <ol class="ge-steps">
      <li>Zagraj w całą grę od początku do końca. Wszystko działa? Gwiazdki da się zebrać, meta ogłasza wygraną?</li>
      <li>Kliknij <b>Platformy › 🌐 Eksportuj grę do pliku HTML…</b> i wybierz, gdzie zapisać plik.</li>
      <li>Otwórz zapisany plik w przeglądarce (Chrome, Edge, Firefox) — to Twoja gra!</li>
    </ol>
    <ul class="ge-doc-list">
      <li>Gra to <b>jeden plik HTML</b> — możesz go wysłać, wgrać na pendrive albo na stronę szkoły.</li>
      <li>Szybki test w osobnym oknie bez eksportu: przycisk <b>⧉</b> obok ▶ (albo <b>Plik › ▶ Graj w nowym oknie</b>).</li>
      <li>Nazwę gry (widoczną w karcie przeglądarki) zmienisz w <b>Plik › ✎ Zmień nazwę gry…</b>.</li>
    </ul>
    ${geTutTip('Daj zagrać komuś innemu i <b>patrz, nie podpowiadaj</b>. Tam, gdzie się zatnie, poziom jest za trudny albo niejasny — to najlepszy sposób, żeby ulepszyć grę.')}
    <h4>Gratulacje! 🎉</h4>
    <p>Umiesz już to, na czym stoi każda gra: <b>aktorów</b> i <b>kolizje</b>, <b>zdarzenia</b> (Tick, klawisz, nałożenie), <b>zmienne</b>, <b>warunki</b> (Branch), <b>widgety</b> i <b>poziomy</b>. Zajrzyj do działu <b>Co dalej</b>.</p>` },

  { cat: 'Gdy coś nie działa', html: `<h4>Najczęstsze problemy</h4>
    <table class="ge-doc-table">
      <tr><th>Objaw</th><th>Co sprawdzić</th></tr>
      <tr><td>Po ▶ nie ma postaci</td><td><b>⚙ Ustawienia świata › Default Pawn</b> = BP_Gracz. Postać nie spadła od razu poniżej Kill Y?</td></tr>
      <tr><td>Postać przelatuje przez podłogę</td><td>Kolizja podłogi musi być <b>Blokuje</b> (Ustawienia klasy BP_Podloga). Po zmianie kliknij <b>Kompiluj</b>.</td></tr>
      <tr><td>Postać nie spada</td><td>W Ustawieniach klasy BP_Gracz zaznacz <b>Grawitacja</b>.</td></tr>
      <tr><td>Postać nie chodzi</td><td>Czy <b>Event Tick</b> jest połączony białym kablem z <b>Add Movement Input</b>? Czy <b>Get Input Axis Value</b> jest podłączony do <b>Scale Value</b>? Kliknij w okno gry, żeby klawisze do niej trafiały.</td></tr>
      <tr><td>Postać nie skacze</td><td>W zdarzeniu klawisza użyj pinu <b>Pressed</b>. Siła skoku nie jest 0? Postać stoi na czymś blokującym?</td></tr>
      <tr><td>Gwiazdka się nie zbiera</td><td>Kolizja gwiazdki: <b>Nakłada się</b>. <b>Other Actor</b> podłączony do <b>Object</b> w Cast To? W Cast To wybrana klasa <b>BP_Gracz</b>?</td></tr>
      <tr><td>Licznik stoi na 0</td><td>W BP_Gwiazdka <b>Set Punkty</b> musi być połączony białym kablem między Cast To a Destroy Actor. W widgecie Element = dokładnie <b>Tekst1</b> (nazwa z Projektanta).</td></tr>
      <tr><td>Nie widać licznika</td><td><b>⚙ Ustawienia świata › HUD</b> = WBP_Wynik.</td></tr>
      <tr><td>Meta od razu ogłasza wygraną</td><td>W Get All Actors Of Class wybierz klasę <b>BP_Gwiazdka</b> (nie BP_Meta).</td></tr>
      <tr><td>Czerwony napis przy Kompiluj</td><td>Przeczytaj <b>Wyniki kompilatora</b> pod grafem — węzeł, którego dotyczy błąd, jest oznaczony na grafie.</td></tr>
    </table>
    <h4>Jak szukać błędu</h4>
    <ul class="ge-doc-list">
      <li><b>Print String</b> to Twój najlepszy przyjaciel. Wstaw go w łańcuch z tekstem, np. <i>„dotknąłem gwiazdki”</i>. Jeśli napis się nie pojawia, ten kawałek grafu w ogóle się nie wykonuje.</li>
      <li>Komunikaty i błędy z gry trafiają do <b>Dziennika wyjścia</b>.</li>
      <li>Zaznacz węzeł i naciśnij <kbd>F9</kbd> — <b>breakpoint</b>. Gra zatrzyma się przed tym węzłem i pokaże wartości zmiennych. <kbd>F8</kbd> — gra dalej.</li>
      <li>Coś zepsułeś? <kbd>Ctrl+Z</kbd> cofa zmiany, krok po kroku.</li>
    </ul>` },

  { cat: 'Słowniczek', html: `<h4>Słowniczek</h4>
    <table class="ge-doc-table">
      <tr><th>Słowo</th><th>Co znaczy</th></tr>
      <tr><td><b>Aktor</b></td><td>Jedna rzecz na poziomie (gracz, gwiazdka, platforma).</td></tr>
      <tr><td><b>Klasa Blueprint</b></td><td>Przepis na aktora: wygląd, ustawienia i bloczki. Z jednej klasy robisz wielu aktorów.</td></tr>
      <tr><td><b>Komponent</b></td><td>Część aktora: kształt, obrazek, emoji, kolizja albo ruch (np. Obracanie).</td></tr>
      <tr><td><b>Węzeł (bloczek)</b></td><td>Jeden klocek w grafie. Czerwony — zdarzenie, niebieski — akcja, szary — sterowanie, zielony — obliczenie.</td></tr>
      <tr><td><b>Zdarzenie</b></td><td>Moment, w którym coś się zaczyna: start gry, każda klatka, naciśnięcie klawisza, dotknięcie.</td></tr>
      <tr><td><b>Pin, kabel</b></td><td>Kółka i trójkąty na węzłach. Białe kable — kolejność działania, kolorowe — dane (liczby, teksty, aktorzy).</td></tr>
      <tr><td><b>Zmienna</b></td><td>Nazwane pudełko na wartość, np. Punkty = 3.</td></tr>
      <tr><td><b>Kolizja</b></td><td>Co się dzieje, gdy aktorzy się stykają: <b>Blokuje</b> (ściana), <b>Nakłada się</b> (gwiazdka) albo <b>Brak</b>.</td></tr>
      <tr><td><b>Cast To</b></td><td>Sprawdzenie „czy ten aktor jest tej klasy?” — i dostęp do jego zmiennych.</td></tr>
      <tr><td><b>Default Pawn</b></td><td>Klasa postaci, którą steruje gracz.</td></tr>
      <tr><td><b>Widget, HUD</b></td><td>Napisy i przyciski na ekranie. HUD to widget widoczny przez całą grę.</td></tr>
      <tr><td><b>Kompilacja</b></td><td>Sprawdzenie bloczków i zamiana ich w kod (<kbd>F7</kbd>).</td></tr>
    </table>` },

  { cat: 'Co dalej', html: `<h4>Co dalej?</h4>
    <p>Pomysły na rozbudowę gry — od najłatwiejszych:</p>
    <ol class="ge-steps">
      <li><b>Drugi poziom.</b> Pasek <b>🗺️ Poziomy › ＋ Nowy poziom…</b>, a w mecie zamiast samego „WYGRANA!” dodaj <b>Delay</b> i <b>Open Level (by Name)</b> z nazwą nowego poziomu.</li>
      <li><b>Stoper.</b> Zmienna <i>Czas</i> w BP_Gracz, w Event Tick dodawaj do niej <i>Delta Seconds</i> i pokazuj ją w WBP_Wynik.</li>
      <li><b>Sprężyna.</b> Klasa BP_Sprezyna z kolizją Nakłada się, która węzłem <b>Launch Character</b> wyrzuca gracza wysoko w górę.</li>
      <li><b>Menu startowe.</b> Widget z przyciskiem <b>Graj</b> i zdarzeniem <i>On Clicked</i>, który otwiera poziom gry.</li>
      <li><b>Animacje postaci</b> — karta <b>🏃 Animacje postaci</b>.</li>
    </ol>
    <h4>Gdzie szukać odpowiedzi</h4>
    <ul class="ge-doc-list">
      <li>Karta <b>📘 Blueprinty</b> — opis każdego węzła: co robi, jakie ma piny i w jaki kod się zamienia. Użyj wyszukiwarki u góry, np. <i>skok</i>, <i>timer</i>, <i>spawn</i>.</li>
      <li>Karta <b>🔷 TypeScript</b> — dla chętnych: jak wygląda kod gry i jak pisać własne klasy.</li>
      <li><b>Plik › Nowy projekt</b> — gotowe przykłady (strzelanka, RPG, wyścigi, labirynt 3D). Otwórz ich Blueprinty i podglądaj, jak są zrobione.</li>
    </ul>` }
];

function geDocTutEntries() {
  return GE_DOC_TUT.map((sec) => ({ cat: sec.cat, search: (sec.cat + ' ' + sec.html.replace(/<[^>]+>/g, ' ')).toLowerCase(), html: `<section class="ge-doc-sec ge-doc-zd ge-doc-tut">${sec.html}</section>` }));
}
