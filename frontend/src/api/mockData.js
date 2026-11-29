/**
 * Seed data for the in-browser demo mode.
 *
 * The shape of every record matches the DTOs of the Spring Boot services
 * (ms-1 .. ms-4), so switching VITE_API_MODE=live does not require any
 * changes to the UI.
 */

import { todayISO, calcRentalDays, calcTotalCost } from '../utils.js';

const now = () => new Date().toISOString();

/** Builds a fresh database. Called when there is nothing in localStorage yet. */
export function seedDatabase() {
  const contractors = [
    {
      id: 1,
      name: 'Rajesh Kumar',
      company: 'Kumar Infra Projects Pvt Ltd',
      email: 'rajesh@kumarinfra.in',
      phone: '+91 98110 22331',
      licenseNumber: 'CON-2019-4471',
      city: 'Noida',
      address: 'Plot 14, Sector 63, Noida, UP',
      status: 'ACTIVE',
      createdAt: now(),
    },
    {
      id: 2,
      name: 'Priya Sharma',
      company: 'Sharma & Sons Builders',
      email: 'priya@sharmabuilders.in',
      phone: '+91 99870 11225',
      licenseNumber: 'CON-2020-8812',
      city: 'Gurugram',
      address: 'Tower B, Cyber City, Gurugram, HR',
      status: 'ACTIVE',
      createdAt: now(),
    },
    {
      id: 3,
      name: 'Amit Verma',
      company: 'Verma Construction Co.',
      email: 'amit@vermaconstruction.in',
      phone: '+91 90045 77881',
      licenseNumber: 'CON-2018-2290',
      city: 'Pune',
      address: 'Lane 7, Baner, Pune, MH',
      status: 'ACTIVE',
      createdAt: now(),
    },
    {
      id: 4,
      name: 'Sneha Iyer',
      company: 'Iyer Mega Structures',
      email: 'sneha@iyermega.in',
      phone: '+91 97400 33445',
      licenseNumber: 'CON-2021-6634',
      city: 'Bengaluru',
      address: 'Outer Ring Rd, Whitefield, KA',
      status: 'SUSPENDED',
      createdAt: now(),
    },
    {
      id: 5,
      name: 'Mohammed Faiz',
      company: 'Faiz Civil Works',
      email: 'faiz@faizcivil.in',
      phone: '+91 93223 55667',
      licenseNumber: 'CON-2022-1109',
      city: 'Mumbai',
      address: 'Marol MIDC, Andheri East, MH',
      status: 'ACTIVE',
      createdAt: now(),
    },
    {
      id: 6,
      name: 'Deepak Nair',
      company: 'Nair Infra Builders LLP',
      email: 'deepak@nairinfra.in',
      phone: '+91 98450 99001',
      licenseNumber: 'CON-2017-7752',
      city: 'Hyderabad',
      address: 'Gachibowli, Hyderabad, TS',
      status: 'INACTIVE',
      createdAt: now(),
    },
  ];

  const equipment = [
    {
      id: 1,
      name: 'CAT 320 Excavator',
      type: 'Excavator',
      model: '320 GC',
      manufacturer: 'Caterpillar',
      dailyPrice: 8500,
      location: 'Sector 62, Noida',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 2,
      name: 'Komatsu PC210 Excavator',
      type: 'Excavator',
      model: 'PC210-10',
      manufacturer: 'Komatsu',
      dailyPrice: 7800,
      location: 'Gomti Nagar, Lucknow',
      status: 'DISPATCHED',
      createdAt: now(),
    },
    {
      id: 3,
      name: 'Liebherr LTM 1090 Crane',
      type: 'Crane',
      model: 'LTM 1090-4.2',
      manufacturer: 'Liebherr',
      dailyPrice: 24000,
      location: 'Cyber City, Gurugram',
      status: 'RESERVED',
      createdAt: now(),
    },
    {
      id: 4,
      name: 'JCB 3DX Backhoe',
      type: 'Backhoe',
      model: '3DX Xtra',
      manufacturer: 'JCB',
      dailyPrice: 4200,
      location: 'Hinjewadi, Pune',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 5,
      name: 'Volvo A40G Dump Truck',
      type: 'Dump Truck',
      model: 'A40G',
      manufacturer: 'Volvo',
      dailyPrice: 11500,
      location: 'Whitefield, Bengaluru',
      status: 'MAINTENANCE',
      createdAt: now(),
    },
    {
      id: 6,
      name: 'CAT 966M Wheel Loader',
      type: 'Wheel Loader',
      model: '966M',
      manufacturer: 'Caterpillar',
      dailyPrice: 9200,
      location: 'Andheri East, Mumbai',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 7,
      name: 'Hitachi ZX200 Excavator',
      type: 'Excavator',
      model: 'ZX200-5G',
      manufacturer: 'Hitachi',
      dailyPrice: 7400,
      location: 'Salt Lake, Kolkata',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 8,
      name: 'Schwing Stinger 38 Pump',
      type: 'Concrete Mixer',
      model: 'Stinger 38',
      manufacturer: 'Volvo',
      dailyPrice: 6800,
      location: 'Gachibowli, Hyderabad',
      status: 'RESERVED',
      createdAt: now(),
    },
    {
      id: 9,
      name: 'Bobcat S650 Loader',
      type: 'Wheel Loader',
      model: 'S650',
      manufacturer: 'Bobcat',
      dailyPrice: 5600,
      location: 'Sector 62, Noida',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 10,
      name: 'JCB 540-170 Telehandler',
      type: 'Telehandler',
      model: '540-170',
      manufacturer: 'JCB',
      dailyPrice: 6900,
      location: 'Cyber City, Gurugram',
      status: 'DISPATCHED',
      createdAt: now(),
    },
    {
      id: 11,
      name: 'Doosan DX225 Excavator',
      type: 'Excavator',
      model: 'DX225LC-5',
      manufacturer: 'Doosan',
      dailyPrice: 8100,
      location: 'Hinjewadi, Pune',
      status: 'AVAILABLE',
      createdAt: now(),
    },
    {
      id: 12,
      name: 'BOMAG BW212 Compactor',
      type: 'Compactor',
      model: 'BW212 D-40',
      manufacturer: 'Volvo',
      dailyPrice: 3900,
      location: 'Marol MIDC, Andheri East, MH',
      status: 'MAINTENANCE',
      createdAt: now(),
    },
  ];

  const rentalSeeds = [
    { contractorId: 1, equipmentId: 2, start: -6, end: 5 },
    { contractorId: 2, equipmentId: 3, start: -2, end: 8 },
    { contractorId: 3, equipmentId: 10, start: -9, end: -1 },
    { contractorId: 5, equipmentId: 8, start: -1, end: 11 },
    { contractorId: 1, equipmentId: 4, start: -14, end: -8 },
    { contractorId: 4, equipmentId: 1, start: -3, end: 14 },
  ];

  const rentals = rentalSeeds.map((seed, index) => {
    const contractor = contractors.find((c) => c.id === seed.contractorId);
    const item = equipment.find((e) => e.id === seed.equipmentId);
    const startDate = todayISO(seed.start);
    const endDate = todayISO(seed.end);
    const rentalDays = calcRentalDays(startDate, endDate);

    return {
      id: index + 1,
      contractorId: contractor.id,
      contractorName: contractor.name,
      contractorCompany: contractor.company,
      equipmentId: item.id,
      equipmentName: item.name,
      startDate,
      endDate,
      rentalDays,
      dailyPrice: item.dailyPrice,
      totalCost: calcTotalCost(item.dailyPrice, rentalDays),
      status: seed.end < 0 ? 'COMPLETED' : 'ONGOING',
      createdAt: now(),
    };
  });

  const dispatchSeeds = [
    { rentalId: 1, site: 'Sector 62, Noida', status: 'IN_TRANSIT' },
    { rentalId: 2, site: 'Cyber City, Gurugram', status: 'APPROVED' },
    { rentalId: 3, site: 'Hinjewadi, Pune', status: 'DELIVERED' },
    { rentalId: 4, site: 'Gachibowli, Hyderabad', status: 'PENDING' },
    { rentalId: 5, site: 'Baner, Pune', status: 'RETURNED' },
    { rentalId: 6, site: 'Sector 63, Noida', status: 'PENDING' },
  ];

  const dispatches = dispatchSeeds.map((seed, index) => {
    const rental = rentals.find((r) => r.id === seed.rentalId);
    return {
      id: index + 1,
      rentalId: rental.id,
      contractorId: rental.contractorId,
      contractorName: rental.contractorName,
      equipmentId: rental.equipmentId,
      equipmentName: rental.equipmentName,
      siteLocation: seed.site,
      notes: '',
      status: seed.status,
      createdAt: now(),
      updatedAt: now(),
    };
  });

  const users = [
    {
      id: 1,
      username: 'admin',
      email: 'admin@buildasset.in',
      password: 'admin123',
      role: 'ADMIN',
    },
    {
      id: 2,
      username: 'contractor',
      email: 'contractor@buildasset.in',
      password: 'contractor123',
      role: 'CONTRACTOR',
    },
    {
      id: 3,
      username: 'staff',
      email: 'staff@buildasset.in',
      password: 'staff123',
      role: 'STAFF',
    },
  ];

  return {
    version: 1,
    seq: {
      contractors: contractors.length,
      equipment: equipment.length,
      rentals: rentals.length,
      dispatches: dispatches.length,
      users: users.length,
    },
    contractors,
    equipment,
    rentals,
    dispatches,
    users,
  };
}
