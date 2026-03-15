const INPUT_SIZE = 640;
const CONF_THRESHOLD = 0.45;  // tăng lên 0.6 nếu muốn chính xác hơn
const IOU_THRESHOLD = 0.5;
const PERSON_CLASS_ID = 0;    // index 0 = 'person' trong COCO
const PERSON_ONLY = true;     // đổi false nếu muốn detect tất cả

/**
 * COCO 80 classes — thay bằng classes của model custom nếu cần
 */
export const CLASS_NAMES = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train',
  'truck', 'boat', 'traffic light', 'fire hydrant', 'stop sign',
  'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow',
  'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag',
  'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball', 'kite',
  'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket',
  'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana',
  'apple', 'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza',
  'donut', 'cake', 'chair', 'couch', 'potted plant', 'bed', 'dining table',
  'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone',
  'microwave', 'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock',
  'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush',
];

/**
 * Parse output YOLOv8: shape [1, 84, 8400]
 * 4 bbox coords (cx,cy,w,h) + 80 class scores
 * Scale boxes về kích thước ảnh gốc
 */
export function parseYoloOutput(outputTensor, origW, origH) {
  const data = outputTensor.data;
  const numBoxes = outputTensor.dims[2];       // 8400
  const numFeatures = outputTensor.dims[1];    // 84

  const boxes = [];

  for (let i = 0; i < numBoxes; i++) {
    let maxScore = 0;
    let classId = 0;

    for (let c = 4; c < numFeatures; c++) {
      const score = data[c * numBoxes + i];
      if (score > maxScore) {
        maxScore = score;
        classId = c - 4;
      }
    }

    // ── Lọc chỉ lấy người ──────────────────────────
    if (PERSON_ONLY && classId !== PERSON_CLASS_ID) continue;
    // ───────────────────────────────────────────────

    if (maxScore < CONF_THRESHOLD) continue;

    // cx, cy, w, h (relative to INPUT_SIZE)
    const cx = data[0 * numBoxes + i];
    const cy = data[1 * numBoxes + i];
    const bw = data[2 * numBoxes + i];
    const bh = data[3 * numBoxes + i];

    // Scale về ảnh gốc
    const scaleX = origW / INPUT_SIZE;
    const scaleY = origH / INPUT_SIZE;

    boxes.push({
      x1: (cx - bw / 2) * scaleX,
      y1: (cy - bh / 2) * scaleY,
      x2: (cx + bw / 2) * scaleX,
      y2: (cy + bh / 2) * scaleY,
      confidence: maxScore,
      classId,
      label: 'person',
      count: null, // sẽ gán sau
    });
  }

  const result = nonMaxSuppression(boxes, IOU_THRESHOLD);

  // Gán số thứ tự: Person 1, Person 2, ...
  result.forEach((box, i) => {
    box.label = `Person ${i + 1}`;
  });

  return result;
}

// ── Helpers ──────────────────────────────────────────────

function iou(a, b) {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);

  const interArea = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const aArea = (a.x2 - a.x1) * (a.y2 - a.y1);
  const bArea = (b.x2 - b.x1) * (b.y2 - b.y1);

  return interArea / (aArea + bArea - interArea + 1e-6);
}

function nonMaxSuppression(boxes, threshold) {
  const sorted = [...boxes].sort((a, b) => b.confidence - a.confidence);
  const result = [];

  for (const box of sorted) {
    if (result.every(kept => iou(kept, box) < threshold)) {
      result.push(box);
    }
  }

  return result;
}