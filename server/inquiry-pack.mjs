// Buyer-requested quantities only. A quotation confirms current pack, price and supply.
export function inquiryPack(item) {
  if (typeof item.optionId !== 'string' || !item.optionId.length || item.optionId.length > 100 ||
      !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000000 ||
      !Number.isSafeInteger(item.unitsPerSet) || item.unitsPerSet < 1 ||
      !Number.isSafeInteger(item.quantity * item.unitsPerSet)) return {};
  return { optionId:item.optionId, unitsPerSet:item.unitsPerSet, totalUnits:item.quantity * item.unitsPerSet };
}
