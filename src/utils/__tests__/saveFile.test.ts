import { Platform, Share } from 'react-native';
import {
  buildSaveFilename,
  exportSaveToFile,
  MAX_SAVE_FILE_BYTES,
  pickSaveFile,
} from '../saveFile';

describe('Save File Export & Import Utility', () => {
  const originalPlatformOS = Platform.OS;
  const originalDocument = (globalThis as any).document;
  const originalWindow = (globalThis as any).window;
  const originalBlob = (globalThis as any).Blob;
  const originalURL = (globalThis as any).URL;
  const originalFileReader = (globalThis as any).FileReader;

  beforeEach(() => {
    jest.useFakeTimers();
    (Platform as any).OS = 'web';
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
    (Platform as any).OS = originalPlatformOS;
    (globalThis as any).document = originalDocument;
    (globalThis as any).window = originalWindow;
    (globalThis as any).Blob = originalBlob;
    (globalThis as any).URL = originalURL;
    (globalThis as any).FileReader = originalFileReader;
  });

  describe('buildSaveFilename', () => {
    test('formats filename with YYYY-MM-DD date stamp', () => {
      const filename = buildSaveFilename(new Date(2026, 11, 29));
      expect(filename).toBe('solitaire-save-2026-12-29.json');
    });
  });

  describe('exportSaveToFile', () => {
    test('downloads JSON file on web via Blob and anchor click', async () => {
      const clickMock = jest.fn();
      const appendChildMock = jest.fn();
      const removeChildMock = jest.fn();
      const anchorMock: any = {
        href: '',
        download: '',
        style: {},
        click: clickMock,
      };
      const createObjectURLMock = jest.fn(() => 'blob:solitaire-save-url');
      const revokeObjectURLMock = jest.fn();

      (globalThis as any).document = {
        createElement: jest.fn(() => anchorMock),
        body: {
          appendChild: appendChildMock,
          removeChild: removeChildMock,
        },
      };
      (globalThis as any).URL = {
        createObjectURL: createObjectURLMock,
        revokeObjectURL: revokeObjectURLMock,
      };

      const result = await exportSaveToFile('{"test":true}', 'solitaire-save-2026-12-29.json');

      expect(result.success).toBe(true);
      expect(result.method).toBe('download');
      expect(result.filename).toBe('solitaire-save-2026-12-29.json');
      expect(createObjectURLMock).toHaveBeenCalledTimes(1);
      expect(anchorMock.href).toBe('blob:solitaire-save-url');
      expect(anchorMock.download).toBe('solitaire-save-2026-12-29.json');
      expect(appendChildMock).toHaveBeenCalledWith(anchorMock);
      expect(clickMock).toHaveBeenCalledTimes(1);
      expect(removeChildMock).toHaveBeenCalledWith(anchorMock);

      jest.advanceTimersByTime(1000);
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:solitaire-save-url');
    });

    test('returns graceful error on web when document is unavailable', async () => {
      (globalThis as any).document = undefined;

      const result = await exportSaveToFile('{}', 'backup.json');
      expect(result.success).toBe(false);
      expect(result.method).toBe('none');
    });

    test('uses React Native Share on native platforms', async () => {
      (Platform as any).OS = 'ios';
      const shareSpy = jest
        .spyOn(Share, 'share')
        .mockResolvedValue({ action: Share.sharedAction } as any);

      const result = await exportSaveToFile('{"format":"solitaire-save"}', 'backup.json');

      expect(shareSpy).toHaveBeenCalledWith({
        title: 'backup.json',
        message: '{"format":"solitaire-save"}',
      });
      expect(result.success).toBe(true);
      expect(result.method).toBe('share');
    });

    test('reports cancellation when native share is dismissed', async () => {
      (Platform as any).OS = 'ios';
      jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction } as any);

      const result = await exportSaveToFile('{}', 'backup.json');
      expect(result.success).toBe(false);
      expect(result.cancelled).toBe(true);
    });
  });

  describe('pickSaveFile', () => {
    function setupMockWebFilePicker() {
      const inputListeners: Record<string, Array<() => void>> = {};
      const windowListeners: Record<string, Array<() => void>> = {};
      const inputMock: any = {
        type: '',
        accept: '',
        style: {},
        files: null,
        parentNode: null,
        addEventListener: jest.fn((event: string, cb: () => void) => {
          inputListeners[event] = inputListeners[event] || [];
          inputListeners[event].push(cb);
        }),
        removeEventListener: jest.fn((event: string, cb: () => void) => {
          inputListeners[event] = (inputListeners[event] || []).filter((fn) => fn !== cb);
        }),
        click: jest.fn(),
      };

      const bodyMock: any = {
        appendChild: jest.fn((el: any) => {
          el.parentNode = bodyMock;
        }),
        removeChild: jest.fn((el: any) => {
          el.parentNode = null;
        }),
      };

      (globalThis as any).document = {
        createElement: jest.fn(() => inputMock),
        body: bodyMock,
      };
      (globalThis as any).window = {
        addEventListener: jest.fn((event: string, cb: () => void) => {
          windowListeners[event] = windowListeners[event] || [];
          windowListeners[event].push(cb);
        }),
        removeEventListener: jest.fn((event: string, cb: () => void) => {
          windowListeners[event] = (windowListeners[event] || []).filter((fn) => fn !== cb);
        }),
      };

      return { inputMock, bodyMock, inputListeners, windowListeners };
    }

    test('reads selected JSON file content and cleans up DOM input', async () => {
      const { inputMock, bodyMock, inputListeners } = setupMockWebFilePicker();

      const promise = pickSaveFile();
      expect(inputMock.type).toBe('file');
      expect(inputMock.accept).toBe('.json,application/json');
      expect(inputMock.click).toHaveBeenCalledTimes(1);

      inputMock.files = [
        {
          name: 'solitaire-save-2026-12-29.json',
          size: 128,
          text: jest.fn().mockResolvedValue('{"format":"solitaire-save"}'),
        },
      ];
      inputListeners.change.forEach((cb) => cb());

      const result = await promise;
      expect(result).toEqual({
        status: 'picked',
        content: '{"format":"solitaire-save"}',
        filename: 'solitaire-save-2026-12-29.json',
      });
      expect(bodyMock.removeChild).toHaveBeenCalledWith(inputMock);
    });

    test('falls back to FileReader when file.text is unavailable', async () => {
      const { inputMock, inputListeners } = setupMockWebFilePicker();

      (globalThis as any).FileReader = class MockFileReader {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsText() {
          this.result = '{"via":"FileReader"}';
          this.onload?.();
        }
      };

      const promise = pickSaveFile();
      inputMock.files = [
        {
          name: 'backup.json',
          size: 40,
        },
      ];
      inputListeners.change.forEach((cb) => cb());

      const result = await promise;
      expect(result).toEqual({
        status: 'picked',
        content: '{"via":"FileReader"}',
        filename: 'backup.json',
      });
    });

    test('handles picker cancel event cleanly', async () => {
      const { inputMock, bodyMock, inputListeners } = setupMockWebFilePicker();

      const promise = pickSaveFile();
      inputListeners.cancel.forEach((cb) => cb());

      const result = await promise;
      expect(result).toEqual({ status: 'cancelled' });
      expect(bodyMock.removeChild).toHaveBeenCalledWith(inputMock);
    });

    test('handles window focus cancellation fallback when cancel event is not emitted', async () => {
      const { inputMock, bodyMock, windowListeners } = setupMockWebFilePicker();

      const promise = pickSaveFile();
      windowListeners.focus.forEach((cb) => cb());
      jest.advanceTimersByTime(300);

      const result = await promise;
      expect(result).toEqual({ status: 'cancelled' });
      expect(bodyMock.removeChild).toHaveBeenCalledWith(inputMock);
    });

    test('rejects files larger than MAX_SAVE_FILE_BYTES', async () => {
      const { inputMock, inputListeners } = setupMockWebFilePicker();

      const promise = pickSaveFile();
      inputMock.files = [
        {
          name: 'huge.json',
          size: MAX_SAVE_FILE_BYTES + 1,
          text: jest.fn(),
        },
      ];
      inputListeners.change.forEach((cb) => cb());

      const result = await promise;
      expect(result.status).toBe('error');
      if (result.status === 'error') {
        expect(result.error).toContain('too large');
      }
    });

    test('returns graceful error on native platforms', async () => {
      (Platform as any).OS = 'ios';

      const result = await pickSaveFile();
      expect(result.status).toBe('error');
    });
  });
});
