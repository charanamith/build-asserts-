/**
 * Domain constants shared by the UI and the seed data.
 *
 * These mirror the enums defined in the Spring Boot services
 * (EquipmentStatus, DispatchStatus, Role...).
 */

export const EQUIPMENT_STATUS = [
  'AVAILABLE',
  'RESERVED',
  'DISPATCHED',
  'MAINTENANCE',
];

export const DISPATCH_STATUS = [
  'PENDING',
  'APPROVED',
  'IN_TRANSIT',
  'DELIVERED',
  'RETURNED',
  'CANCELLED',
];

export const RENTAL_STATUS = ['ONGOING', 'COMPLETED', 'CANCELLED'];

export const CONTRACTOR_STATUS = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export const ROLES = ['ADMIN', 'CONTRACTOR', 'STAFF'];

export const EQUIPMENT_TYPES = [
  'Excavator',
  'Crane',
  'Bulldozer',
  'Wheel Loader',
  'Backhoe',
  'Dump Truck',
  'Concrete Mixer',
  'Telehandler',
  'Compactor',
  'Boom Lift',
];

export const MANUFACTURERS = [
  'Caterpillar',
  'Komatsu',
  'Volvo',
  'Hitachi',
  'JCB',
  'Liebherr',
  'Bobcat',
  'Doosan',
];

export const SITE_LOCATIONS = [
  'Sector 62, Noida',
  'Gomti Nagar, Lucknow',
  'Cyber City, Gurugram',
  'Hinjewadi, Pune',
  'Whitefield, Bengaluru',
  'Andheri East, Mumbai',
  'Salt Lake, Kolkata',
  'Gachibowli, Hyderabad',
];

/** Badge colour per status — drives the bar charts on the dashboard. */
export const STATUS_COLORS = {
  AVAILABLE: '#16a34a',
  RESERVED: '#f59e0b',
  DISPATCHED: '#7c3aed',
  MAINTENANCE: '#dc2626',
  PENDING: '#f59e0b',
  APPROVED: '#2563eb',
  IN_TRANSIT: '#7c3aed',
  DELIVERED: '#16a34a',
  RETURNED: '#0891b2',
  CANCELLED: '#dc2626',
  ONGOING: '#2563eb',
  COMPLETED: '#16a34a',
};
