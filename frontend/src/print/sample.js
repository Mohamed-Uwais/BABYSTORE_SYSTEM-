// Fixed sample bill used for previews and test prints. Nothing here is saved.
const item = (id, name, label, quantity, price, discount) => ({
  id, product_name: name, variant_label: label, quantity, unit_price: price, discount_amount: discount,
  line_total: quantity * price - discount,
});

export const SAMPLE_ORDER = {
  order_number: 'ORD-2026-000045', created_at: '2026-01-15T10:30:00', cashier_name: 'Test Cashier',
  customer_id: 1, customer_name: 'Sample Customer', customer_phone: '0770000000',
  items: [
    item(1, 'Extra Long Adjustable Baby Carrier with Padded Shoulder Straps and Removable Hood', 'Midnight Blue / Large', 2, 2500, 225),
    item(2, 'Baby Wipes', '80 pack', 3, 450, 0),
  ],
  grand_total: 6125, delivery_fee: 0,
  payments: [{ payment_method: 'cash', amount: 5625 }, { payment_method: 'pay_later', amount: 500 }],
  customer_credit_balance: 750,
  loyalty: { earned: 40, redeemed: 0 },
};

export const SAMPLE_LABEL_ITEM = { sku: 'LTPBPL30', barcode_value: 100001, name: 'Feeding Bottle Premium', variant_label: '300ml Blue', retail_price: 1250 };
