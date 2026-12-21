import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, Suspense } from 'vue';
import BaseQrScanner from './BaseQrScanner.vue';
import { addQuasarPlugins } from 'src/utils/testHelpers';
import { i18n } from 'src/boot/i18n';

vi.mock('quircs-wasm', () => ({
  default: vi.fn().mockResolvedValue(undefined),
  read_qrcodes_from_image_data: vi.fn().mockReturnValue([]),
}));
vi.mock('quircs-wasm/quircs_wasm_bg.wasm?url', () => ({ default: '' }));

addQuasarPlugins();

function createStream() {
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
  return { tracks, stream: { getTracks: () => tracks } };
}

let resolveGetUserMedia: (stream: unknown) => void;
let video: HTMLVideoElement;
let playMock: ReturnType<typeof vi.fn<() => Promise<void>>>;

async function mountScanner() {
  const errorHandler = vi.fn();
  const wrapper = mount(
    defineComponent({
      render: () => h(Suspense, null, { default: () => h(BaseQrScanner) }),
    }),
    { global: { plugins: [i18n], config: { errorHandler } } },
  );
  await flushPromises();
  return {
    wrapper,
    scanner: wrapper.findComponent(BaseQrScanner),
    errorHandler,
  };
}

async function deliverStream(stream: unknown) {
  resolveGetUserMedia(stream);
  await flushPromises();
}

async function loadMetadata() {
  video.onloadedmetadata?.(new Event('loadedmetadata'));
  await flushPromises();
}

async function startCamera(stream: unknown) {
  await deliverStream(stream);
  await loadMetadata();
}

beforeEach(() => {
  vi.useFakeTimers();

  const createElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(
    (tagName: string, options?: ElementCreationOptions) => {
      const el = createElement(tagName, options);
      if (tagName === 'video') {
        video = el as HTMLVideoElement;
        // happy-dom lacks the ready state constants and MediaStream
        Object.defineProperty(video, 'HAVE_ENOUGH_DATA', { value: 4 });
        Object.defineProperty(video, 'readyState', { value: 4 });
        Object.defineProperty(video, 'srcObject', { writable: true });
        playMock = vi.fn(() => Promise.resolve());
        video.play = playMock;
        video.requestVideoFrameCallback = vi.fn().mockReturnValue(1);
        video.cancelVideoFrameCallback = vi.fn();
      }
      return el;
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    {} as CanvasRenderingContext2D,
  );
  vi.stubGlobal('navigator', {
    ...navigator,
    permissions: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
    mediaDevices: {
      getUserMedia: vi.fn(
        () => new Promise((resolve) => (resolveGetUserMedia = resolve)),
      ),
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('BaseQrScanner', () => {
  it('stops the tracks on unmount after the camera runs', async () => {
    const { wrapper, scanner } = await mountScanner();
    const { tracks, stream } = createStream();

    await startCamera(stream);
    await vi.advanceTimersByTimeAsync(25);
    expect(scanner.emitted('ready')).toHaveLength(1);
    tracks.forEach((track) => expect(track.stop).not.toHaveBeenCalled());

    wrapper.unmount();

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it('stops the tracks of a stream that arrives after unmount', async () => {
    const { wrapper } = await mountScanner();
    const { tracks, stream } = createStream();

    wrapper.unmount();
    await startCamera(stream);

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it('does no further work after an unmount while the camera starts', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const { wrapper, scanner, errorHandler } = await mountScanner();

    wrapper.unmount();
    await startCamera(createStream().stream);
    await vi.advanceTimersByTimeAsync(20_000);

    expect(playMock).not.toHaveBeenCalled();
    expect(scanner.emitted('ready')).toBeUndefined();
    expect(errorHandler).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('does not play the video after an unmount while waiting for metadata', async () => {
    const { wrapper, scanner } = await mountScanner();
    const { tracks, stream } = createStream();

    await deliverStream(stream);
    wrapper.unmount();
    await loadMetadata();
    await vi.advanceTimersByTimeAsync(20_000);

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
    expect(playMock).not.toHaveBeenCalled();
    expect(scanner.emitted('ready')).toBeUndefined();
  });

  it('reports no error if playing fails after an unmount', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const { wrapper, errorHandler } = await mountScanner();
    const { tracks, stream } = createStream();
    let rejectPlay: (e: Error) => void = () => {};
    playMock.mockImplementation(
      () => new Promise<void>((_, reject) => (rejectPlay = reject)),
    );

    await startCamera(stream);
    wrapper.unmount();
    rejectPlay(new DOMException('interrupted', 'AbortError'));
    await flushPromises();

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
    expect(errorHandler).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
