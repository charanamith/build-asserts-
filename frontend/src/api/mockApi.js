/**
 * In-browser mock API.
 *
 * Implements exactly the same operations (and the same success/error
 * contract) as the Spring Boot services, so the UI code that talks to it
 * works unchanged once VITE_API_MODE=live.
 *
 * State is cached in localStorage so edits survive a page refresh.
 */

import { MOCK_LATENCY, TOKEN_KEY } from '../config.js';
import { ApiError } from './errors.js';
import { seedDatabase } from './mockData.js';
import { calcRentalDays, calcTotalCost } from '../utils.js';

const DB_KEY = 'buildasset.mockdb.v1';

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

function load() {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch {
    /* corrupted cache — fall through and re-seed */
  }
  const fresh = seedDatabase();
  save(fresh);
  return fresh;
}

function save(db) {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* private mode / quota — the app still works, it just won't persist */
  }
}

let db = load();

export function resetDatabase() {
  db = seedDatabase();
  save(db);
  return db;
}

/* ------------------------------------------------------------------ */
/* Error helpers — mirror the backend's HTTP semantics                 */
/* ------------------------------------------------------------------ */

const notFound = (what) => new ApiError(404, `${what} not found`);
const conflict = (msg) => new ApiError(409, msg);
const badRequest = (msg, details) => new ApiError(400, msg, details);

/** Simulates network latency so loading states are visible in the demo. */
const wait = (ms = MOCK_LATENCY) => new Promise((r) => setTimeout(r, ms));

function nextId(bucket) {
  db.seq[bucket] = (db.seq[bucket] || 0) + 1;
  return db.seq[bucket];
}

/* ------------------------------------------------------------------ */
/* Validation — the same rules the backend will enforce               */
/* ------------------------------------------------------------------ */

function validateContractor(dto, id = null) {
  const errors = {};
  if (!dto.name?.trim()) errors.name = 'Contractor name is required';
  if (!dto.company?.trim()) errors.company = 'Company name is required';
  if (!dto.email?.trim()) {
    errors.email = 'Email is required';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dto.email)) {
    errors.email = 'Enter a valid email address';
  }
  if (!dto.phone?.trim()) errors.phone = 'Phone number is required';
  if (!dto.city?.trim()) errors.city = 'City is required';

  const clash = db.contractors.find(
    (c) => c.id !== id && c.email.toLowerCase() === (dto.email || '').toLowerCase()
  );
  if (clash) errors.email = `Email already registered to ${clash.company}`;

  if (Object.keys(errors).length) {
    throw badRequest('Validation failed', errors);
  }
}

function validateEquipment(dto, id = null) {
  const errors = {};
  if (!dto.name?.trim()) errors.name = 'Equipment name is required';
  if (!dto.type?.trim()) errors.type = 'Equipment type is required';
  if (!dto.model?.trim()) errors.model = 'Model is required';
  if (!dto.manufacturer?.trim()) errors.manufacturer = 'Manufacturer is required';
  if (!dto.location?.trim()) errors.location = 'Location is required';

  const price = Number(dto.dailyPrice);
  if (!Number.isFinite(price) || price <= 0) {
    errors.dailyPrice = 'Daily price must be greater than 0';
  }

  const clash = db.equipment.find(
    (e) =>
      e.id !== id &&
      e.name.toLowerCase() === (dto.name || '').toLowerCase() &&
      e.model.toLowerCase() === (dto.model || '').toLowerCase()
  );
  if (clash) errors.name = 'An identical equipment record already exists';

  if (Object.keys(errors).length) {
    throw badRequest('Validation failed', errors);
  }
}

/* ------------------------------------------------------------------ */
/* Auth (ms-5)                                                         */
/* ------------------------------------------------------------------ */

/** Fake, structurally-correct JWT so the live path can be exercised too. */
function issueMockToken(user) {
  const b64 = (o) => window.btoa(JSON.stringify(o)).replace(/=+$/, '');
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({
    sub: user.username,
    role: user.role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  });
  return `${header}.${payload}.demo-signature`;
}

const auth = {
  async login({ username, password }) {
    await wait();
    if (!username?.trim() || !password?.trim()) {
      throw badRequest('Username and password are required');
    }
    const user = db.users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (!user || user.password !== password) {
      throw new ApiError(401, 'Invalid username or password');
    }
    return {
      token: issueMockToken(user),
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };
  },

  async register(dto) {
    await wait();
    const errors = {};
    if (!dto.username?.trim()) errors.username = 'Username is required';
    if (!dto.email?.trim()) errors.email = 'Email is required';
    if (!dto.password || dto.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    if (db.users.some((u) => u.username.toLowerCase() === (dto.username || '').toLowerCase())) {
      errors.username = 'Username already taken';
    }
    if (Object.keys(errors).length) throw badRequest('Validation failed', errors);

    const user = {
      id: nextId('users'),
      username: dto.username.trim(),
      email: dto.email.trim(),
      password: dto.password,
      role: dto.role || 'CONTRACTOR',
    };
    db.users.push(user);
    save(db);
    return { id: user.id, username: user.username, role: user.role };
  },
};

/* ------------------------------------------------------------------ */
/* Contractors (ms-1)                                                  */
/* ------------------------------------------------------------------ */

const contractors = {
  async list() {
    await wait();
    return [...db.contractors].sort((a, b) => b.id - a.id);
  },
  async get(id) {
    await wait();
    const found = db.contractors.find((c) => c.id === Number(id));
    if (!found) throw notFound('Contractor');
    return found;
  },
  async create(dto) {
    await wait();
    validateContractor(dto);
    const record = {
      id: nextId('contractors'),
      name: dto.name.trim(),
      company: dto.company.trim(),
      email: dto.email.trim(),
      phone: dto.phone.trim(),
      licenseNumber: dto.licenseNumber?.trim() || '—',
      city: dto.city.trim(),
      address: dto.address?.trim() || '',
      status: dto.status || 'ACTIVE',
      createdAt: new Date().toISOString(),
    };
    db.contractors.push(record);
    save(db);
    return record;
  },
  async update(id, dto) {
    await wait();
    const idx = db.contractors.findIndex((c) => c.id === Number(id));
    if (idx === -1) throw notFound('Contractor');
    validateContractor(dto, Number(id));
    db.contractors[idx] = { ...db.contractors[idx], ...dto, id: Number(id) };
    save(db);
    return db.contractors[idx];
  },
  async remove(id) {
    await wait();
    const idx = db.contractors.findIndex((c) => c.id === Number(id));
    if (idx === -1) throw notFound('Contractor');

    const activeRental = db.rentals.find(
      (r) => r.contractorId === Number(id) && r.status === 'ONGOING'
    );
    if (activeRental) {
      throw conflict(
        `Cannot delete: contractor has an active rental (#${activeRental.id})`
      );
    }
    const [removed] = db.contractors.splice(idx, 1);
    save(db);
    return removed;
  },
};

/* ------------------------------------------------------------------ */
/* Equipment (ms-2)                                                    */
/* ------------------------------------------------------------------ */

const equipment = {
  async list() {
    await wait();
    return [...db.equipment].sort((a, b) => b.id - a.id);
  },
  async get(id) {
    await wait();
    const found = db.equipment.find((e) => e.id === Number(id));
    if (!found) throw notFound('Equipment');
    return found;
  },
  async search(query) {
    await wait(180);
    const q = (query || '').toLowerCase().trim();
    if (!q) return equipment.list();
    return db.equipment
      .filter((e) =>
        [e.name, e.type, e.model, e.manufacturer, e.location, e.status]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .sort((a, b) => b.id - a.id);
  },
  async create(dto) {
    await wait();
    validateEquipment(dto);
    const record = {
      id: nextId('equipment'),
      name: dto.name.trim(),
      type: dto.type.trim(),
      model: dto.model.trim(),
      manufacturer: dto.manufacturer.trim(),
      dailyPrice: Number(dto.dailyPrice),
      location: dto.location.trim(),
      status: dto.status || 'AVAILABLE',
      createdAt: new Date().toISOString(),
    };
    db.equipment.push(record);
    save(db);
    return record;
  },
  async update(id, dto) {
    await wait();
    const idx = db.equipment.findIndex((e) => e.id === Number(id));
    if (idx === -1) throw notFound('Equipment');
    validateEquipment(dto, Number(id));
    db.equipment[idx] = {
      ...db.equipment[idx],
      ...dto,
      dailyPrice: Number(dto.dailyPrice),
      id: Number(id),
    };
    save(db);
    return db.equipment[idx];
  },
  async updateStatus(id, status) {
    await wait(180);
    const idx = db.equipment.findIndex((e) => e.id === Number(id));
    if (idx === -1) throw notFound('Equipment');
    db.equipment[idx].status = status;
    save(db);
    return db.equipment[idx];
  },
  async remove(id) {
    await wait();
    const idx = db.equipment.findIndex((e) => e.id === Number(id));
    if (idx === -1) throw notFound('Equipment');

    const linked = db.rentals.find(
      (r) => r.equipmentId === Number(id) && r.status === 'ONGOING'
    );
    if (linked) {
      throw conflict(
        `Cannot delete: equipment is on an active rental (#${linked.id})`
      );
    }
    const [removed] = db.equipment.splice(idx, 1);
    save(db);
    return removed;
  },
};

/* ------------------------------------------------------------------ */
/* Rentals (ms-3)                                                      */
/* ------------------------------------------------------------------ */

const rentals = {
  async list() {
    await wait();
    return [...db.rentals].sort((a, b) => b.id - a.id);
  },
  async get(id) {
    await wait();
    const found = db.rentals.find((r) => r.id === Number(id));
    if (!found) throw notFound('Rental');
    return found;
  },
  async create(dto) {
    await wait();

    const contractor = db.contractors.find((c) => c.id === Number(dto.contractorId));
    if (!contractor) throw badRequest('Selected contractor does not exist');
    if (contractor.status !== 'ACTIVE') {
      throw conflict(`Contractor "${contractor.name}" is ${contractor.status.toLowerCase()}`);
    }

    const item = db.equipment.find((e) => e.id === Number(dto.equipmentId));
    if (!item) throw badRequest('Selected equipment does not exist');
    if (item.status === 'MAINTENANCE') {
      throw conflict(`"${item.name}" is under maintenance and cannot be booked`);
    }

    if (!dto.startDate || !dto.endDate) {
      throw badRequest('Start date and end date are required');
    }
    const rentalDays = calcRentalDays(dto.startDate, dto.endDate);
    if (rentalDays < 1) {
      throw badRequest('End date must be on or after the start date');
    }

    /* --- prevent overlapping bookings for the same equipment --- */
    const start = new Date(`${dto.startDate}T00:00:00`);
    const end = new Date(`${dto.endDate}T00:00:00`);
    const clash = db.rentals.find((r) => {
      if (r.equipmentId !== Number(dto.equipmentId)) return false;
      if (r.status === 'CANCELLED') return false;
      const rStart = new Date(`${r.startDate}T00:00:00`);
      const rEnd = new Date(`${r.endDate}T00:00:00`);
      return start <= rEnd && end >= rStart; // ranges overlap
    });
    if (clash) {
      throw conflict(
        `"${item.name}" is already booked from ${clash.startDate} to ${clash.endDate} (rental #${clash.id})`
      );
    }

    const record = {
      id: nextId('rentals'),
      contractorId: contractor.id,
      contractorName: contractor.name,
      contractorCompany: contractor.company,
      equipmentId: item.id,
      equipmentName: item.name,
      startDate: dto.startDate,
      endDate: dto.endDate,
      rentalDays,
      dailyPrice: item.dailyPrice,
      totalCost: calcTotalCost(item.dailyPrice, rentalDays),
      status: 'ONGOING',
      createdAt: new Date().toISOString(),
    };

    db.rentals.push(record);
    if (item.status === 'AVAILABLE') item.status = 'RESERVED';
    save(db);
    return record;
  },
  async cancel(id) {
    await wait();
    const idx = db.rentals.findIndex((r) => r.id === Number(id));
    if (idx === -1) throw notFound('Rental');
    if (db.rentals[idx].status === 'CANCELLED') {
      throw conflict('Rental is already cancelled');
    }
    db.rentals[idx].status = 'CANCELLED';

    const item = db.equipment.find((e) => e.id === db.rentals[idx].equipmentId);
    if (item && item.status === 'RESERVED') item.status = 'AVAILABLE';

    save(db);
    return db.rentals[idx];
  },
};

/* ------------------------------------------------------------------ */
/* Dispatches (ms-4)                                                   */
/* ------------------------------------------------------------------ */

const dispatches = {
  async list() {
    await wait();
    return [...db.dispatches].sort((a, b) => b.id - a.id);
  },
  async get(id) {
    await wait();
    const found = db.dispatches.find((d) => d.id === Number(id));
    if (!found) throw notFound('Dispatch');
    return found;
  },
  async create(dto) {
    await wait();

    const rental = db.rentals.find((r) => r.id === Number(dto.rentalId));
    if (!rental) throw badRequest('Selected rental does not exist');
    if (rental.status === 'CANCELLED') {
      throw conflict('Cannot dispatch a cancelled rental');
    }
    if (!dto.siteLocation?.trim()) {
      throw badRequest('Construction site location is required', {
        siteLocation: 'Site location is required',
      });
    }

    const duplicate = db.dispatches.find(
      (d) => d.rentalId === rental.id && d.status !== 'RETURNED' && d.status !== 'CANCELLED'
    );
    if (duplicate) {
      throw conflict(`Rental #${rental.id} already has an open dispatch (#${duplicate.id})`);
    }

    const record = {
      id: nextId('dispatches'),
      rentalId: rental.id,
      contractorId: rental.contractorId,
      contractorName: rental.contractorName,
      equipmentId: rental.equipmentId,
      equipmentName: rental.equipmentName,
      siteLocation: dto.siteLocation.trim(),
      notes: dto.notes?.trim() || '',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.dispatches.push(record);
    const item = db.equipment.find((e) => e.id === record.equipmentId);
    if (item && item.status === 'RESERVED') item.status = 'DISPATCHED';
    save(db);
    return record;
  },
  async updateStatus(id, status, notes) {
    await wait();
    const idx = db.dispatches.findIndex((d) => d.id === Number(id));
    if (idx === -1) throw notFound('Dispatch');

    const current = db.dispatches[idx];
    const allowed = {
      PENDING: ['APPROVED', 'CANCELLED'],
      APPROVED: ['IN_TRANSIT', 'CANCELLED'],
      IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
      DELIVERED: ['RETURNED'],
      RETURNED: [],
      CANCELLED: [],
    };
    if (!allowed[current.status]?.includes(status)) {
      throw conflict(
        `A dispatch in "${current.status}" status cannot move to "${status}"`
      );
    }

    db.dispatches[idx] = {
      ...current,
      status,
      notes: notes !== undefined ? notes : current.notes,
      updatedAt: new Date().toISOString(),
    };

    /* Keep equipment status in sync with the dispatch status. */
    const item = db.equipment.find((e) => e.id === current.equipmentId);
    if (item) {
      if (status === 'RETURNED') item.status = 'AVAILABLE';
      else if (status === 'CANCELLED' && item.status === 'DISPATCHED') {
        item.status = 'RESERVED';
      } else if (['APPROVED', 'IN_TRANSIT', 'DELIVERED'].includes(status)) {
        item.status = 'DISPATCHED';
      }
    }

    /* Closing a dispatch completes its rental. */
    if (status === 'RETURNED') {
      const rental = db.rentals.find((r) => r.id === current.rentalId);
      if (rental && rental.status === 'ONGOING') rental.status = 'COMPLETED';
    }

    save(db);
    return db.dispatches[idx];
  },
  /** Explicit "complete equipment return" operation from the spec. */
  async completeReturn(id) {
    return dispatches.updateStatus(id, 'RETURNED');
  },
};

export const mockApi = { auth, contractors, equipment, rentals, dispatches };

export { ApiError, TOKEN_KEY };
