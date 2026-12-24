# teeth.glb: source and licence

`teeth.glb` is a modified version of 3D scans of real dental casts.

- **Work:** Serial 3D Dental Models, version 1 (published 28 March 2020)
- **Authors:** Amir Abdi, Mahtab Nouri (University of British Columbia)
- **Source:** https://data.mendeley.com/datasets/bpnmf2vhsk/1, DOI [10.17632/bpnmf2vhsk.1](https://doi.org/10.17632/bpnmf2vhsk.1)
- **Licence:** Creative Commons Attribution 4.0 International ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))
- **Licence checked on the source page:** 24 December 2026
- **Files used:** upper and lower jaw of `Patient14-2008` and `Patient04-1998`

## Attribution is required

CC BY 4.0 allows commercial use and modification, but the credit must reach the people who receive the model.
Show this in the app (for example in Settings, About):

> 3D teeth model based on "Serial 3D Dental Models" by Amir Abdi and Mahtab Nouri,
> doi.org/10.17632/bpnmf2vhsk.1, licensed under CC BY 4.0
> (creativecommons.org/licenses/by/4.0). Modified.

Do not suggest that the authors or their university endorse the app.

## Changes made

- Teeth 1 to 7 of every quadrant and the gums come from `Patient14-2008`. The third molars and the gum around
  them come from the right side of `Patient04-1998`; the left ones are mirrored copies.
- Crowns separated from the gum, closed at the contacts, given short artificial roots; plaster flaws smoothed.
- Cast base removed; gums trimmed and rounded, palate extended backwards, tooth sockets modelled.
- Moved to the app's axes, triangle count reduced, colours and ambient occlusion added (the scans have no colour).

The tooth and gum outlines of the 2D chart (`src/components/chart2d/shapes.ts`) are drawn from this model, so the
same credit covers them.

The build scripts are in `tools/teeth-model`.
