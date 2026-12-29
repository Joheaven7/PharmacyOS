export interface DemoSupplierDef {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

export const DEMO_SUPPLIERS: DemoSupplierDef[] = [
  {
    name: 'EPHARM Distributors PLC',
    contactPerson: 'Alemayehu Tsegaye',
    phone: '+251115512210',
    email: 'orders@epharm-demo.et',
    address: 'Lideta Sub-City, Addis Ababa',
    notes: 'Primary domestic essential medicines distributor',
  },
  {
    name: 'Addis Pharmaceutical Factory',
    contactPerson: 'Birhanu Gebremichael',
    phone: '+251116628840',
    email: 'sales@apf-demo.et',
    address: 'Adigrat / Addis Sales Office',
    notes: 'Direct manufacturer supply for generics',
  },
  {
    name: 'Cadila Pharmaceuticals Ethiopia',
    contactPerson: 'Rahel Tesfaye',
    phone: '+251114390250',
    email: 'distribution@cadila-demo.et',
    address: 'Gelan Industrial Zone, Oromia',
    notes: 'Antibiotics, cardiovascular, and GI lines',
  },
  {
    name: 'MedTech Ethiopia Trading',
    contactPerson: 'Solomon Mengistu',
    phone: '+251116184420',
    email: 'procurement@medtech-demo.et',
    address: 'Bole Medhanialem, Addis Ababa',
    notes: 'Imported branded therapies & Rx specialty lines',
  },
  {
    name: 'East Africa Pharma PLC',
    contactPerson: 'Selam Bekele',
    phone: '+251115540910',
    email: 'orders@eastafricapharma-demo.et',
    address: 'Kirkos Sub-City, Addis Ababa',
    notes: 'OTC, respiratory, and chronic care portfolio',
  },
  {
    name: 'Abyssinia Medical Supplies',
    contactPerson: 'Yohannes Girma',
    phone: '+251116457730',
    email: 'info@abyssiniamed-demo.et',
    address: 'Gerji, Addis Ababa',
    notes: 'Topicals, syrups, and healthcare consumables',
  },
  {
    name: 'Nile Health Importers',
    contactPerson: 'Mekdes Assefa',
    phone: '+251116671190',
    email: 'coldchain@nilehealth-demo.et',
    address: 'Kazanchis, Addis Ababa',
    notes: 'Cold-chain insulin, inhalers, and supplements',
  },
];
