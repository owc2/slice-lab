# Slice Lab

Draw a cross-section and watch a virtual scanner reconstruct it from projections.

## Quick start

Download the repository, extract it and open `index.html` in a modern browser. Everything runs locally. No build, API key or network connection required.

## Experiment

Start with two views at 180°. Several different images can have identical horizontal and vertical sums. Add views, then cut the angular span and compare the root mean square error (RMSE) against the known source. Drag to edit the source or switch to the eraser.

To paint with the keyboard, Tab to **Column** and **Row** under the source. Use the arrow keys to move the ring without painting. Positions run from 1 to 96 starting at the top left. Press Space or Enter on **Add here** to stamp the brush. Activate **Brush · Add** to switch to erase mode, then use **Erase here** at the same position to remove the mark. Both modes also work when dragging.

For a side-by-side comparison, load the phantom, turn noise off, choose 90 views over 180° and set four iterative passes. Expect RMSE near 0.0330 for the iterative image and 0.0846 for filtered back-projection. Drop to 28 views and compare the streaks. Changing the pass count affects only the iterative image. Each result has its own PNG download.

## When do extra passes help?

Load the phantom, keep 90 views at 180° and set **Noise σ** to 2%. Compare four passes with twelve on sample 1. The iterative RMSE rises from about 0.0712 to 0.0847 as the solver fits more noise. The filtered image stays at about 0.1030. With noise off, the iterative error falls from 0.0330 to 0.0177 over the same change. These values apply to this example.

The **Iterative RMSE by pass** chart shows the error after each completed pass, measured against the known source. Shorter bars mean less error. The scale resets to the largest error shown each time, so compare numeric values across runs. After finding the lowest error, move the pass slider back to that pass to view or save its image. A real scan would need a separate reference to measure this error.

**New noise sample** changes the random draw. **Load phantom** restores sample 1 while keeping the sliders. The same geometry and sample number reproduce the same noise pattern, so adjusting the pass count leaves the measurements unchanged.

## Model

Each pixel contributes to the nearest detector bin. For each view, the solver projects its estimate, divides each ray residual by its pixel count, then adds 80% of that correction to each contributing pixel and clips negative values. This is a relaxed algebraic reconstruction with a nonnegativity constraint.

Filtered back-projection uses the same detector sums. It convolves each row with a discrete [Ram-Lak ramp filter](https://pmc.ncbi.nlm.nih.gov/articles/PMC4341983/), interpolates between detector centers and weights each view by its angular step in radians. The sampled angles start at zero and exclude the end of the span. Missing angles contribute nothing. Nearest-bin sampling in this simulator can amplify streaks, so these errors describe this model and image only.

Both reconstructions use the same 0–1 display scale. PNGs use the displayed colors. RMSE includes negative values and values above one before display clipping.

The display stretches the sinogram to a square. The simulation adds optional seeded Gaussian noise to detector sums before either reconstruction. Its standard deviation is a percentage of the largest clean detector sum. A blank source therefore stays blank. Signed readings are retained for computation and negative readings appear dark in the sinogram. This simplified parallel-ray model omits attenuation physics and photon counting. It is for teaching only.

## Tests

Run `node --test test.cjs` with Node.js 20 or later. The numerical routines in `app.js` can also be imported directly from Node.
