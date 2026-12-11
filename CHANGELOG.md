# Changelog

## 0.7.0 (unreleased)

- Use plain registered node names and category; render the bundled RDH logo in supported ComfyUI UI surfaces including Properties, search, library, error card titles and canvas. Migrate legacy default titles without changing custom titles or node IDs. Do not substitute red-circle glyphs on asset failure.
- RDH Resolution Calculator: append an IMAGE output, resize connected IMAGE batches proportionally with native Lanczos and minimal centered replicated-edge padding, without cropping or stretching, and return the original tensor if dimensions match.
- Preserve the original integer output slots, controls, node ID and calculator-only behavior; the new IMAGE output is empty without a connected IMAGE input.

## 0.6.1

- RDH Prompt: multiline text input with unchanged STRING output.
- RDH Resolution Calculator: pixel budget, aspect ratios, local reference drag and drop, optional IMAGE input and live size preview.
- RDH Performance Monitor: server-side sampled memory and swap activity, execution timeline, per-node timings and report export.
- Initial public release candidate: three nodes.
