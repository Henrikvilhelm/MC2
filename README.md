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
| Mus | Se rundt — **free look**: flyt musen frit, kameraet følger med (skub mod skærmkanten for at dreje videre; klik på spillet for pointer lock). Efter et overlay fortsætter free look, indtil du klikker igen |
| Piletaster | Se rundt (alternativ) |
| Space | Hop / svæv op (når man flyver) |
| Shift | Snig / svæv ned |
| Ctrl | Løb |
| F | Slå flyvning til/fra (kreativ) |
| Venstre klik | Ødelæg blok / angrib mob (hold for at grave i survival) |
| Højre klik | Placér blok / brug genstand (dør, håndtag, knap, ovn, crafting-bord, TNT, spis mad) |
| Højre klik med bue | Skyd pil (kræver pile i inventory) |
| Højre klik med fiskestang | Kast mod vand / hal ind ved bid; tidligt klik afbryder |
| Højre klik på landsbyboer | Gennemfør den aktuelle direkte handel i survival |
| Højre klik på ulv med ben | Tæm ulven (den følger dig og angriber fjender) |
| Højre klik på dyr med hvede | Avl: dyret søger en mage og får en baby |
| Højre klik med spawn-æg (kreativ) | Spawn den pågældende mob |
| Højre klik på nodeblok | Spil en positionsbestemt tone |
| Højre klik på bistade med saks | Høst 3 honeycomb (bistadet bliver tomt) |
| Højre klik med honeycomb / økse på kobber | Vokser kobber / fjerner først voks og derefter ét oxidationstrin |
| Højre klik med hoe på græs/jord | Lav farmland (agerjord) |
| Højre klik med frø/gulerod/kartoffel på farmland | Plant afgrøden |
| Højre klik med glasflaske mod vand | Fyld flasken med vand |
| Højre klik med potion | Drik den og aktivér effekten |
| Højre klik med splash potion | Kast den; flasken forbruges uden glas-retur |
| Højre klik på brewing stand | Åbn brygge-UI med ingredient, fuel og tre flasker |
| Højre klik på fortryllelsesbord / ambolt | Åbn enchanting / anvil-UI |
| Højre klik med rustning | Udrust eller byt det tilsvarende armor-slot |
| Middle klik | Pick block (kreativ) |
| 1–9 / musehjul | Vælg hotbar-slot |
| E | Inventory (med 2×2-crafting) |
| Højre klik på crafting-bord | Åbn 3×3-crafting |
| F3 | Debug-info (FPS, koordinater, biome m.m.) |
| V | 1./3. persons-perspektiv |
| G | **Vibrant Visuals** til/fra (bloom, solstråler, bedre vand, farvegradering) |
| Esc | Menu (gemmer automatisk) |

## Funktioner

### Verden og grafik
- **Uendelig procedurel verden** i chunks (16×16×64) med streaming omkring spilleren
- **Biomer**: plains, forest, desert, snow, jungle, taiga, snowy taiga, savanna, swamp og badlands samt bjerge, strande og oceaner. Jungle, gran, akacie og sumpetræer har egne blokke og teksturer; taiga har podzol/coarse dirt og mosset brosten, mens badlands har farvede terracotta-lag
- **Huler** (tunnel- og "ost"-huler), **malmårer** (kul, jern, guld, kobber, diamant, emerald, redstone, lapis, kvarts, grus)
- **Træer og kaktus**, vand med bølge-animation, gennemsigtighed, horisontalt flow og nedadgående vandfald
- **Dag/nat-cyklus** (10 min pr. døgn) med sol, måne, stjerner, solopgang/-nedgang og tåge
- **Vejr**: regn og sne med partikler, dæmpet lys og torden (sne i sne-biomer; ingen vejr i Nether/End)
- **Skyer**, der driver langsomt
- **Ambient occlusion** og face-shading bagt ind i chunk-meshes
- **Lys-motor**: skylight pr. kolonne + blok-lys der spreder sig med flood-fill (fakler, ovne og lamper oplyser rum)
- **Frustum culling**, transparente render-passes til vand/glas/lava/portaler, alpha-testede blade og døre
- **Vibrant Visuals** (G eller menu-afkrydsning, `?vibrant=1`): post-processing-pipeline med
  **bloom** (bright-pass + separabel Gaussian blur), **solstråler** (radial blur mod solens
  skærmposition), **farvegradering** (mætning, kontrast, vignette) og **forbedret vand**
  (sol-specular + fresnel himmel-refleksion). Lava, glowstone, fakler og portaler gløder.

### Spiller og overlevelse
- **Kreativ og survival**: flyvning, ødelæggelsestid pr. blok, drops, faldskade, hjerter
- **Sult-system**: sult-bar, spis mad med højreklik, helbred regenerer når du er mæt, udsultning skader
- **XP og levels**: vanilla-XP-tærskler, grøn XP-bar og niveau vises i HUD; mobs og udvalgte malme dropper collectible experience-orbs, som spilleren tiltrækker og samler
- **Status effects**: swiftness, brandmodstand, gift og regenerering med ikon-HUD, timere, amplifier og save/load. Mobs understøtter samme basis-effekter; en lavere amplifier nedgraderer ikke en aktiv stærkere effekt
- **Inventory**: hotbar (9), lager (27), offhand (1), stakke op til 64, kreativ-palette
- **Rustning**: læder, guld, ringbrynje, jern, diamant og netherite med vanilla armor-points og holdbarhed, højreklik-equip/swap og fire inventory-slots; skade og Unbreaking påvirker holdbarheden. Ringbrynje findes som sjældent village-loot og kan ikke craftes
- **Partikler** når blokke ødelægges, crack-overlay mens man graver, blok-highlight
- **Procedurel lyd**: grave-, placer-, skridt-, splash-, skades-, spise-, dør-, torden- og eksplosionslyde
- **Gem/load** til localStorage (seed, spiller/XP/rustning/shield-cooldown, inventory/offhand med enchant-metadata, dimension, blok-ændringer, ovne, containere (kister/craftere/hoppere/enchanting/anvil), oplåste opskrifter, mobs/våben, XP-orbs, både/minecarts og riding pr. dimension, frosted-ice-alder samt vejr) + autosave — format v5, bagudkompatibelt med ældre saves
- **Førstepersons-arm**: 3D-arm med ærme og hånd når du holder ingenting eller items; holder du en blok, vises blokken i stedet (større, som i MC)

### Offhand
- **Slot og swap**: Én offhand-slot vises ved hotbar'en og som klikbart slot i creative/survival inventory og delte container-UI'er. `Q` bytter den med valgt hotbar-slot uden at klone stacks, så enchantments, durability, priorWork og counts bevares. Creative/survival-konvertering og save v5 inkluderer offhand; ældre saves får en tom slot
- **Højreklik**: Main hand forsøges først. Hvis den ikke kan udføre en handling, prøves offhand via en midlertidig selected-stack, som altid lægges tilbage i `finally`. Blokplacering, farming, armor, både/minecarts, mad, potions, fishing og værktøjsdurability bruger derfor den eksisterende transaktionslogik uden at bytte om på spillerens to slots
- **Inventory-regler**: `countItem` og `removeItem` inkluderer offhand, så pile, crafting og handel kan bruge dens items. Almindelige pickups fylder ikke automatisk offhand. Angreb, mining og førstepersons-armen bruger stadig kun main hand; shield kan bruges fra begge hænder, men dual-wield-angreb er ikke implementeret
- **Mending**: Orb-pickup vælger tilfældigt mellem beskadigede Mending-items i main hand, offhand og armor-slots. Repareret offhand-metadata overlever save

### Shield
- **Crafting og holdbarhed**: Skjold (item-ID 405) bruger vanilla Y-opskriften med seks planks og én iron ingot, appended som opskrift 149. Det har 336 durability, kan repareres med planks i ambolten og understøtter Unbreaking og Mending. Det ligger i den eksisterende **Værktøj**-fane 4 uden at flytte andre faner
- **Blocking**: Hold højre klik med et skjold i main hand eller offhand. Et main-hand-skjold prioriteres, og der er 0,25 sekunds aktiveringsdelay. Blocking sænker bevægelsen til 1,6 blocks/s og forhindrer samtidige angreb på mobs, både og minecarts. Cooldown gemmes i player-save, mens aktiv blocking ikke genoptages efter load
- **Skade og retning**: Efter delay blokeres understøttede frontale melee-, projectile- og explosionsskader i en horisontal halvcirkel; pitch ignoreres, og både arrays og mobbernes `Float32Array`-positioner virker. Slag under 3 HP koster ingen durability, ellers koster de attack strength rundet opad. Skjoldet fjernes fra den rigtige hånd ved 0 durability, og HUD'ens durability opdateres ved hvert tab
- **Knockback og disabling**: Blokerede zombie-, slime- og drageangreb giver ikke deres normale knockback. Explosion knockback reduceres til 25% af klonens ellers forenklede værdi. Axe hits kan disable skjoldet i fem sekunder gennem damage-API'et, og naturligt udrustede zombie-økser aktiverer det nu i almindelig kamp
- **Forenklinger**: Der er ikke banner patterns, piercing, projectile deflection, warden-disabling, fuld vanilla active-hand-prioritet, skjold-model/lyde eller alle special damage-source-undtagelser. Faldskade og de øvrige ikke-listede skadestyper er ikke blockable

### Zombie-udstyr
- **Naturlige våben**: 15 % af naturligt spawede zombier får et sværd eller en økse i træ, sten, jern eller diamant med forenklede faste vægte og 50–100 % random durability. Våbnet vises som to enkle cube-dele og gemmes med id og durability i mob-data i save v5
- **Kamp**: Zombie-angreb bruger basis 3 plus det eksisterende clone-værktøjs skadesværdi, og våbenet mister én durability pr. sving. En økse disabler et blokerende skjold i fem sekunder; et sværd blokeres normalt. Begge dele kan slides ned og forsvinde ved 0 durability
- **Drop og XP**: Et player-kill har 8,5 % chance for at droppe det naturlige våben med ny random durability og giver 1–3 bonus-XP, som følger [Zombie](https://minecraft.wiki/w/Zombie) og [Geared mobs](https://minecraft.wiki/w/Geared_mobs). Miljø-død uden spiller-kredit giver hverken equipment-drop eller bonus-XP
- **Forenklinger**: Spawn-chance og våbenvægte er faste i stedet for regionale difficulty-tabeller. Der er ikke zombie-rustning, enchantments, item-pickup, Looting eller fulde vanilla item-/arm-modeller, og skade bruger klonens eksisterende værktøjsstats

### Menu og UI (Minecraft-udseende)
- **Startmenu som MC Java Edition**: live 3D-panorama bag menuen (rigtig verden der roterer langsomt), sten-logo, splash-tekster, knapperne Singleplayer / Multiplayer / Minecraft Realms / Options... / Quit Game
- **MC-authentisk UI**: lysegrå paneler (#c6c6c6) med MC-kanter, inset-slots, sten-knapper med gul hover-tekst og pixel-font med text-shadow
- **Kreativ inventory som MC**: centreret vindue (ikke fullscreen), store kategorifaner med 3D-ikoner der flyder over kanten, rund knap øverst til højre, bredt "Search Items"-felt (søg på tværs af alle faner), 9-kolonne gitter med tomme slots, scrollbar med pile og musehjul, hotbar nederst. Alt skalerer med vinduet som MC's GUI-scale
- **Pause-menu** med "Tilbage til spil" over den rigtige verden

### Crafting, ovn og items
- **Crafting**: 2×2-gitters i inventory, 3×3 ved crafting-bord (højre klik). Både shaped (mønstre) og shapeless opskrifter — shaped må **spejles horisontalt** som i MC
- **Recipe book**: knap i inventory og crafting-bord åbner et sidepanel med oplåste opskrifter i kategorifaner. Opskrifter **låses op løbende** når du samler ingredienser (MC Java-stil). Klik på en opskrift for at **auto-placere ingredienserne** i gitteret (hvis du har materialerne)
- **152 opskrifter** på tværs af kategorier: byggeblokke, decoration, redstone, transportation, landbrug, brygning, enchanting, mad, værktøj, utilities, combat og materialer
- **Ovn**: smelt malm til barrer/deres direkte drops, steg kød og lav glas af sand. Kul-, diamant-, smaragd-, redstone-, lapis- og kvartsmalm kan også smeltes. Brændsel: kul (80 s), planker, stammer, pinde. Tændt ovn lyser op, og smelting akkumulerer XP til senere udtagelse eller breaking
- **Items**: pinde, kul, gunpowder, jern/guld/kobber-barrer, rå kobber, diamanter, emeralds, flint, flint-og-stål, redstone-støv, ender-perler, eye of ender, magma-creme. Creepers dropper 0–2 gunpowder, og TNT bruger vanilla-opskriften med gunpowder og sand
- **Mad**: råt og stegt okse-/svine-/fårekød og kylling, æbler (fra blade), rådnende kød (fra zombier), brød, gulerødder, kartofler, bagte kartofler, melonskiver, beetroot og rødbedesuppe med bowl-retur, pumpkin pie samt giftige kartofler. Kyllinger dropper æg
- **Værktøj i 5 tiers** (træ, sten, jern, diamant, netherite) × 5 typer (hakke, økse, skovl, sværd, luge/hoe) — med **holdbarhed** der slides ved brug og vises som bjælke
- **Værktøjskrav**: malm kræver hakke for at droppe; højere tier = hurtigere (diamant er 8× hurtigere end hånd)

### Udvidede blokke
- **26 nye blokke** (ID 69–94): glat sten, andesit, diorit, granit, dyb skifer, tuf, calcit, ler, terracotta, beton, kvartsmalm/-blok, Nether-mursten (også røde), purpurblok, prismarine, havlampe, bogreol, benblok, høballe, slime-blok, honningblok, nodeblok, magma-blok og bistade (plus tom variant)
- **Naturlige forekomster**: stenvarianter og ler i Overworld, clay/prismarine ved vand, kvarts og magma i Nether samt bistader i nogle trækroner
- **Slime-blok**: giver spilleren bounce ved hårde landinger og fjerner faldskade; **honningblok** sænker spillerens gang/hop og fjerner faldskade
- **Nodeblok** spiller en tone ved højreklik; **magma-blok** lyser svagt og skader lidt i survival; **havlampe** lyser som glowstone
- **Bistade** høstes med saks og giver 3 honeycomb én gang (den genvokser ikke endnu)
- **Nye materialer**: kvarts, lerkugler, mursten, Nether-mursten, honeycomb, prismarine-skår/-krystaller, papir og bøger — med opskrifter og smelting til de nye blokke

### Kobber og oxidation
- **Kobbermalm** (blok-ID 357) og **deepslate-kobbermalm** (358) genereres naturligt. Begge kræver stone pickaxe, dropper 2–5 raw copper og kan smeltes til kobberbarrer; raw copper (item-ID 367) kan også smeltes til copper ingot (368)
- **Kobberblokke** bruger ID 359–366: uoxideret, exposed, weathered og oxidized samt deres voksede varianter. Ni ingots pakkes til en blok; kun uoxideret almindelig eller vokset blok kan pakkes tilbage til ni ingots
- **Oxidation** sker via random ticks uafhængigt af regn, vand og overdækning. Honeycomb vokser det aktuelle trin og stopper oxidation; økse fjerner først voks og derefter ét oxidationstrin ad gangen med durability-tab i survival. Voksning findes også som crafting-opskrifter
- **Forenklinger**: oxidationshastigheden er tilpasset browser-tempoet og bruger ikke vanillas gruppedæmpning. Cut copper, stonecutting og lightning-deoxidation er ikke implementeret endnu

### Landbrug
- **ID-er (196–230)**: 26 farmland/crop-blokke bruger ID 196–221 og ni nye items bruger 222–230. Blokke og items deler namespace; `getItemDef()` slår begge registre op, og tests afviser kollisioner. Alle tidligere publicerede ID-er er uændrede
- **Crop-udvidelsen** bruger blok-ID'er 293–316 og item-ID'er 317–325. Chunk-blokke er udvidet fra `Uint8Array` til `Uint16Array`, så høje ID'er virker i verden, mesh og eksisterende JSON-saves uden migration
- **Fugtighedsudvidelsen** bruger blok-ID'er 351–356 for niveau 1–6; de eksisterende ID'er 196/197 bevares som niveau 0/7
- **Farmland** laves med en hoe på græs eller jord og dropper dirt ved ødelæggelse. Vand inden for fire blokke (samme niveau eller ét over) samt regn med fri vej opad hydrerer direkte til niveau 7; solide blokke, glas og væsker blokerer regn
- **Fugtighed og decay**: niveau 0–7 tørrer gradvist uden vand og gemmes med world edits. Tør, unplanted farmland kan blive til dirt, og et solidt bloktag nedbryder den ved næste farming-tick. Landing trampler med chance `fallHeight − 0.5`; sneaking og entities under 0,512 cubic blocks forhindrer det. Crops høstes når farmland nedbrydes. Tick-raterne er tilpasset browser-tempoet
- **Hvede, gulerødder og kartofler** har otte synlige vækststadier, beetroot har fire, og nether wart har fire stadier på soul sand uden lyskrav. Crops kræver normalt farmland og lys niveau 9; fugtig jord (niveau 1–7) giver 2,5× hurtigere vækst. Væksten er bevidst accelereret i forhold til vanilla for at være playable i browseren
- **Melon- og pumpkin-stængler** har otte stadier og danner frugt på en ledig naboblok med egnet jord. Modne stængler dropper frø, meloner dropper 3–7 skiver, og pumpkins kan bruges til frø og pie
- **Sukkerrør** kræver vand ved basis og vokser opad til maksimalt tre blokke. Beetroot, melonfrø og pumpkinfrø findes i village-loot og kan laves fra deres afgrøder
- **Hvedefrø** droppes fra græs og plantes separat fra det eksisterende hvede-item. Umoden hvede giver frø; moden hvede giver 1 wheat + 1–4 frø. Modne gulerødder/kartofler giver 1–4 af afgrøden, som også kan genplantes
- **Første carrots/potatoes** kan droppes sjældent fra zombier (2,5 % samlet chance fordelt på carrot, potato og baked potato), så begge farms kan startes i survival uden creative
- **Fire hoe-tier**, bread-opskrift (3 hvede) og bagte kartofler i ovnen. Crop-stadier og hydration gemmes som blok-ID'er i det eksisterende save-format v5; vejr gemmes også, så regnhydrering overlever reload
- Kreativ-fanen **Landbrug** samler farmland, frø, afgrøder, mad og hoes. Pick block på crops og alle fugtighedstilstande giver altid et placerbart item

### Fishing
- **Fiskestang** craftet af pinde og snor med 64 holdbarhed. Højreklik mod vand kaster, og nyt klik haler ind; for tidligt klik afbryder uden fangst
- **Ventetid og bid**: 5–20 sekunder ved åbent vand og 5–30 sekunder ellers, derefter et 1,2 sekunds bid-vindue. Bobberen er forenklet til lyd/partikler og HUD-besked frem for en selvstændig entity
- **Loot**: ca. 85 % fisk, 10 % junk og 5 % treasure. Fisk omfatter cod, salmon, tropical fish og pufferfish; junk omfatter bl.a. bowl, læder, ben og snor; treasure omfatter name tag, saddle, bue, fiskestang og fortryllede bøger
- **Sikkerhed**: fuld inventory beholder det aktive bid uden at miste loot eller durability. Rå cod/salmon kan steges, og pufferfish giver lang gift

### Boats
- **Fem båd-items**: oak, jungle, spruce, acacia og swamp bruger shared ID 382–386, stacker ikke og har egne procedurelle ikoner samt cube-modeller med eksisterende træteksturer. Den nye kreative **Transport**-fane er appended som fane 12; alle tidligere faneindekser er uændrede
- **Crafting og fuel**: Fem nye opskrifter er appended efter alle gamle recipe-indekser. Oak bruger fem planks; varianterne bruger fem matchende logs, fordi projektets gamle log-opskrifter alle giver samme `B.PLANKS`, og gamle recipes ikke må ændres. Både kan bruges som fuel i 60 sekunder
- **Placering og riding**: Højreklik på vand eller en naboblok placerer båden, hvis AABB'en er fri. Højreklik på båden mounter spilleren. Forward/back giver thrust på 16/2 blocks/s², left/right roterer med op til 400°/s², og sneak eller jump dismounter på en sikker side. Mouse-look og sprint ændrer ikke bådens thrust
- **Passagerer**: Båden har to pladser — to mobs uden spiller eller spiller plus én mob. Egnede nærliggende mobs boarder automatisk, men ikke mens spilleren rider. Deres AI, aggro, vækst og despawn pauses, mens status effects fortsætter. Underwater og destruction frigiver alle passagerer, og orphan `boatId`-referencer ryddes automatisk
- **Fysik og skade**: Båden bruger en 1,375 × 0,5625-block AABB, blokkollision og vand-buoyancy. Horisontal- og rotationsfriktion bruger vanilla per-tick-slipperiness og et gennemsnit af underlaget under hele AABB'en: water/air 0,9, land 0,6, slime 0,8, is/packed ice 0,98, blue ice 0,989 og underwater 0,45. Det giver dokumenterede topfarter på 8 blocks/s på vand, 40 på is/packed ice og 72,73 på blue ice. Hver HP skade giver 10 damage, damage aftager med 20/sekund, og over 40 ødelægger båden. Creative ødelægger uden drop; survival dropper itemet, medmindre inventory er fuld. Eksplosioner og lava kan også ødelægge både
- **Save**: Både, velocity, yaw, angular velocity og damage gemmes pr. dimension i v5. `ridingBoatId` og mobbernes `boatId` genopretter passagerer uden cirkulære referencer, og portalrejse dismounter spilleren før dimensionsskift
- **Forenklinger**: Mob-AI/aggro og baby-vækst pauses under riding, og der er ikke entity-mod-båd-kollision, strøm-påvirkning fra det nye flow-system, ro-animation eller ild-skade. Slime/honey/soul sand bruger deres friktionsværdier, men ikke alle vanillas ekstra entity-slow-regler. Log-baserede variant-opskrifter og forenklet buoyancy er bevidste kompromiser

### Rails og minecart
- **Registry og opskrifter**: Straight rails findes som X/Z-varianter (blok-ID 406–407), og minecart bruger item-ID 408. Begge ligger i den eksisterende **Transport**-fane 12. Opskrift 150 giver 16 rails med seks iron ingots og én stick; opskrift 151 giver én minecart med fem iron ingots. Begge er appended uden at flytte gamle indekser
- **Skinner**: Rails er ikke-solide, kræver fast støtte og forsvinder når støtten fjernes. Retningen vælges fra spillerens look eller en naboskinne. Deres flade mesh har to metalskinner og tre træsveller i stedet for en fuld kube
- **Placering og riding**: En minecart kan kun placeres på en rail med frit AABB. Højreklik mounter, W/S accelererer med 6/3 blocks/s² op til 12 blocks/s, og Shift eller Space dismounter. Cart centreres på sporet, bevarer momentum uden input og falder når sporet eller støtten forsvinder
- **Skade og save**: Venstreklik skader cart frem til damage-grænsen 6. Survival dropper itemet, men fuldt inventory forhindrer destroy uden item-tab. Position, velocity, yaw, damage og `ridingMinecartId` gemmes pr. dimension i v5; `startFromSave` genetablerer riding, mens død og portalrejse dismounter. Skift mellem båd og minecart dismounter den anden
- **Forenklinger**: Kun lige X/Z-spor er implementeret. Der er ikke curves, slopes, powered/activator/detector rails, storage- eller hopper-carts, mob-passagerer, entity-kollision eller explosion-/lava-skade. Acceleration, rail-ikoner og cube-modeller er forenklede, og X/Z er to separate item-former i stedet for én vanilla rail-item med block state

### Netherite og smithing
- **Materialer og gear**: Ancient debris (387), netherite scrap (388), ingot (389), block (390), smithing table (391), Upgrade-template (392) og ni tools/armor-items (393–401) bruger shared namespace uden kollisioner. Netherite-værktøj har tier over diamond, 2031 durability og speed 9; armor bruger vanilla-værdierne 407/592/555/481, 3 toughness og 10% knockback resistance pr. del samt netherite ingot som reparationsmateriale
- **Ancient debris**: Genereres deterministisk i Nether i to cluster-områder, 8–24 og 8–119, primært uden direkte luft-eksponering. Kun diamond- eller netherite-hakke dropper blokken. Debris og netherite-blok har høj blast resistance og overlever almindelige eksplosioner. Smelting giver én scrap og 2 XP gennem det eksisterende ovn-XP-system
- **Appended recipes**: De fem netherite-opskrifter ligger på indeks 142–146 uden at flytte gamle indekser: shapeless 4 scrap + 4 gold → ingot, block pack/unpack, 7 diamonds + netherrack + template → 2 templates, og 2 iron ingots + 4 planks → smithing table. Smithing table kan også bruges som 15 sekunders fuel
- **Bastion-progression**: En forenklet deterministisk bastion-platform genereres med en treasure-kiste indeholdende guaranteed Upgrade-template, én netherite ingot, fire gold ingots og to ancient debris. Det er ikke et fuldt vanilla bastion-layout eller komplet loot-tabel, men gør hele progressionen tilgængelig i survival
- **Smithing-UI**: Blokken har fire slots til template, diamond-gear, netherite ingot og output. Upgrade koster ingen levels, forbruger én af hver input og bevarer rå durability, enchantments, priorWork og øvrig stack-metadata. Cursor skal være tom, og containeren gemmes i v5. Hoppere automatiserer ikke smithing-slots
- **Kreativ og forenklinger**: Den nye **Netherite**-fane er appended som fane 13 uden at ændre tidligere faner. Armor trims, custom names og fulde bastion-structure/loot-regler er ikke implementeret

### Flydende vand
- **Source og flow-tilstande**: Den placerbare source beholder blok-ID 8. Horisontalt flow niveau 1–7 og faldende vand niveau 0–7 bruger appended shared ID 410–424, så gamle blok-/item-ID'er er uændrede. Tilstandene gemmes som `Uint16` i de eksisterende world edits i save v5 uden migration eller nyt save-format
- **Spredning og fald**: Aktive vandceller tikker hver 0,25 sekund inden for 64 blokke fra spilleren. En source spreder sig horisontalt med aftagende niveau op til syv blokke, løber nedad når der er fri plads og spreder sig ved bunden uden at skabe nye sources. Solide blokke stopper flowet, mens enkle ikke-solide, targetable blokke som crops og fakler kan skylles væk uden drops
- **Udtørring og chunks**: Fjernes kilden, mister flow-cellene gradvist støtte og forsvinder. Unloaded chunks behandles aldrig som luft; kantvand genoptager flowet når nabochunken indlæses. Aktiv kø, water-registry, blok-lys, mesh og edits opdateres gennem `World.setBlock`, og unload rydder midlertidige ticks uden at slette gemte ændringer
- **Visuals og eksisterende systemer**: Flowing water har overfladehøjde `1 − niveau/8`, mens faldende vand er fuldt, og mesh culler interne flader mellem forskellige vand-ID'er. Spiller, mobs, XP-orbs, fiskeri, farmland, sukkerrør, både, redstone og is bruger fælles vand-detektion, så flow også svømmes i, hydrerer og kan fiskes i. Kun source water fryser ved den almindelige post-generation-frysning
- **Svømning og buoyancy**: Spillere synker langsomt med 0,8 blocks/s under vand, svømmer op med jump (4,2 blocks/s) og ned med sneak (3,5 blocks/s). Ved overfladen giver buoyancy et stabilt flydeniveau, og jump + forward kan forlade vandet på en én-blok-høj kant. Ikke-flyvende mobs bruger samme vertikale respons, 0,6× horisontal hastighed, svømmehop ved forhindringer og nulstilling af `fallPeak`. Hastighederne er browser-tilpassede forenklinger, ikke en eksakt vanilla movement-reimplementation
- **Forenklinger**: Der er stadig ikke waterlogging, source-dannelse fra to kilder, lava-flow/-interaktioner, Nether-fordampning, eksakt vanilla tick-order, drukning/luftmåler eller strøm-påvirkning af spillere, mobs, XP-orbs og både. Både genkender flow som vand, men strømmen skubber dem ikke endnu

### Is, Frost Walker og Silk Touch
- **Tre isvarianter**: is (402), packed ice (403) og blue ice (404) bruger shared namespace uden kollisioner. De har egne teksturer, vanilla hardness/blast resistance og den appended kreative **Ice**-fane 14. Kolde oceaner får overfladeis, og deterministiske icebergs indeholder packed og blue ice
- **Silk Touch**: Treasure-enchantment på niveau I til hakke, økse, skovl, hoe og saks. Den tilbydes ikke ved enchanting-bordet, men kan findes som fortryllet fiskebog og bruges i ambolten. Uden Silk Touch dropper ingen af de tre isblokker sig selv
- **Frost Walker**: Treasure-enchantment på niveau II kun til støvler, som kan fiskes og påføres i ambolten men ikke tilbydes ved bordet. Niveau I/II fryser en Java-cirkel med radius 3/4 (cap 16 ved højere niveauer) på samme højde som blokken under spilleren. Frysning kræver luft over vandet og udløses ved udrustning/join/landing eller bevægelse, ikke når spilleren står stille. Vand optaget af mobs/både/minecarts og frysning under riding blokeres. Støvlerne giver også immunitet over for magma- og campfire-skade uden durability-tab, men ikke lava
- **Frosted ice**: Blok-ID 409 har egen procedurel tekstur, is-slipperiness 0,98 og er ikke obtainable i creative. Den dropper aldrig sig selv, heller ikke med Silk Touch; almindelig breaking efterlader vand over solidt/flydende underlag, mens Silk Touch efterlader luft. Age 0–4 smelter efter lys over `11 − age`, en 1/3-random-roll eller færre end fire frosted-naboer. Smeltning/breaking ældder direkte naboer, og naboer med færre end to tilbageværende frosted-naboer smelter uden rekursiv kæde. Age gemmes pr. dimension som valgfri v5-data og bevares gennem chunk-unload/reload
- **Break og smeltning**: Almindelig is uden Silk Touch bliver til vand når der er en solid blok eller væske direkte under, men efterlader luft over luft og i Nether. Silk Touch dropper blokken og efterlader luft. Nærliggende bloklys over 11 smelter almindelig is efter et random tick; sky light alene gør ikke. Packed og blue ice smelter ikke
- **Post-generation frysning**: `world.water` registrerer vand parallelt med is-registeret. I Overworld kan source water i `snow`/`snowy_taiga` fryse når raw sky light direkte over er 15, block light i vandet er under 10, og mindst én horisontal nabo ikke er vand. Tikket kører inden for 64 blokke med 5 % chance pr. sekund som browser-tilpasset random tick. Blok, edits, water/ice-registre, save/reload og chunk-unload holdes synkroniseret
- **Appended recipes**: Opskrift 147 pakker ni is til packed ice, og opskrift 148 pakker ni packed ice til blue ice. Ingen af dem kan pakkes ud igen. Både bruger varianterne med vanilla-slipperiness og topfarter som beskrevet ovenfor
- **Spiller- og mob-fysik**: Ground entities bruger samme per-tick-slipperiness som bådene: 0,98 på is/packed ice/frosted ice og 0,989 på blue ice. Momentum bevares når input eller mob-AI stopper, så blue ice glider længst. Spillerens retningskontrol og mobbernes AI-blanding er forenklede og ikke en eksakt vanilla movement-reimplementation; bådfysikken er uændret
- **Forenklinger**: Icebergs er forenklede støjbaserede søjler frem for vanillas fulde former. Waterlogging og temperatur-/højdaregler er ikke implementeret; se afsnittet om flydende vand for flow-reglerne. Frost Walker virker kun på spilleren, ikke mobs/armor stands, og frosted-ice bruger en forenklet fælles timer i stedet for eksakte per-blok 1–2-sekunders random ticks og randomTickSpeed

### Smaragder, landsbyboer og biome-mobs
- **Smaragdmalm** (blok-ID 250) genereres i årene y=4–32, kun hvor terrainhøjden er mindst 40. Den kræver jernhakke, dropper en smaragd og giver 3–7 XP. Smaragd (item-ID 345) og smaragdblok (251) kan pakkes frem og tilbage med to nye opskrifter
- **Landsbyboer** spawner forenklet nær village-centeret. Højreklik i survival gennemfører det aktuelle af tre direkte tilbud: 2 hvede → 1 smaragd, 1 smaragd → 2 brød og 1 smaragd → 2 beetroot-frø. Tilbuddet skifter efter hver handel, som giver 2 XP; profession og tradeIndex gemmes i save v5
- **Ræv, ozelot, panda og havskildpadde** har egne modeller, teksturer og spawn-æg samt forenklet biome-spawning i henholdsvis taiga/snowy taiga, jungle, jungle og swamp. Der er nu 23 mob-typer og 22 spawn-æg
- **Forenklinger**: der er ikke et fuldt trading-UI, workstation-progression, restocking eller komplette vanilla-handelslister. De nye dyr bruger den generelle passive mob-AI og har ikke alle vanilla-adfærd, drops og avlsregler
- Tekstur-atlas er udvidet til **512×512 / 32×32 tiles**, så de nye blok- og mob-teksturer ikke overskriver hinanden

### Brygning og status effects
- **ID-er**: brewing stand, sugar cane, melon og nether wart bruger blok-ID 231–234; flasker, potions og ingredienser bruger item-ID 256–269. Registry-tests afviser kollisioner med alle eksisterende ID-er
- **Glasflasker** craftes af tre glas og fyldes ved at sigte mod vand med frit udsyn. Drikkelige potions stables ikke og returnerer en glasflaske i survival
- **Brewing stand**: centreret UI med ingredient, fuel og tre flaske-slots. Én operation tager 20 sekunder, én blaze powder giver 20 batches, og én ingredient kan brygge op til tre flasker samtidig. Ugyldige ingredients brænder ikke fuel. Skift af ingredient/flasker nulstiller igangværende tid; fuel, brewTime og recipe-nøgle gemmes
- **Bryggekæde**: vandflaske + nether wart → awkward potion. Derefter giver glimrende melon **healing** (4 HP øjeblikkeligt), sukker **swiftness** (180 s, +20 % fart), magma-creme **brandmodstand** (180 s), spider eye **gift** (45 s, 1 HP pr. 2 s, stopper ved 1 HP) og ghast-tåre **regenerering** (45 s, 1 HP pr. 3 s)
- **Modifiers**: redstone forlænger swiftness/brandmodstand til 480 s og gift/regenerering til 90 s. Glowstone dust giver Healing II (8 HP), Swiftness II (90 s), Poison II og Regeneration II (22,5 s med dobbelt tick-hastighed). Ugyldige kombinationer og kædemodificering afvises. Glowstone dropper 4 dust, som også kan craftes tilbage til blokken
- **Splash potions**: alle 13 effektvarianter (item-ID 369–381) brygges med gunpowder i brewing stand. Både `base → modifier → gunpowder` og `base → gunpowder → modifier` virker, men extended/enhanced må ikke kædes
- **Kast og impact**: splash potion forbruges uden glas-retur og rammer entities inden for 4 blocks euclidean distance målt til nærmeste punkt på hitboxen. Direkte hit giver fuld effekt; ellers skaleres instant potency og continuous duration lineært, og continuous effects på ≤1 sekund droppes. Healing skader undead, som også er immune over for poison/regeneration
- **Mob-effekter**: speed, poison, regeneration og fire-resistance virker på mobs og gemmes i save v5. Kastfysikken er tilpasset spillet; splash water/awkward, lingering potions og fermented spider eye er ikke implementeret endnu
- **Brandmodstand** beskytter mod lava, magma-blokke, direkte ildkugle-skade og ildkugle-eksplosioner. Effekter vises med ikon og nedtælling øverst til højre og gemmes på spilleren i save v5
- **Naturlige kilder**: sugar cane ved vand, meloner på græs i plains/forest og nether wart på soul sand i Nether. Melon dropper 3–7 skiver; spider eye har en forenklet 35 % dropchance fra spiders
- **Crafting**: blaze rod → 2 blaze powder, sugar cane → sugar, melonskive + 8 gold nuggets → glimrende melon, samt brewing stand og melon-blok. Kreativ-fanen **Brygning** samler hele systemet og alle råmaterialer
- **Tabsikre overførsler**: cursor og crafting-grids gemmes som valgfrie transient v5-data og genåbnes efter reload. Fuldt inventory blokerer container-/ovn-break uden tab, hopper-overførsler forbruger først kilden efter succes, og værktøjsdurability bevares ved return og spild

### Experience orbs
- **Kilder**: Udvalgte malme giver XP som orbs kun i survival og med korrekt værktøj. Mobs dræbt med spiller-kredit inden for fem sekunder dropper orbs; baby-dyr og flagermus giver ingen death-XP. Avl giver 1–7 XP. Fishing og villager-handel bruger stadig forenklet direkte XP
- **Vanilla-værdier**: XP splittes i værdierne 2477, 1237, 617, 307, 149, 73, 37, 17, 11, 7, 3 og 1. Orbs med samme værdi inden for 1,5 blokke merges og bevarer den samlede XP som `count`
- **Samling**: Efter 0,4 sekunds pickup-delay tiltrækkes orbs inden for 7,25 blokke. Spilleren kan samle én orb-enhed pr. 0,1 sekund inden for én blok af hitboxen; hver enhed giver orbens fulde værdi. Orbs despawner efter 300 sekunder og gemmes pr. dimension i save v5
- **Død og drage**: Spiller-død dropper `min(100, 7 × current level)` XP. Første drage-drab giver 12000 XP og efterfølgende drab 500 XP
- **Forenklinger**: Mob-XP er faste værdier, orb-kollision er forenklet, og fishing/trading giver direkte XP uden Mending-reparation

### Ovn-XP og Mending
- **Smelting-XP**: Recepterne bruger vanilla-værdier som 0,7 XP for jern/kobber, 1 XP for guld/diamant/smaragd, 0,1 XP for kul/sten/glas og 0,35 XP for kød/fisk. Ovnen gemmer både den samlede konto og den del, som stadig repræsenteres af output-stakken, i save v5
- **Udtagelse og breaking**: Hopper-udtag flytter items uden at udløse eller nulstille XP. Manuel udtagelse frigiver tidligere hopper-XP plus XP for de fjernede items; delvis udtagelse beholder XP for det tilbageværende output. Fraktioner afrundes med integer-del plus fraktionel chance og resten følger med til næste smelting. Breaking dropper den akkumulerede XP som orbs
- **Mending**: Treasure-enchantment på niveau I, som ikke tilbydes ved enchanting-bordet. Fortryllede fiske-bøger kan give Mending og de elleve øvrige enchantments i fiske-loot-tabellen, og Mending-bøger kan bruges i ambolten
- **Reparation**: Ved orb-pickup vælges ét tilfældigt beskadiget Mending-item i selected hotbar-slot, offhand eller armor-slots. Hver XP reparerer op til to durability; fulde items vælges ikke, og rest-XP går til spilleren i stedet for at reparere flere items. Direkte fishing/trading-XP omgår stadig Mending

### XP, enchanting, anvil og rustning
- **Enchanting table** (blok-ID 235) åbnes med højreklik og har item-/bog-slot samt lapis-slot. Tre deterministiske tilbud koster 1/2/3 levels og 1/2/3 lapis. Op til **15 bookshelves** i 5×5-ringen giver bedre tilbud; både det nederste og øverste luftgap skal være frit. Allerede fortryllede items overskrives ikke.
- **Bord-enchantments**: Sharpness (maks. V) giver ekstra kampskade, Efficiency (maks. V) øger mining-hastighed på hakke/økse/skovl, Unbreaking (maks. III) kan undgå durability-tab, og Protection (maks. IV) reducerer skade efter armor-beregningen. Efficiency tilbydes ikke til hoes eller sakse.
- **Armor toughness**: Hver diamond-del giver 2 og hver netherite-del 3, så fulde sæt giver 8/12. Skaden bruger Java-formlen `defense = min(20, max(points/5, points − 4×damage/(min(toughness,20)+8)))` og derefter `damage × (1 − defense/25)`. Protection-EPF anvendes bagefter. Dermed reducerer full diamond/netherite et 10-skadeslag til henholdsvis 3 og 2,8 før Protection
- **Specialiseret Protection**: Blast, Fire og Projectile Protection samt Feather Falling har maks. IV og bruger EPF-vægtene 2/2/2/3 mod henholdsvis explosioner, ild/lava/magma, projektiler og fald; almindelig Protection giver 1 EPF pr. niveau. Relevante EPF-wærdier fra hele rustningen lægges sammen og cappes til 20, hvilket giver op til 80% reduktion med `1 − EPF/25`. Direkte ghast-fireball bruger Projectile EPF, mens blaze-fireball har både projectile- og fire-tags. Feather Falling kan kun påføres støvler og kan kombineres med Protection
- **Protection-konflikter**: Protection, Blast, Fire og Projectile Protection er gensidigt udelukkende pr. rustningsdel. Ambolten erstatter den gamle konflikterende enchantment med offerets, som i vanilla; tvungne kombinationer via item-metadata stacker stadig. Nye enchantments og niveauer overlever inventory/container-save
- **Depth Strider**: Almindelig bord-enchantment på niveau III kun til støvler, som også kan fiskes og bruges i ambolten. Klonens vandfaktor er `0,6 + 0,4 × min(level,3)/3`, så niveau I/II/III giver cirka 0,733/0,867/1,0; niveau III svarer til landhastighed og giver fuld Speed-effekt, mens højere niveauer ikke hjælper. Land og lava ændres ikke. Depth Strider og Frost Walker er gensidigt udelukkende i ambolten, men tvungne same-item-kombinationer beholder begge effekter
- **Aqua Affinity**: Almindelig bord-enchantment på niveau I kun til hjelme med anvil-cost 4, som også kan fiskes og bruges i ambolten. Når spillerens hoved er under vand, bruger mining nu tidsfaktoren `5 / (1 + 4 × level)`: niveau 0 tager 5× tid, niveau I ophæver straffen, og tvungne højere niveauer giver yderligere hastighed. Den separate floating-mining-penalty påvirkes ikke og er ikke implementeret
- **Knockback**: Almindelig bord-enchantment på niveau II kun til sværd med anvil-cost 2, som også kan fiskes og bruges i ambolten. Klonens basisimpuls skaleres med den officielle horisontale ratio `(1,552 + 2,586 × level) / 1,552`; vertikal skaleres fra 0,8125 til 1 ved niveau I+ og er derefter niveau-uafhængig. Niveau 0 er uændret, angrebsskade påvirkes ikke, og overlevel skaleres lineært på mobs. Spiller-specifik diminishing returns og armor stands er ikke implementeret
- **Looting**: Almindelig bord-enchantment på niveau III kun til sværd med anvil-cost 2, som også kan fiskes og bruges i ambolten. Ved player-kill bruges det item, som spilleren holder i main hand på death-tidspunktet. Common drops får et ekstra random 0–level og dermed +1 maksimum pr. niveau; rare drops, zombie-crops og equipment drops får +1 procentpoint pr. niveau med cap 100 %. Niveau 0 og miljø-død bevarer de gamle rolls. Ikke alle vanilla mob-undtagelser og specialiserede loot-tabeller er implementeret
- **Infinity**: Almindelig bord-enchantment på niveau I kun til bue med anvil-cost 8, som også kan fiskes og bruges i ambolten. Spilleren skal stadig have mindst én almindelig pil, men Infinity forbruger den ikke ved skud; bow-durability slides som normalt. Infinity og Mending erstatter hinanden i ambolten, mens tvungne kombinationer beholder begge effekter. Tipped/spectral arrows og crossbow er ikke implementeret
- **Soul Speed**: Treasure-enchantment på niveau III kun til støvler med anvil-cost 8. Den tilbydes ikke ved bordet og kan ikke fiskes eller handles; den forenklede bastion-kiste indeholder en deterministisk Soul Speed-bog i niveau I–III i slot 4 uden at ændre de gamle lootslots. Soul sand bruger faktor 0,5809 uden enchant, mens niveau I/II/III giver 1,405/1,510/1,615 × normal hastighed og fjerner slowness; walking, sneaking og sprinting virker, og højere niveauer øger fortsat lineært. Hver ny compatible block har 4 % durability-chance ganget med `0,6 + 0,4/(Unbreaking+1)`, med correct boot-break og UI-opdatering. Frost Walker, Depth Strider og Soul Speed erstatter hinanden i ambolten, men tvungne kombinationer virker samtidigt
- **Knockback resistance**: Hver netherite-del giver 10%, maksimalt 40% med et fuldt sæt. Blast Protection giver yderligere 15% explosion knockback resistance pr. niveau, stacket over rustningsdelene og cappet til 100%. Melee- og explosion-knockback skaleres horisontalt og vertikalt med de relevante resistances; en blokeret explosion beholder sit separate shield-fradrag
- **Treasure-enchantments**: Silk Touch, Mending og Frost Walker tilbydes ikke ved bordet, men kan fiskes som bøger og påføres kompatible items i ambolten. Soul Speed er også treasure, men bruger bastion-loot som sin survival-kilde og kan ikke fiskes eller handles
- **Bøger i survival**: almindelige bøger roterer tilbuddene efter bookshelf-niveau, så alle tretten bord-enchantments — herunder de specialiserede beskyttelser — kan opnås uden creative. En fortryllet bog bruges i ambolten på et kompatibelt item.
- **Anvil** (blok-ID 236) understøtter materiale-reparation, kombination af samme items, enchanted books, prior-work og **39-level cap**. Kombinationen lægger begge rest-holdbarheder sammen plus en lille bonus; en no-op-kombination koster hverken items eller levels. Output kræver tom cursor.
- **Lapis og materialer**: lapis-malm genereres naturligt og dropper 4–8 lapis. Lapis-blokke, jernblokke, enchanting table, ambolt og rustning har opskrifter.
- **ID-oversigt**: enchanting bruger blok-ID'er 235–239 og item-ID'er 270–275; redstone 240–246, structures 247–249, survival-items 276–292, biome-blokke 147–161, crop-blokke 293–316 og crop-items 317–325, brewing-items 326–334, fishing-items 335–344 samt emerald/villager-blokke 250–251, items/spawn-æg 345–350, farmland-fugtighed 351–356, kobberblokke 357–366, kobber-items 367–368 splash potions 369–381, både 382–386, netherite 387–401, is 402–404, shield 405, rails 406–407, minecart 408, frosted ice 409 og flowing/falling water 410–424. Næste frie ID i den lave blok-serie er 252 og næste frie shared ID er 425; 95–99 og 162–163 er også ledige.
- **Bevidste forenklinger**: tilbuddene er deterministiske i stedet for vanilla weighted random, og prior-work-modellen er forenklet. Experience-orbs bruger forenklet fysik, mens fishing/trading stadig giver direkte XP uden Mending-reparation. Der er ingen renaming eller armor trims. Ikke alle vanilla damage-source-tags og -undtagelser er implementeret, og Fire Protection forkorter ikke brændetid. Depth Strider ændrer kun den horisontale klonhastighed; flowing-water push, vertikal svømning og mobs/armor stands er ikke eksakt vanilla. Aqua Affinity har ikke den separate floating-mining-penalty. Soul Speed mangler soul soil, 0,125-block sinking, soul particles, carpets/slabs-dækning og mob-regler; bastion-bogen er garanteret i stedet for vanillas 11,2 % loot-chance. Generelle hoppere automatiserer ikke brewing-, enchanting-, anvil- eller smithing-slots.

### Redstone og mekanik
- **Redstone-wire** der forbinder til naboer og transporterer signal op til 15 blokke
- **Repeater**: retningsbestemt signalforstærker (frisker signal op til 15, 1 tick delay). Placeres med output rettet væk fra spilleren
- **Crafter**: 3×3 crafting-blok med 9 input-slots + output. **Crafter automatisk ved redstone-puls** (stigende flanke) — byg automatiske crafting-fabrikker
- **Hopper**: 5 slots. Trækker items fra container/ovn **ovenover** og skubber dem ned i container/ovn **nedenunder** — kæd kiste → hopper → ovn for auto-smelting
- **Comparator** (ID 240/241): analog rear-/side-input, højreklik skifter subtraction-mode, og container bagved aflæses efter fullness (0–15). Outputtet kan drive wire og lamper.
- **Observer** (ID 242/243): placeres med retning og overvåger blokken bag output-siden. En block update giver en **0,1 sekunds puls med styrke 15**; pulsen og retningen gemmes.
- **Pistons** (ID 244–246): normal og sticky piston skubber op til 12 blokke med et synligt piston-head og flytter entities via events. Sticky trækker én blok tilbage. Flyt har preflight/rollback ved verdensgrænser og fejl; base-break rydder hoved og state. Containere, ovne, væsker og andre pistons er bevidst immobile i denne version, og der er ikke piston-kæder eller quasi-connectivity.
- **Redstone-fakkel** (inverter), **håndtag** (lever), **knap** (button), **redstone-lampe**, **redstone-blok**
- **Redstone-malm** der dropper 4× redstone-støv (kræver jern-hakke)
- **Dør** der åbner/lukker med højreklik eller redstone-power; manuelle skift bevares indtil strømmen skifter (6 planker → 3 døre)
- **TNT** der antændes med flint-og-stål eller redstone-power, eksploderer efter 4 sekunder, ødelægger blokke, skader entiteter og kædereagerer
- **Kiste** med 27 slots (højre klik) — indhold gemmes i save-filen og spildes ud ved ødelæggelse
- **Stige** (klatr med space), **hegn**, **lemm** (åbn/luk), **seng** (sov til morgen om natten), **uld** og **sten-mursten**

### Village, stronghold og End-krystaller
- **Village**: deterministisk center pr. seed (vist med F3) med fire huse, døre, vinduer, brønd, stier, fakler og loot-kister. Loot genereres deterministisk og ændrer ikke spillerens senere container-indhold. Landsbyboer kan spawne nær centeret og handles med via den forenklede direkte handel.
- **Stronghold**: underjordisk stenmur-rum med ladder-shaft, 12 End-portal frames og 3×3 portalinterior. To Eyes kan være præfyldte; højreklik med Eye of Ender fylder resten og aktiverer portalen når alle 12 er fyldt.
- **End-krystaller** (ID 249): fire obsidian-piller genereres i End. Loadede krystaller heler dragen med 2 HP/sekund pr. krystal inden for 32 blokke og viser partikel-beams; ødelæggelse stopper healing. Fire spillerplacerede krystaller inden for 16 blokke fra End-center respawner dragen efter nederlag.
- **Persistence**: `dragonDefeated` og spillerens krystalpositioner gemmes i save v5; krystal-registry og village-loot genopbygges fra chunks/edit/container-data.
- **Forenklinger**: krystaller er blokke med partikel-effekt frem for fulde entities, villager-AI/handel og structure-layout/loot-tabeller er forenklede.

### Dimensioner
- **Nether**: byg en obsidian-ramme og aktivér med flint-og-stål. Rød himmel, netherrack, soul sand, lavahav, glowstone — og **magma-kuber** der hopper efter dig
- **End**: aktivér en obsidian-ramme med eye of ender. Sort stjernehimmel, ø af end-sten, **drage-æg** (højreklik for at teleportere det) og **endermen**
- **Portaler**: stå i portalen i 2,5 sekunder for at rejse; retur-portal bygges automatisk i den nye dimension
- Hver dimension har sin egen seed, terræn-generator, mobs og gemte blok-ændringer

### Mobs
- **Kamp og flugt**: Bare hånd giver 1 skade, og sværd giver Java-værdierne 4/5/6/7/8 for træ/sten/jern/diamant/netherite i både survival og creative. Creative har ikke længere en fast 10-skade, men bruger det holdte item. Passive dyr beholder deres HP og flygter i fem sekunder med 1,9× normal hastighed når de rammes; flugt prioriteres over avlsadfærd. En kylling med 4 HP kan stadig dø på ét træsværdsslag som i vanilla
- **Fald og invulnerability**: Vand nulstiller spillerens `fallPeak`, så et fald i vand ikke giver faldskade ved landing; et kontrolfald på land virker uændret. Mobs har 0,5 sekunders invulnerability efter skade: svagere eller lige hits ignoreres, mens et stærkere hit kun giver skadesforskellen. Ignorerede spillerhits koster hverken durability eller player-kill credit, og lethale hits registrerer credit før `onMobDeath`. Sværd bruger Java-cooldown på 0,625 sekunder, mens øvrige angreb beholder deres hidtidige timing. Ikke alle vanillas damage-source-undtagelser fra invulnerability er implementeret endnu
- **Dyr**: grise, får, køer og kyllinger vandrer rundt i dagslys, dropper kød — og **flygter når de rammes**
- **Biome-mobs**: ræve, ozelotter, pandaer og havskildpadder er passive med forenklet biome-spawning; landsbyboer findes nær villages og understøtter direkte handel
- **Avl**: højreklik gris/får/ko med **hvede** (høstes fra moden hvede) → kærlighedstilstand; to kærlige dyr finder hinanden og får en **baby** (halv størrelse), der vokser op over 120 sekunder
- **Zombier**: spawner i mørke, jagter spilleren om natten, angriber, brænder op i dagslys og dropper rådnende kød
- **Skeletter**: brænder i dagslys, holder afstand og **skyder pile** med frit sigte
- **Creepers**: forfølger spilleren, antænder fuse tæt på og **eksploderer** (ødelægger blokke)
- **Edderkopper**: neutrale i dagslys, fjendtlige i mørke eller når de rammes; dropper snor
- **Slimes**: hopper efter spilleren og **deler sig i to mindre** ved død (mindste dropper slimeball)
- **Ulve**: neutrale; **tæm dem med ben** — tæmmede ulve følger dig og angriber fjendtlige mobs
- **Kaniner og flagermus**: passive; flagermus flyver uden tyngdekraft
- **Endermen**: findes i End (og sjældent i Overworld om natten); teleporterer, bliver fjendtlige når de rammes og dropper ender-perler
- **Nether**: **magma-kuber** (hopper, dropper magma-creme), **blazes** (svæver, skyder salvoer på 3 ildkugler, dropper blaze-stang), **ghasts** (store flyvende, skyder eksplosive ildkugler, dropper ghast-tåre) og **zombificerede grismænd** (neutrale indtil provokeret — hele gruppen bliver fjendtlig; dropper rådden kød + guldklump)
- **Ender-dragen** (boss i End): 200 HP, cirkler om spilleren og dykker til angreb; **boss-helbredsbar** øverst på skærmen; dropper 5× eye of ender og respawner ikke efter nederlag
- Mobs **hopper over 1-blok forhindringer**, når de jagter spilleren
- **Spawn-æg** (kreativ, fane "Mobs"): højreklik spawner 22 forskellige mobs
- Passive og tæmmede mobs despawner (næsten) aldrig; fjendtlige forsvinder ved stor afstand
- Mobs **gemmes i save-filen** og gendannes ved load

## Projektstruktur

```
index.html          — DOM-skelet, HUD, menuer
style.css           — al UI-styling
src/
  main.js           — game loop, input, interaktion, crafting/ovn-UI, dimensioner, vejr, dag/nat
  math.js           — vec3/mat4
  noise.js          — seedet RNG + Perlin-støj (2D/3D, fbm, ridged)
  blocks.js         — blok-registry og komponent-definitioner
  items.js          — item-registry (items 100+, mad, værktøj med tiers og holdbarhed)
  recipes.js        — crafting-opskrifter, smelting og brændsel
  farming.js        — crops, vækststadier, hydration og høst-regler (ren, testbar)
  copper.js         — kobberoxidation, voksning og scraping (ren, testbar)
  ice.js            — is-drops, vand-erstatning og lys-smeltning (ren, testbar)
  splash.js         — splash-mapping, hitbox-afstand og effekt-skalering (ren, testbar)
  fishing.js        — fiskelogik, ventetider og fish/junk/treasure-loot (ren, testbar)
  brewing.js        — brewing-opskrifter, fuel og 20-sekunders logik (ren, testbar)
  enchanting.js     — XP, enchantments, Silk Touch/Mending, bookshelves, armor og anvil-logik (ren, testbar)
  xp.js             — experience-orb-værdier, splitting, merging og serialisering (ren, testbar)
  boats.js          — båd-AABB, fysik, passager-regler, damage og serialisering (ren, testbar)
  minecarts.js      — straight rails, minecart-fysik, riding-hjælpere og serialisering (ren, testbar)
  water.js          — aktive flow-ticks, niveauer, fald, udtørring og chunk-sikker spredning (ren, testbar)
  mob_equipment.js  — zombie-våben, kamp, drops, render-dele og save-validering (ren, testbar)
  smithing.js       — diamond→netherite-maps, slot-validering og metadata-bevarelse (ren, testbar)
  effects.js        — status effect-definitioner og save-venlige tilstande
  furnace.js        — ovn-logik, akkumuleret smelting-XP og output-transaktioner (ren, testbar)
  redstone.js       — redstone-signalpropagation og komponent-logik
  structures.js     — deterministisk village/stronghold/End-krystal-generering og loot
  portal.js         — obsidian- og End-portal-ramme-detektion
  textures.js       — procedurel tekstur-atlas + isometriske ikoner
  glutil.js         — WebGL-hjælpere
  chunk.js          — chunk-data + mesh-generering (AO, culling, lys)
  generator.js      — terræn, biomer, huler, malm, træer + nether/end-generatorer
  world.js          — chunk-streaming, raycast (DDA), blok-ændringer, lys-kø, ovne
  player.js         — AABB-fysik, kollision, flyvning, faldskade, sult
  mobs.js           — 23 mob-typer (dyr, monstre, Nether-mobs, boss): AI, fysik, spawning, kamp, avl
  inventory.js      — hotbar/lager/offhand/stakke (med holdbarhed og metadata)
  renderer.js       — alle shadere og render-passes
  audio.js          — WebAudio-syntese
  ui.js             — hotbar, hjerter, sult, inventory, crafting, ovn, menuer, debug
  save.js           — localStorage gem/load (v5: dimensioner, containere/brewing/enchanting/anvil/smithing, XP/rustning, ovn-XP, enchant-metadata, redstoneStates, dragonDefeated/playerCrystals, mobs/våben, XP-orbs, både/minecarts/riding, frosted-ice-alder, vejr, effekter, transient cursor/grids)
  tests.js          — selv-tests (?test=1)
```

## Tests

Åbn `index.html?test=1` — en selv-test-suite med **207 tests** kører og viser PASS/FAIL direkte på siden
(tester støj-determinisme, terrængenerering, mesh-integritet, raycast, kollision, inventory-stakke,
save/load-roundtrip, item-registry, crafting-matching, ovn/smelting, mad/sult, holdbarhed,
lys-motor, redstone-logik, portal-detektion, dør, mob-serialisering, TNT, nether/end-generering,
crafting-udvidelsen (spejling, recipe book, kiste, repeater, crafter, hopper) samt mob-udvidelsen
(nye typer og spawn-æg, slime-deling, zombificeret grisemands gruppe-aggro, avl og baby-vækst,
hop over 1-blok trin og Ender-dragens flyve-AI), de udvidede blokke (registry, teksturer, opskrifter, slime-bounce og honey-fysik) samt landbrug (ID-kollisionscheck, registry, hydration inkl. glastag, drops, zombie-startitems, save/vejr-roundtrip og hele survival-loopet fra tilling til høst) og brygning/effekter (registry og stacks, opskrifter, fuel/timer, container-save, naturlige ingredienser, flaskefyldning, drik, swiftness, gift/regenerering og effect-save) samt review-regressioner for tabsikre cursor/grid/hopper-overførsler, recipe-swaps, stack-grænser, fireball-eksplosioner, transient reload, atomar container-spild, durability og mode-roundtrips. Enchanting-batchen tester desuden XP-tærskler, de oprindelige fire enchantments, bookshelf-cap og luftgap, survival-tilbud for Protection-bøger, anvil-transaktioner/no-op/prior-work, armor og save-roundtrips, hopper-metadata til både containere og ovne samt spiller- versus miljø-XP ved eksplosioner). Redstone-batchen tester desuden analog comparator og container-fullness, subtraction, observer-puls og -timing, normal/sticky piston, entity-events, bedrock/verdensgrænser, base-break-oprydning, Float32Array-retning, opskrifter/teksturer og redstone-state-save samt chunk-unload/pre-load, rollback-events og entity-flyt på blokke/i tom front). Fishing-tests dækker loot, ventetid, kast/bid/fangst og fuld inventory. Brewing-tests dækker extended/enhanced-modifiers og effekt-tick. Crop-tests dækker Uint16-ID'er, beetroot/nether wart, frugtdannelse, sukkerrør og nye maditems. Biome-tests dækker ti deterministiske biomer, overflader, teksturer, trævarianter og plankeopskrifter. Dør/TNT-tests dækker power-flanker, manuel dørbetjening, save-roundtrip, enkel antænding og 4-sekunders fuse uden spiller-XP. Structures-batchen tester village/loot, stronghold-frames og portalaktivering, End-registry/healing/break/respawn samt ID'er, teksturer og crystal-opskrift). Emerald/villager-tests dækker naturlig bjerggenerering og højdegrænse, ID-kollisioner, atlas-kapacitet, teksturer, opskrifter, XP, nye mob-typer/spawn-æg, handel, utilstrækkelige items, delvis rollback ved fuldt inventory samt profession/tradeIndex i det faktiske save-format. Farmland-tests dækker alle fugtighedsniveauer, gradvis udtørring, direkte rehydrering, save af mellemtrin, unplanted/solid decay, crop-drops, trampling-chance, sneaking, små entities samt spiller- og mob-landing-hooks. Kobber-tests dækker begge malmvarianter og naturlig generering, drops, smelting, opskrifter og unpack-regler, voks/scraping, oxidationstærskler, vand/overdækning, save-registry, højreklik-forbrug, durability samt timer-integrationen over successive frames. Splash-tests dækker alle 13 item-mappinger, begge brewing-rækkefølger, multi-flaske-brygning, AABB-afstand, direkte hit, instant/continuous-skalering, undead-immunitet, mob-effekter og save, amplifier-nedgradering, kast-forbrug, cooldown, udvidet kollisionshitbox samt blok-impact. XP-orb-tests dækker vanilla-splitting, merging og total-bevarelse, serialisering og input-validering, attraction, pickup-rate, merged count, creative, despawn, korrekt/forkert værktøj, baby/bat, spiller-død og cap, første/efterfølgende drage-drab samt XP-orbs i det faktiske save-format. Ovn-XP-tests dækker recipe-værdier, fraktionel afrunding, hopper-akkumulation, delvis manuel udtagelse, save, reel UI/hopper/breaking-integration og orb-spawning. Mending-tests dækker treasure-filtrering, fishing og ambolt, tilfældigt item-valg, fulde items, to durability pr. XP, ulige restdurability, rest-XP, reel orb-pickup samt inventory/armor-save. Båd-tests dækker ID'er og appended recipes, uændrede faner, fuel og teksturer, AABB, thrust/rotation, land/slime-friktion, buoyancy og blokkollision, damage decay, raycast, sikker dismount, serialisering, reel højreklik-placering/mounting, riding, drops, fuld inventory, creative og eksplosionsskade samt båd-data i det faktiske save-format. Passager-tests dækker eligibility og baby-undtagelser, to-plads-kapacitet, automatiske boarding, sædepositioner, AI/despawn-pause med levende effects, spiller-riding, destruction, underwater-ejection, orphan-oprydning samt mob-ID/boatId i save. Netherite/smithing-tests dækker shared-ID-kollisioner, gearstats og durability, appended recipes og faner, deterministic debris over 16 chunks, bastion-platform/loot, alle ni upgrade-maps, ugyldige kombinationer, reel open-container/slot/output-transaktion, stack-forbrug, metadata og container-save, diamond-/netherite-værktøjskrav samt explosion immunity. Is/Silk Touch-tests dækker shared-ID-kollisioner, teksturer, appended recipes og faner, treasure-filtrering, fishing/anvil, deterministiske overfladeis og packed/blue ice-icebergs, reelle breaks med og uden Silk Touch, vand/luft/Nether-regler, bloklys-smeltning og registry-oprydning samt bådens blandede underlag, underwater-friktion og præcise topfarter på is, packed ice og blue ice. Offhand-tests dækker swap og Q-entrypoint, metadata og mode-roundtrips, gamle og nye saves, count/remove, main-hand-prioritet, reel offhand-blokplacering, mad/potions, værktøj der går i stykker uden tab af main hand samt Mending-valg og reparations-save for begge hænder. Armor-tests dækker diamond/netherite-stats, full-set toughness og knockback resistance, Java-formlen ved lave og høje skader, minimum defense, toughness-cap, Protection efter armor samt reel Player.damage og horisontal/vertikal knockback med ingen, én og fire netherite-dele. Shield-tests dækker ID 405, vanilla Y-opskriften med seks planks, appended recipe-indeks, uændrede faner, anvil/Mending-metadata, aktiveringsdelay, frontale og bagfra rettede hits, typed mob-positioner, durability og break, axe-cooldown og save, bevægelseshastighed, main/offhand-valg, angrebsblokering samt reel zombie- og eksplosions-knockback. Entity-is-tests dækker de delte slipperiness-værdier, eksakt momentum efter ét sekund, zero-dt og reel spiller-/mob-glidning på land, is, packed ice og blue ice uden at ændre båd-testene. Mob-equipment-tests dækker deterministiske våbenrolls, skade og render-dele, våben-save inklusive det faktiske v5-format, 8,5 %-drop med random durability, 1–3 bonus-XP, miljø-død samt reelle zombie-angreb med økse mod sværd mod et hævet skjold. Rail/minecart-tests dækker ID 406–408, seks-iron rail-opskriften, appended indekser og faner, flad mesh-geometri, retningsvalg og support-break, straight-rail acceleration/momentum/derail, AABB/raycast/damage, placement-validering, serialisering, reel Game placement/riding/drop/full-inventory rollback samt både det faktiske v5-save og `startFromSave` med riding og legacy saves. Fryse-tests dækker snowy-biomer, raw sky-adgang, block light under 10, horisontale ikke-vand-naboer, random chance, Overworld-only tick, water/ice-registre, save/reload samt chunk-unload og genopbygning fra edits. Protection-tests dækker EPF-vægte, relevante og irrelevante skadesårsager, stacking og cap 20, tvungne kombinationer, anvil-erstatning og -opgradering, Feather Fallings støvle-regler og kompatibilitet, stack-save samt reel Player.damage og explosion knockback med Blast Protection og netherite. Frost Walker-tests dækker ID 409 og tekstur, treasure/fishing/anvil, radius og air-krav, reel Game-trigger ved udrustning/bevægelse/stationær/riding, entity-kollision, magma/campfire- versus lava-skade, age/lys/nabo-smeltning uden rekursion, breaking med og uden Silk Touch, reel Game.tickIce samt faktisk v5-save, legacy-load og chunk-unload/reload med bevaret age. Depth Strider-tests dækker registry og bord-adgang, fishing, begge anvil-erstatningsretninger, tvungne Frost Walker-kombinationer og stack-save samt eksakte multiplikatorer, overlevel-cap og reel Player.update-hastighed i vand, på land, i lava og med Speed II samt den faktiske player-save. Soul Speed-tests dækker treasure-filtrering og fravær i fishing, deterministisk bastion-loot, anvil-konflikter og tvungne kombinationer af alle tre støvle-enchantments, stack/player-save, officielle soul-sand-faktorer og reel walking/sprinting/sneaking-hastighed samt 4 %-durability pr. ny blok, Unbreaking I–III, creative og støvler uden enchant, correct break-slot og UI-callbacks. Aqua Affinity-tests dækker hjelm-registry, bord/fishing/anvil, forkert slot, stack-save, 5× head-underwater-penalty, niveau I og tvunget niveau II samt reel breakInfo-tid og updateTargeting-progress sammenlignet med uændret mining på land. Infinity-tests dækker bue-registry, bord/fishing/anvil, begge Mending-erstatningsretninger, forkert item, tvunget kombination og stack-save samt reel højreklik-brug uden pile, almindelig arrow-forbrug og to Infinity-skud med samme pil og fortsat durability-tab. Knockback-tests dækker sværd-registry, bord/fishing/anvil, forkert item, stack-save, officielle horisontale/vertikale ratioer og overlevel samt reel attackMob-impuls på niveau 0, I og II med uændret angrebsskade. Looting-tests dækker sværd-registry, bord/fishing/anvil, forkert item, common drop-count med uændrede niveau-0-rolls, equipment- og crop-chance samt reel onMobDeath med current main hand, Looting III og miljø-død uden arvet bonus. Water-tests dækker appended ID'er og fælles detektion, lavere flow-mesh, fiskeri/farmland/sukkerrør/både/spiller, horisontal niveau 1–7 og obstruction, nedadgående fald uden nye sources, udtørring, unloaded chunk-grænser, Game-timeren samt save- og chunk-unload/reload. Water-physics-tests dækker fælles svømmehastigheder, langsom idle-synkning, sneak-dyk, reel flugt fra vandet på en kant samt mobbers vandhastighed, buoyancy, fallPeak og svømmehop ved vægge. Mob-combat-tests dækker Java-sværdværdier, bare hånd, creative med tom hånd og item, overlevelse og fleeTimer efter rigtige Game.attackMob-slag samt kylling-kontrollen. Mob-AI-testen verificerer at flugt prioriteres over avl og bevæger et såret dyr væk med 1,9× hastighed. Player-physics-testen sammenligner identiske fald i luft og vand og kontrollerer fallPeak. Mob-physics-testen dækker 0,5 sekunders invulnerability, svagere/stærkere hits, skadesdifference og adskillelse fra visuel `hurtTime`. Combat-testen verificerer durability og player credit for almindelige, ignorerede og lethale hits samt 0,625 sekunds sværd-cooldown og uændret timing for hånd og økse.

Andre nyttige URL-parametre:
- `?play=1&seed=123&mode=survival&render=8` — start direkte uden menu
- `?play=1&dim=nether` — start direkte i Nether (også `end`)
- `?play=1&cam=x,y,z,yaw,pitch` — fast kamera (til screenshots)
- `?vibrant=1` — start med Vibrant Visuals slået til
- `?frames=N` — stop render-loopen efter N frames

## Ikke implementeret (endnu)

Dette er en selvstændig klon, ikke en komplet Minecraft-genimplementering. Mangler bl.a.:
- **Redstone**: avancerede piston-kæder, quasi-connectivity og fuld vanilla tick-/update-order er ikke implementeret (repeaters, crafter, hoppere, comparators, observers, grundlæggende pistons samt dør- og TNT-aktivering er implementeret)
- **Landbrug**: cocoa beans, eksakte vanilla random-tick-rater, piston-/enderman-decay og mere avancerede vanilla-vækstregler
- **Kobber**: cut copper, stonecutting, vanilla gruppe-oxidation og lightning-deoxidation
- **Transport**: heste og andre transportmidler, avancerede rail-typer og minecart-systemer samt avanceret mob-AI under riding, entity-kollision, strøm-påvirkning og ild for både
- **Vand**: waterlogging, source-dannelse, lava-flow/-interaktioner, Nether-fordampning og eksakte vanilla fluid-ticks er ikke implementeret
- **Enchanting og XP**: weighted random-tilbud, eksakt vanilla orb-/ovn-XP-fysik, renaming, armor trims, alle damage-source-tags og Fire Protections reduktion af brændetid
- **Offhand**: dual-wield-angreb/mining, automatiske pickups til offhand og en selvstændig førstepersons-arm for offhand
- **Shield**: banner patterns, piercing/deflection, fulde active-hand-regler, vanilla shield-lyde/model, warden-disabling og alle special damage-source-undtagelser
- **Anvil**: fuld vanilla prior-work-/renaming-model og alle item-kombinationer
- **Brygning**: fermented spider eye, lingering potions, splash water/awkward, eksakt vanilla kastfysik og hopper-automation af brewing stand
- **Structures og mobs**: fuld vanilla villager-AI/trading, specialiseret adfærd for alle nye dyr, fulde vanilla structure-layout/loot-tabeller og den komplette exit-portal/drage-respawn-ceremoni (der er nu forenklede villages, direkte handel, stronghold-portalrammer, bastion-platform med start-loot og krystal-healing/respawn)
- Multiplayer, og de fleste avancerede lys-mekanikker

## Licens

Koden er skrevet fra bunden til dette projekt. Minecraft er et varemærke tilhørende Mojang/Microsoft —
dette projekt er ikke tilknyttet Mojang.
