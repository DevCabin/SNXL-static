export const handle = 'legonaut-totally-qualified-for-space';
export const sizes = ['L', 'XL', '2XL', '3XL', '4XL', '5XL'];

export function getLegonautVariant(size) {
  if (!sizes.includes(size)) return null;
  return {
    productUid: 'apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_prm_gsi_' +
      size.toLowerCase() + '_gco_black_gpr_4-0_bella-and-canvas_3001',
    size, color: 'Black', retailCents: ['4XL', '5XL'].includes(size) ? 2899 : 2699,
  };
}
