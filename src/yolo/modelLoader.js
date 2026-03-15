import { InferenceSession } from 'onnxruntime-react-native';
import RNFS from 'react-native-fs';
import { Platform } from 'react-native';

let session = null;

export async function loadYoloModel(modelName = 'yolov8n.onnx') {
  if (session) return session;

  const destPath = `${RNFS.CachesDirectoryPath}/${modelName}`;
  
  console.log('📁 Dest path:', destPath);

  try {
    const exists = await RNFS.exists(destPath);
    console.log('📦 File exists in cache:', exists);

    if (!exists) {
      console.log('⏳ Copying from assets...');
      await RNFS.copyFileAssets(modelName, destPath);
      console.log('✅ Copy done');
    }

    const fileExists = await RNFS.exists(destPath);
    console.log('✅ File ready:', fileExists);

    session = await InferenceSession.create(`file://${destPath}`, {
      executionProviders: ['cpu'],
    });

    console.log('✅ Session created');
  } catch (err) {
    console.error('❌ Chi tiết lỗi:', err.message, err.code);
    throw err;
  }

  return session;
}

export function getSession() {
  return session;
}

export function clearSession() {
  session = null;
}