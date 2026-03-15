import React, { useRef, useCallback, useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { useNavigation } from '@react-navigation/native';
import { useYolo } from '../yolo/useYolo';
import { BoundingBoxes } from '../components/BoundingBoxes';

const FRAME_INTERVAL_MS = 800;

/**
 * RealtimeScreen — màn hình nhận diện realtime độc lập
 * Dùng với React Navigation: Stack.Screen name="Realtime"
 */
export default function RealtimeScreen() {
  const navigation = useNavigation();
  const device = useCameraDevice('back');
  const cameraRef = useRef(null);
  const isDetectingRef = useRef(false);
  const intervalRef = useRef(null);

  const [camSize, setCamSize] = useState({ width: 1, height: 1 });
  const [isRunning, setIsRunning] = useState(false);
  const [photoSize, setPhotoSize] = useState({ width: 640, height: 640 });
  const [fps, setFps] = useState(0);
  const lastFrameTimeRef = useRef(null);

  const { hasPermission, requestPermission } = useCameraPermission();
  const { detect, detections, isReady } = useYolo();

  // Ref để tránh stale closure trong setInterval
  const isReadyRef = useRef(isReady);
  const detectRef = useRef(detect);
  useEffect(() => { isReadyRef.current = isReady; }, [isReady]);
  useEffect(() => { detectRef.current = detect; }, [detect]);

  const detectFrame = useCallback(async () => {
    if (isDetectingRef.current || !isReadyRef.current || !cameraRef.current) return;
    isDetectingRef.current = true;

    const t0 = Date.now();

    try {
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'speed',
      });

      // Lấy kích thước ảnh thực từ metadata
      if (photo.width && photo.height) {
        setPhotoSize({ width: photo.width, height: photo.height });
      }

      await detectRef.current(`file://${photo.path}`);

      // Tính FPS xấp xỉ
      const elapsed = Date.now() - t0;
      setFps(Math.round(1000 / elapsed));
    } catch (_) {
      // bỏ qua lỗi frame đơn lẻ
    } finally {
      isDetectingRef.current = false;
    }
  }, []);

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
    if (isRunning) stopInterval();
    else startInterval();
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

  // ── Màn hình xin quyền ──────────────────────────────────
  if (!hasPermission) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.permIcon}>📷</Text>
        <Text style={styles.permTitle}>Cần quyền Camera</Text>
        <Text style={styles.permDesc}>
          Ứng dụng cần truy cập camera để nhận diện người theo thời gian thực.
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Cấp quyền Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.permBtn, styles.permBtnSecondary]}
          onPress={() => navigation.goBack()}>
          <Text style={styles.permBtnText}>← Quay lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!device) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.permIcon}>⚠️</Text>
        <Text style={styles.permTitle}>Không tìm thấy Camera</Text>
        <TouchableOpacity
          style={[styles.permBtn, styles.permBtnSecondary]}
          onPress={() => navigation.goBack()}>
          <Text style={styles.permBtnText}>← Quay lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── Màn hình chính ──────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Camera */}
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

      {/* Bounding boxes overlay */}
      <View style={styles.svgLayer} pointerEvents="none">
        <BoundingBoxes
          detections={detections}
          imageWidth={photoSize.width}
          imageHeight={photoSize.height}
          displayWidth={camSize.width}
          displayHeight={camSize.height}
        />
      </View>

      {/* ── Top bar ── */}
      <SafeAreaView style={styles.topBar} pointerEvents="box-none">
        {/* Nút back */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>

        {/* Title */}
        <View style={styles.titleBox} pointerEvents="none">
          <Text style={styles.titleText}>Realtime</Text>
        </View>

        {/* Badge đếm người + FPS */}
        <View style={styles.infoBox} pointerEvents="none">
          <Text style={styles.infoText}>
            👤 {detections.length}
          </Text>
          {isRunning && (
            <Text style={styles.fpsText}>{fps} fps</Text>
          )}
        </View>
      </SafeAreaView>

      {/* ── Danh sách detections (dạng chip) ── */}
      {detections.length > 0 && (
        <View style={styles.chipRow} pointerEvents="none">
          {detections.map((d, i) => (
            <View key={i} style={styles.chip}>
              <Text style={styles.chipText}>
                {d.label} {(d.confidence * 100).toFixed(0)}%
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* ── Model loading overlay ── */}
      {!isReady && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <Text style={styles.loadingText}>⏳ Đang tải model...</Text>
        </View>
      )}

      {/* ── Bottom controls ── */}
      <View style={styles.bottomArea} pointerEvents="box-none">
        {/* Status */}
        <View style={styles.statusPill} pointerEvents="none">
          <View style={[styles.statusDot, isRunning ? styles.dotGreen : styles.dotGray]} />
          <Text style={styles.statusText}>
            {isRunning ? 'Đang nhận diện' : 'Đã dừng'}
          </Text>
        </View>

        {/* Toggle button */}
        <TouchableOpacity
          style={[styles.toggleBtn, isRunning ? styles.btnStop : styles.btnStart]}
          onPress={toggleDetection}
          activeOpacity={0.85}
          disabled={!isReady}>
          <Text style={styles.toggleBtnText}>
            {!isReady ? '⏳ Loading...' : isRunning ? '⏸  Dừng' : '▶  Bắt đầu'}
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
    zIndex: 5,
  },

  // ── Top bar ──
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0,
    paddingBottom: 8,
    zIndex: 20,
    elevation: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },

  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnText: { color: '#fff', fontSize: 20, lineHeight: 24 },

  titleBox: { flex: 1, alignItems: 'center' },
  titleText: { color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: 0.5 },

  infoBox: {
    width: 60,
    alignItems: 'flex-end',
    gap: 2,
  },
  infoText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  fpsText: { color: '#aaa', fontSize: 11 },

  // ── Chips ──
  chipRow: {
    position: 'absolute',
    top: 100,
    left: 12,
    right: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    zIndex: 15,
    elevation: 15,
  },
  chip: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },

  // ── Loading ──
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 50,
  },
  loadingText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  // ── Bottom ──
  bottomArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingBottom: 48,
    gap: 14,
    zIndex: 20,
    elevation: 20,
  },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotGreen: { backgroundColor: '#34C759' },
  dotGray: { backgroundColor: '#8E8E93' },
  statusText: { color: '#fff', fontSize: 13 },

  toggleBtn: {
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 36,
    minWidth: 160,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 10,
  },
  btnStop: { backgroundColor: '#FF3B30' },
  btnStart: { backgroundColor: '#34C759' },
  toggleBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  // ── Permission/error screens ──
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 32,
    gap: 12,
  },
  permIcon: { fontSize: 52, marginBottom: 8 },
  permTitle: { color: '#fff', fontSize: 20, fontWeight: '700', textAlign: 'center' },
  permDesc: {
    color: '#aaa',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  permBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 24,
    minWidth: 200,
    alignItems: 'center',
  },
  permBtnSecondary: { backgroundColor: '#444' },
  permBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});