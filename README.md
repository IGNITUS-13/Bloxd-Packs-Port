# Bloxd Packs Port

Browser tool to port Minecraft Java texture-pack resources into a Bloxd.io pack layout. Everything runs locally in your browser.

**Live page:** https://ignitus-13.github.io/Bloxd-Packs-Port/

## Current behavior

- Copies compatible block/item textures into `textures/`.
- Builds item **GLB** models only when the name has a confirmed Bloxd equivalent.
- GLB generator: **pixel extrusion** (Minecraft-style), node `scale` (not `matrix`), no `COLOR_0` — compatible with current Bloxd / [bloxdpackfix](https://bloxdpackfix.pages.dev/) rules.
- Java `panorama_0`…`5` export to `skyBoxes/default/{px,nx,py,ny,pz,nz}.png`.
- Optional equirectangular 2:1 sky panoramas → cubemap faces.
- Optional sample `css/ported-interface.css`.

## Limits

- Only confirmed Bloxd texture/model names are mapped.
- GLBs are automatic approximations, not hand-authored Bloxd models.
- Minecraft GUI sprites are not converted to Bloxd inventory CSS.

## Usage

1. Open the live page (or `index.html` locally).
2. Drop a Minecraft Java pack ZIP.
3. Set **Pack name** (this becomes the download filename: `Pack-Name-bloxd.zip`).
4. Convert and download.

## Output structure

- `textures/`
- `models/`
- `css/` (optional)
- `skyBoxes/default/` when a compatible sky is detected
