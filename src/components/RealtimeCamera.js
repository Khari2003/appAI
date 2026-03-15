import React, { useRef, useCallback, useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { useYolo } from '../yolo/useYolo';
import { BoundingBoxes } from './BoundingBoxes';

const FRAME_INTERVAL_MS = 800;

export function RealtimeCamera({ onBack }) {
  const device = useCameraDevice('back');
  const cameraRef = useRef(null);
  const isDetectingRef = useRef(false);
  const intervalRef = useRef(null);

  const [camSize, setCamSize] = useState({ width: 1, height: 1 });
  const [isRunning, setIsRunning] = useState(false);

  // FIX: lưu kích thước ảnh thực từ camera (không hardcode 640)
  const [photoSize, setPhotoSize] = useState({ width: 640, height: 640 });

  const { hasPermission, requestPermission } = useCameraPermission();
  const { detect, detections, isReady } = useYolo();

  // FIX: dùng ref để giữ giá trị mới nhất, tránh stale closure trong setInterval
  const isReadyRef = useRef(isReady);
  const detectRef = useRef(detect);
  useEffect(() => { isReadyRef.current = isReady; }, [isReady]);
  useEffect(() => { detectRef.current = detect; }, [detect]);

  const detectFrame = useCallback(async () => {
    if (isDetectingRef.current || !isReadyRef.current || !cameraRef.current) return;
    isDetectingRef.current = true;
    try {
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'speed',
      });

      // FIX: lấy kích thước ảnh thực từ photo metadata
      if (photo.width && photo.height) {
        setPhotoSize({ width: photo.width, height: photo.height });
      }

      await detectRef.current(`file://${photo.path}`);
    } catch (err) {
      // bỏ qua lỗi frame đơn lẻ
    } finally {
      isDetectingRef.current = false;
    }
  }, []); // không deps — đọc qua ref

  const startInterval = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(detectFrame, FRAME_INTERVAL_MS);
    setIsRunning(true);
  }, [detectFrame]);

  const stopInterval = useCallback(() => {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
    setIsRunning(false);
  }, []);

  const toggleDetection = useCallback(() => {
    if (isRunning) {
      stopInterval();
    } else {
      startInterval();
    }
  }, [isRunning, startInterval, stopInterval]);

  // Tự động bắt đầu khi model sẵn sàng
  useEffect(() => {
    if (isReady && !intervalRef.current) {
      startInterval();
    }
  }, [isReady, startInterval]);

  // Cleanup khi unmount
  useEffect(() => {
    return () => {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, []);

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.msg}>Chưa có quyền camera</Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Cấp quyền camera</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.permBtn, { marginTop: 10, backgroundColor: '#555' }]}
          onPress={onBack}>
          <Text style={styles.permBtnText}>← Quay lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={styles.msg}>Không tìm thấy camera</Text>
        <TouchableOpacity
          style={[styles.permBtn, { backgroundColor: '#555' }]}
          onPress={onBack}>
          <Text style={styles.permBtnText}>← Quay lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera layer */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        photo={true}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          setCamSize({ width, height });
        }}
      />

      {/* Bounding boxes — FIX: dùng photoSize thay vì hardcode 640 */}
      <View style={styles.svgLayer} pointerEvents="none">
        <BoundingBoxes
          detections={detections}
          imageWidth={photoSize.width}
          imageHeight={photoSize.height}
          displayWidth={camSize.width}
          displayHeight={camSize.height}
        />
      </View>

      {/* Nút quay lại */}
      <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
        <Text style={styles.backBtnText}>← Quay lại</Text>
      </TouchableOpacity>

      {/* Badge số người */}
      {detections.length > 0 && (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>👤 {detections.length} người</Text>
        </View>
      )}

      {/* Bottom controls */}
      <View style={styles.bottomArea} pointerEvents="box-none">
        <View style={styles.statusBar} pointerEvents="none">
          <Text style={styles.statusText}>
            {isRunning ? '🟢 Đang nhận diện tự động' : '⏸ Đã dừng'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.toggleBtn, isRunning ? styles.btnStop : styles.btnStart]}
          onPress={toggleDetection}
          activeOpacity={0.7}
          disabled={!isReady}>
          <Text style={styles.toggleBtnText}>
            {!isReady ? '⏳ Đang load...' : isRunning ? '⏸ Dừng' : '▶ Bắt đầu'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },

  svgLayer: {
    ...StyleSheet.absoluteFillObject,
  },

  backBtn: {
    position: 'absolute',
    top: 50,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    zIndex: 30,
    elevation: 30,
  },
  backBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  badge: {
    position: 'absolute',
    top: 50,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    zIndex: 30,
    elevation: 30,
  },
  badgeText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },

  bottomArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingBottom: 50,
    gap: 12,
    zIndex: 30,
    elevation: 30,
  },

  statusBar: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: { color: '#fff', fontSize: 13 },

  toggleBtn: {
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 32,
    elevation: 30,
    zIndex: 30,
  },
  btnStop: { backgroundColor: '#FF3B30' },
  btnStart: { backgroundColor: '#34C759' },
  toggleBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  msg: { color: '#fff', fontSize: 16, marginBottom: 16 },
  permBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  permBtnText: { color: '#fff', fontSize: 15 },
});