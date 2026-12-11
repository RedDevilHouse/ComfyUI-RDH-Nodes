"""Resolution IMAGE regressions, with a stubbed native resize and optional ComfyUI smoke test."""
import sys
import types
import unittest
from unittest.mock import Mock, patch

from nodes import RDHResolutionCalculator, calculate_resolution, calculate_image_geometry


class ShapeOnlyImage:
    def __init__(self, shape):
        self.shape = tuple(shape)
        self.ndim = len(shape)

    def movedim(self, source, destination):
        dims = list(self.shape)
        value = dims.pop(source)
        dims.insert(destination % self.ndim, value)
        return ShapeOnlyImage(dims)


def resize_stub(samples, width, height, method, crop):
    return ShapeOnlyImage((samples.shape[0], samples.shape[1], height, width))


class TestImageReference(unittest.TestCase):
    def setUp(self):
        self.node = RDHResolutionCalculator()
        self.args = (985088, 'Custom', 13, 19, '16')
        self.resize = Mock(side_effect=resize_stub)
        comfy = types.ModuleType('comfy')
        utils = types.ModuleType('comfy.utils')
        comfy.utils = utils
        utils.common_upscale = self.resize
        self.pad = Mock(side_effect=lambda samples,padding,mode: ShapeOnlyImage((
            samples.shape[0],samples.shape[1],samples.shape[2]+padding[2]+padding[3],
            samples.shape[3]+padding[0]+padding[1])))
        torch = types.ModuleType('torch')
        nn = types.ModuleType('torch.nn')
        functional = types.ModuleType('torch.nn.functional')
        torch.nn = nn
        nn.functional = functional
        functional.pad = self.pad
        modules = patch.dict(sys.modules, {'comfy': comfy, 'comfy.utils': utils,
            'torch': torch, 'torch.nn': nn, 'torch.nn.functional': functional})
        modules.start()
        self.addCleanup(modules.stop)

    def test_optional_socket_preserves_original_contract(self):
        contract = self.node.INPUT_TYPES()
        self.assertEqual(list(contract['required']), ['pixel_budget', 'aspect_ratio', 'ratio_width', 'ratio_height', 'multiple'])
        self.assertEqual(contract['optional']['image'][0], 'IMAGE')
        self.assertEqual(self.node.RETURN_TYPES, ('INT', 'INT', 'IMAGE'))
        self.assertEqual(self.node.RETURN_NAMES, ('width', 'height', 'image'))

    def test_depth_example_and_ui_metadata(self):
        result = self.node.calculate(*self.args, image=ShapeOnlyImage((1,1448,1014,3)))
        self.assertEqual(result['result'][:2], (832,1184))
        self.assertEqual(result['result'][2].shape, (1,1184,832,3))
        self.assertEqual(self.resize.call_args.args[1:],[829,1184,'lanczos','disabled'])
        self.assertEqual(self.pad.call_args.args[1],(1,2,0,0))
        self.assertEqual(self.pad.call_args.kwargs,{'mode':'replicate'})
        self.assertEqual(result['ui']['rdh_reference_size'], [{
            'width':1014,'height':1448,'output_width':832,'output_height':1184,
            'pixel_budget':985088,'multiple':16,
        }])

    def test_wire_overrides_preset_and_manual_components(self):
        for ratio, rw, rh in [('1:1',1,1), ('Custom',1,5), ('19:13',19,13)]:
            result = self.node.calculate(985088,ratio,rw,rh,'16',ShapeOnlyImage((2,1448,1014,3)))
            self.assertEqual(result['result'][:2], (832,1184))
            self.assertEqual(result['result'][2].shape, (2,1184,832,3))

    def test_4k_reference_changes_budget_not_input(self):
        image = ShapeOnlyImage((1,2160,3840,3))
        for budget in (985088,1048576,2073600):
            for multiple in ('8','16','32','64'):
                w,h,out = self.node.calculate(budget,'1:1',1,1,multiple,image)['result']
                self.assertEqual((w,h),calculate_image_geometry(budget,3840,2160,multiple)[:2])
                self.assertEqual(out.shape,(1,h,w,3))
        self.assertEqual(image.shape,(1,2160,3840,3))

    def test_manual_values_unchanged_after_wired_execution(self):
        expected = self.node.calculate(*self.args)
        self.assertEqual(expected,(816,1200,None))
        self.node.calculate(*self.args,image=ShapeOnlyImage((1,1448,1014,3)))
        self.assertEqual(self.node.calculate(*self.args),expected)
        self.assertNotEqual(self.node.calculate(985088,'Custom',14,19,'16'),expected)

    def test_invalid_images(self):
        for shape in [(),(1448,1014,3),(0,1448,1014,3),(1,0,1014,3),(1,1448,0,3),(1,1448,1014,0)]:
            with self.subTest(shape=shape),self.assertRaises(ValueError):
                self.node.calculate(*self.args,image=ShapeOnlyImage(shape))
        self.resize.assert_not_called()

    def test_budget_and_alignment_still_validated(self):
        image = ShapeOnlyImage((1,1448,1014,3))
        for budget,multiple in [(4095,'16'),(985088,'24'),(16777217,'16')]:
            with self.assertRaises(ValueError): self.node.calculate(budget,'1:1',1,1,multiple,image)
        self.resize.assert_not_called()

    def test_pixel_budget_example_and_native_arguments(self):
        image = ShapeOnlyImage((2,1024,1536,3))
        w,h,out = self.node.calculate(500000,'1:1',1,1,'32',image)['result']
        self.assertEqual((w,h),(864,576))
        self.assertEqual(out.shape,(2,576,864,3))
        self.assertEqual(w*h,497664)
        self.resize.assert_called_once()
        samples,*args = self.resize.call_args.args
        self.assertEqual(samples.shape,(2,3,1024,1536))
        self.assertEqual(args,[864,576,'lanczos','disabled'])
        self.assertEqual(image.shape,(2,1024,1536,3))

    def test_unchanged_size_returns_same_object(self):
        image = ShapeOnlyImage((2,576,864,3))
        w,h,out = self.node.calculate(497664,'1:1',1,1,'32',image)['result']
        self.assertEqual((w,h),(864,576))
        self.assertIs(out,image)
        self.resize.assert_not_called()

    def test_calculator_only_has_no_image_or_resize(self):
        self.assertEqual(self.node.calculate(500000,'3:2',1,1,'32'),(864,576,None))
        self.resize.assert_not_called()

    def test_padding_bounded_for_extreme_aspects(self):
        for width,height in [(1000,700),(700,1000),(6000,100),(100,6000),(1920,1080)]:
            for multiple in ('8','16','32','64'):
                w,h,cw,ch,pad = calculate_image_geometry(500000,width,height,multiple)
                self.assertEqual(w % int(multiple),0)
                self.assertEqual(h % int(multiple),0)
                self.assertLess(w-cw,int(multiple))
                self.assertLess(h-ch,int(multiple))
                self.assertEqual((pad[0]+pad[1],pad[2]+pad[3]),(w-cw,h-ch))
                self.assertLessEqual(abs(pad[0]-pad[1]),1)
                self.assertLessEqual(abs(pad[2]-pad[3]),1)
                self.assertLessEqual(abs(cw*height-ch*width),max(width,height)/2+1)

    def test_grayscale_native_squeeze(self):
        self.resize.side_effect = lambda samples,w,h,*args: ShapeOnlyImage((samples.shape[0],h,w))
        image = ShapeOnlyImage((2,1024,1536,1))
        # Simulate the native Lanczos grayscale output and its restored channel dimension.
        def unsqueeze(tensor,dim):
            dims = list(tensor.shape)
            dims.insert(dim,1)
            return ShapeOnlyImage(dims)
        with patch.object(ShapeOnlyImage,'unsqueeze',unsqueeze,create=True):
            result = self.node.calculate(500000,'1:1',1,1,'32',image)['result'][2]
        self.assertEqual(result.shape,(2,576,864,1))


class TestNativeResize(unittest.TestCase):
    def test_real_comfyui_batch(self):
        try:
            import torch
            from comfy.utils import common_upscale
        except ModuleNotFoundError as exc:
            self.skipTest(f'ComfyUI runtime unavailable: {exc}')
        image = torch.zeros((2,1024,1536,3),dtype=torch.float32)
        image[1].fill_(1)
        w,h,out = RDHResolutionCalculator().calculate(500000,'1:1',1,1,'32',image)['result']
        self.assertEqual((w,h),(864,576))
        self.assertEqual(tuple(out.shape),(2,576,864,3))
        self.assertEqual(out.dtype,image.dtype)
        self.assertEqual(out.device,image.device)
        self.assertTrue(torch.all(out[0] == 0))
        self.assertTrue(torch.all(out[1] == 1))
        self.assertEqual(tuple(image.shape),(2,1024,1536,3))
        # Padded case: the constant batch values must extend all the way to the new edges.
        other = torch.zeros((2,700,1000,3),dtype=torch.float32)
        other[1].fill_(1)
        w,h,cw,ch,padding = calculate_image_geometry(500000,1000,700,'32')
        out = RDHResolutionCalculator().calculate(500000,'1:1',1,1,'32',other)['result'][2]
        self.assertEqual(tuple(out.shape),(2,h,w,3))
        self.assertTrue(any(padding))
        self.assertTrue(torch.all(out[0] == 0))
        self.assertTrue(torch.all(out[1] == 1))


if __name__ == '__main__': unittest.main()
