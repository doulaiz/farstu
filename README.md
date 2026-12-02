# Farstu Designer

Plan an enclosed entrance porch (*farstu*) against an existing house: explore the design, estimate materials, and produce preliminary drawings for discussion with the municipality.

## Using the app

### Open the planner

**[Open Farstu Designer on GitHub Pages](https://doulaiz.github.io/farstu/index.html)**

Alternatively, extract the [project ZIP](https://github.com/doulaiz/farstu/archive/refs/heads/master.zip) and open [index.html](./index.html) in your browser. Keep the accompanying folders together; no installation is needed.

### The four workspaces

Use the buttons at the top to switch workspaces; all share the same design.

| Workspace | What it is for |
| --- | --- |
| **Designer** | Set dimensions and explore the porch in 3D, elevations and Top view. |
| **Lumber BOM & prices** | Review a lumber bill of materials, cut lists, stock matches and a separate roofing and drainage schedule. Enter supplier quotes to estimate costs. |
| **Drawings** | Review four preliminary Swedish drawing sheets and print them as an A3 PDF. |
| **Wall framing** | Review the three model-driven wall-frame elevations and their key dimensions. |

#### Designer

Start with the existing house, then size the porch. Lengths use whole millimetres; calculated geometry retains its precision. Angles, areas and prices can show decimals. Older fractional dimensions are rounded on loading, with a notice.

1. **Existing house:** enter the wall, cladding, entry and window measurements. Window centres use the ground-level origin below the left edge of the left main window, facing the house. The left main centre follows its width; the right follows the clear window gap. House sills are above ground; basement sills are above the concrete base bottom. Check the assumed dimensions and positions of all five house and four basement windows. Existing cladding dimensions are independent of the porch boards, but spacing is shared.
2. **Foundation:** set the slab width, length, thickness and bottom depth below ground, then choose a pier grid, diameter and depth, or **No piers** (the default). The slab depth defaults to 1 mm and must be a positive whole number smaller than the thickness, leaving part of the slab above ground. Changing it does not change slab thickness. Width runs across the front; length runs from the basement face (or the façade if there is no concrete base). The foundation requires verification even without piers.
3. **Openings:** configure the left-side door and the front and right windows. Window sizes describe rough openings, not finished frames. Bottom clearance is above the slab; left clearance is from the inside corner of the clear wall span as viewed from outside (the left wall for the front window, the front wall for the right). Choose door glazing, handing, window muntins and shared opening trim. Bargeboards use the trim colour.
4. **Walls:** choose wall thickness, cladding, framing sections and spacing. Each window has doubled studs beneath both sill ends; its bottom clearance must exceed twice the stud width.
5. **Roof:** choose standing-seam metal or concrete tiles, pitch, total width and overhangs. Left and right overhangs need not be equal. Tile covering includes a schematic timber-capped verge detail and corresponding schedule allowances. Adjust the height of the roof-to-house standing flashing (*ståndskiva*); a warning appears if it or its apron touches an existing house window or its surround.

Use the drawing controls to inspect your design:

- **3D, Front, Left, Right and Top view** show different projections. Left-drag the 3D view or focus it and use the arrow keys to orbit around the porch. Middle-drag or hold **Shift** while left-dragging or using the arrow keys to pan without rotating. The axis indicator points X toward the left side, Y away from the house, and Z upward. From behind the house, the wall and downspout are hidden but the grey foyer remains visible. The slab and piers are hidden when the camera is underground. View buttons smoothly recenter the drawing while animating toward the selected projection, unless reduced motion is enabled. The 3D entry is schematic: its opening height follows the porch door, limited by the house wall height.
- **Top view** shows the existing wall up to 1 m beyond either side of the slab, limited by the house wall, and the configured entry. Its two stair runs each have two schematic 250 mm deep treads; verify actual dimensions and requirements. The slab meets the basement face, while the upper wall projects by the recession. The green roof footprint extends from the façade to the front overhang; flashing and gutter are hidden. The 900 mm deep hedge band is schematic.
- **Property line** is a schematic Designer overlay. Set its distance from the façade under Existing house. It appears in 3D, Top and side views, but it does not set the boundary distances on the A-1 site plan.
- **Roof preset** switches between the finished roof, rafters and ledger, and a hidden roof. In **Wall, roof & ceiling layers**, turn off the covering and underlay to see the individual wood pieces or turn off the ceiling lining to see the ceiling battens. Layer visibility does not change the estimate. Top view remains a floor plan.
- **Open door / Close door** animates the door where visible.
- **Hide ground / Show ground** toggles the ground and vertical roof-footprint projection, which is not a sunlight simulation. In 3D, the ground, footprint and property line are hidden automatically when viewed from below, without changing the camera position or the toggle. Elevations show the footprint edge-on as a green ground segment.
- Open a parameter section or focus a dimension for temporary measurement arrows. Use the **mouse wheel** over the 3D drawing to zoom up to 12×, or **Alt + mouse wheel** in the other views to zoom up to 4×. Press **R** to reset the camera and zoom when not typing.
- Click a Wall framing elevation, or focus it and press **Enter**, for an enlarged preview.

Zoom keeps drawing line widths constant in the preview.

Invalid dimensions are highlighted; correct them to update the drawing and estimates. Normally the last valid design remains visible. The flashing-contact warning is advisory and does not block editing.
Separate opening warnings flag omitted or clipped schematic flashings and insufficient room for the modeled header, top plate or jamb studs. These are geometric checks, not evidence that the details are weatherproof or structurally adequate.

#### Lumber BOM & prices

Expand cut lists and follow **Derome article** links to check stock and request prices. Enter lumber quotes in **SEK per piece or per metre**, and roofing and drainage quotes in **SEK per displayed unit**. Check substitutions and unmatched cuts; the quoted subtotal can be incomplete. Use the same VAT basis throughout: unquoted delivery and taxes are not added. Review the separate roof schedule and **Window installation items to quote separately** before budgeting.

#### Drawings

The four A3 SVG sheets follow the latest valid Designer model. If an edit is invalid, the last valid set remains visible and exports are disabled.

Select a drawing in the toolbar or on the sheet. Zoom and pan with the controls, mouse, touch or keyboard; **Ctrl + mouse wheel** over a drawing zooms under the pointer. Drawings stay fully visible while they fit in their preview area; pan to see the edges of larger views. **Reset sheet zoom** restores the selected sheet. PDF and SVG exports retain their original scales and positions.

| Sheet | Contents | Scale |
| --- | --- | --- |
| **A-1 Situationsplan** | Schematic plot and house, boundary distances, north arrow and model slab area | 1:400 |
| **A-2 Planritning & grundplan** | Openings, door swing, roof outline, concrete slab, piers and entry step | 1:100 / 1:50 |
| **A-3 Fasadritningar** | Three affected elevations with roof heights and existing/proposed grade | 1:100 |
| **A-4 Sektionsritning & konstruktionsdetaljer** | Section, frost-depth comparison and schematic house-connection and pier details | 1:50 / 1:20 |

The existing house roof is schematic; the front elevation assumes its ridge runs parallel to the façade.

1. Set the address, property ID, drawn-by name, orientation, boundary distances from slab edges, house dimensions, ground offsets relative to finished floor (FG), frost depth and snow load under **Site & Permit Details**. Blank measurements use the displayed assumptions; blank ground offsets follow the Designer slab depth, while entered offsets remain independent.
2. Before submitting, use the **KONTROLLERAS** clouds and **Komplettering** notes to identify what still needs verification. Replace the sketch with the municipality's required base map and verify actual boundary distances, roof projections and gross/open area (BTA/ÖA). The slab area is not a BTA calculation. The 4.5 m check uses distances from the slab and neither grants approval nor implies neighbour consent.
3. Choose **Download All Sheets as PDF** to print all four sheets, regardless of which is selected. In the browser dialog, choose **Save as PDF**, **A3 landscape**, **100% / actual size**, and turn off headers and footers. Check the printed scale bar. **Download All Sheets as SVG** downloads four separate A3 SVG files; allow multiple downloads if the browser asks.

#### Wall framing

The three exterior elevations share the Designer's framing and opening rules. They show wall and opening dimensions, stud lengths and spacing, side-wall slope, and paired sill studs. Headers and sills are schematic: structural doubling, blocking, member sizes and permanent connections are not verified. Click an elevation or focus it and press **Enter** for an enlarged preview.

### Keeping your work

Settings and quotes are saved in the current browser when storage is available, not in a cloud account. Other browsers, devices and site addresses have separate storage.

**Export settings** downloads a Designer record, but there is **no import feature**. **Reset** restores Designer defaults. Site & Permit Details save separately in this browser and are not included in the Designer export or reset. Read any storage or migration notices when opening saved designs.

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
| [js/construction-steps.js](./js/construction-steps.js) | Model-driven wall-frame elevations and key dimensions. |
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
