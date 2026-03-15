import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Rect, Text as SvgText, G } from 'react-native-svg';

// Màu cho từng class (lặp lại nếu > 10 classes)
const COLORS = [
  '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#00C7BE',
  '#007AFF', '#5856D6', '#AF52DE', '#FF2D55', '#A2845E',
];

/**
 * Vẽ bounding boxes lên ảnh
 *
 * @param {Array}  detections    - mảng boxes từ useYolo
 * @param {number} imageWidth    - kích thước ảnh gốc (px)
 * @param {number} imageHeight   - kích thước ảnh gốc (px)
 * @param {number} displayWidth  - kích thước hiển thị trên màn hình
 * @param {number} displayHeight - kích thước hiển thị trên màn hình
 */
export function BoundingBoxes({
  detections = [],
  imageWidth,
  imageHeight,
  displayWidth,
  displayHeight,
}) {
  if (!detections.length) return null;

  const scaleX = displayWidth / imageWidth;
  const scaleY = displayHeight / imageHeight;

  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width={displayWidth}
      height={displayHeight}
    >
      {detections.map((det, i) => {
        const color = COLORS[det.classId % COLORS.length];
        const x = det.x1 * scaleX;
        const y = det.y1 * scaleY;
        const w = (det.x2 - det.x1) * scaleX;
        const h = (det.y2 - det.y1) * scaleY;
        const label = `${det.label} ${(det.confidence * 100).toFixed(0)}%`;

        return (
          <G key={i}>
            {/* Box */}
            <Rect
              x={x}
              y={y}
              width={w}
              height={h}
              stroke={color}
              strokeWidth={2}
              fill={`${color}22`} // fill mờ 13%
            />
            {/* Label background */}
            <Rect
              x={x}
              y={y - 20}
              width={label.length * 7.5}
              height={20}
              fill={color}
            />
            {/* Label text */}
            <SvgText
              x={x + 4}
              y={y - 5}
              fill="white"
              fontSize={12}
              fontWeight="bold"
            >
              {label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}