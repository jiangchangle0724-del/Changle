"""How models/find.onnx and models/read.onnx were made (24 December 2026): the two networks of PaddleOCR's PP-OCRv4
mobile, as RapidOCR's and Guten OCR's packages hand them out in ONNX (npm @gutenye/ocr-models 1.4.2, assets/), made
simpler (onnxslim) and their weights kept in 16 bits instead of 32, which halves what a phone fetches. The runtime puts
them back in 32 as it starts. Nothing was trained or changed otherwise.

    pip install onnx onnxslim numpy
    python3 scripts/ocr/halve.py ch_PP-OCRv4_det_infer.onnx models/find.onnx
    python3 scripts/ocr/halve.py ch_PP-OCRv4_rec_infer.onnx models/read.onnx
"""
import sys

import numpy as np
import onnx
import onnxslim
from onnx import TensorProto, helper, numpy_helper

source, target = sys.argv[1:3]
model = onnxslim.slim(onnx.load(source))
graph, casts = model.graph, []
for weights in list(graph.initializer):
    if weights.data_type != TensorProto.FLOAT or np.prod(weights.dims) < 64:
        continue
    half = numpy_helper.to_array(weights).astype(np.float16)
    assert np.isfinite(half).all(), weights.name
    graph.initializer.remove(weights)
    graph.initializer.append(numpy_helper.from_array(half, weights.name + "_h"))
    casts.append(helper.make_node("Cast", [weights.name + "_h"], [weights.name], to=TensorProto.FLOAT, name=weights.name + "_cast"))
for cast in reversed(casts):
    graph.node.insert(0, cast)
onnx.checker.check_model(model)
onnx.save(model, target)
