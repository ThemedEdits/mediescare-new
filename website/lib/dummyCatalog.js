/**
 * Temporary dummy catalog overlay for storefront showcase/testing.
 * To undo completely later, set TEMP_DUMMY_ACTIVE = false (or remove the merge hook in lib/db.js).
 */
export const TEMP_DUMMY_ACTIVE = true;

export function isTempDummyCatalogEnabled() {
  return TEMP_DUMMY_ACTIVE && process.env.MEDIESCARE_DISABLE_DUMMY !== '1';
}

function makeDummyProduct([
  num,
  brandName,
  strength,
  genericName,
  category,
  form,
  manufacturer,
  baseUnit,
  packUnit,
  packSize,
  mrpRs,
  packsAvailable,
  { rx = false, cold = false, featured = false, discount = 0, expiry = '2027-11-30' } = {},
]) {
  const id = `dummy-prod-${String(num).padStart(3, '0')}`;
  const sku = `DMY-${String(num).padStart(4, '0')}`;
  const mrp = Math.round(mrpRs * 100);
  const perUnitPrice = Math.max(100, Math.round(mrp / Math.max(1, packSize)));
  const availableQty = packsAvailable > 0 ? packsAvailable * packSize : 0;
  const inStock = availableQty > 0;
  const label = strength ? `${brandName} ${strength}` : brandName;

  const units = [{ id: `${id}-pack`, name: packUnit, factor: packSize, price: mrp }];
  if (packSize > 1 && baseUnit !== packUnit) {
    units.push({ id: `${id}-base`, name: baseUnit, factor: 1, price: perUnitPrice });
  }

  return {
    id,
    sku,
    brandName,
    genericName,
    strength,
    label,
    category,
    form,
    manufacturer,
    baseUnit,
    packUnit,
    packSize,
    rxRequired: rx,
    coldChain: cold,
    discountPercent: discount,
    mrp,
    perUnitPrice,
    units,
    availableQty,
    availableText: inStock ? `${packsAvailable} ${packUnit}${packsAvailable === 1 ? '' : 's'}` : 'Out of Stock',
    packsAvailable,
    looseAvailable: 0,
    batchCount: inStock ? 2 : 0,
    nearestExpiry: expiry,
    inStock,
    featured,
  };
}

const RAW_DUMMY_ITEMS = [
  // Antibiotics (10 items)
  [1, 'Augmentin', '625mg', 'Co-Amoxiclav', 'Antibiotics', 'Tablet', 'GSK', 'Tablet', 'Box', 6, 485, 18, { rx: true, featured: true, discount: 5, expiry: '2027-09-15' }],
  [2, 'Amoxil', '500mg', 'Amoxicillin', 'Antibiotics', 'Capsule', 'GSK', 'Capsule', 'Strip', 10, 220, 25, { rx: true }],
  [3, 'Azomax', '500mg', 'Azithromycin', 'Antibiotics', 'Tablet', 'Novartis', 'Tablet', 'Box', 3, 410, 14, { rx: true, featured: true, discount: 10 }],
  [4, 'Zitro', '250mg', 'Azithromycin', 'Antibiotics', 'Capsule', 'Getz Pharma', 'Capsule', 'Box', 6, 360, 12, { rx: true }],
  [5, 'Ciproxin', '500mg', 'Ciprofloxacin', 'Antibiotics', 'Tablet', 'Bayer', 'Tablet', 'Strip', 10, 540, 9, { rx: true }],
  [6, 'Novaclox', '500mg', 'Co-Amoxiclav', 'Antibiotics', 'Tablet', 'Sami Pharma', 'Tablet', 'Strip', 10, 390, 16, { rx: true }],
  [7, 'Cefiget', '400mg', 'Cefixime', 'Antibiotics', 'Capsule', 'Getz Pharma', 'Capsule', 'Box', 5, 650, 11, { rx: true, discount: 5 }],
  [8, 'Cefspan', '100mg/5ml', 'Cefixime', 'Antibiotics', 'Suspension', 'Barrett Hodgson', 'Bottle', 'Bottle', 1, 430, 8, { rx: true }],
  [9, 'Flagyl', '400mg', 'Metronidazole', 'Antibiotics', 'Tablet', 'Sanofi', 'Tablet', 'Strip', 10, 85, 32, { rx: true }],
  [10, 'Klaricid', '500mg', 'Clarithromycin', 'Antibiotics', 'Tablet', 'Abbott', 'Tablet', 'Box', 10, 920, 0, { rx: true }],

  // Cardiac (10 items)
  [11, 'Concor', '5mg', 'Bisoprolol', 'Cardiac', 'Tablet', 'Merck', 'Tablet', 'Box', 14, 340, 22, { rx: true, featured: true }],
  [12, 'Norvasc', '5mg', 'Amlodipine', 'Cardiac', 'Tablet', 'Pfizer', 'Tablet', 'Box', 20, 620, 19, { rx: true, discount: 5 }],
  [13, 'Lipitor', '20mg', 'Atorvastatin', 'Cardiac', 'Tablet', 'Pfizer', 'Tablet', 'Box', 10, 780, 15, { rx: true, featured: true, discount: 10 }],
  [14, 'Atorva', '20mg', 'Atorvastatin', 'Cardiac', 'Tablet', 'Getz Pharma', 'Tablet', 'Box', 10, 460, 20, { rx: true }],
  [15, 'Loprin', '75mg', 'Aspirin', 'Cardiac', 'Tablet', 'Highnoon', 'Tablet', 'Strip', 15, 75, 40, { rx: false }],
  [16, 'Ascard', '75mg', 'Aspirin', 'Cardiac', 'Tablet', 'Atco', 'Tablet', 'Strip', 10, 60, 35, { rx: false }],
  [17, 'Exforge', '5/80mg', 'Amlodipine + Valsartan', 'Cardiac', 'Tablet', 'Novartis', 'Tablet', 'Box', 14, 1450, 12, { rx: true, discount: 5 }],
  [18, 'Co-Diovan', '80/12.5mg', 'Valsartan + HCTZ', 'Cardiac', 'Tablet', 'Novartis', 'Tablet', 'Box', 14, 1320, 9, { rx: true }],
  [19, 'Plavix', '75mg', 'Clopidogrel', 'Cardiac', 'Tablet', 'Sanofi', 'Tablet', 'Box', 14, 1680, 7, { rx: true }],
  [20, 'Crestor', '10mg', 'Rosuvastatin', 'Cardiac', 'Tablet', 'Martin Dow', 'Tablet', 'Box', 14, 1190, 0, { rx: true }],

  // Pain relief (10 items)
  [21, 'Panadol Extra', '500mg', 'Paracetamol + Caffeine', 'Pain relief', 'Tablet', 'GSK', 'Tablet', 'Strip', 10, 65, 50, { featured: true }],
  [22, 'Panadol Regular', '500mg', 'Paracetamol', 'Pain relief', 'Tablet', 'GSK', 'Tablet', 'Strip', 10, 48, 60, {}],
  [23, 'Calpol', '120mg/5ml', 'Paracetamol', 'Pain relief', 'Syrup', 'GSK', 'Bottle', 'Bottle', 1, 145, 24, {}],
  [24, 'Brufen', '400mg', 'Ibuprofen', 'Pain relief', 'Tablet', 'Abbott', 'Tablet', 'Strip', 10, 95, 38, {}],
  [25, 'Brufen DS', '200mg/5ml', 'Ibuprofen', 'Pain relief', 'Suspension', 'Abbott', 'Bottle', 'Bottle', 1, 185, 17, {}],
  [26, 'Disprin', '300mg', 'Aspirin Soluble', 'Pain relief', 'Tablet', 'Reckitt', 'Tablet', 'Strip', 10, 45, 45, {}],
  [27, 'Ponstan', '250mg', 'Mefenamic Acid', 'Pain relief', 'Tablet', 'Pfizer', 'Tablet', 'Strip', 10, 90, 30, {}],
  [28, 'Synflex', '550mg', 'Naproxen Sodium', 'Pain relief', 'Tablet', 'Martin Dow', 'Tablet', 'Strip', 10, 310, 15, { rx: true, discount: 5 }],
  [29, 'Voltral Emulgel', '1%', 'Diclofenac Diethylamine', 'Pain relief', 'Cream', 'Novartis', 'Tube', 'Tube', 1, 490, 19, { featured: true, discount: 10 }],
  [30, 'Cataflam', '50mg', 'Diclofenac Potassium', 'Pain relief', 'Tablet', 'Novartis', 'Tablet', 'Strip', 10, 260, 21, { rx: true }],

  // Surgical and devices (9 items)
  [31, 'Omron Blood Pressure Monitor', 'M2 Basic', 'Upper Arm Digital Monitor', 'Surgical and devices', 'Device', 'Omron', 'Unit', 'Box', 1, 9800, 6, { featured: true, discount: 10, expiry: '2030-01-01' }],
  [32, 'Accu-Chek Active Meter', 'Kit', 'Blood Glucose Meter', 'Surgical and devices', 'Device', 'Roche', 'Unit', 'Box', 1, 4200, 8, { featured: true, discount: 5, expiry: '2029-06-30' }],
  [33, 'Accu-Chek Active Strips', '50s', 'Blood Glucose Test Strips', 'Surgical and devices', 'Device', 'Roche', 'Box', 'Box', 1, 3150, 14, { expiry: '2027-08-31' }],
  [34, 'Rossmax Nebulizer', 'NB60', 'Piston Compressor Nebulizer', 'Surgical and devices', 'Device', 'Rossmax', 'Unit', 'Box', 1, 6900, 5, { expiry: '2030-01-01' }],
  [35, 'Digital Thermometer Flexi', 'C/F', 'Clinical Fever Thermometer', 'Surgical and devices', 'Device', 'Rossmax', 'Unit', 'Box', 1, 750, 20, { expiry: '2030-01-01' }],
  [36, 'Fingertip Pulse Oximeter', 'LED', 'SpO2 & Pulse Monitor', 'Surgical and devices', 'Device', 'Rossmax', 'Unit', 'Box', 1, 3400, 9, { discount: 15, expiry: '2029-12-31' }],
  [37, 'Saniplast Bandages', '20s', 'Assorted Adhesive Plasters', 'Surgical and devices', 'Dressing', 'Hilton Pharma', 'Box', 'Box', 1, 180, 40, {}],
  [38, 'Sterile Gauze Swabs', '4x4 in', 'Cotton Surgical Gauze', 'Surgical and devices', 'Dressing', 'MediesCare Essentials', 'Pack', 'Pack', 10, 240, 25, {}],
  [39, 'Disposable Insulin Syringes', '1ml 30G', 'U-100 Insulin Syringes', 'Surgical and devices', 'Device', 'BD', 'Box', 'Pack', 10, 420, 30, {}],

  // Vitamins & Nutrition (9 items)
  [40, 'Surbex Z', 'Zinc + B-Complex', 'Vitamin B + C + E + Zinc', 'Vitamins & Nutrition', 'Tablet', 'Abbott', 'Tablet', 'Bottle', 30, 580, 18, { featured: true, discount: 10 }],
  [41, 'CaC-1000 Plus Orange', '1000mg', 'Calcium + Vitamin D3 + C', 'Vitamins & Nutrition', 'Tablet', 'GSK', 'Tablet', 'Tube', 10, 395, 28, {}],
  [42, 'Centrum Silver Adults', '50+', 'Multivitamin & Minerals', 'Vitamins & Nutrition', 'Tablet', 'GSK', 'Tablet', 'Bottle', 30, 2450, 10, { featured: true, discount: 15 }],
  [43, 'SunnyD Stat', '200,000 IU', 'Cholecalciferol Vitamin D3', 'Vitamins & Nutrition', 'Capsule', 'Sami Pharma', 'Capsule', 'Pack', 1, 350, 24, {}],
  [44, 'Evion', '400mg', 'Vitamin E Capsules', 'Vitamins & Nutrition', 'Capsule', 'Merck', 'Capsule', 'Strip', 10, 290, 26, {}],
  [45, 'Fefol Vit', 'Iron + Folic Acid', 'Ferrous Sulphate + Vitamins', 'Vitamins & Nutrition', 'Capsule', 'GSK', 'Capsule', 'Strip', 15, 210, 22, {}],
  [46, 'Cinkara Syrup', 'Herbal', 'Multivitamin Herbal Tonic', 'Vitamins & Nutrition', 'Syrup', 'Hamdard', 'Bottle', 'Bottle', 1, 380, 14, {}],
  [47, 'Ensure Vanilla Powder', '400g', 'Complete Balanced Nutrition', 'Vitamins & Nutrition', 'Powder', 'Abbott', 'Tin', 'Tin', 1, 2950, 11, { discount: 5 }],
  [48, 'Neurobion Forte', 'B1+B6+B12', 'Neurotropic Vitamins', 'Vitamins & Nutrition', 'Tablet', 'Merck', 'Tablet', 'Strip', 10, 275, 0, {}],

  // Baby & Mother Care (8 items)
  [49, 'Pedialyte ORS Mango', '500ml', 'Oral Rehydration Solution', 'Baby & Mother Care', 'Syrup', 'Abbott', 'Bottle', 'Bottle', 1, 260, 20, {}],
  [50, 'Gripe Water Herbal', '150ml', 'Soothing Infant Colic Relief', 'Baby & Mother Care', 'Syrup', 'Woodwards', 'Bottle', 'Bottle', 1, 295, 16, {}],
  [51, 'Sudocrem Antiseptic Cream', '60g', 'Zinc Oxide Rash Cream', 'Baby & Mother Care', 'Cream', 'Teva', 'Jar', 'Jar', 1, 1350, 13, { featured: true, discount: 10 }],
  [52, 'Infantil Drops', '15ml', 'Simethicone Infant Colic Drops', 'Baby & Mother Care', 'Drops', 'Atco', 'Bottle', 'Bottle', 1, 210, 21, {}],
  [53, 'Lactogen 1 Infant Formula', '400g', 'Starter Infant Milk Powder', 'Baby & Mother Care', 'Powder', 'Nestle', 'Box', 'Box', 1, 1790, 14, {}],
  [54, 'Nan Optipro 2', '400g', 'Follow-Up Infant Formula', 'Baby & Mother Care', 'Powder', 'Nestle', 'Tin', 'Tin', 1, 2450, 9, {}],
  [55, 'Pregnacare Original', '30s', 'Prenatal Vitamins & Folic Acid', 'Baby & Mother Care', 'Tablet', 'Vitabiotics', 'Tablet', 'Box', 30, 1850, 12, { discount: 5 }],
  [56, 'Mixtard 30 Insulin Penfill', '100 IU/ml', 'Human Insulin 30/70', 'Cardiac', 'Injection', 'Novo Nordisk', 'Cartridge', 'Box', 5, 3650, 10, { rx: true, cold: true, expiry: '2027-07-15' }],
];

export const DUMMY_PRODUCTS = RAW_DUMMY_ITEMS.map(makeDummyProduct);
