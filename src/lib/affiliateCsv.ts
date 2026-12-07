export function serializeAffiliateCsv(rows: string[][]) {
  const escapeCell = (value: string) => {
    const firstCharacter = value.charCodeAt(0);
    const firstNonWhitespace = value.trimStart().charAt(0);
    const startsWithControl = firstCharacter === 9 || firstCharacter === 10 || firstCharacter === 13;
    const startsWithFormula = ['=', '+', '@', '-'].includes(firstNonWhitespace);
    const safeValue = startsWithControl || startsWithFormula ? `'${value}` : value;
    return `"${safeValue.replace(/"/g, '""')}"`;
  };

  return `\uFEFF${rows.map(row => row.map(escapeCell).join(',')).join('\r\n')}`;
}
