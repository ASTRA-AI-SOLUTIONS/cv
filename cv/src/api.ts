import { db, storage } from './firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { defaultData } from './data';

const RESUME_DOC_ID = 'main_resume';
const COLLECTION = 'resumes';
const MAX_FIRESTORE_PDF_BYTES = 700 * 1024; // 700 KB (base64 stays safely under Firestore's 1 MiB doc limit)
const MAX_STORAGE_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export const getResumeRef = () => doc(db, COLLECTION, RESUME_DOC_ID);

function mergeWithDefault(data: any): typeof defaultData {
  return {
    hero: { ...defaultData.hero, ...data?.hero },
    contact: { ...defaultData.contact, ...data?.contact },
    featuredProjects: data?.featuredProjects || defaultData.featuredProjects,
    education: data?.education || defaultData.education,
    experiences: data?.experiences || defaultData.experiences,
    skillCategories: data?.skillCategories || defaultData.skillCategories,
  };
}

export async function fetchResumeData() {
  const ref = getResumeRef();
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return defaultData;
    }
    return mergeWithDefault(snap.data());
  } catch (err) {
    console.error("Error fetching data:", err);
    return defaultData; // fallback
  }
}

export function subscribeToResumeData(callback: (data: typeof defaultData) => void) {
  const ref = getResumeRef();
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      callback(mergeWithDefault(snap.data()));
    }
  }, (error) => {
    console.error("Snapshot error:", error);
  });
}

export async function saveResumeData(data: typeof defaultData) {
  const ref = getResumeRef();
  await setDoc(ref, data);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read the selected PDF file.'));
    reader.readAsDataURL(file);
  });
}

export interface UploadedResumeResult {
  resumeData: string;
  resumeFileName: string;
  resumeUrl?: string;
}

export async function uploadResumePdf(file: File): Promise<UploadedResumeResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Please select a PDF file (.pdf).');
  }
  if (file.size === 0) {
    throw new Error('The selected PDF file is empty.');
  }
  if (file.size > MAX_STORAGE_PDF_BYTES) {
    throw new Error('PDF file must be under 10 MB.');
  }

  if (file.size <= MAX_FIRESTORE_PDF_BYTES) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      resumeData: dataUrl,
      resumeFileName: file.name,
    };
  }

  // Larger than 700 KB: try Firebase Storage.
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileRef = storageRef(storage, `resumes/${Date.now()}_${safeName}`);
    await uploadBytes(fileRef, file, { contentType: 'application/pdf' });
    const downloadUrl = await getDownloadURL(fileRef);
    return {
      resumeData: '',
      resumeUrl: downloadUrl,
      resumeFileName: file.name,
    };
  } catch {
    throw new Error(
      `This PDF is ${formatBytes(file.size)}, which exceeds the 700 KB direct-upload limit and Firebase Storage is not enabled. Compress the PDF under 700 KB or paste a hosted PDF URL instead.`
    );
  }
}

export function dataUrlToBlobUrl(dataUrl: string): string | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return null;
  }
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
