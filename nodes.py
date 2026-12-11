"""RDH utility nodes. Pure Python; no additional dependencies."""
from math import sqrt, floor, gcd

VERSION = "0.7.0"
CATEGORY = "🔴 Red Devil House"

PRESETS = ("Custom", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "13:19", "19:13", "21:9")
ALIGNMENTS = ("8", "16", "32", "64")


def calculate_resolution(pixel_budget, aspect_ratio, ratio_width, ratio_height, multiple):
    """Round each ideal dimension to the nearest multiple; ties round up.

    Pixel budget is a target, not a hard cap. No hidden clipping or rescaling.
    """
    if not isinstance(pixel_budget, int) or not 4096 <= pixel_budget <= 16_777_216:
        raise ValueError("Pixel budget must be an integer from 4096 to 16777216.")
    if aspect_ratio not in PRESETS or str(multiple) not in ALIGNMENTS:
        raise ValueError("Unknown aspect ratio or alignment.")
    if aspect_ratio != "Custom":
        ratio_width, ratio_height = map(int, aspect_ratio.split(":"))
    if any(not isinstance(v, int) or not 1 <= v <= 1000000 for v in (ratio_width, ratio_height)):
        raise ValueError("Custom ratio components must be integers from 1 to 1000000.")
    m = int(multiple)
    ratio = ratio_width / ratio_height
    w = floor(sqrt(pixel_budget * ratio) / m + 0.5) * m
    h = floor(sqrt(pixel_budget / ratio) / m + 0.5) * m
    if not (16 <= w <= 16384 and 16 <= h <= 16384):
        raise ValueError("Calculated dimensions must be between 16 and 16384 pixels. Change ratio or budget.")
    return w, h


def calculate_image_geometry(pixel_budget, width, height, multiple):
    """Fit proportionally within the legacy target, then align with minimal padding."""
    divisor = gcd(width, height)
    target_w, target_h = calculate_resolution(
        pixel_budget, "Custom", width // divisor, height // divisor, multiple)
    if target_w * height <= target_h * width:
        content_w = target_w
        content_h = max(1, (2 * height * target_w + width) // (2 * width))
    else:
        content_h = target_h
        content_w = max(1, (2 * width * target_h + height) // (2 * height))
    m = int(multiple)
    output_w = max(16, ((content_w + m - 1) // m) * m)
    output_h = max(16, ((content_h + m - 1) // m) * m)
    dx, dy = output_w - content_w, output_h - content_h
    if dx >= m or dy >= m:
        raise ValueError("Cannot align image within dimension limits without excessive padding.")
    return output_w, output_h, content_w, content_h, (dx // 2, dx - dx // 2, dy // 2, dy - dy // 2)


class RDHPrompt:
    CATEGORY = CATEGORY
    DESCRIPTION = "Red Devil House v0.7.0. Enter a text prompt. Passes text unchanged to a compatible encoder. Use a separate negative prompt if required by your workflow."
    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("prompt",)
    FUNCTION = "output_prompt"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"prompt": ("STRING", {"default": "", "multiline": True, "tooltip": "Text is passed unchanged to the connected encoder."})}}

    def output_prompt(self, prompt):
        return (prompt,)


class RDHResolutionCalculator:
    CATEGORY = CATEGORY
    DESCRIPTION = "Red Devil House v0.7.0. Choose a target pixel count and aspect ratio. Dimensions are rounded to the selected multiple and returned as integer width and height outputs. Manual ratio edits select Custom. Open or drop a local reference to set editable proportions. A connected IMAGE takes priority at execution and is resized proportionally with Lanczos and aligned using centered edge padding, without cropping or stretching. Without an input IMAGE, only the integer outputs are usable. Actual pixel count and aspect ratio may differ from the target."
    RETURN_TYPES = ("INT", "INT", "IMAGE")
    RETURN_NAMES = ("width", "height", "image")
    FUNCTION = "calculate"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "pixel_budget": ("INT", {"default": 1011712, "min": 4096, "max": 16777216, "step": 1, "tooltip": "Target pixel count, not a hard memory limit."}),
            "aspect_ratio": (list(PRESETS), {"default": "13:19", "tooltip": "Choose an aspect ratio or Custom."}),
            "ratio_width": ("INT", {"default": 13, "min": 1, "max": 1000000, "step": 1, "tooltip": "Custom width proportion."}),
            "ratio_height": ("INT", {"default": 19, "min": 1, "max": 1000000, "step": 1, "tooltip": "Custom height proportion."}),
            "multiple": (list(ALIGNMENTS), {"default": "16", "tooltip": "Round both dimensions to this pixel multiple."}),
        }, "optional": {"image": ("IMAGE", {"tooltip": "Use the connected image dimensions instead of the manual aspect ratio, and output the resized IMAGE."})}}

    def calculate(self, pixel_budget, aspect_ratio, ratio_width, ratio_height, multiple, image=None):
        if image is None:
            width, height = calculate_resolution(pixel_budget, aspect_ratio, ratio_width, ratio_height, multiple)
            return width, height, None
        # ComfyUI IMAGE is a BHWC tensor.
        shape = getattr(image, "shape", ())
        if len(shape) != 4 or any(int(v) <= 0 for v in shape):
            raise ValueError("Reference IMAGE must be a non-empty BHWC image batch.")
        h, w = int(shape[1]), int(shape[2])
        output_width, output_height, content_width, content_height, padding = calculate_image_geometry(
            pixel_budget, w, h, multiple)
        result = (output_width, output_height)
        if (w, h) == (content_width, content_height) and not any(padding):
            resized = image
        else:
            scaled = image.movedim(-1, 1)
            if (w, h) != (content_width, content_height):
                from comfy.utils import common_upscale
                scaled = common_upscale(scaled, content_width, content_height, "lanczos", "disabled")
                # Native Lanczos may squeeze a single-channel image.
                if scaled.ndim == 3 and int(shape[3]) == 1:
                    scaled = scaled.unsqueeze(1)
            if any(padding):
                from torch.nn.functional import pad
                scaled = pad(scaled, padding, mode="replicate")
            resized = scaled.movedim(1, -1)
        # A small execution result for the frontend; do not mutate saved manual widgets.
        return {"result": (*result, resized), "ui": {"rdh_reference_size": [{
            "width": w, "height": h, "output_width": result[0], "output_height": result[1],
            "pixel_budget": pixel_budget, "multiple": int(multiple),
        }]}}


class RDHPerformanceMonitor:
    CATEGORY = CATEGORY
    DESCRIPTION = "Live read-only monitoring of ComfyUI runs. System memory and swap are system-wide; RSS and GPU metrics refer to the server process. Peaks are sampled, not allocator high-water marks."
    RETURN_TYPES = ()
    FUNCTION = "monitor"
    OUTPUT_NODE = False

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}}

    def monitor(self):
        return ()
