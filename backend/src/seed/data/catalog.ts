export interface DemoCategoryDef {
  key: string;
  name: string;
  description: string;
}

export interface DemoMedicineDef {
  categoryKey: string;
  name: string;
  genericName: string;
  brandName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  unit: string;
  prescriptionRequired: boolean;
  reorderLevel: number;
  purchasePrice: number; // Realistic ETB cost per unit
  sellingPrice: number;  // Realistic ETB retail price per unit
  description: string;
}

export const DEMO_CATEGORIES: DemoCategoryDef[] = [
  { key: 'analgesics', name: 'Analgesics & Antipyretics', description: 'Pain relief and fever reduction medicines' },
  { key: 'antibiotics', name: 'Antibiotics', description: 'Bacterial infection treatments (Rx)' },
  { key: 'cardio', name: 'Cardiovascular', description: 'Blood pressure, cholesterol, and heart medications' },
  { key: 'diabetes', name: 'Diabetes Care', description: 'Oral hypoglycemics and insulin therapy' },
  { key: 'gi', name: 'Gastrointestinal', description: 'Acid control, antispasmodics, and GI care' },
  { key: 'respiratory', name: 'Respiratory & Allergy', description: 'Asthma, cough, and antihistamine therapies' },
  { key: 'vitamins', name: 'Vitamins & Supplements', description: 'Essential micronutrients and prenatal care' },
  { key: 'antiinfective', name: 'Antimalarials & Anti-infectives', description: 'Antimalarial, antifungal, and antiparasitic drugs' },
];

export const DEMO_MEDICINES: DemoMedicineDef[] = [
  // Analgesics (8)
  { categoryKey: 'analgesics', name: 'Paracetamol 500mg', genericName: 'Acetaminophen', brandName: 'Panadol', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 40, purchasePrice: 18, sellingPrice: 30, description: 'First-line analgesic and antipyretic' },
  { categoryKey: 'analgesics', name: 'Ibuprofen 400mg', genericName: 'Ibuprofen', brandName: 'Brufen', strength: '400mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 30, purchasePrice: 28, sellingPrice: 45, description: 'NSAID for pain and inflammation' },
  { categoryKey: 'analgesics', name: 'Diclofenac Sodium 50mg', genericName: 'Diclofenac', brandName: 'Voltaren', strength: '50mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 25, sellingPrice: 42, description: 'Anti-inflammatory analgesic tablet' },
  { categoryKey: 'analgesics', name: 'Paracetamol Syrup 120mg/5ml', genericName: 'Acetaminophen', brandName: 'Calpol', strength: '120mg/5ml', dosageForm: 'SYRUP', manufacturer: 'EPHARM', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 65, sellingPrice: 110, description: 'Pediatric fever and pain relief syrup' },
  { categoryKey: 'analgesics', name: 'Aspirin 81mg Cardio', genericName: 'Acetylsalicylic Acid', brandName: 'Aspirin Protect', strength: '81mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 85, sellingPrice: 140, description: 'Low-dose enteric coated tablet' },
  { categoryKey: 'analgesics', name: 'Tramadol 50mg', genericName: 'Tramadol HCl', brandName: 'Tramal', strength: '50mg', dosageForm: 'CAPSULE', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 45, sellingPrice: 75, description: 'Moderate to severe pain relief' },
  { categoryKey: 'analgesics', name: 'Meloxicam 15mg', genericName: 'Meloxicam', brandName: 'Mobic', strength: '15mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 52, sellingPrice: 85, description: 'Once-daily NSAID for joint pain' },
  { categoryKey: 'analgesics', name: 'Diclofenac Gel 1%', genericName: 'Diclofenac Diethylamine', brandName: 'Voltaren Emulgel', strength: '1%', dosageForm: 'GEL', manufacturer: 'Abyssinia Pharma', unit: 'TUBE', prescriptionRequired: false, reorderLevel: 15, purchasePrice: 140, sellingPrice: 220, description: 'Topical musculoskeletal relief' },

  // Antibiotics (10)
  { categoryKey: 'antibiotics', name: 'Amoxicillin 500mg', genericName: 'Amoxicillin', brandName: 'Amoxil', strength: '500mg', dosageForm: 'CAPSULE', manufacturer: 'Addis Pharmaceutical Factory', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 35, purchasePrice: 48, sellingPrice: 80, description: 'Broad-spectrum penicillin antibiotic' },
  { categoryKey: 'antibiotics', name: 'Amoxicillin/Clavulanate 625mg', genericName: 'Co-Amoxiclav', brandName: 'Augmentin', strength: '625mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 310, sellingPrice: 460, description: 'Beta-lactamase inhibitor antibiotic' },
  { categoryKey: 'antibiotics', name: 'Azithromycin 500mg', genericName: 'Azithromycin', brandName: 'Zithromax', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'PACK', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 115, sellingPrice: 185, description: '3-day macrolide antibiotic course' },
  { categoryKey: 'antibiotics', name: 'Ciprofloxacin 500mg', genericName: 'Ciprofloxacin', brandName: 'Cipro', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 42, sellingPrice: 70, description: 'Fluoroquinolone antibiotic' },
  { categoryKey: 'antibiotics', name: 'Ceftriaxone 1g Vial', genericName: 'Ceftriaxone', brandName: 'Rocephin', strength: '1g', dosageForm: 'INJECTION', manufacturer: 'Addis Pharmaceutical Factory', unit: 'VIAL', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 95, sellingPrice: 160, description: 'Third-generation cephalosporin injection' },
  { categoryKey: 'antibiotics', name: 'Doxycycline 100mg', genericName: 'Doxycycline', brandName: 'Vibramycin', strength: '100mg', dosageForm: 'CAPSULE', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 32, sellingPrice: 55, description: 'Tetracycline antibiotic' },
  { categoryKey: 'antibiotics', name: 'Metronidazole 500mg', genericName: 'Metronidazole', brandName: 'Flagyl', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 30, purchasePrice: 24, sellingPrice: 40, description: 'Anaerobic bacterial & protozoal treatment' },
  { categoryKey: 'antibiotics', name: 'Cephalexin 500mg', genericName: 'Cephalexin', brandName: 'Keflex', strength: '500mg', dosageForm: 'CAPSULE', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 68, sellingPrice: 110, description: 'First-generation cephalosporin' },
  { categoryKey: 'antibiotics', name: 'Clarithromycin 500mg', genericName: 'Clarithromycin', brandName: 'Klacid', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 135, sellingPrice: 215, description: 'Macrolide respiratory antibiotic' },
  { categoryKey: 'antibiotics', name: 'Amoxicillin Suspension 250mg/5ml', genericName: 'Amoxicillin', brandName: 'Amoxil Susp', strength: '250mg/5ml', dosageForm: 'SYRUP', manufacturer: 'Addis Pharmaceutical Factory', unit: 'BOTTLE', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 88, sellingPrice: 145, description: 'Pediatric oral antibiotic suspension' },

  // Cardiovascular (8)
  { categoryKey: 'cardio', name: 'Amlodipine 5mg', genericName: 'Amlodipine Besylate', brandName: 'Norvasc', strength: '5mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 95, sellingPrice: 155, description: 'Calcium channel blocker for hypertension' },
  { categoryKey: 'cardio', name: 'Losartan 50mg', genericName: 'Losartan Potassium', brandName: 'Cozaar', strength: '50mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 130, sellingPrice: 210, description: 'ARB antihypertensive therapy' },
  { categoryKey: 'cardio', name: 'Atorvastatin 20mg', genericName: 'Atorvastatin', brandName: 'Lipitor', strength: '20mg', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'BOX', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 165, sellingPrice: 260, description: 'Statin for hyperlipidemia' },
  { categoryKey: 'cardio', name: 'Enalapril 10mg', genericName: 'Enalapril Maleate', brandName: 'Vasotec', strength: '10mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 38, sellingPrice: 65, description: 'ACE inhibitor for blood pressure' },
  { categoryKey: 'cardio', name: 'Furosemide 40mg', genericName: 'Furosemide', brandName: 'Lasix', strength: '40mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 22, sellingPrice: 40, description: 'Loop diuretic for edema & HF' },
  { categoryKey: 'cardio', name: 'Atenolol 50mg', genericName: 'Atenolol', brandName: 'Tenormin', strength: '50mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 35, sellingPrice: 60, description: 'Beta-blocker for hypertension' },
  { categoryKey: 'cardio', name: 'Hydrochlorothiazide 25mg', genericName: 'HCTZ', brandName: 'Microzide', strength: '25mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 20, sellingPrice: 35, description: 'Thiazide diuretic' },
  { categoryKey: 'cardio', name: 'Clopidogrel 75mg', genericName: 'Clopidogrel', brandName: 'Plavix', strength: '75mg', dosageForm: 'TABLET', manufacturer: 'Nile Health', unit: 'BOX', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 210, sellingPrice: 330, description: 'Antiplatelet agent' },

  // Diabetes Care (6)
  { categoryKey: 'diabetes', name: 'Metformin 500mg', genericName: 'Metformin HCl', brandName: 'Glucophage', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'BOX', prescriptionRequired: true, reorderLevel: 30, purchasePrice: 110, sellingPrice: 180, description: 'First-line type 2 diabetes therapy' },
  { categoryKey: 'diabetes', name: 'Metformin 850mg', genericName: 'Metformin HCl', brandName: 'Glucophage 850', strength: '850mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 25, purchasePrice: 145, sellingPrice: 230, description: 'Higher-strength oral hypoglycemic' },
  { categoryKey: 'diabetes', name: 'Glibenclamide 5mg', genericName: 'Glibenclamide', brandName: 'Daonil', strength: '5mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 26, sellingPrice: 45, description: 'Sulfonylurea antihyperglycemic' },
  { categoryKey: 'diabetes', name: 'Glimepiride 2mg', genericName: 'Glimepiride', brandName: 'Amaryl', strength: '2mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 175, sellingPrice: 275, description: 'Once-daily sulfonylurea' },
  { categoryKey: 'diabetes', name: 'Insulin Regular 100IU/ml', genericName: 'Human Insulin', brandName: 'Actrapid', strength: '100IU/ml', dosageForm: 'INJECTION', manufacturer: 'Nile Health', unit: 'VIAL', prescriptionRequired: true, reorderLevel: 10, purchasePrice: 480, sellingPrice: 680, description: 'Short-acting insulin (cold chain)' },
  { categoryKey: 'diabetes', name: 'Insulin NPH 100IU/ml', genericName: 'Isophane Insulin', brandName: 'Insulatard', strength: '100IU/ml', dosageForm: 'INJECTION', manufacturer: 'Nile Health', unit: 'VIAL', prescriptionRequired: true, reorderLevel: 10, purchasePrice: 495, sellingPrice: 700, description: 'Intermediate-acting insulin' },

  // Gastrointestinal (7)
  { categoryKey: 'gi', name: 'Omeprazole 20mg', genericName: 'Omeprazole', brandName: 'Losec', strength: '20mg', dosageForm: 'CAPSULE', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 35, purchasePrice: 36, sellingPrice: 60, description: 'Proton pump inhibitor for GERD' },
  { categoryKey: 'gi', name: 'Pantoprazole 40mg', genericName: 'Pantoprazole', brandName: 'Protonix', strength: '40mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 160, sellingPrice: 255, description: 'Gastric ulcer & reflux therapy' },
  { categoryKey: 'gi', name: 'ORS Sachets (WHO Formula)', genericName: 'Oral Rehydration Salts', brandName: 'ORS Plus', strength: '20.5g', dosageForm: 'SACHET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'BOX', prescriptionRequired: false, reorderLevel: 40, purchasePrice: 120, sellingPrice: 190, description: 'Rehydration for acute diarrhea' },
  { categoryKey: 'gi', name: 'Zinc Sulfate 20mg', genericName: 'Zinc Sulfate', brandName: 'Zincolac', strength: '20mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 22, sellingPrice: 38, description: 'Pediatric diarrhea adjunct' },
  { categoryKey: 'gi', name: 'Hyoscine Butylbromide 10mg', genericName: 'Hyoscine', brandName: 'Buscopan', strength: '10mg', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 42, sellingPrice: 72, description: 'Antispasmodic for abdominal cramps' },
  { categoryKey: 'gi', name: 'Antacid Suspension 200ml', genericName: 'Al/Mg Hydroxide', brandName: 'Maalox', strength: '200ml', dosageForm: 'SYRUP', manufacturer: 'Abyssinia Pharma', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 95, sellingPrice: 155, description: 'Fast heartburn relief liquid' },
  { categoryKey: 'gi', name: 'Loperamide 2mg', genericName: 'Loperamide', brandName: 'Imodium', strength: '2mg', dosageForm: 'CAPSULE', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 30, sellingPrice: 52, description: 'Antidiarrheal capsule' },

  // Respiratory & Allergy (7)
  { categoryKey: 'respiratory', name: 'Cetirizine 10mg', genericName: 'Cetirizine HCl', brandName: 'Zyrtec', strength: '10mg', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 30, purchasePrice: 24, sellingPrice: 42, description: 'Non-drowsy daily antihistamine' },
  { categoryKey: 'respiratory', name: 'Loratadine 10mg', genericName: 'Loratadine', brandName: 'Claritin', strength: '10mg', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 28, sellingPrice: 48, description: 'Seasonal allergy relief' },
  { categoryKey: 'respiratory', name: 'Salbutamol Inhaler 100mcg', genericName: 'Albuterol', brandName: 'Ventolin', strength: '100mcg', dosageForm: 'INHALER', manufacturer: 'Nile Health', unit: 'INHALER', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 260, sellingPrice: 390, description: 'Rescue bronchodilator inhaler' },
  { categoryKey: 'respiratory', name: 'Montelukast 10mg', genericName: 'Montelukast', brandName: 'Singulair', strength: '10mg', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOX', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 225, sellingPrice: 350, description: 'Asthma maintenance tablet' },
  { categoryKey: 'respiratory', name: 'Dextromethorphan Cough Syrup', genericName: 'Dextromethorphan', brandName: 'Tussidex', strength: '100ml', dosageForm: 'SYRUP', manufacturer: 'Abyssinia Pharma', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 92, sellingPrice: 150, description: 'Dry cough suppressant syrup' },
  { categoryKey: 'respiratory', name: 'Ambroxol Syrup 30mg/5ml', genericName: 'Ambroxol HCl', brandName: 'Mucosolvan', strength: '30mg/5ml', dosageForm: 'SYRUP', manufacturer: 'East Africa Pharma', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 18, purchasePrice: 105, sellingPrice: 170, description: 'Mucolytic chesty cough syrup' },
  { categoryKey: 'respiratory', name: 'Chlorpheniramine 4mg', genericName: 'Chlorpheniramine', brandName: 'Piriton', strength: '4mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 14, sellingPrice: 25, description: 'Classic antihistamine tablet' },

  // Vitamins & Supplements (8)
  { categoryKey: 'vitamins', name: 'Vitamin C 500mg Chewable', genericName: 'Ascorbic Acid', brandName: 'Cebion', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'Abyssinia Pharma', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 30, purchasePrice: 32, sellingPrice: 55, description: 'Immune support antioxidant' },
  { categoryKey: 'vitamins', name: 'Vitamin D3 1000IU', genericName: 'Cholecalciferol', brandName: 'D-Vital', strength: '1000IU', dosageForm: 'CAPSULE', manufacturer: 'Nile Health', unit: 'BOX', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 180, sellingPrice: 290, description: 'Bone & immunity vitamin D3' },
  { categoryKey: 'vitamins', name: 'Ferrous Sulfate + Folic Acid', genericName: 'Iron + Folate', brandName: 'Fefol', strength: '200mg/0.4mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'BOX', prescriptionRequired: false, reorderLevel: 30, purchasePrice: 72, sellingPrice: 120, description: 'Prenatal & anemia supplement' },
  { categoryKey: 'vitamins', name: 'Folic Acid 5mg', genericName: 'Folic Acid', brandName: 'Folvite', strength: '5mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 18, sellingPrice: 32, description: 'Essential folate supplement' },
  { categoryKey: 'vitamins', name: 'Vitamin B-Complex', genericName: 'B-Vitamins', brandName: 'Neurobion', strength: 'Standard', dosageForm: 'TABLET', manufacturer: 'Cadila Ethiopia', unit: 'BOX', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 125, sellingPrice: 200, description: 'Nerve & energy support complex' },
  { categoryKey: 'vitamins', name: 'Calcium + Vitamin D3', genericName: 'Calcium Carbonate', brandName: 'Calcivite', strength: '500mg/400IU', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'BOX', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 155, sellingPrice: 245, description: 'Bone density support' },
  { categoryKey: 'vitamins', name: 'Multivitamin Adult', genericName: 'Multivitamin', brandName: 'Centrum Care', strength: '30 Tabs', dosageForm: 'TABLET', manufacturer: 'MedTech Ethiopia', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 240, sellingPrice: 380, description: 'Complete daily multivitamin' },
  { categoryKey: 'vitamins', name: 'Omega-3 Fish Oil 1000mg', genericName: 'EPA/DHA', brandName: 'CardioOmega', strength: '1000mg', dosageForm: 'CAPSULE', manufacturer: 'Nile Health', unit: 'BOTTLE', prescriptionRequired: false, reorderLevel: 15, purchasePrice: 320, sellingPrice: 495, description: 'Heart & cognitive wellness' },

  // Antimalarials & Anti-infectives (6)
  { categoryKey: 'antiinfective', name: 'Artemether/Lumefantrine 20/120mg', genericName: 'AL / Coartem', brandName: 'Coartem', strength: '20/120mg', dosageForm: 'TABLET', manufacturer: 'Addis Pharmaceutical Factory', unit: 'PACK', prescriptionRequired: true, reorderLevel: 30, purchasePrice: 62, sellingPrice: 105, description: 'First-line antimalarial therapy' },
  { categoryKey: 'antiinfective', name: 'Albendazole 400mg', genericName: 'Albendazole', brandName: 'Zentel', strength: '400mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: false, reorderLevel: 25, purchasePrice: 20, sellingPrice: 36, description: 'Broad-spectrum deworming tablet' },
  { categoryKey: 'antiinfective', name: 'Fluconazole 150mg', genericName: 'Fluconazole', brandName: 'Diflucan', strength: '150mg', dosageForm: 'CAPSULE', manufacturer: 'Cadila Ethiopia', unit: 'PACK', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 45, sellingPrice: 78, description: 'Single-dose oral antifungal' },
  { categoryKey: 'antiinfective', name: 'Clotrimazole Cream 1%', genericName: 'Clotrimazole', brandName: 'Canesten', strength: '1%', dosageForm: 'CREAM', manufacturer: 'Abyssinia Pharma', unit: 'TUBE', prescriptionRequired: false, reorderLevel: 20, purchasePrice: 55, sellingPrice: 95, description: 'Topical antifungal cream' },
  { categoryKey: 'antiinfective', name: 'Acyclovir 400mg', genericName: 'Acyclovir', brandName: 'Zovirax', strength: '400mg', dosageForm: 'TABLET', manufacturer: 'East Africa Pharma', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 15, purchasePrice: 78, sellingPrice: 130, description: 'Antiviral herpes therapy' },
  { categoryKey: 'antiinfective', name: 'Tinidazole 500mg', genericName: 'Tinidazole', brandName: 'Fasigyn', strength: '500mg', dosageForm: 'TABLET', manufacturer: 'EPHARM', unit: 'STRIP', prescriptionRequired: true, reorderLevel: 20, purchasePrice: 34, sellingPrice: 58, description: 'Nitroimidazole antiprotozoal' },
];
