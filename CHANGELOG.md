# Changelog

## 0.7.0 (unreleased)

- RDH Resolution Calculator: append an IMAGE output, resize connected IMAGE batches proportionally with native Lanczos and minimal centered replicated-edge padding, without cropping or stretching, and return the original tensor if dimensions match.
- Preserve the original integer output slots, controls, node ID and calculator-only behavior; the new IMAGE output is empty without a connected IMAGE input.

## 0.6.1

- RDH Prompt: multiline text input with unchanged STRING output.
- RDH Resolution Calculator: pixel budget, aspect ratios, local reference drag and drop, optional IMAGE input and live size preview.
- RDH Performance Monitor: server-side sampled memory and swap activity, execution timeline, per-node timings and report export.
- Initial public release candidate: three nodes.
