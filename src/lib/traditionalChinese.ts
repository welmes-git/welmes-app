let converter: ((value: string) => string) | undefined;

/** Load the conversion dictionary only for Taiwanese Chinese visitors. */
export async function prepareTraditionalChinese(): Promise<void> {
  if (converter) return;
  const OpenCC = await import('opencc-js/cn2t');
  converter = OpenCC.default.Converter({ from: 'cn', to: 'tw' });
}

export function toTraditionalChinese(value: string): string {
  return converter ? converter(value) : value;
}
