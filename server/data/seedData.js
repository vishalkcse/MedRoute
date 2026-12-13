const bcrypt = require('bcryptjs');

const HOSPITALS = [
  {
    id: 'hosp-rml',
    name: 'Dr. Ram Manohar Lohia Hospital',
    address: 'Baba Kharak Singh Marg, Connaught Place, New Delhi',
    city: 'New Delhi',
    phone: '011-23404446',
    traumaLevel: 'Level I',
    specialties: ['Cardiac Care', 'Emergency Trauma', 'Neurology'],
    location: {
      type: 'Point',
      coordinates: [77.2022, 28.6258]
    },
    beds: {
      icuTotal: 14,
      icuAvailable: 0,
      oxygenTotal: 30,
      oxygenAvailable: 3,
      ventilatorTotal: 8,
      ventilatorAvailable: 0,
      generalTotal: 60,
      generalAvailable: 11
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-gangaram',
    name: 'Sir Ganga Ram Hospital',
    address: 'Rajinder Nagar, New Delhi',
    city: 'New Delhi',
    phone: '011-25750000',
    traumaLevel: 'Level I',
    specialties: ['ICU Critical Care', 'Cardiology', 'Pulmonology'],
    location: {
      type: 'Point',
      coordinates: [77.1895, 28.6386]
    },
    beds: {
      icuTotal: 18,
      icuAvailable: 5,
      oxygenTotal: 40,
      oxygenAvailable: 14,
      ventilatorTotal: 10,
      ventilatorAvailable: 3,
      generalTotal: 80,
      generalAvailable: 22
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-aiims',
    name: 'AIIMS Trauma & Emergency Center',
    address: 'Ansari Nagar East, Sri Aurobindo Marg, New Delhi',
    city: 'New Delhi',
    phone: '011-26588500',
    traumaLevel: 'Level I',
    specialties: ['Polytrauma', 'Neurosurgery', 'Cardiac ICU', 'Burns'],
    location: {
      type: 'Point',
      coordinates: [77.21, 28.5672]
    },
    beds: {
      icuTotal: 28,
      icuAvailable: 7,
      oxygenTotal: 65,
      oxygenAvailable: 19,
      ventilatorTotal: 16,
      ventilatorAvailable: 4,
      generalTotal: 120,
      generalAvailable: 31
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-safdarjung',
    name: 'VMMC & Safdarjung Emergency Wing',
    address: 'Ring Road, Opposite AIIMS, New Delhi',
    city: 'New Delhi',
    phone: '011-26707444',
    traumaLevel: 'Level I',
    specialties: ['Respiratory ICU', 'Orthopedics', 'Toxicology'],
    location: {
      type: 'Point',
      coordinates: [77.206, 28.5681]
    },
    beds: {
      icuTotal: 20,
      icuAvailable: 2,
      oxygenTotal: 50,
      oxygenAvailable: 11,
      ventilatorTotal: 12,
      ventilatorAvailable: 2,
      generalTotal: 90,
      generalAvailable: 18
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-fortis-okhla',
    name: 'Fortis Escorts Heart Institute',
    address: 'Okhla Road, New Friends Colony, New Delhi',
    city: 'New Delhi',
    phone: '011-47135000',
    traumaLevel: 'Level I',
    specialties: ['Cardiac Emergency', 'Stroke Unit', 'Ventilator ICU'],
    location: {
      type: 'Point',
      coordinates: [77.2742, 28.5604]
    },
    beds: {
      icuTotal: 22,
      icuAvailable: 6,
      oxygenTotal: 35,
      oxygenAvailable: 12,
      ventilatorTotal: 14,
      ventilatorAvailable: 5,
      generalTotal: 55,
      generalAvailable: 16
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-apollo',
    name: 'Indraprastha Apollo Emergency Care',
    address: 'Sarita Vihar, Delhi Mathura Road, New Delhi',
    city: 'New Delhi',
    phone: '011-71791090',
    traumaLevel: 'Level I',
    specialties: ['Cardiac ICU', 'Stroke', 'Pediatric Emergency'],
    location: {
      type: 'Point',
      coordinates: [77.2834, 28.5407]
    },
    beds: {
      icuTotal: 24,
      icuAvailable: 8,
      oxygenTotal: 45,
      oxygenAvailable: 17,
      ventilatorTotal: 14,
      ventilatorAvailable: 6,
      generalTotal: 75,
      generalAvailable: 24
    },
    acceptingEmergencies: true
  },
  {
    id: 'hosp-max-saket',
    name: 'Max Super Speciality Hospital',
    address: 'Press Enclave Marg, Saket, New Delhi',
    city: 'New Delhi',
    phone: '011-26515050',
    traumaLevel: 'Level II',
    specialties: ['Trauma Care', 'Oxygen Support', 'Neurology'],
    location: {
      type: 'Point',
      coordinates: [77.2119, 28.5276]
    },
    beds: {
      icuTotal: 16,
      icuAvailable: 4,
      oxygenTotal: 32,
      oxygenAvailable: 9,
      ventilatorTotal: 9,
      ventilatorAvailable: 2,
      generalTotal: 60,
      generalAvailable: 14
    },
    acceptingEmergencies: true
  }
];

const AMBULANCES = [
  {
    id: 'amb-101',
    vehicleNumber: 'DL-01-EM-101',
    driverName: 'Rajesh Sharma',
    driverPhone: '9811001101',
    type: 'Cardiac',
    status: 'available',
    activeEmergencyId: '',
    location: {
      type: 'Point',
      coordinates: [77.2167, 28.6315]
    },
    heading: 180,
    speedKmh: 0
  },
  {
    id: 'amb-102',
    vehicleNumber: 'DL-01-EM-102',
    driverName: 'Vikram Singh',
    driverPhone: '9811001102',
    type: 'ALS',
    status: 'available',
    activeEmergencyId: '',
    location: {
      type: 'Point',
      coordinates: [77.2045, 28.5792]
    },
    heading: 90,
    speedKmh: 0
  },
  {
    id: 'amb-103',
    vehicleNumber: 'DL-01-EM-103',
    driverName: 'Amit Kumar',
    driverPhone: '9811001103',
    type: 'ALS',
    status: 'available',
    activeEmergencyId: '',
    location: {
      type: 'Point',
      coordinates: [77.2588, 28.5701]
    },
    heading: 270,
    speedKmh: 0
  },
  {
    id: 'amb-104',
    vehicleNumber: 'DL-01-EM-104',
    driverName: 'Suresh Yadav',
    driverPhone: '9811001104',
    type: 'BLS',
    status: 'available',
    activeEmergencyId: '',
    location: {
      type: 'Point',
      coordinates: [77.1762, 28.6285]
    },
    heading: 45,
    speedKmh: 0
  },
  {
    id: 'amb-105',
    vehicleNumber: 'DL-01-EM-105',
    driverName: 'Manoj Tiwari',
    driverPhone: '9811001105',
    type: 'Cardiac',
    status: 'available',
    activeEmergencyId: '',
    location: {
      type: 'Point',
      coordinates: [77.2185, 28.5322]
    },
    heading: 0,
    speedKmh: 0
  }
];

async function createInitialUsers() {
  const defaultHash = await bcrypt.hash('Demo@123', 10);

  return [
    {
      id: 'usr-caller-01',
      name: 'Vishal Caller',
      email: 'caller@medroute.in',
      passwordHash: defaultHash,
      phone: '9876543210',
      role: 'caller',
      hospitalId: '',
      ambulanceId: ''
    },
    {
      id: 'usr-driver-01',
      name: 'Rajesh Sharma',
      email: 'driver@medroute.in',
      passwordHash: defaultHash,
      phone: '9811001101',
      role: 'driver',
      hospitalId: '',
      ambulanceId: 'amb-101'
    },
    {
      id: 'usr-er-01',
      name: 'AIIMS ER Desk',
      email: 'er@aiims.medroute.in',
      passwordHash: defaultHash,
      phone: '011-26588500',
      role: 'hospital_er',
      hospitalId: 'hosp-aiims',
      ambulanceId: ''
    },
    {
      id: 'usr-er-02',
      name: 'Ganga Ram ER Desk',
      email: 'er@gangaram.medroute.in',
      passwordHash: defaultHash,
      phone: '011-25750000',
      role: 'hospital_er',
      hospitalId: 'hosp-gangaram',
      ambulanceId: ''
    },
    {
      id: 'usr-admin-01',
      name: 'Vishal Kumar',
      email: 'admin@medroute.in',
      passwordHash: defaultHash,
      phone: '9999999999',
      role: 'admin',
      hospitalId: '',
      ambulanceId: ''
    }
  ];
}

module.exports = {
  HOSPITALS,
  AMBULANCES,
  createInitialUsers
};
