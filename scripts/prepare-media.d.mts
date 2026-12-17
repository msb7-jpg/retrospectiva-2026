export function prepareMedia(options?: { quiet?: boolean }): Promise<{
  photoCount: number;
  audioCount: number;
  warnings: string[];
}>;
