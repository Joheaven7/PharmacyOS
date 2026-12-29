import { AppError } from '../middleware/errorHandler';

export interface CartItemInput {
  medicineId: string;
  quantity: number;
}

export interface PaymentEntryInput {
  method: 'CASH' | 'CARD' | 'DIGITAL';
  amount: number;
  reference?: string;
}

export interface CompleteSaleInput {
  items: CartItemInput[];
  discount?: number;
  tax?: number;
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL';
  payments?: PaymentEntryInput[];
  idempotencyKey?: string;
}

const VALID_PAYMENT_METHODS = ['CASH', 'CARD', 'DIGITAL'] as const;

export class SalesValidators {
  static validateCompleteSale(body: Record<string, unknown>): CompleteSaleInput {
    const { items, discount, tax, paymentMethod, payments, idempotencyKey } = body;

    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError('POS cart cannot be empty.', 400);
    }

    const validatedItems: CartItemInput[] = items.map((item, idx) => {
      const { medicineId, quantity } = item || {};

      if (!medicineId || typeof medicineId !== 'string') {
        throw new AppError(`Cart Item #${idx + 1}: Medicine ID is required.`, 400);
      }

      const qty = Number(quantity);
      if (isNaN(qty) || qty <= 0 || !Number.isInteger(qty)) {
        throw new AppError(`Cart Item #${idx + 1}: Quantity must be a positive integer greater than 0.`, 400);
      }

      return {
        medicineId: medicineId.trim(),
        quantity: qty,
      };
    });

    const pMethod = paymentMethod ? String(paymentMethod).toUpperCase() : 'CASH';
    if (!VALID_PAYMENT_METHODS.includes(pMethod as (typeof VALID_PAYMENT_METHODS)[number])) {
      throw new AppError("Payment method must be 'CASH', 'CARD', or 'DIGITAL'.", 400);
    }

    const parsedDiscount = discount !== undefined && discount !== null ? Number(discount) : 0;
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
      throw new AppError('Discount must be a non-negative number.', 400);
    }

    const parsedTax = tax !== undefined && tax !== null ? Number(tax) : 0;
    if (isNaN(parsedTax) || parsedTax < 0) {
      throw new AppError('Tax must be a non-negative number.', 400);
    }

    let validatedPayments: PaymentEntryInput[] | undefined;
    if (payments !== undefined) {
      if (!Array.isArray(payments) || payments.length === 0) {
        throw new AppError('Split payments must be a non-empty array when provided.', 400);
      }
      validatedPayments = payments.map((p, idx) => {
        const method = String(p?.method || '').toUpperCase();
        if (!VALID_PAYMENT_METHODS.includes(method as (typeof VALID_PAYMENT_METHODS)[number])) {
          throw new AppError(`Payment #${idx + 1}: method must be CASH, CARD, or DIGITAL.`, 400);
        }
        const amount = Number(p?.amount);
        if (isNaN(amount) || amount <= 0) {
          throw new AppError(`Payment #${idx + 1}: amount must be greater than 0.`, 400);
        }
        return {
          method: method as 'CASH' | 'CARD' | 'DIGITAL',
          amount: Math.round(amount * 100) / 100,
          reference: p?.reference ? String(p.reference).trim() : undefined,
        };
      });
    }

    const cleanedIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
        ? idempotencyKey.trim()
        : undefined;

    return {
      items: validatedItems,
      discount: Math.round(parsedDiscount * 100) / 100,
      tax: Math.round(parsedTax * 100) / 100,
      paymentMethod: pMethod as 'CASH' | 'CARD' | 'DIGITAL',
      ...(validatedPayments ? { payments: validatedPayments } : {}),
      ...(cleanedIdempotencyKey ? { idempotencyKey: cleanedIdempotencyKey } : {}),
    };
  }
}
