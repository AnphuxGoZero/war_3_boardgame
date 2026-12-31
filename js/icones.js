/**
 * icones.js — Desenhos originais dos terrenos e operários, como símbolos SVG.
 * Ficam num <svg> oculto no documento, para o tabuleiro e a legenda usarem
 * com <use href="#ic-...">. A cidade usa "currentColor" na bandeira, que
 * recebe a cor da facção.
 */
window.TD = window.TD || {};

TD.brasao = function (faccao) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "brasao");
  const uso = document.createElementNS(svg.namespaceURI, "use");
  uso.setAttribute("href", "#brasao-" + faccao);
  svg.append(uso);
  return svg;
};

TD.ICONES_SVG = `
<symbol id="ic-edificio-operarios" viewBox="0 0 120 72">
  <ellipse cx="59" cy="62" rx="46" ry="6" fill="#18202b" opacity=".75"/>
  <path d="M29 34h62v28H29z" fill="#ae815e"/>
  <path d="M84 35h6v26h-6zM32 45h56v3H32zM32 54h56v3H32z" fill="#80573e"/>
  <path d="m21 37 18-16h41l19 16-7 4H28z" fill="currentColor"/>
  <path d="m23 37 17-14h39l16 14H25z" fill="#e9d5ac" opacity=".2"/>
  <path d="M49 62V47a9 9 0 0 1 18 0v15z" fill="#392b27"/>
  <rect x="74" y="44" width="8" height="8" rx="1" fill="#ffd27c"/>
  <path d="M17 57h20v5H17zM19 50h16v5H19z" fill="#936038" stroke="#5a3b2a" stroke-width="1.5"/>
</symbol>

<symbol id="ic-edificio-castelo" viewBox="0 0 120 72">
  <ellipse cx="60" cy="64" rx="53" ry="6" fill="#18202b" opacity=".7"/>
  <path d="M16 62h88l4 4H12z" fill="#625e59"/>
  <path d="M26 41h68v21H26z" fill="#ab9e89"/>
  <path d="M46 26h28v36H46z" fill="#e3d5b9"/>
  <path d="M65 27h9v35h-9zM28 46h19v4H28zm44 0h20v4H72z" fill="#978875"/>
  <path d="M19 34h16v29H19zm66 0h16v29H85z" fill="#c2b49d"/>
  <path d="M15 34 27 19l12 15zm66 0 12-15 12 15zM41 26 60 9l19 17z" fill="currentColor"/>
  <path d="m41 26 19-17-8 17zm-26 8 12-15-4 15zm66 0 12-15-4 15z" fill="#dcf3ff" opacity=".28"/>
  <path d="M24 45v-6a3 3 0 0 1 6 0v6zm66 0v-6a3 3 0 0 1 6 0v6zM57 40v-7a3 3 0 0 1 6 0v7z" fill="#394c59"/>
  <path d="M49 63V53a11 11 0 0 1 22 0v10z" fill="#4a3940" stroke="#f5e2bd" stroke-width="2"/>
  <path d="M60 10V2" stroke="#f5e2bd" stroke-width="2"/>
  <path d="M61 2h17l-5 4 5 4H61z" fill="currentColor"/>
</symbol>

<symbol id="ic-edificio-fortaleza" viewBox="0 0 120 72">
  <ellipse cx="60" cy="64" rx="54" ry="6" fill="#18202b" opacity=".7"/>
  <path d="m12 58 8-21 13-7 10 9h34l10-9 13 7 8 21-7 7H19z" fill="#70544b"/>
  <path d="m20 42 13-12 5 8-4 24H19zm62-4 5-8 13 12 1 20H86z" fill="#ab8266"/>
  <path d="M36 37h48v25H36z" fill="#60433b"/>
  <path d="m31 36 12-21 17-6 17 6 12 21-8 4H39z" fill="currentColor"/>
  <path d="m43 15 17-6-8 14-13 17-8-4z" fill="#f6b894" opacity=".42"/>
  <path d="m12 48 4-21 5 21v15h-9zm88 0 4-21 5 21v15h-9zM24 44l5-14 5 14v19H24zm62 0 5-14 5 14v19H86z" fill="#d3a773"/>
  <path d="m48 63 1-20 11-7 11 7 1 20z" fill="#392d2b" stroke="#bb906c" stroke-width="2"/>
  <path d="M56 26h8v8h-8z" fill="#ffe2a3"/>
  <path d="M13 54h22m51 0h23" stroke="#6b4c3c" stroke-width="2.5"/>
</symbol>

<symbol id="ic-edificio-arvore-da-vida" viewBox="0 0 120 72">
  <ellipse cx="60" cy="63" rx="50" ry="7" fill="#18202b" opacity=".7"/>
  <path d="M23 63c16-5 23-11 26-21l-8-16 11-2 8 15 16-19 9 5-16 19c-1 9 9 14 26 19-10 3-20 1-28-3l-7-4c-8 8-25 11-37 7z" fill="#986949"/>
  <path d="M37 62c14-6 21-14 23-23m13 8c2 7 9 12 16 14" fill="none" stroke="#d4a678" stroke-width="2" stroke-linecap="round"/>
  <path d="M12 34q4-12 16-12 3-17 23-16 11-10 24 1 17 0 22 14 15 1 14 12-8 13-25 10-11 9-24 1-15 6-24-1-15 4-26-9z" fill="#34714b"/>
  <path d="M19 29q6-7 14-5 4-15 21-12 10-8 20 1 14-1 20 13-11-5-21 3-14-5-26 4-13-5-28-4z" fill="#85b663"/>
  <path d="M45 33q7 4 16 3 9-1 14-5" fill="none" stroke="#d2df94" stroke-width="1.5"/>
  <path d="M31 38v5m56-3v6" stroke="#d8c285" stroke-width="1.5"/>
  <circle cx="31" cy="45" r="2.5" fill="#ffe098"/>
  <circle cx="87" cy="48" r="2.5" fill="#ffe098"/>
</symbol>

<symbol id="ic-edificio-necropolis" viewBox="0 0 120 72">
  <ellipse cx="60" cy="64" rx="51" ry="6" fill="#141a22" opacity=".8"/>
  <path d="m12 63 8-7h80l8 7-6 4H18z" fill="#494356"/>
  <path d="m30 62 8-33h44l8 33z" fill="#554d67"/>
  <path d="m39 34 10-16h22l10 16-8 5H47z" fill="#373445"/>
  <path d="M53 15 60 3l7 12v19H53z" fill="#77718c"/>
  <path d="m18 38 10-18 10 18v24H18zm64 0 10-18 10 18v24H82z" fill="#665d77"/>
  <path d="m18 38 10-18 1 19zm64 0 10-18 1 19zM53 15 60 3l1 13z" fill="#a09ab6"/>
  <path d="M47 64V50l13-13 13 13v14z" fill="#242736" stroke="#817991" stroke-width="2"/>
  <path d="M55 62V52l5-6 5 6v10zM26 47l2-4 2 4v6h-4zm64 0 2-4 2 4v6h-4zM58 20l2-4 2 4v6h-4z" fill="#94efd2"/>
  <path d="M44 64h32m-36 3h40" stroke="#8b829b" stroke-width="1.5"/>
</symbol>

<symbol id="ic-edificio-quartel" viewBox="0 0 120 72">
  <ellipse cx="60" cy="62" rx="49" ry="6" fill="#18202b" opacity=".75"/>
  <path d="M35 33h50v28H35z" fill="#8f929b"/>
  <path d="M23 28h18v34H23zM79 28h18v34H79z" fill="#a8a7a6"/>
  <path d="M20 22h6v-6h6v6h6v-6h6v12H20zM76 22h6v-6h6v6h6v-6h6v12H76z" fill="#bdbbb4"/>
  <path d="M41 35h38v7H41zM25 47h14v2H25zm56 0h14v2H81z" fill="#777b86"/>
  <path d="M51 62V50a9 9 0 0 1 18 0v12z" fill="#333c49"/>
  <path d="M48 23h25v11l-12 6-13-6z" fill="currentColor"/>
  <path d="M60 26v8m-4-4h8" stroke="#ece8d6" stroke-width="1.5" stroke-linecap="round"/>
</symbol>

<symbol id="ic-edificio-distancia" viewBox="0 0 120 72">
  <ellipse cx="60" cy="62" rx="49" ry="6" fill="#18202b" opacity=".75"/>
  <path d="M26 57h68v5H26zM34 29h52v28H34z" fill="#aaa08c"/>
  <path d="M25 32 45 13h28l23 19-8 4H33z" fill="currentColor"/>
  <path d="M34 41h52v3H34zm0 9h52v3H34z" fill="#7b6d57"/>
  <path d="M56 57V44h12v13z" fill="#332923"/>
  <circle cx="86" cy="47" r="11" fill="#4b352b" stroke="#f0d2a4" stroke-width="2"/>
  <circle cx="86" cy="47" r="6" fill="#e0c6a5"/>
  <circle cx="86" cy="47" r="2.8" fill="#715440"/>
</symbol>

<symbol id="ic-edificio-voadora" viewBox="0 0 120 72">
  <ellipse cx="61" cy="63" rx="47" ry="6" fill="#18202b" opacity=".75"/>
  <path d="M30 52h57v9H30zm7-13h7v13h-7zm36 0h7v13h-7z" fill="#8d6e55"/>
  <path d="M26 36h64v6H26zm5-3 26-19 28 19z" fill="currentColor"/>
  <path d="M31 40h54M33 54h51m-39 2h29" stroke="#dfc9a8" stroke-width="2"/>
  <path d="M55 43h10v9H55zm1-33h3v9h-3z" fill="#3d3028"/>
  <path d="M59 10 76 5l-3 7-14 2z" fill="#f0dbab"/>
  <path d="M14 24h13m-16 5h9m71-8h17m-12 5h9" stroke="#b9dad9" stroke-width="2" stroke-linecap="round"/>
</symbol>

<symbol id="ic-edificio-lote" viewBox="0 0 120 72">
  <path d="M13 55 36 30h51l20 25-18 9H31z" fill="#473e2e" stroke="#b8a77a" stroke-width="2" stroke-dasharray="5 4"/>
  <path d="m29 53 13-16h36l13 16z" fill="#685639" stroke="#97805a" stroke-width="1.5"/>
  <path d="M24 55V45m13-10V25m49 10V25m12 30V45" fill="none" stroke="#dec598" stroke-width="3" stroke-linecap="round"/>
</symbol>

<symbol id="ic-edificio-obra" viewBox="0 0 120 72">
  <path d="M13 60 25 51h69l13 9-10 6H24z" fill="#4b4034"/>
  <path d="M23 58V43h16v5h13v-6h18v8h15V38h13v20z" fill="#9f917b" stroke="#50463b" stroke-width="2"/>
  <path d="M25 51h24m8 0h14m13-5h12M33 45v6m31-7v7m27 0v6" fill="none" stroke="#d6c5a8" stroke-width="1.5"/>
  <path d="M35 54V21m41 33V21M34 50l41-27M31 31h50" fill="none" stroke="#634329" stroke-width="6" stroke-linecap="round"/>
  <path d="M35 54V21m41 33V21M34 50l41-27M31 31h50" fill="none" stroke="#d0a16b" stroke-width="3" stroke-linecap="round"/>
  <path d="M38 25V11l14 4-14 5" fill="currentColor" stroke="#ffe5ab" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M14 60h14v4H14zm4-6h14v4H18zm75 5h12v5H93z" fill="#c39a6c" stroke="#5f4834" stroke-width="1.5"/>
</symbol>

<symbol id="ic-edificio-andaime" viewBox="0 0 120 72">
  <path d="M19 63h82l-5 4H23z" fill="#42372a" opacity=".85"/>
  <path d="m29 60 24-28m-23 0 22 28m16 0 24-28m-23 0 22 28" fill="none" stroke="#6c492c" stroke-width="3.5"/>
  <path d="M29 62V23m24 39V23m15 39V23m24 39V23M25 30h71M24 45h73" fill="none"
    stroke="#d0a16b" stroke-width="4" stroke-linecap="round"/>
  <path d="M24 42h73v3H24zM25 27h71v3H25z" fill="#efd39a"/>
  <path d="M32 32h5m11 0h8m9 0h7m16 0h7M33 47h5m11 0h8m8 0h8m14 0h7"
    stroke="#504033" stroke-width="1.6"/>
  <path d="M40 28V11l16 3-16 6" fill="currentColor" stroke="#ffe5ab" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M13 57h13v6H13zm4-5h12v5H17zm77 6h13v5H94z" fill="#c39a6c" stroke="#5f4834" stroke-width="1.5"/>
</symbol>

<symbol id="ic-recurso-ouro" viewBox="0 0 40 40">
  <path d="M5 27l6-12h18l6 12-4 5H9z" fill="#e7a321" stroke="#694212" stroke-width="2"/>
  <path d="M5 27h30M11 15l3 12m15-12-3 12" fill="none" stroke="#ffdf77" stroke-width="2"/>
</symbol>

<symbol id="ic-recurso-madeira" viewBox="0 0 40 40">
  <path d="M10 23 24 8c5-4 14 2 11 8L21 32z" fill="#a86a3d" stroke="#5c3829" stroke-width="2"/>
  <path d="m17 19 10-10m-4 14 10-10" stroke="#d99c60" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="15" cy="27" rx="8" ry="6" transform="rotate(35 15 27)" fill="#f2c28c" stroke="#724626" stroke-width="2"/>
  <ellipse cx="15" cy="27" rx="4" ry="3" transform="rotate(35 15 27)" fill="none" stroke="#b57947" stroke-width="1.5"/>
</symbol>

<symbol id="ic-operario" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="19" fill="#161c24"/>
  <circle cx="20" cy="20" r="16.5" fill="#292f38" stroke="currentColor" stroke-width="3.5"/>
  <path d="M12 29l13-13m3 13L15 16" fill="none" stroke="#f7dfaa" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M9 16l7-7 5 5-7 7z" fill="#f7dfaa"/>
  <path d="M23 14l5-5 4 4-3 6-4 1-4-4z" fill="#f7dfaa"/>
</symbol>

<symbol id="ic-forte-em-obras" viewBox="0 0 40 40">
  <path d="M4 32V12h5v4h5v-4h5v9h6v5h6v3h5v3Z" fill="#26303b" stroke="#f1d5a6" stroke-width="2" stroke-linejoin="round"/>
  <path d="M8 30V20h6v10Z" fill="currentColor"/>
  <path d="M18 26h9m-6 0v6" stroke="#f1d5a6" stroke-width="1.3"/>
</symbol>
<symbol id="ic-forte" viewBox="0 0 40 40">
  <path d="M4 32V12h5v4h5v-4h5v8h3v-8h5v4h4v-4h5v20z" fill="#26303b" stroke="#f1d5a6" stroke-width="2" stroke-linejoin="round"/>
  <path d="M8 30V20h6v10zm18 0V20h6v10z" fill="currentColor"/>
  <path d="M17 32v-5a3 3 0 0 1 6 0v5z" fill="#f1d5a6"/>
</symbol>
<symbol id="ic-moldura-hexagonal" viewBox="0 0 40 40">
  <path d="M20 2 35 10v19L20 38 5 29V10z" fill="#1a2028" stroke="#141820" stroke-width="2"/>
  <path d="m20 5 12 7v15l-12 8-12-8V12z" fill="currentColor" stroke="#e8d5a7" stroke-width="1.5"/>
</symbol>

<symbol id="ic-inv-elemental" viewBox="0 0 40 40">
  <use href="#ic-moldura-hexagonal" width="40" height="40"/>
  <path d="M9 24Q14 24 16 17C19 9 29 10 30 18Q26 15 24 19C22 23 26 25 30 23Q27 29 20 25Q14 29 9 24Z"
    fill="#efffff" stroke="#123752" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M14 23Q18 21 19 17Q21 13 25 14Q20 16 20 22Z" fill="#32c5ed"/>
  <path d="M15 28Q18 28 20 27Q23 29 25 28" fill="none" stroke="#b3f5ff" stroke-width="1.6" stroke-linecap="round"/>
</symbol>
<symbol id="ic-inv-vinganca" viewBox="0 0 40 40">
  <path fill="#282039" stroke="#bcff8d" d="M3 37L8 15L14 5L20 2L26 5L32 15L37 37L25 32L20 38L14 31Z"/>
  <path fill="#100e20" d="M10 18L20 8L30 18L20 28Z"/>
  <path fill="#adff57" d="M12 16L19 18L18 21ZM28 16L21 18L22 21Z"/>
  <path stroke="#b697da" fill="none" stroke-width="2" d="M5 24L20 33L35 24"/>
</symbol>
<symbol id="ic-inv-ente" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="19" fill="#163525"/>
  <path fill="#74ad46" d="M3 19L8 8 15 9 20 2 27 8 34 7 38 19 30 24 9 23Z"/>
  <path fill="#956039" stroke="#482e1c" stroke-width="2" d="M13 12L20 16 27 11 25 23 35 16 30 27 25 28 30 36 20 32 10 36 15 27 8 26 4 16 15 23Z"/>
  <path stroke="#edff76" stroke-width="3" d="M15 19L19 21 M25 19L21 21"/>
</symbol>
<symbol id="ic-inv-infernal" viewBox="0 0 40 40">
 <path fill="#64209a" stroke="#e2acff" stroke-width="2" d="M16 11L12 3L20 7L28 3L24 11L35 9L39 24L32 28L27 19L26 26L33 36H23L20 29L17 36H7L14 26L13 19L8 28L1 24L5 9Z"/>
 <path fill="#edcdff" d="M12 14L20 18L28 14L20 26Z M16 10H24L20 14Z M3 18L11 13L9 19Z M37 18L29 13L31 19Z"/>
</symbol>
<symbol id="ic-inv-zumbi" viewBox="0 0 40 40">
 <path stroke="#241629" stroke-width="3" fill="#a1bf74" d="M13 5L23 3L27 9L24 16L33 19L37 12L39 21L31 26L25 23L26 30L31 37H22L18 29L13 37H6L12 25L6 23L2 13L9 17L15 15Z"/>
 <path fill="#563c57" d="M12 16L22 19L26 16L27 30L19 27L13 31Z"/>
 <path stroke="#211225" stroke-width="3" d="M15 9H18M21 8H24M17 14L23 13"/>
</symbol>
<symbol id="ic-inv-feral" viewBox="0 0 40 40">
  <path fill="#6d201a" stroke="#ffc174" stroke-width="2" d="M20 2L36 11V29L20 38L4 29V11Z"/>
  <path fill="#ffb46a" d="M8 7L16 13H24L32 7 30 22 24 32H16L10 22Z"/>
  <path fill="#371010" d="M11 16L18 19 16 22 12 20ZM29 16L22 19 24 22 28 20ZM16 25H24L20 30Z"/>
</symbol>
<symbol id="ic-inv-espelho" viewBox="0 0 40 40">
  <path fill="#89151d" stroke="#ff7666" stroke-width="2" d="M20 2L36 11V29L20 38L4 29V11Z"/>
  <path fill="#ffcfab" d="M18 8L9 14 11 25 18 31Z M22 8L31 14 29 25 22 31Z"/>
  <path fill="#a02022" d="M10 16L17 19V22L11 20ZM30 16L23 19V22L29 20Z"/>
</symbol>
<symbol id="ic-metamorfose" viewBox="0 0 40 40">
 <path fill="#17442c" stroke="#ceff98" stroke-width="1.6" d="M16 12L10 2L9 13L2 10L8 25L12 23L15 34L20 38L25 34L28 23L32 25L38 10L31 13L30 2L24 12Z"/>
 <path fill="#78ce39" d="M18 24L10 19L5 5L15 16L13 8L19 18Z M22 24L30 19L35 5L25 16L27 8L21 18Z"/>
 <path fill="#fff785" d="M11 17L19 20L18 23L14 22Z M29 17L21 20L22 23L26 22Z"/>
 <path fill="#bcfc7d" d="M15 29L20 26L25 29L20 28Z M17 31H23L20 35Z"/>
</symbol>
<symbol id="ic-avatar" viewBox="0 0 40 40">
  <path d="M20 1L38 7V21Q35 33 20 39Q5 33 2 21V7Z" fill="#103049" stroke="#99fcff" stroke-width="2"/>
  <path fill="#86eaff" d="M8 16Q8 6 20 6T32 16L23 19V27L20 31L17 27V19Z"/>
  <path fill="#f4ffff" d="M3 5L12 12L11 18L5 14ZM37 5L28 12L29 18L35 14ZM8 20L14 22V29L8 25ZM32 20L26 22V29L32 25Z"/>
  <path fill="#ffca54" stroke="#103049" stroke-width="1.5" d="M20 3L25 10L20 18L15 10Z"/>
</symbol>
<symbol id="ic-inv-fenix" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="19" fill="#202e61" stroke="#ffb240"/>
  <path fill="#ff551e" d="M20 37Q9 31 10 23L4 17L9 18L4 8L17 15L21 8L27 12L23 14L23 18L36 7L33 18L37 16L28 26L23 27Z"/>
  <path fill="#ffe26a" d="M19 33L14 23L8 16L19 22L21 12L24 13L22 23L32 16L25 25L21 26Z"/>
</symbol>
<symbol id="ic-inv-besouro" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="19" fill="#30203e" stroke="#c799ed" stroke-width="2"/>
  <path fill="none" stroke="#ffd384" stroke-width="2" d="M17 12L13 5M23 12L27 5M12 18L6 12M28 18L34 12M12 21H4M28 21H36M12 25L7 31M28 25L33 31"/>
  <ellipse cx="20" cy="15" rx="7" ry="6" fill="#ec9453"/>
  <ellipse cx="20" cy="24" rx="10" ry="11" fill="#bf344d" stroke="#240e30" stroke-width="2"/>
  <path stroke="#361230" stroke-width="2" d="M20 14V35"/>
  <path fill="#ff9659" d="M12 22Q14 16 18 16L16 25ZM28 22Q26 16 22 16L24 25Z"/>
</symbol>
<symbol id="ic-inv-totem" viewBox="0 0 40 40">
  <use href="#ic-moldura-hexagonal" width="40" height="40"/>
  <path d="M20 10Q31 11 29 18L24 24 25 28 20 31 15 28 16 24 11 18Q9 11 20 10Z"
    fill="#ffe2a1" stroke="#351c13" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M13 15L19 17 18 20 15 19ZM27 15L21 17 22 20 25 19ZM16 22H24L22 27 20 25 18 27Z" fill="#401b16"/>
  <path d="M20 12L22 14 20 16 18 14Z" fill="#d44a22"/>
</symbol>

<symbol id="ic-infantaria" viewBox="0 0 40 40">
  <use href="#ic-moldura-hexagonal" width="40" height="40"/>
  <path d="m14 26 12-12 2-1-1 4-11 11m-3-7 8 8" fill="none" stroke="#fff1cd" stroke-width="2.6" stroke-linecap="round"/>
</symbol>

<symbol id="ic-distancia" viewBox="0 0 40 40">
  <use href="#ic-moldura-hexagonal" width="40" height="40"/>
  <path d="M13 11q14 1 15 15M13 11l-2 13 17 2M12 27 27 12m-6 0h6v6"
    fill="none" stroke="#fff1ce" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
</symbol>

<symbol id="ic-voadora" viewBox="0 0 40 40">
  <path d="M20 2 36 12v16L20 38 4 28V12z" fill="#161e28"/>
  <path d="m20 5 13 8v14l-13 8-13-8V13z" fill="currentColor" stroke="#e5d8b8" stroke-width="1.5"/>
  <path d="m11 14 9 4 9-4-3 9-6 5-6-5zm9 4v10m-6-8 6 4 6-4" fill="none" stroke="#fff2d0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</symbol>

<symbol id="ic-heroi" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="18" fill="currentColor" stroke="#27190c" stroke-width="2"/>
  <path d="M20 3 25 14 37 15 28 23 31 35 20 29 9 35 12 23 3 15 15 14Z" fill="#ffe086" stroke="#422704" stroke-width="2"/>
</symbol>
<symbol id="ic-sapo" viewBox="0 0 40 40">
  <g stroke="#102f22" stroke-width="2" fill="#7ecc48">
    <path d="M14 24Q0 16 3 33L12 35H28L37 33Q40 16 26 24"/>
    <ellipse cx="20" cy="25" rx="12" ry="12" fill="#d9ef88"/>
    <path d="M5 14C2 0 17 0 18 9H22C23 0 38 0 35 14Q44 29 20 29T5 14Z"/>
    <circle cx="11" cy="11" r="6" fill="#ffe575"/><circle cx="29" cy="11" r="6" fill="#ffe575"/>
    <path d="M8 21Q20 28 32 21" fill="none"/>
  </g>
  <path stroke="#15271e" stroke-width="5" stroke-linecap="round" d="M11 10v2M29 10v2"/>
</symbol>
<symbol id="ic-ovelha" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="18" fill="#1b1b29" stroke="currentColor" stroke-width="3"/>
  <path d="M10 17a5 5 0 0 1 5-6 5 5 0 0 1 8 0 5 5 0 0 1 6 6 5 5 0 0 1 1 7c-2 4-6 6-10 6s-8-2-10-6a5 5 0 0 1 0-7z" fill="#fff6e3"/>
  <path d="m15 20-5-2c-2-1-2 3 0 5l5 1m10-4 5-2c2-1 2 3 0 5l-5 1" fill="#777084"/>
  <path d="M13 20c0-5 14-5 14 0v4c0 4-3 7-7 7s-7-3-7-7z" fill="#564f65"/>
  <path d="M17 22h.1m5.9 0h.1" stroke="#fff6e3" stroke-width="2.5" stroke-linecap="round"/>
</symbol>

<symbol id="ic-dado-acerto" viewBox="0 0 36 36">
  <path d="m9 23 4 4 13-13 2-6-6 2Zm0 0 4 4-5 5-4-4z" fill="currentColor"/>
  <path d="m7 21 8 8M28 3v2m4 2 2-2m-2 6h3m-5 3 2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</symbol>

<symbol id="ic-habilidade-cura" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2"/>
  <path d="M17 11h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="currentColor"/>
</symbol>

<symbol id="ic-habilidade-sede" viewBox="0 0 40 40">
  <rect x="5" y="7" width="23" height="23" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
  <path d="M11 13h1m9 10h1m-6-5h1m15 4v12m-6-6h12"
    fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
</symbol>

<symbol id="ic-habilidade-area" viewBox="0 0 40 40">
  <path d="m20 2 4 12 11-7-6 12 9 4-12 3-1 12-7-10-11 5 4-11-9-7 13 1z"
    fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="20" cy="21" r="3.5" fill="currentColor"/>
</symbol>

<symbol id="ic-pontos-vitoria" viewBox="0 0 40 40">
  <path d="m20 3 5.2 10.6L37 15.3l-8.5 8.3 2 11.8L20 29.8 9.5 35.4l2-11.8L3 15.3l11.8-1.7Z" fill="currentColor"/>
</symbol>

<symbol id="ic-habilidade-erguer" viewBox="0 0 40 40">
  <path d="M9 33h22M20 28V7m-7 8 7-8 7 8M11 27l4-3m14 3-4-3" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
</symbol>
<symbol id="ic-habilidade-peconha" viewBox="0 0 40 40">
  <path d="M20 5c4 9 10 14 10 20a10 10 0 0 1-20 0c0-6 6-11 10-20zM17 29c-2-2-2-4-1-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
</symbol>
<symbol id="ic-carta-brasa" viewBox="0 0 40 40">
  <path d="M22 5c1 7-5 9-4 14 4-2 5-5 7-7 2 7 7 9 7 14a12 12 0 1 1-24 0c0-5 3-8 5-10 0 4 2 5 3 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
</symbol>
<symbol id="ic-carta-mira" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="2.5"/>
  <path d="M20 4v11m0 10v11M4 20h11m10 0h11" fill="none" stroke="currentColor" stroke-width="2.5"/>
</symbol>
<symbol id="ic-carta-lunar" viewBox="0 0 40 40">
  <path d="M30 8A14 14 0 1 0 32 29 13 13 0 0 1 30 8Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
</symbol>
<symbol id="ic-carta-revigorar" viewBox="0 0 40 40">
  <path d="M20 35V19M20 25C9 24 7 17 7 10c9 0 13 4 13 11m0 5c1-11 5-16 13-17 0 11-6 16-13 17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
</symbol>
<symbol id="ic-carta-raiz" viewBox="0 0 40 40">
  <path d="M20 6v15L9 32m11-11 11 11m-11-7v11m-8-7-6-2m22 2 6-2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
</symbol>
<symbol id="ic-carta-funesto" viewBox="0 0 40 40">
  <path d="m20 6 12 7v9c0 6-6 10-12 13-6-3-12-7-12-13v-9Z M15 15l10 10m0-10L15 25" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
</symbol>
<symbol id="ic-carta-espectral" viewBox="0 0 40 40">
  <path d="M8 34V15l12-9 12 9v19m-27 0h30M16 34V22h8v12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-dasharray="4 2"/>
</symbol>
<symbol id="ic-carta-teia" viewBox="0 0 40 40">
  <path d="M20 5v30M5 20h30M9 9l22 22m0-22L9 31m11-25 10 4 4 10-4 10-10 4-10-4-4-10 4-10Zm0 7 5 2 2 5-2 5-5 2-5-2-2-5 2-5Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
</symbol>
<symbol id="ic-carta-vitoria" viewBox="0 0 40 40">
  <path d="M13 8H6v5a8 8 0 0 0 8 8m13-13h7v5a8 8 0 0 1-8 8" fill="none" stroke="#edb64d" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M11 5h18v11a9 9 0 0 1-9 9 9 9 0 0 1-9-9z" fill="#f4c66a" stroke="#fff0b3" stroke-width="1.6"/>
  <path d="M19 25h2v6h-2zm-6 6h14l3 4H10z" fill="#c7863c" stroke="#ffe5a2" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="m20 9 1.2 3.2 3.5.1-2.8 2.2 1 3.3-2.9-2-2.9 2 1-3.3-2.8-2.2 3.5-.1z" fill="#855124"/>
</symbol>

<symbol id="ic-carta-recursos" viewBox="0 0 40 40">
  <path d="m6 23 16-12c4-3 10 0 9 5L15 29z" fill="#a96b42" stroke="#f1c490" stroke-width="1.9"/>
  <path d="m13 22 11-9m-8 12 11-9" stroke="#eab586" stroke-width="1.6" stroke-linecap="round"/>
  <ellipse cx="11" cy="26" rx="5.7" ry="4.2" transform="rotate(34 11 26)" fill="#f3ce98" stroke="#7c4b35" stroke-width="1.6"/>
  <path d="m19 30 4-8h10l4 8-3 4H21z" fill="#e8ab3d" stroke="#ffdd88" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M19 30h18m-14-8 3 8" fill="none" stroke="#fff1b5" stroke-width="1.6"/>
</symbol>

<symbol id="ic-carta-rapidez" viewBox="0 0 40 40">
  <path d="M8 13h10M4 20h10M8 27h7" fill="none" stroke="#8ddcf0" stroke-width="2.4" stroke-linecap="round"/>
  <path d="m25 4-9 19h8l-3 13 14-21h-9l3-11z" fill="#fff1a2" stroke="#f7bd54" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="m24 8-5 12h8" fill="none" stroke="#fffbe2" stroke-width="1.5" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-portal" viewBox="0 0 40 40">
  <path d="M8 34V19a12 12 0 0 1 24 0v15" fill="#203c59" stroke="#a7e9ec" stroke-width="2.3" stroke-linecap="round"/>
  <path d="M12 33V19a8 8 0 0 1 16 0v14" fill="#3e8c9d" stroke="#72c9dc" stroke-width="1.6"/>
  <path d="m15 24 5-5 5 5v10H15z" fill="#e3f6d9"/>
  <path d="M19 34v-6h2v6M5 34h30" stroke="#b9f0d7" stroke-width="2" stroke-linecap="round"/>
  <path d="m29 7 3-3m3 7 2-1" stroke="#f6da86" stroke-width="2" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-apelo" viewBox="0 0 40 40">
  <path d="M12 24q2 8 10 4" fill="none" stroke="#fbc377" stroke-width="3" stroke-linecap="round"/>
  <path d="m6 21 17-7 5-7 6 17-8-2-16 4z" fill="#d98752" stroke="#ffdfa2" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="m8 23 16-6m5-8 5 14" stroke="#fff0c4" stroke-width="1.8" stroke-linecap="round"/>
  <path d="m24 4-1 5m11-7-1 5m3 3 3-2" fill="none" stroke="#ffe39e" stroke-width="2" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-dispersar" viewBox="0 0 40 40">
  <path d="m20 6 3 10 10 3-10 3-3 10-3-10-10-3 10-3z" fill="#88cbe9" stroke="#d3f2fd" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="m30 7 4 1m-3 23 4 3M5 10l4 3m-5 15 4-1" stroke="#72a4d7" stroke-width="2" stroke-linecap="round"/>
  <path d="M9 32 32 8" stroke="#263854" stroke-width="5.1" stroke-linecap="round"/>
  <path d="M9 32 32 8" stroke="#ffe59a" stroke-width="2.4" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-invisibilidade" viewBox="0 0 40 40">
  <path d="M4 20s6-8 16-8 16 8 16 8-6 8-16 8S4 20 4 20Z" fill="#42335f" stroke="#d8b8fd" stroke-width="2.3" stroke-linejoin="round"/>
  <circle cx="20" cy="20" r="5.3" fill="#b296e0"/>
  <circle cx="20" cy="20" r="2.1" fill="#302547"/>
  <path d="M9 31 32 9" stroke="#29213e" stroke-width="5" stroke-linecap="round"/>
  <path d="M9 31 32 9" stroke="#f3dbff" stroke-width="2.3" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-fogo-interior" viewBox="0 0 40 40">
  <ellipse cx="20" cy="32" rx="16" ry="5" fill="#aa3922" stroke="#ffd87e" stroke-width="2"/>
  <path d="M9 31Q3 24 11 11L14 19Q20 12 19 2Q29 10 27 21L32 14Q38 24 31 31Z" fill="#ff842a" stroke="#ffe384" stroke-width="1.6"/>
  <path d="M15 31Q12 26 21 16Q21 22 26 26L25 31Z" fill="#fff3aa"/>
</symbol>
<symbol id="ic-carta-martelos-tempestade" viewBox="0 0 40 40">
  <path d="M4 2L12 14H5L12 25M37 14L30 26H37L30 37" fill="none" stroke="#84ddff" stroke-width="3"/>
  <g transform="rotate(38 20 20)" stroke="#282039" stroke-width="1.5">
    <rect x="17" y="12" width="6" height="26" rx="2" fill="#dd9854"/>
    <path d="M6 5H34V17H6Z" fill="#babce9"/><path d="M6 5H34V9H6Z" fill="#f4f4ff"/>
    <path d="M20 5L26 11L20 17L14 11Z" fill="#649fff"/>
  </g>
</symbol>
<symbol id="ic-carta-defender" viewBox="0 0 40 40">
  <path d="M5 8L20 3L35 8Q35 30 20 37Q5 30 5 8Z" fill="#244e9b" stroke="#f6d37c" stroke-width="3"/>
  <path d="M20 7L31 11Q31 24 20 32Z" fill="#5086d5"/>
  <path d="M20 10V28M12 18H28" stroke="#fff0bf" stroke-width="4"/>
</symbol>
<symbol id="ic-carta-frenesi" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="17" fill="#68203b" stroke="#c282fb" stroke-width="2"/>
  <path d="M32 29C13 47 -5 13 15 7S42 29 22 30S10 12 21 14S24 25 19 21" stroke="#ffca64" stroke-width="4" fill="none"/>
</symbol>
<symbol id="ic-carta-possessao" viewBox="0 0 40 40">
  <path d="M4 14L12 4H28L36 14L30 32L20 38L10 32Z" fill="#4a295f" stroke="#baa0fa" stroke-width="2"/>
  <path d="M6 13L18 18L16 22L10 20ZM34 13L22 18L24 22L30 20ZM13 30L20 26L27 30Z" fill="#f7ebff"/>
</symbol>
<symbol id="ic-carta-doenca" viewBox="0 0 40 40">
  <path d="M10 32C-1 30 1 18 8 16C7 5 22 2 27 11C39 8 41 27 32 30Z" fill="#57732b" stroke="#bdee72" stroke-width="2"/>
  <path d="M10 19L18 21L16 26L11 24ZM31 18L22 21L24 26L29 24ZM18 28H22L24 31H16Z" fill="#161e10"/>
</symbol>
<symbol id="ic-carta-antimagia" viewBox="0 0 40 40">
  <path d="M3 9L20 3L37 9Q34 30 20 37Q6 30 3 9Z" fill="#434f21" stroke="#dcf175" stroke-width="2"/>
  <path d="M20 7L23 16L32 19L23 22L20 31L17 22L8 19L17 16Z" fill="#e7ff86"/>
</symbol>
<symbol id="ic-carta-maldicao" viewBox="0 0 40 40">
  <path d="M6 33L31 4L36 4L35 10L9 36ZM5 19L21 35" stroke="#f2cf89" fill="#c5cee4" stroke-width="3"/>
  <path d="M5 9Q31 2 32 35L26 29Q23 12 5 9Z" fill="#eaa1ff" stroke="#9946d1" stroke-width="2"/>
</symbol>
<symbol id="ic-carta-sopro" viewBox="0 0 40 40">
  <path d="M20 2V38M4 11L36 29M4 29L36 11M14 6L20 12L26 6M14 34L20 28L26 34M5 17L12 16L10 8M30 32L28 24L35 23M5 23L12 24L10 32M30 8L28 16L35 17" stroke="#9ae5ff" stroke-width="3" fill="none"/>
</symbol>
<symbol id="ic-carta-sentinela" viewBox="0 0 40 40">
  <path fill="#443567" stroke="#c2e5fa" stroke-width="2" d="M5 4L20 10L35 4L32 27L20 37L8 27Z"/>
  <path fill="#ffe090" d="M15 21H25L20 29Z"/>
  <g fill="#ffe27b" stroke="#131531" stroke-width="2"><circle cx="13" cy="17" r="5"/><circle cx="27" cy="17" r="5"/></g>
  <path stroke="#352345" stroke-width="3" d="M14 15V19M26 15V19"/>
</symbol>
<symbol id="ic-carta-rugido" viewBox="0 0 40 40">
  <path fill="#502033" stroke="#da9a47" stroke-width="3" d="M3 8Q20 1 37 8L31 30L20 37L9 30Z"/>
  <path fill="#ffeec2" d="M5 9H15L12 25ZM25 9H35L28 25ZM13 29L17 21L19 32ZM21 32L23 21L27 29Z"/>
</symbol>
<symbol id="ic-carta-ciclone" viewBox="0 0 40 40">
  <path d="M6 13C-5 4 38 1 37 9S10 19 9 13Q8 9 26 9M6 21Q23 22 33 16M11 28Q22 28 29 23M15 35L24 31" fill="none" stroke="#a7fbe6" stroke-linecap="round" stroke-width="3.5"/>
</symbol>
<symbol id="ic-carta-abolir" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="15" fill="#33405d" stroke="#abffbe" stroke-width="3"/>
  <path fill="#e7c5ff" d="M20 6L24 16L33 20L24 24L20 34L16 24L7 20L16 16Z"/>
  <path stroke="#274937" stroke-width="7" d="M7 33L33 7"/><path stroke="#abffbe" stroke-width="4" d="M7 33L33 7"/>
</symbol>
<symbol id="ic-carta-eletrico" viewBox="0 0 40 40">
  <path fill="#53378b" stroke="#dbcdff" stroke-width="2" d="M5 8L20 3L35 8Q35 30 20 37Q5 30 5 8Z"/>
  <path fill="#eefaff" d="M22 6L11 22H19L16 34L29 17H21L26 6Z"/>
</symbol>
<symbol id="ic-carta-tambores" viewBox="0 0 40 40">
  <path fill="#9e321e" stroke="#ffda87" stroke-width="2" d="M5 12V29Q20 40 35 29V12M6 15L13 32L20 18L27 32L34 15"/>
  <ellipse cx="20" cy="12" rx="16" ry="7" fill="#ffc777" stroke="#793714" stroke-width="2"/>
</symbol>
<symbol id="ic-carta-berserker" viewBox="0 0 40 40">
  <path fill="#c53513" stroke="#ffcb71" stroke-width="2" d="M20 37Q1 36 5 12L13 18L19 3L26 18L35 10Q40 34 20 37Z"/>
  <path fill="#fff2b0" d="M10 22L18 25V29L13 28ZM30 22L22 25V29L27 28Z"/>
</symbol>
<symbol id="ic-carta-expurgar" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="14" fill="#383385" stroke="#bbdcff" stroke-width="2"/>
  <path fill="#ecffff" d="M20 0L24 15L38 7L27 20L40 25L24 24L20 40L16 25L0 31L13 20L2 8L16 15Z"/>
</symbol>
<symbol id="ic-carta-nuvem" viewBox="0 0 40 40">
  <path d="M9 29A7 7 0 0 1 9 15A11 11 0 0 1 30 15A7 7 0 0 1 31 29Z" fill="#8698d9" stroke="#d6edff" stroke-width="2"/>
  <path d="M4 23H25Q32 23 28 18M10 33H30Q36 33 35 28" fill="none" stroke="#e7faff" stroke-width="2.5" stroke-linecap="round"/>
</symbol>
<symbol id="ic-carta-polimorfo" viewBox="0 0 40 40">
  <path d="M7 18a13 13 0 0 1 20-9l3 3m-2-6 3 7-7 1" fill="none" stroke="#a6e6db" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M33 22a13 13 0 0 1-20 9l-3-3m2 6-3-7 7-1" fill="none" stroke="#dfb8ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m20 12 7 8-7 8-7-8z" fill="#9d80ce" stroke="#f2ddff" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="m20 14 2 6-2 6-2-6z" fill="#cef1e6"/>
</symbol>

<symbol id="ic-carta-devorar" viewBox="0 0 40 40">
  <path d="M5 12q15-9 30 0l-3 17q-12 8-24 0z" fill="#662e42" stroke="#f4b88b" stroke-width="2.1" stroke-linejoin="round"/>
  <path d="M8 14h24l-4 11H12z" fill="#2a2232"/>
  <path d="m10 13 4 10 3-7 3 4 3-4 3 7 4-10z" fill="#ffe2ac"/>
  <path d="m11 29 5-6 4 5 4-5 5 6q-9 5-18 0z" fill="#f5cb95"/>
</symbol>

<symbol id="ic-carta-prender" viewBox="0 0 40 40">
  <path d="M17 5C10 5 5 11 5 17v3h7v-3a5 5 0 0 1 10 0v3h7v-3C29 11 24 5 17 5Z" fill="#7197a7" stroke="#d0e6ea" stroke-width="1.9" stroke-linejoin="round"/>
  <path d="M5 20h24v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#a9c0c5" stroke="#d0e6ea" stroke-width="1.9"/>
  <path d="M17 23a2.2 2.2 0 0 0-1 4v2h2v-2a2.2 2.2 0 0 0-1-4Z" fill="#2d4556"/>
  <path d="m29 26 5 1a3.3 3.3 0 0 1 0 6l-4 1" fill="none" stroke="#f5c779" stroke-width="2.8" stroke-linecap="round"/>
</symbol>

<symbol id="ic-carta-lancas" viewBox="0 0 40 40">
  <path d="m7 34 18-19m-8 20 14-15" stroke="#dbad72" stroke-width="2.4" stroke-linecap="round"/>
  <path d="m21 16 5-9 9-2-2 9-9 5zm7 5 4-6 6-2-2 6-6 4z" fill="#a6d75c" stroke="#e5f6aa" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M10 13c2 3 4 5 4 7a4 4 0 0 1-8 0c0-2 2-4 4-7Z" fill="#6fc88d" stroke="#dcf5a3" stroke-width="1.4"/>
</symbol>

<symbol id="ic-carta-pilhagem" viewBox="0 0 40 40">
  <path d="m14 12-3-7 7 2 6-2-3 7c5 3 10 10 10 15 0 6-6 8-13 8S5 33 5 27c0-5 5-12 9-15Z" fill="#ae764f" stroke="#f3c98f" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M13 12h9m-3 1 3 5m-4-4-3 4" fill="none" stroke="#ffdda1" stroke-width="2" stroke-linecap="round"/>
  <circle cx="31" cy="28" r="6.2" fill="#e9ad42" stroke="#ffe69b" stroke-width="1.7"/>
  <path d="M31 25v6m-2-3h4" stroke="#805421" stroke-width="1.5" stroke-linecap="round"/>
</symbol>

<symbol id="ic-floresta" viewBox="0 0 40 40">
  <rect x="9" y="25" width="3" height="7" fill="#5d4037"/>
  <rect x="27.5" y="25" width="3" height="7" fill="#5d4037"/>
  <rect x="18.5" y="27" width="3" height="7" fill="#5d4037"/>
  <polygon points="10.5,6 3,26 18,26" fill="#1f5f2a"/>
  <polygon points="29,6 21.5,26 36.5,26" fill="#1f5f2a"/>
  <polygon points="20,10 11.5,29 28.5,29" fill="#2e7d32"/>
  <polygon points="20,10 16,19 24,19" fill="#43a047"/>
</symbol>

<symbol id="ic-floresta-parcial" viewBox="0 0 40 40">
  <path d="M5 26h8v6H5zm22 0h8v6h-8z" fill="#704735"/>
  <ellipse cx="9" cy="26" rx="4" ry="2.3" fill="#deb77a"/>
  <ellipse cx="31" cy="26" rx="4" ry="2.3" fill="#deb77a"/>
  <rect x="18.5" y="27" width="3" height="7" fill="#5d4037"/>
  <polygon points="20,8 11,29 29,29" fill="#2e7d32"/>
  <polygon points="20,8 15.5,19 24.5,19" fill="#43a047"/>
</symbol>

<symbol id="ic-montanha" viewBox="0 0 40 40">
  <polygon points="2,33 15,9 28,33" fill="#5f6770"/>
  <polygon points="15,33 26,13 38,33" fill="#7d8791"/>
  <polygon points="15,9 11,16.5 14,15 16,17.5 19,16" fill="#f5f5f5"/>
  <polygon points="26,13 22.5,19.5 25.5,18 27.5,20 29.5,18.5" fill="#f5f5f5"/>
</symbol>

<symbol id="ic-mina" viewBox="0 0 40 40">
  <path d="M6 33 V21 a14 13 0 0 1 28 0 V33 Z" fill="#6d4c41"/>
  <path d="M12 33 V22 a8 8 0 0 1 16 0 V33 Z" fill="#241a16"/>
  <rect x="10" y="14" width="20" height="3" rx="1" fill="#8d6e63"/>
  <circle cx="15" cy="30" r="3.2" fill="#ffd54f" stroke="#8a6d00" stroke-width="1"/>
  <circle cx="21" cy="31" r="2.6" fill="#ffca28" stroke="#8a6d00" stroke-width="1"/>
  <circle cx="18.5" cy="26.5" r="2.4" fill="#ffe082" stroke="#8a6d00" stroke-width="1"/>
  <circle cx="25" cy="29.5" r="2" fill="#ffd54f" stroke="#8a6d00" stroke-width="1"/>
</symbol>

<symbol id="ic-mina-parcial" viewBox="0 0 40 40">
  <path d="M6 33 V21 a14 13 0 0 1 28 0 V33 Z" fill="#6d4c41"/>
  <path d="M12 33 V22 a8 8 0 0 1 16 0 V33 Z" fill="#241a16"/>
  <rect x="10" y="14" width="20" height="3" rx="1" fill="#8d6e63"/>
  <circle cx="16" cy="30" r="3.2" fill="#ffd54f" stroke="#8a6d00" stroke-width="1"/>
  <circle cx="22" cy="31" r="2.6" fill="#ffca28" stroke="#8a6d00" stroke-width="1"/>
</symbol>

<symbol id="ic-objetivo" viewBox="0 0 40 40">
  <ellipse cx="14" cy="34" rx="8" ry="2.5" fill="rgba(0,0,0,.25)"/>
  <rect x="12.5" y="5" width="3" height="30" rx="1" fill="#4e342e"/>
  <path d="M15.5 6 H35 L29.5 13 L35 20 H15.5 Z" fill="#fdd835" stroke="#8a6d00" stroke-width="1.2"/>
  <polygon points="23,9 24.3,12 27.5,12.2 25,14.2 25.8,17.3 23,15.6 20.2,17.3 21,14.2 18.5,12.2 21.7,12" fill="#b71c1c"/>
</symbol>

<symbol id="ic-cidade" viewBox="0 0 40 40">
  <rect x="5" y="17" width="30" height="17" fill="#8d8173"/>
  <rect x="3" y="12" width="9" height="22" fill="#a39686"/>
  <rect x="28" y="12" width="9" height="22" fill="#a39686"/>
  <rect x="3" y="9" width="2" height="3" fill="#a39686"/><rect x="6.5" y="9" width="2" height="3" fill="#a39686"/><rect x="10" y="9" width="2" height="3" fill="#a39686"/>
  <rect x="28" y="9" width="2" height="3" fill="#a39686"/><rect x="31.5" y="9" width="2" height="3" fill="#a39686"/><rect x="35" y="9" width="2" height="3" fill="#a39686"/>
  <path d="M16 34 V26 a4 4 0 0 1 8 0 V34 Z" fill="#3e2c22"/>
  <rect x="19" y="3" width="1.6" height="15" fill="#4e342e"/>
  <path d="M20.6 3.5 H31 L28 7 L31 10.5 H20.6 Z" fill="currentColor" stroke="rgba(0,0,0,.45)" stroke-width="0.8"/>
  <rect x="6" y="20" width="3" height="4" fill="#3e2c22"/>
  <rect x="31" y="20" width="3" height="4" fill="#3e2c22"/>
</symbol>
`;

const tiposDeMiniatura = ["infantaria", "distancia", "voadora"];
const divisasPorNivel = {
  2: [],
  3: [20],
  4: [12.5, 27.5]
};

// Ordem da folha enviada, da esquerda para a direita em cada faixa.
const faixasDeRetratos = [
  "kodo estatua feiticeira",
  "berserker saqueador fuzileiro espirito hipogrifo",
  "headhunter grunhidor quebra-feiticos destruidor cripta garra sacerdote driade",
  "cavaleiro arqueira banshee cacadora milicia xama gadanho morteiros",
  "grifo carnical montador-hipogrifo dragao-feerico acolito caminhante abominacao",
  "glaives gargula sombra falcao-dragao gigante campones tauren quimera ventos",
  "carroca cerco necromante demolidor morcego peao serpe paje"
];

// Cada lista segue os níveis de nomesDasUnidades em config.js.
const retratosPorFaccao = {
  azul: {
    operario: ["campones"],
    infantaria: ["milicia", "soldado", "cavaleiro"],
    distancia: ["fuzileiro", "feiticeira", "sacerdote"],
    voadora: ["maquina", "falcao-dragao", "grifo"]
  },
  rubra: {
    operario: ["peao"],
    tocas: ["tocas"],
    infantaria: ["grunhidor", "saqueador", "kodo", "tauren"],
    distancia: ["headhunter", "berserker", "xama"],
    voadora: ["morcego", "ventos"]
  },
  "mortos-vivos": {
    operario: ["acolito"],
    infantaria: ["esqueleto", "carnical", "abominacao"],
    distancia: ["cripta", "banshee", "necromante"],
    voadora: ["gargula", "estatua", "serpe"]
  },
  elfos: {
    operario: ["espirito"],
    infantaria: ["garra", "gigante"],
    distancia: ["arqueira", "cacadora", "gadanho", "driade"],
    voadora: ["dragao-feerico", "montador-hipogrifo", "quimera"]
  }
};

function simbolosDeRetratos() {
  const fotos = {
    tocas: '<image href="assets/retratos/tocas.png" width="40" height="40"/>',
    esqueleto: '<image href="assets/retratos/esqueleto.png" width="40" height="40"/>',
    soldado: '<image href="assets/retratos/soldado.png" width="40" height="40"/>',
    maquina: '<image href="assets/retratos/maquina.png" width="40" height="40"/>'
  };
  faixasDeRetratos.forEach((linha, y) => linha.split(" ").forEach((nome, x) => {
    const topo = Math.round(3 + y * 93.5);
    fotos[nome] = `<svg width="40" height="40" overflow="hidden" viewBox="${127 + x * 91} ${topo} 87 87">
      <image href="assets/retratos/unidades.webp" width="1075" height="655"/>
    </svg>`;
  }));
  return Object.values(retratosPorFaccao).flatMap(classes =>
    Object.values(classes).flatMap(nomes => nomes.map(nome => nome ? `
      <symbol id="retrato-${nome}" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="4" fill="currentColor"/>
        <g transform="translate(3 3) scale(.85)">${fotos[nome]}</g>
      </symbol>` : ""))).join("");
}

TD.iconeDaMiniatura = function (tipo, nivel, faccao) {
  if (tipo === "heroi") return nivel > 1 ? `ic-heroi-nivel-${nivel}` : "ic-heroi";
  const foto = retratosPorFaccao[faccao]?.[tipo]?.[(nivel || 1) - 1];
  if (foto) return "retrato-" + foto;
  const temDivisa = tiposDeMiniatura.includes(tipo) && Object.hasOwn(divisasPorNivel, nivel);
  return temDivisa ? `ic-${tipo}-nivel-${nivel}` : `ic-${tipo}`;
};

/** Insere os símbolos uma única vez no documento. */
TD.instalarIcones = function () {
  if (document.getElementById("td-icones")) return;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.id = "td-icones";
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  const miniaturas = tiposDeMiniatura.flatMap(tipo => Object.keys(divisasPorNivel).map(nivel => `
    <symbol id="${TD.iconeDaMiniatura(tipo, nivel)}" viewBox="0 0 40 40">
      <use href="#ic-${tipo}" width="40" height="40"/>
      <use href="#divisa-${nivel}" width="40" height="40"/>
    </symbol>`)).join("");
  const marcas = Object.entries(divisasPorNivel).map(([nivel, divisas]) => `
    <symbol id="divisa-retrato-${nivel}" viewBox="0 0 40 40">
      <g fill="#ffd456" stroke="#131b19" stroke-width="1.2" stroke-linejoin="round">
        <rect x="4" y="2" width="32" height="4" rx="1"/>
        ${divisas.map(x => `<path transform="translate(${x} 4)" d="M0-3.4 4 0 0 3.4-4 0Z"/>`).join("")}
      </g>
    </symbol>
    <symbol id="divisa-${nivel}" viewBox="0 0 40 40">
      <g fill="#ffd456" stroke="#131b19" stroke-width="1.25" stroke-linejoin="round">
        <path d="M4.6 10.5 20 2 35.4 10.5v4.1L20 6.2 4.6 14.6Z"/>
        ${divisas.map(x => `<path transform="translate(${x} 0)" d="M-5.2 4.3 0 1.2 5.2 4.3v4.9L0 6.1l-5.2 3.1Z"/>`).join("")}
      </g>
    </symbol>`).join("");
  const herois = [2, 3].map(nivel => `
    <symbol id="ic-heroi-nivel-${nivel}" viewBox="0 0 40 40">
      <use href="#ic-heroi" x="2" y="4" width="36" height="36"/>
      <use href="#divisa-${nivel}" width="40" height="40"/>
    </symbol>`).join("");
  const figuras = [];
  function figura(id, arte, nivel) {
    const marca = nivel > 1 ? `<use href="#divisa-retrato-${nivel}" width="40" height="40"/>` : "";
    figuras.push(`<symbol id="campo-${id}" viewBox="0 0 40 40">${arte}${marca}</symbol>`);
  }
  for (const tipos of Object.values(retratosPorFaccao)) {
    for (const nomes of Object.values(tipos)) nomes.forEach((nome, i) => {
      if (nome) figura(nome, `<use href="#retrato-${nome}" width="40" height="40"/>`, i + 1);
    });
  }
  for (const { id } of Object.values(TD.Herois.cartas).flat()) {
    const [x, y] = TD.Herois.centroRetrato(id);
    for (const nivel of [1, 2, 3]) figura(`heroi-${id}-${nivel}`, `
      <rect width="40" height="40" rx="5" fill="currentColor" stroke="#ffd456" stroke-width="2"/>
      <svg x="3" y="3" width="34" height="34" overflow="hidden" viewBox="${x-40} ${y-40} 80 80">
        <image href="assets/herois/retratos.webp" width="855" height="465"/>
      </svg>`, nivel);
  }
  svg.innerHTML = TD.ICONES_SVG + marcas + miniaturas + herois + simbolosDeRetratos() + figuras.join("");
  document.body.prepend(svg);
};
