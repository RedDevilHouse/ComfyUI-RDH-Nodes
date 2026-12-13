# RDH Resolution Calculator

[Back to README](../README.md)

The node calculates output width and height from a target pixel count and an aspect ratio. When a ComfyUI IMAGE is connected, it also returns that image resized to the calculated dimensions. It does not run a model.

## Controls

| Control | Meaning |
| --- | --- |
| `pixel_budget` | Target pixel count (width × height), 4,096–16,777,216. Default 1,011,712. |
| `aspect_ratio` | Preset or Custom. Editing a ratio component selects Custom. |
| `ratio_width`, `ratio_height` | Positive integer proportions, 1–1,000,000 each. |
| `multiple` | Width and height alignment: 8, 16, 32 or 64. Default 16. |
| `image` | Optional IMAGE input. Actual connected image dimensions take precedence at execution. |
| `width`, `height` | INT outputs for compatible size inputs; existing output slots are unchanged. |
| `image` (output) | Resized IMAGE batch; usable only with a connected IMAGE input. |

## Using an image

Open a local file with **Load reference**, or drop it anywhere on the calculator's dark workspace. Resize the node to enlarge the proportional output diagram. The Load reference button grows horizontally and up to twice its compact height; further height is allocated to the diagram. The entire dark workspace remains a drop target. The diagram fits the available width and height without a fixed maximum; its proportions always represent the calculated output. Its reduced integer aspect ratio fills the editable ratio fields. The file is read in the browser; this operation does not upload it or save it in the workflow.

Alternatively, connect a ComfyUI `IMAGE` output. The ratio fields are set to Custom and locked while connected. Pixel Budget and Multiple remain editable. Load Image updates the preview before execution when dimensions can be read; other sources may show a 16:9 preview until actual dimensions are available. At execution the backend reads the input tensor's shape, then fits the image proportionally within the legacy aligned target using ComfyUI's native Lanczos resize. It then rounds the content dimensions up to the alignment and fills the remaining border with replicated edge pixels, centered with at most one pixel of asymmetry. This avoids cropping and aspect-ratio stretching apart from unavoidable integer-pixel rounding. The full batch is retained. If the dimensions already match, the original tensor is returned unchanged. Lanczos uses ComfyUI's native CPU/Pillow conversion, which may quantize pixels; this is not a lossless resize. Disconnect the wire to keep the currently displayed proportions and edit them manually. If the source dimensions are not yet available, this retains the preview ratio.

The local browser reference only sets the aspect ratio; it does not supply an IMAGE tensor. With no connected IMAGE input, the node still returns width and height and the IMAGE output is empty. Do not connect that output downstream unless the input IMAGE is connected.

Example: a 1536 × 1024 IMAGE, Pixel Budget 500,000 and Multiple 32 produce 864 × 576 (497,664 pixels). Connect the resized IMAGE to an image encoder or other image input. Each axis has less than one alignment multiple of padding (for Multiple 32, at most 31 pixels total or 16 on one edge). The output canvas can be smaller than the legacy independently rounded target when that target would require excessive padding. The integer outputs describe the final canvas. The manual calculator is unchanged. The budget remains a target, not a hard cap. Edge padding is deterministic, not generative outpainting.

## Choosing a resize method

The IMAGE output uses ComfyUI's native Lanczos implementation, with crop disabled. When alignment requires padding, PyTorch repeats the outermost pixels and centers the content. The node does not sharpen with an AI model, invent details, or change JPEG/PNG compression settings. Native Lanczos can quantize pixels, so the resize is not lossless.

If you prefer another interpolation method or an explicit crop/pad policy, connect only the width and height outputs to a separate resize node. The IMAGE output is optional; the calculator's manual mode remains available. The final canvas dimensions may include padding, so resizing directly to them is not necessarily geometrically equivalent.

## Presets

At the default Pixel Budget of 1,011,712 and Multiple 16:

| Aspect ratio | Width × height | Pixels |
| --- | ---: | ---: |
| 1:1 | 1008 × 1008 | 1,016,064 |
| 2:3 | 816 × 1232 | 1,005,312 |
| 3:2 | 1232 × 816 | 1,005,312 |
| 3:4 | 864 × 1168 | 1,009,152 |
| 4:3 | 1168 × 864 | 1,009,152 |
| 4:5 | 896 × 1120 | 1,003,520 |
| 5:4 | 1120 × 896 | 1,003,520 |
| 9:16 | 752 × 1344 | 1,010,688 |
| 16:9 | 1344 × 752 | 1,010,688 |
| 13:19 | 832 × 1216 | 1,011,712 |
| 19:13 | 1216 × 832 | 1,011,712 |
| 21:9 | 1536 × 656 | 1,007,616 |

In manual calculator mode, the ideal dimensions are rounded independently to the nearest selected multiple, with halfway values rounded up. Both resulting dimensions must be between 16 and 16,384 pixels. The rounded area may be above or below the target, and the final aspect ratio may differ from the requested ratio. Small pixel budgets and large alignment multiples can produce substantial differences in the final aspect ratio or pixel count.

Pixel Budget is not a hard cap on pixels or memory usage. Actual memory requirements depend on the model, batch size, conditioning and system.
