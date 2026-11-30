import modelUrl from './assets/bunfirvil-site-v9.glb?url';
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import decoderWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';

// For a known 3D picker visit only. Hand the actual request to the viewer:
// module loading and catalog/verification latency don't delay the GLB, and
// an unsuccessful request is retried only when the user presses Retry.
const hinted = new Set<string>();
export function beginBuildingMapLoad() {
  const controller = new AbortController();
  const supported = typeof WebAssembly !== 'undefined' && typeof Worker !== 'undefined';
  if (supported) {
    for (const href of [decoderWasm, decoderWrapper]) {
      if (hinted.has(href)) continue;
      hinted.add(href);
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'fetch';
      link.crossOrigin = 'anonymous';
      link.href = href;
      document.head.append(link);
    }
  }
  const bytes = supported ? fetch(modelUrl, { signal: controller.signal }).then(response => {
    if (!response.ok) throw new Error('단지 모형: HTTP ' + response.status);
    return response.arrayBuffer();
  }) : Promise.reject(new Error('단지 모형을 디코딩할 수 없습니다.'));
  const module = import('./viewer');
  // Both can settle before the shell mounts, including on cancelled navigation.
  void bytes.catch(() => {});
  void module.catch(() => {});
  return { controller, bytes, module };
}

export type BuildingMapLoad = ReturnType<typeof beginBuildingMapLoad>;
