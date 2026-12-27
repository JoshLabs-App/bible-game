type OfflineAssetRegistry = typeof globalThis & {
  __GENESIS_OFFLINE_IMAGES__?: Readonly<Record<string, string>>;
};

export function offlineAssetUrl(path: string): string {
  const images = (globalThis as OfflineAssetRegistry).__GENESIS_OFFLINE_IMAGES__;
  return images?.[path] ?? path;
}
