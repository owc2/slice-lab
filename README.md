# Slice Lab

Draw a cross-section and watch a virtual scanner reconstruct it from projections.

## Quick start

Download the repository, extract it and open `index.html` in a modern browser. Everything runs locally. No build, API key or network connection required.

## Experiment

Start with two views at 180°. Several different images can have identical horizontal and vertical sums. Add views, then cut the angular span and compare the root mean square error (RMSE) against the known source. Drag to edit the source or switch to the eraser.

## Model

Each pixel contributes to the nearest detector bin. For each view, the solver projects its estimate, divides each ray residual by its pixel count, then adds 80% of that correction to each contributing pixel and clips negative values. This is a relaxed algebraic reconstruction with a nonnegativity constraint.

The display stretches the sinogram to a square. The simulation uses identical forward and inverse geometry, without attenuation physics or measurement noise. It is for teaching only.

## Tests

Run `node --test test.cjs` with Node.js 20 or later. The numerical routines in `app.js` can also be imported directly from Node.

Built with OpenAI Codex.

