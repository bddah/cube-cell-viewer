# Cube Cell Viewer

Explore cubic crystal directions, plane intersections and ferroelectric domain walls in an offline 3D viewer. Compare orientations on a stereogram, calculate switching angles and export figures or domain-pair tables.

![Two intersecting planes and their common direction in Cube Cell Viewer](docs/viewer.png)

**[Download the standalone HTML](https://github.com/bddah/cube-cell-viewer/raw/main/cube.html)** (save the file, then open it in a browser). [Практические примеры на русском](docs/examples-ru.md).

## Quick start

Open [cube.html](./cube.html) locally in a WebGL-enabled browser. The file embeds Three.js and works offline. Choose **Open** and select [111O_all.json](./111O_all.json) to explore intersections of electrically neutral and mechanically compatible ferroelectric domain walls between orthorhombic polarization variants.

- Enter directions `[uvw]` or plane normals `(hkl)`. Compact notation uses one digit per component, e.g. `[-12-1]`. Separate larger numbers with spaces or commas, e.g. `[10,1,0]`. Components must be integers between -9999 and 9999, not all zero.
- The cubic cell spans [-1,1] on each axis. Planes use `hx + ky + lz = n`. Set **Offset n** to zero for a central section. Signed distance from the origin is `n / sqrt(h² + k² + l²)`. Only positive-area sections and positive-length intersection lines are shown.
- Choose Vector or Plane, then enter `<110>` or `{110}` (or check **Generate cubic family**). Cubic permutations and sign changes give 12 directions or 6 central planes. At nonzero n, opposite normals produce distinct parallel planes. Undo removes the batch in one step. **Overline negative indices** changes list notation, not the editor or custom labels. Pair directions are reduced integer cross products in list order. Hiding either plane hides their intersection.
- Vector length can follow the indices, be normalized or end at the cube surface. Angles use the original indices. Vector angles are directed-vector separations (0–180°); plane and mixed angles are acute or right (0–90°).
- **View** looks from the chosen direction toward the center. **Reset** resets framing and zoom. **Export PNG** saves the viewport at twice its CSS dimensions.
- **Save JSON** stores geometry, visibility, camera and display settings. **Open** accepts legacy projects or version 2 (up to 500 vectors, 100 planes, 128 characters per label and 5 MB per file). Undo/Redo covers the last 50 project changes, including imports, not standalone camera movements.

## Stereogram

Switch between the 3D view and the stereogram using the header. The projection follows object visibility, not camera rotation. Select the upper or lower hemisphere; +X is right and +Y is up. Plane poles and great circles represent orientations, independent of offset. Toggle the Wulff net and export the current projection as SVG.

## Domain analysis

Select a pseudocubic phase, a wall normal and a positive spontaneous polarization magnitude in C/m². The default 1 is illustrative, not a measured material value. Each unordered pair appears once. For the listed order A to B the normal points from A to B, ΔP = P_B − P_A and bound surface charge σᵦ = −ΔP · n̂. Reversing the normal alone reverses the charge. The neutral filter uses the exact integer dot product for equal magnitudes. The independent mechanical filter tests whether the tangential block of Δε vanishes in linear elasticity (relative tolerance 1e-10). In the pseudocubic frame, with signed variant components vᵢ ∈ {0, ±1}, εᵢᵢ = D vᵢ² and εᵢⱼ = S vᵢvⱼ for i ≠ j, up to a shared isotropic term. S is tensor shear, not engineering shear. D = S = 1 is an illustrative ratio, not a material fit.

**Strain model & cut traces → Find walls** searches primitive integer normals up to the specified index limit for all pairs meeting both conditions. This bounded search misses irrational or higher-index normals. Equal-strain pairs have no mechanical orientation constraint and are excluded from this search, but can be tested for any fixed normal above. Click a wall to set its normal or add the cut and one representative vector per trace axis. Opposite directions count once.

Select a pair in the table and add both directions and the central wall to the project. Arrow lengths follow the viewer's direction settings, not Pₛ. CSV includes the current filtered rows, direction indices, normal, angle, polarization jump and charge. Save the CSV separately: JSON saves scene objects, not analysis controls.

## Development

Edit `src/`, not the generated `cube.html`. With Node.js 20+:

```sh
npm ci
npm test
npm run build
```

The build bundles the app, Three.js and OrbitControls into a single HTML file. No server or npm installation is required to use it.
