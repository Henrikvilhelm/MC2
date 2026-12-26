# MC2 — Minecraft-klon i browseren

En Minecraft-inspireret voxel-sandbox skrevet i **ren JavaScript + WebGL2** — ingen build-step,
inget framework, ingen eksterne assets. Alle teksturer genereres procedurelt på `<canvas>`,
og alle lyde syntetiseres med WebAudio.

## Kør spillet

Spillet er 100 % statiske filer. Servér mappen med enhver statisk filserver:

```bash
# fra repo-roden
python3 -m http.server 8000
# åbn http://localhost:8000
```

(ES-moduler kræver `http://` — det virker ikke at åbne `index.html` direkte via `file://`.)

Det kan også hosts gratis på GitHub Pages, Netlify, Cloudflare Pages osv. — der er intet at bygge.

## Kontroller

| Tast | Handling |
|------|----------|
| W A S D | Gå |
| Mus | Se rundt (klik på skærmen for at fange musen) |
| Space | Hop / svæv op (når man flyver) |
| Shift | Snig / svæv ned |
| Ctrl | Løb |
| F | Slå flyvning til/fra (kreativ) |
| Venstre klik | Ødelæg blok (hold for at grave i survival) |
| Højre klik | Placér blok (hold for at placere flere) |
| Middle klik | Pick block (kreativ) |
| 1–9 / musehjul | Vælg hotbar-slot |
| E | Inventory |
| F3 | Debug-info (FPS, koordinater, biome m.m.) |
| V | 1./3. persons-perspektiv |
| Esc | Menu (gemmer automatisk) |

## Funktioner

- **Uendelig procedurel verden** i chunks (16×16×64) med streaming omkring spilleren
- **Biomer**: sletter, skove, sne, bjerge (ridged noise), strande og oceaner
- **Huler** (tunnel- og "ost"-huler), **malmårer** (kul, jern, guld, diamant, grus)
- **Træer og kaktus**, vand med bølge-animation og gennemsigtighed
- **Dag/nat-cyklus** (10 min pr. døgn) med sol, måne, stjerner, solopgang/-nedgang og tåge
- **Skyer**, der driver langsomt
- **Ambient occlusion** og face-shading bagt ind i chunk-meshes + skylight pr. kolonne
- **Kreativ og survival**: flyvning, ødelæggelsestid pr. blok, drops, faldskade, hjerter
- **Inventory**: hotbar (9), lager (27), stakke op til 64, kreativ-palette
- **Partikler** når blokke ødelægges, crack-overlay mens man graver, blok-highlight
- **Mobs**: grise, får, køer og kyllinger vandrer rundt i dagslys; **zombier** spawner i mørke,
  jagter spilleren om natten, angriber og brænder op i dagslys. Mobs kan angribes (rød flash + knockback)
- **Procedurel lyd**: grave-, placer-, skridt-, splash- og skadeslyde
- **Gem/load** til localStorage (seed, spiller, inventory, alle blok-ændringer) + autosave
- **Frustum culling**, transparent render-pass til vand/glas, alpha-testede blade

## Projektstruktur

```
index.html          — DOM-skelet, HUD, menuer
style.css           — al UI-styling
src/
  main.js           — game loop, input, interaktion, dag/nat, save-wiring
  math.js           — vec3/mat4
  noise.js          — seedet RNG + Perlin-støj (2D/3D, fbm, ridged)
  blocks.js         — blok-registry (22 blokke)
  textures.js       — procedurel tekstur-atlas + isometriske ikoner
  glutil.js         — WebGL-hjælpere
  chunk.js          — chunk-data + mesh-generering (AO, culling, lys)
  generator.js      — terræn, biomer, huler, malm, træer, lys
  world.js          — chunk-streaming, raycast (DDA), blok-ændringer
  player.js         — AABB-fysik, kollision, flyvning, faldskade
  mobs.js           — dyr og zombier: AI, fysik, spawning, kamp
  inventory.js      — hotbar/lager/stakke
  renderer.js       — alle shadere og render-passes
  audio.js          — WebAudio-syntese
  ui.js             — hotbar, hjerter, inventory, menuer, debug
  save.js           — localStorage gem/load
  tests.js          — selv-tests (?test=1)
```

## Tests

Åbn `index.html?test=1` — en selv-test-suite kører og viser PASS/FAIL direkte på siden
(tester støj-determinisme, terrængenerering, mesh-integritet, raycast, kollision,
inventory-stakke, save/load-roundtrip m.m.).

Andre nyttige URL-parametre:
- `?play=1&seed=123&mode=survival&render=8` — start direkte uden menu
- `?play=1&cam=x,y,z,yaw,pitch` — fast kamera (til screenshots)
- `?frames=N` — stop render-loopen efter N frames

## Ikke implementeret (endnu)

Dette er en selvstændig klon, ikke en komplet Minecraft-genimplementering. Mangler bl.a.:
crafting, redstone, Nether/End, multiplayer, avl/tæmning af dyr, og de fleste avancerede
lys-mekanikker (lys spreder sig kun lodret pr. kolonne). Mobs gemmes ikke i save-filen
(de spawner forfra ved load).

## Licens

Koden er skrevet fra bunden til dette projekt. Minecraft er et varemærke tilhørende Mojang/Microsoft —
dette projekt er ikke tilknyttet Mojang.
