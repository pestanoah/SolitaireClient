import { Platform, Share } from 'react-native';
import { formatDateKey } from '../engine/daily';

export const MAX_SAVE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

export interface ExportSaveFileResult {
  success: boolean;
  method: 'download' | 'share' | 'none';
  filename: string;
  cancelled?: boolean;
  message: string;
}

export type PickSaveFileResult =
  | { status: 'picked'; content: string; filename: string }
  | { status: 'cancelled' }
  | { status: 'error'; error: string };

/**
 * Generates a dated filename for exported Solitaire save backups.
 */
export function buildSaveFilename(date: Date = new Date()): string {
  return `solitaire-save-${formatDateKey(date)}.json`;
}

/**
 * Exports serialized JSON save content to a downloadable file on web,
 * or opens the native share sheet on iOS/Android.
 */
export async function exportSaveToFile(
  content: string,
  filename: string = buildSaveFilename()
): Promise<ExportSaveFileResult> {
  if (Platform.OS === 'web') {
    if (
      typeof document === 'undefined' ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return {
        success: false,
        method: 'none',
        filename,
        message: 'File export is not supported in this browser.',
      };
    }

    try {
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      // Delay revocation slightly so browsers (especially Safari) finish initiating download
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignored
        }
      }, 1000);

      return {
        success: true,
        method: 'download',
        filename,
        message: `Exported ${filename}`,
      };
    } catch {
      return {
        success: false,
        method: 'none',
        filename,
        message: 'Failed to export save file.',
      };
    }
  }

  // Native fallback via React Native Share sheet
  try {
    const result = await Share.share({
      title: filename,
      message: content,
    });
    if (result.action === Share.sharedAction) {
      return {
        success: true,
        method: 'share',
        filename,
        message: 'Save data shared successfully.',
      };
    }
    return {
      success: false,
      method: 'none',
      filename,
      cancelled: true,
      message: 'Export cancelled.',
    };
  } catch {
    return {
      success: false,
      method: 'none',
      filename,
      message: 'Failed to export save data.',
    };
  }
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader is not available.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

/**
 * Opens a file chooser on web and reads the selected JSON save file.
 * Must be invoked directly within a user interaction handler so browsers allow opening the picker.
 */
export function pickSaveFile(): Promise<PickSaveFileResult> {
  if (Platform.OS !== 'web') {
    return Promise.resolve({
      status: 'error',
      error: 'Importing save files is currently supported in web browsers.',
    });
  }

  if (typeof document === 'undefined' || !document.body) {
    return Promise.resolve({
      status: 'error',
      error: 'File import is not supported in this environment.',
    });
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';

    let settled = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (focusTimer) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      input.removeEventListener('change', handleChange);
      input.removeEventListener('cancel', handleCancel);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('focus', handleWindowFocus);
      }
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    const finish = (result: PickSaveFileResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const handleCancel = () => {
      finish({ status: 'cancelled' });
    };

    const handleWindowFocus = () => {
      // Fallback for browsers that do not emit the 'cancel' event on file inputs
      if (focusTimer) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish({ status: 'cancelled' });
        }
      }, 300);
    };

    const handleChange = async () => {
      if (focusTimer) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      const file = input.files?.[0];
      if (!file) {
        finish({ status: 'cancelled' });
        return;
      }

      if (typeof file.size === 'number' && file.size > MAX_SAVE_FILE_BYTES) {
        finish({
          status: 'error',
          error: 'Save file is too large (maximum 5 MB).',
        });
        return;
      }

      try {
        const content = await readFileAsText(file);
        finish({
          status: 'picked',
          content,
          filename: file.name || 'save.json',
        });
      } catch {
        finish({
          status: 'error',
          error: 'Failed to read the selected file.',
        });
      }
    };

    input.addEventListener('change', handleChange);
    input.addEventListener('cancel', handleCancel);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('focus', handleWindowFocus);
    }

    document.body.appendChild(input);
    input.click();
  });
}
