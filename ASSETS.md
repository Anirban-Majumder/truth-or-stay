# Third-party files

Everything else in this repository (props, sounds, signs, stories) was made for it. Sound is synthesised in the browser.

## Characters

`public/models/characters/*.glb`: Quaternius, *Ultimate Animated Character Pack* (November 2019), **CC0 1.0**.
Original: <https://quaternius.com/packs/ultimatedanimatedcharacter.html>. The GLB conversions came from
<https://wellmota.github.io/tutory-personagens/quaternius-uac/>. `scripts/trim-characters.py` keeps only the animations the game uses;
costumes and colours are added at run time.

The dog (`pug.glb`) is from Quaternius, *Lowpoly Animated Farm Animal Pack*, **CC0 1.0**:
<https://opengameart.org/content/lowpoly-animated-farm-animal-pack>. The glTF copy came from
<https://github.com/gfxfundamentals/threejsfundamentals/tree/master/threejs/resources/models/animals>.

## Textures

`public/textures/*.webp`: from [ambientCG](https://ambientcg.com), **CC0 1.0** (<https://docs.ambientcg.com/license/>), converted to webp and
partly recoloured. `<name>` below stands for the colour map and its `-normal` map. The address of each is
`https://ambientcg.com/view?id=<source>`.

| File | Source |
| --- | --- |
| `planks` | Planks037A |
| `wood` | Wood066 |
| `boards` | WoodFloor051 |
| `fabric` | Fabric030 |
| `leather` | Leather014 |
| `checker` | Tiles074 |
| `tiles` | Tiles107 |
| `plaster` | PaintedPlaster017 |
| `peeling` | PaintedPlaster018, PaintedPlaster015 |
| `chips` | PaintedMetal012 |
| `cork` | Cork002 |
| `sand` | Ground054 |
| `earth` | Ground037 |
| `straw` | ThatchedRoof001A |

`stain` and `burnt` were generated for this project.

## Fonts

Installed from npm (`@fontsource/*`) and served with the game.

| Font | Licence |
| --- | --- |
| Rye | SIL Open Font License 1.1 |
| Caveat | SIL Open Font License 1.1 |
| Alegreya Sans | SIL Open Font License 1.1 |
| Special Elite | Apache License 2.0 |

## Libraries that ship to players

three.js (MIT), Rapier (Apache-2.0).
