import { useState, useEffect, useCallback, useRef } from 'react';
import { loadYoloModel } from './modelLoader';
import { preprocessImage } from './preprocess';
import { parseYoloOutput } from './postprocess';

/**
 * Hook chính để sử dụng YOLOv8 trong component
 *
 * Usage:
 *   const { isReady, detect, detections, isProcessing } = useYolo();
 */
export function useYolo() {
  const [isReady, setIsReady] = useState(false);
  const [detections, setDetections] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const processingRef = useRef(false);

  // Load model khi mount
  useEffect(() => {
    loadYoloModel()
      .then(() => setIsReady(true))
      .catch(err => {
        console.error('❌ Load model failed:', err);
        setError(err.message);
      });
  }, []);

  /**
   * Chạy detection trên 1 ảnh từ URI
   * @param {string} imageUri - URI của ảnh
   * @returns {Array} mảng detections
   */
  const detect = useCallback(async (imageUri) => {
    if (!isReady || processingRef.current) return [];

    processingRef.current = true;
    setIsProcessing(true);
    setError(null);

    try {
      const session = await loadYoloModel();

      // Tiền xử lý ảnh
      const { tensor, origW, origH } = await preprocessImage(imageUri);

      // Chạy inference
      const feeds = { [session.inputNames[0]]: tensor };
      const results = await session.run(feeds);

      // Parse output
      const outputTensor = results[session.outputNames[0]];
      const boxes = parseYoloOutput(outputTensor, origW, origH);

      setDetections(boxes);
      return boxes;
    } catch (err) {
      console.error('❌ Detection error:', err);
      setError(err.message);
      return [];
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [isReady]);

  const clearDetections = useCallback(() => {
    setDetections([]);
  }, []);

  return {
    isReady,
    detect,
    detections,
    isProcessing,
    error,
    clearDetections,
  };
}