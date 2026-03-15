import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { useYolo } from '../yolo/useYolo';
import { BoundingBoxes } from '../components/BoundingBoxes';

const SCREEN_W = Dimensions.get('window').width;

export default function HomeScreen() {
  const navigation = useNavigation();
  const [imageUri, setImageUri] = useState(null);
  const [imgSize, setImgSize] = useState({ w: 640, h: 640 });

  const { isReady, detect, detections, isProcessing, error, clearDetections } = useYolo();

  const pickAndDetect = async (fromCamera = false) => {
    const options = { mediaType: 'photo', includeBase64: false, quality: 0.85 };
    const picker = fromCamera ? launchCamera : launchImageLibrary;

    const result = await picker(options);

    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert('Lỗi', result.errorMessage);
      return;
    }

    const asset = result.assets?.[0];
    if (!asset) return;

    setImageUri(asset.uri);
    setImgSize({ w: asset.width ?? 640, h: asset.height ?? 640 });
    clearDetections();
    await detect(asset.uri);
  };

  const displayH = imgSize.w > 0
    ? Math.round((SCREEN_W * imgSize.h) / imgSize.w)
    : SCREEN_W;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>YOLOv8 Detector</Text>
          <Text style={styles.status}>
            {isReady ? '🟢 Model sẵn sàng' : '🟡 Đang load model...'}
          </Text>
          {error && <Text style={styles.error}>❌ {error}</Text>}
        </View>

        {/* Action buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.btn, !isReady && styles.btnDisabled]}
            onPress={() => pickAndDetect(true)}
            disabled={!isReady}>
            <Text style={styles.btnText}>📷 Chụp ảnh</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, !isReady && styles.btnDisabled]}
            onPress={() => pickAndDetect(false)}
            disabled={!isReady}>
            <Text style={styles.btnText}>🖼 Thư viện</Text>
          </TouchableOpacity>

          {/* Chuyển sang RealtimeScreen qua navigation */}
          <TouchableOpacity
            style={[styles.btn, styles.btnGreen, !isReady && styles.btnDisabled]}
            onPress={() => navigation.navigate('Realtime')}
            disabled={!isReady}>
            <Text style={styles.btnText}>🎥 Realtime</Text>
          </TouchableOpacity>
        </View>

        {/* Loading indicator */}
        {isProcessing && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#007AFF" />
            <Text style={styles.loadingText}>Đang nhận diện...</Text>
          </View>
        )}

        {/* Ảnh + bounding boxes */}
        {imageUri && (
          <View style={{ width: SCREEN_W, height: displayH }}>
            <Image
              source={{ uri: imageUri }}
              style={{ width: SCREEN_W, height: displayH }}
              resizeMode="contain"
            />
            <BoundingBoxes
              detections={detections}
              imageWidth={imgSize.w}
              imageHeight={imgSize.h}
              displayWidth={SCREEN_W}
              displayHeight={displayH}
            />
          </View>
        )}

        {/* Kết quả detection */}
        {detections.length > 0 && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>
              Tìm thấy {detections.length} đối tượng:
            </Text>
            {detections.map((d, i) => (
              <Text key={i} style={styles.resultItem}>
                🎯 {d.label} — {(d.confidence * 100).toFixed(1)}%
              </Text>
            ))}
          </View>
        )}

        {!isProcessing && imageUri && detections.length === 0 && (
          <Text style={styles.noResult}>Không phát hiện đối tượng nào</Text>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F2F7' },
  container: { alignItems: 'center', paddingBottom: 40 },

  header: { width: '100%', padding: 16, alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1C1C1E' },
  status: { fontSize: 14, color: '#3A3A3C', marginTop: 4 },
  error: { fontSize: 13, color: '#FF3B30', marginTop: 4 },

  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 12,
    paddingHorizontal: 16,
  },
  btn: {
    flex: 1,
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnGreen: { backgroundColor: '#34C759' },
  btnDisabled: { backgroundColor: '#C7C7CC' },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  loadingText: { color: '#3A3A3C', fontSize: 14 },

  results: { width: '100%', padding: 16 },
  resultsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  resultItem: { fontSize: 15, color: '#3A3A3C', paddingVertical: 4 },
  noResult: { fontSize: 15, color: '#8E8E93', marginTop: 20 },
});