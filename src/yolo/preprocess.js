import { Tensor } from 'onnxruntime-react-native';
import RNFS from 'react-native-fs';
import { Image } from 'react-native';
import jpeg from 'jpeg-js';

const INPUT_SIZE = 640;

export async function preprocessImage(imageUri) {
  const { origW, origH } = await getImageSize(imageUri);

  // Đọc file ảnh dạng base64
  const cleanUri = imageUri.replace('file://', '');
  const base64 = await RNFS.readFile(cleanUri, 'base64');

  // Decode base64 → binary buffer
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  // Decode JPEG → RGBA pixel array
  const decoded = jpeg.decode(bytes, { useTArray: true });
  // decoded.data = Uint8Array RGBA, decoded.width, decoded.height

  // Resize về INPUT_SIZE x INPUT_SIZE (bilinear)
  const resized = resizeBilinear(
    decoded.data, decoded.width, decoded.height,
    INPUT_SIZE, INPUT_SIZE
  );

  // RGBA CHW Float32 normalize [0,1]
  const float32Data = rgbaToChwFloat32(resized, INPUT_SIZE, INPUT_SIZE);

  const tensor = new Tensor('float32', float32Data, [1, 3, INPUT_SIZE, INPUT_SIZE]);

  return { tensor, origW, origH };
}

// ── Helpers ──────────────────────────────────────────────

function getImageSize(uri) {
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ origW: width, origH: height }),
      () => resolve({ origW: INPUT_SIZE, origH: INPUT_SIZE }),
    );
  });
}

/**
 * Bilinear resize RGBA buffer
 */
function resizeBilinear(srcData, srcW, srcH, dstW, dstH) {
  const dst = new Uint8Array(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      const srcX = x * xRatio;
      const srcY = y * yRatio;

      const x0 = Math.floor(srcX);
      const y0 = Math.floor(srcY);
      const x1 = Math.min(x0 + 1, srcW - 1);
      const y1 = Math.min(y0 + 1, srcH - 1);

      const dx = srcX - x0;
      const dy = srcY - y0;

      const dstIdx = (y * dstW + x) * 4;

      for (let c = 0; c < 3; c++) {
        const top = srcData[(y0 * srcW + x0) * 4 + c] * (1 - dx)
                  + srcData[(y0 * srcW + x1) * 4 + c] * dx;
        const bot = srcData[(y1 * srcW + x0) * 4 + c] * (1 - dx)
                  + srcData[(y1 * srcW + x1) * 4 + c] * dx;
        dst[dstIdx + c] = top * (1 - dy) + bot * dy;
      }
      dst[dstIdx + 3] = 255;
    }
  }

  return dst;
}

/**
 * RGBA Uint8 [H,W,4] → Float32 CHW [1,3,H,W] normalize [0,1]
 */
function rgbaToChwFloat32(rgbaData, width, height) {
  const size = width * height;
  const float32 = new Float32Array(3 * size);

  for (let i = 0; i < size; i++) {
    float32[0 * size + i] = rgbaData[i * 4 + 0] / 255.0; // R
    float32[1 * size + i] = rgbaData[i * 4 + 1] / 255.0; // G
    float32[2 * size + i] = rgbaData[i * 4 + 2] / 255.0; // B
  }

  return float32;
}