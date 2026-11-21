/**
 * Inventory Valuation & Pricing Utilities
 */

/**
 * Calculates the Weighted Average Cost (WAC) when receiving stock into an existing batch.
 *
 * Formula:
 *   ((existingQty * existingCost) + (incomingQty * incomingCost)) / (existingQty + incomingQty)
 *
 * If existing quantity <= 0 (e.g., depleted batch), the incoming cost is returned directly.
 * Preserves historical cost basis and prevents COGS distortion (TD-14).
 *
 * @param existingQuantity Currently available stock in batch
 * @param existingCost Current purchase price / unit cost of batch
 * @param incomingQuantity Newly received units
 * @param incomingCost Purchase price of newly received units
 * @returns Weighted average unit cost rounded to 2 decimal places
 */
export function calculateWeightedAverageCost(
  existingQuantity: number,
  existingCost: number,
  incomingQuantity: number,
  incomingCost: number
): number {
  if (incomingQuantity <= 0) {
    return existingCost;
  }

  if (existingQuantity <= 0) {
    return incomingCost;
  }

  const totalQuantity = existingQuantity + incomingQuantity;
  if (totalQuantity <= 0) {
    return incomingCost;
  }

  const totalValue = existingQuantity * existingCost + incomingQuantity * incomingCost;
  const weightedCost = totalValue / totalQuantity;

  return Math.round(weightedCost * 100) / 100;
}
