# Slice Lab

Draw a cross-section and watch a virtual scanner reconstruct it from projections.

## Quick start

Download the repository, extract it and open `index.html` in a modern browser. Everything runs locally. No build, API key or network connection required.

## Experiment

Start with two views at 180°. Several different images can have identical horizontal and vertical sums. Add views, then cut the angular span and compare the root mean square error (RMSE) against the known source. Drag to edit the source or switch to the eraser.

For a side-by-side comparison, load the phantom, choose 90 views over 180° and set four iterative passes. Expect RMSE near 0.0330 for the iterative image and 0.0846 for filtered back-projection. Drop to 28 views and compare the streaks. Changing the pass count affects only the iterative image. Each result has its own PNG download.

## Model

Each pixel contributes to the nearest detector bin. For each view, the solver projects its estimate, divides each ray residual by its pixel count, then adds 80% of that correction to each contributing pixel and clips negative values. This is a relaxed algebraic reconstruction with a nonnegativity constraint.

Filtered back-projection uses the same detector sums. It convolves each row with a discrete [Ram-Lak ramp filter](https://pmc.ncbi.nlm.nih.gov/articles/PMC4341983/), interpolates between detector centers and weights each view by its angular step in radians. The sampled angles start at zero and exclude the end of the span. Missing angles contribute nothing. Nearest-bin sampling in this simulator can amplify streaks, so these errors describe this model and image only.

Both reconstructions use the same 0–1 display scale. PNGs use the displayed colors. RMSE includes negative values and values above one before display clipping.

The display stretches the sinogram to a square. The simulation uses parallel rays, without attenuation physics or measurement noise. It is for teaching only.

## Tests

Run `node --test test.cjs` with Node.js 20 or later. The numerical routines in `app.js` can also be imported directly from Node.

Built with OpenAI Codex.

