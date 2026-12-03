# Farstu Designer

Plan an enclosed entrance porch (*farstu*) against an existing house: explore the design, estimate materials, and produce preliminary drawings for discussion with the municipality.

## Using the app

**[Open Farstu Designer on GitHub Pages](https://doulaiz.github.io/farstu/index.html)**

To use it offline, extract the [project ZIP](https://github.com/doulaiz/farstu/archive/refs/heads/master.zip) and open [index.html](./index.html) in your browser. No installation is needed.

### The four workspaces

Use the buttons at the top to switch workspaces; all share the same design.

| Workspace | What it is for |
| --- | --- |
| **Designer** | Set dimensions and explore the porch in 3D, elevations and Top view. |
| **Lumber BOM & prices** | Review a lumber bill of materials, cut lists, stock matches and a separate roofing and drainage schedule. Enter supplier quotes to estimate costs. |
| **Drawings** | Review four preliminary Swedish drawing sheets and print them as an A3 PDF. |
| **Framing** | Review dimensioned wall elevations, a roof framing plan and a side section. |

#### Designer

Start with the existing house, then size the porch. Enter lengths in whole millimetres. Saved fractional lengths are rounded on load, with a notice.

1. **Existing house:** verify wall, cladding, entry and window measurements. Facing the house, the ground-level origin is below the left edge of the left main window. House sills are measured above ground; basement sills are measured above the concrete base bottom. Check all nine existing windows.
2. **Foundation:** set slab dimensions and choose a pier layout or **No piers** (the default). Slab bottom depth defaults to 1 mm and must be positive and less than the slab thickness. Measure width across the front and length from the basement face (or the façade if there is no concrete base).
3. **Openings:** enter rough opening sizes for the left-side door and the front and right windows. Window clearances are measured from the slab and the left inside corner as viewed from outside. Set door glazing and handing, window muntins, and shared trim.
4. **Walls:** set thickness, cladding and framing. Window bottom clearance must exceed twice the stud width to fit doubled sill studs.
5. **Roof:** choose standing-seam metal or concrete tiles, pitch, width and overhangs. The wall flashing (*ståndskiva*) has an apron that follows the tile profile on tiled roofs. The Designer warns if the flashing or apron may touch an existing window or its surround.

**3D controls:** left-drag or use the arrow keys to orbit. Middle-drag, **Shift + left-drag**, or **Shift + arrow keys** pans without rotating. Use the wheel to zoom up to 12× in 3D, or **Alt + wheel** up to 4× in other views. Switching views or pressing **R** smoothly recenters the drawing and resets zoom; reduced motion skips the animation.

- Use **Roof preset** and **Wall, roof & ceiling layers** to inspect the assembly without changing the estimate. **Open door / Close door** previews the swing where visible.
- **Hide ground / Show ground** also toggles the vertical roof footprint, not a sunlight simulation. The schematic property line is separate from the A-1 site plan boundaries.
- Open a parameter section or focus a dimension to show temporary measurement arrows.

Correct highlighted dimensions to update the design; normally the last valid drawing remains visible. Flashing-contact warnings are advisory. Opening checks flag geometric conflicts, not structural or weatherproofing adequacy.

#### Lumber BOM & prices

Expand cut lists and follow **Derome article** links to check stock and request prices. Enter lumber quotes in **SEK per piece or metre** and roof and drainage quotes in **SEK per displayed unit**. Use a consistent VAT basis; no delivery or tax is added automatically. Check substitutions, unmatched cuts and separately quoted window installation items before budgeting.

#### Drawings

The four A3 sheets use the latest valid design; invalid edits disable exports. Select a drawing to pan or zoom. **Ctrl + mouse wheel** zooms under the pointer, and **Reset sheet zoom** restores the preview without affecting export scale.

| Sheet | Contents | Scale |
| --- | --- | --- |
| **A-1 Situationsplan** | Schematic plot and house, boundary distances, north arrow and model slab area | 1:400 |
| **A-2 Planritning & grundplan** | Openings, door swing, roof outline, concrete slab, piers and entry step | 1:100 / 1:50 |
| **A-3 Fasadritningar** | Three affected elevations with roof heights and existing/proposed grade | 1:100 |
| **A-4 Sektionsritning & konstruktionsdetaljer** | Section, frost-depth comparison and schematic house-connection and pier details | 1:50 / 1:20 |

The existing house roof is schematic; the front elevation assumes its ridge runs parallel to the façade.

1. Fill in **Site & Permit Details**. Blank measurements use the displayed assumptions; blank ground offsets follow the Designer slab depth.
2. Before submitting, review the **KONTROLLERAS** clouds and **Komplettering** notes. Use the municipality's required base map and verify boundaries, roof projections and gross/open area (BTA/ÖA). The slab area is not BTA; the 4.5 m slab-distance check does not imply approval or neighbour consent.
3. For PDF, choose **Download All Sheets as PDF**, then **Save as PDF**, **A3 landscape**, **100% / actual size**, with headers and footers off. Check the scale bar. The SVG option downloads four separate A3 files.

#### Framing

The three exterior elevations show opening dimensions, stud lengths and spacing, wall slope and paired sill studs. The roof plan shows rafter centres and the full-width house ledger; the side section shows the roof pitch and sloped rafter length from the ledger to the front eave. Click a drawing or focus it and press **Enter** to enlarge it. Framing and connections are schematic.

### Keeping your work

Settings and quotes are saved in the current browser, not in the cloud. **Export settings** downloads a Designer record; there is **no import feature**. **Reset** restores Designer defaults. Site & Permit Details save separately and are not included in the Designer export or reset.

### Limits: a planning aid, not a construction design

- **Scope:** one rectangular slab, three new walls and a single-slope roof against a house.
- **Safety:** geometry and connections are schematic, not structural or regulatory approvals. Have spans, fixings, house attachments, foundations, soil capacity, frost protection and weatherproofing checked professionally.
- **Loads:** the app does not calculate structural loads or pier reactions. The snow-load value in the drawings is an unverified note, not a calculation.
- **Costs:** catalogue snapshots are not live stock or prices. Foundations, insulation, labour, window units and installation accessories need separate costing. Lumber allocation is approximate, with a 3 mm saw kerf and no general waste allowance; roof allowances are listed separately.
- **Components:** listed sizes do not guarantee supplier availability. Porch windows use 100 mm modules; existing-house windows accept measured dimensions.
- **Roofs:** the model rejects tiles below 14° and metal below 6°. From 6° to less than 14°, it specifies double-seamed standing-seam metal and sealed underlayment over a continuous deck, without tile battens. These are model limits, not blanket regulatory approvals: confirm the selected system is rated for the actual pitch, including its seams, underlayment, flashings and drainage. [TräGuiden’s folded-sheet roof example](https://www.traguiden.se/konstruktion/konstruktionsexempel/tak/underlag-av-trapanel/tak-med-plan-plat/principlosning/) illustrates the deck and underlay. Tile modules omit finished verge allowances and special pieces. Snow guards and roof-access equipment are excluded. Flashing warnings do not approve weatherproofing or clearance.

### Swedish construction review

The model is not a verified construction detail or a confirmation of regulatory compliance. Boverket's rules set performance requirements, including structural safety (BFS 2024:6) and moisture protection (BFS 2024:8), not one mandatory arrangement of boards or flashings. Technical requirements also apply to permit-exempt work. For a qualifying extension to an ordinary house, the [current permit exemption](https://www.boverket.se/sv/PBL-kunskapsbanken/lov--byggande/anmalningsplikt/byggnader/tillbyggnad/) generally uses a combined 30 m² BTA/ÖA limit including applicable previous extensions, and the extension must not exceed the existing ridge. Location, boundaries and other circumstances can change the permit or notification route. Confirm the applicable rules and any transition provisions with the municipality.

- **Heated porch roof and ceiling:** from outside in, the model shows the covering, tile battens (*bärläkt*) and downslope counter-battens (*ströläkt*) for tiles only, underlay, solid decking (*råspont*), and rafters (*takreglar*). A baffle holds an open ventilation gap above the insulation. On the warm side are the airtight vapour-control layer, service battens and ceiling lining. The dimensions are illustrative, not insulation targets. Verify moisture design, eave intake and high-side exhaust, and the airtight connection to the walls for the selected roof system.
- **Ledger at the house:** the rafters meet a ledger (*bärlina*) at the existing wall, not just the cladding. Have a structural designer verify the backing, load path, ledger section, hangers and fixings for site snow and wind loads; the model does not specify those fixings.
- **Verge and eave details:** both roof types show overlapping 22 × 145 mm and 22 × 120 mm verge boards, a metal verge cap (*vindskiveplåt/vattplåt*), and a 22 × 195 mm fascia (*takfotsbräda*) against the rafter ends. The eave flashing (*fotplåt*) directs runoff into the external half-round gutter (*hängränna*). These sizes are schematic. Have the roofer verify the connections, fascia and gutter sizing, fixings, fall and outlet, underlay drainage, eave ventilation, and high-side flashing connection to the wall drainage layer.
- **Window and door casings and flashings:** the model shows *överbleck* above the window and door casings and a sloping *fönsterbleck* with a drip and end returns under each window. The sill extends past the side casings where space permits. Confirm real slopes, projections, laps and upstands, frame connections, membrane drainage and airtightness with the product suppliers and roofer. A weatherproof door threshold is not designed.
- **Framing:** the layout shows continuous plates where openings do not interrupt them, and checks for room at the openings. The flat stock shown over each opening is not a sized structural header. A structural engineer must design and check header bearing and load transfer, bracing, uplift resistance, rafter sizing, roof-to-house attachment, and foundation and sill details for the actual spans, snow and wind loads, existing house and ground. Do not construct directly from the framing elevations or lumber estimate.

Sources: [Boverket: new building regulations](https://www.boverket.se/sv/PBL-kunskapsbanken/regler-om-byggande/nya-byggregler/), [structural requirements](https://www.boverket.se/sv/PBL-kunskapsbanken/regler-om-byggande/barformaga-stadga-bestandighet/), [health and moisture requirements](https://www.boverket.se/sv/PBL-kunskapsbanken/regler-om-byggande/hygien-halsa-och-miljo/), TräGuiden [roof](https://www.traguiden.se/konstruktion/konstruktionsexempel/tak/) and [wall](https://www.traguiden.se/konstruktion/konstruktionsexempel/vaggar/) details, [Byggmax: verge and fascia boards](https://www.byggmax.se/montera-vindskiva-och-fotbrada), and [Byggmax: window installation](https://www.byggmax.se/montera-fonster). The construction examples and supplier guides illustrate common practice; they are not legislation or a substitute for project-specific details.

Useful supplier references:

- [Derome timber catalogue](https://www.derome.se/handla-online/produkter/traeprodukter) - verify stock sections, lengths and quotes.
- [Byggmax window module guide](https://www.byggmax.se/montera-fonster) - understand nominal opening sizes.
- [Benders Palema](https://www.benders.se/sortiment/tak/betongtakpannor/palema/betongtakpanna-palema-2-kupig---0200xx/) and [Benders Exklusiv](https://www.benders.se/sortiment/tak/betongtakpannor/exklusiv/betongtakpanna-exklusiv-1-kupig---0100xx/) - check the tile systems represented.
- [Tile laying guide](https://docs.keskofiles.com/f/btt/ASSET_MISC_41480342) - verify pitch, gauge and overlap requirements for the actual project.
- [K-Bygg casting tubes](https://k-bygg.se/kategori/byggmaterial/block-sten-och-sand/gjutror) - check pier-form options; these do not establish foundation suitability.

---

## Development

### Architecture

Static HTML, CSS and JavaScript, with SVG drawings and browser storage. There is no backend or third-party runtime dependency.

| Files | Responsibility |
| --- | --- |
| [index.html](./index.html), [css/](./css/) | Page structure, controls and styling. |
| [js/main.js](./js/main.js), [js/designer.js](./js/designer.js), [js/controls.js](./js/controls.js) | Startup, controls, validation, geometry and drawing. |
| [js/framing.js](./js/framing.js), [js/windows.js](./js/windows.js) | Shared framing layout and window drawing details. |
| [js/bom.js](./js/bom.js), [js/roofing.js](./js/roofing.js), [js/derome.js](./js/derome.js) | Lumber takeoff, roof calculations and catalogue data. |
| [js/construction-steps.js](./js/construction-steps.js) | Model-driven wall and roof framing drawings and dimensions. |
| [js/image-zoom.js](./js/image-zoom.js) | Accessible enlarged drawing preview and zoom controls. |
| [js/zoom-strokes.js](./js/zoom-strokes.js) | Preview stroke-width compensation during zoom. |
| [js/foundation.js](./js/foundation.js) | Shared pier layout geometry. |
| [js/bom-view.js](./js/bom-view.js) | Materials estimate workspace. |
| [js/drawings.js](./js/drawings.js), [js/drawing-svg.js](./js/drawing-svg.js) | Four sheet generators and shared SVG projection, layers, annotations and title blocks. |
| [js/drawings-view.js](./js/drawings-view.js), [js/permit-settings.js](./js/permit-settings.js), [css/drawings.css](./css/drawings.css) | Sheet selector, permit settings, and A3 print layout. |
| [js/storage.js](./js/storage.js) | Settings persistence and export. |
| [js/app.bundle.js](./js/app.bundle.js) | Generated browser bundle loaded by the app. |

esbuild bundles ES modules into a classic script so the app also works directly from disk. The generated bundle is checked in; do not edit it by hand.

Geometry uses slab-local coordinates: x from the door side to the window side, y away from the house and z above the slab. The displayed X axis points in the opposite direction, toward the door side. Ground level is at the slab bottom plus its configured depth below ground. The slab starts at the basement face, or the façade if there is no concrete base. With a base, the upper façade and roof's rear support are forward by the basement recession. The roof ends at the slab front plus the configured overhang. House measurements are converted from the fixed house origin. Shared framing calculations feed drawings and estimates.

### Local setup and build

Install Git and a current Node.js LTS release with npm, then:

```sh
git clone https://github.com/doulaiz/farstu.git
cd farstu
npm ci
npm run build
```

Open [index.html](./index.html) in a browser. Re-run `npm run build` after changing JavaScript source, then reload the page. Commit the regenerated bundle along with its source changes.

[package.json](./package.json) defines only `build`; there are no start, test or watch scripts.

### Serve the app for browser regression tests

Tests import source modules and require HTTP. From the repository directory:

```sh
npx --yes http-server@14.1.1 . -a 127.0.0.1 -p 8000 -c-1
```

This downloads the server tool if needed. Open [the local app](http://127.0.0.1:8000/index.html); stop the server with **Ctrl+C**.

Run these browser suites **one at a time** and check the final `PASS` result. Keep the application test tab focused so its real focus interactions can run; it waits for focus if needed.

| Local suite | Coverage |
| --- | --- |
| [Application](http://127.0.0.1:8000/tests/application.html) | Camera, framing, flashing, validation, storage, quotes, interactions, and drawing scales, warnings and print setup. |
| [Roofing](http://127.0.0.1:8000/tests/roofing.html) | Roof geometry, views and schedules. |
| [Door](http://127.0.0.1:8000/tests/door.html) | Glazing, animation, occlusion and persistence. |

Use a test-only origin or browser profile: suites temporarily replace and restore settings and quotes. Do not edit another designer tab on that origin while tests run. After JavaScript changes, also check the app directly from disk.

### Publish on GitHub Pages

1. Push the HTML, CSS, JavaScript and rebuilt bundle to the repository.
2. In the repository's **Settings > Pages**, choose **Deploy from a branch**.
3. Select **master** and **/ (root)**, then save.
4. Wait for the Pages deployment to finish and check <https://doulaiz.github.io/farstu/index.html>.

Pages serves the checked-in files; no deployment build is needed.
