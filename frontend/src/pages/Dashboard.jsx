import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarRange,
  CheckCircle2,
  HardHat,
  Route,
  Truck,
} from 'lucide-react';

import { api } from '../api/index.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  DISPATCH_STATUS,
  EQUIPMENT_STATUS,
  STATUS_COLORS,
} from '../constants.js';
import {
  Badge,
  BarRow,
  EmptyState,
  Loading,
  StatCard,
} from '../components/ui.jsx';
import { formatCurrency, formatDate, titleCase } from '../utils.js';

export default function Dashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.contractors.list(),
      api.equipment.list(),
      api.rentals.list(),
      api.dispatches.list(),
    ])
      .then(([contractors, equipment, rentals, dispatches]) => {
        if (active) setData({ contractors, equipment, rentals, dispatches });
      })
      .catch((err) => {
        toast.error(err.message || 'Failed to load dashboard');
        if (active)
          setData({ contractors: [], equipment: [], rentals: [], dispatches: [] });
      });
    return () => {
      active = false;
    };
  }, [toast]);

  if (!data) return <Loading label="Loading operational metrics…" />;

  const { contractors, equipment, rentals, dispatches } = data;

  const availableEquip = equipment.filter((e) => e.status === 'AVAILABLE').length;
  const ongoingRentals = rentals.filter((r) => r.status === 'ONGOING').length;
  const openDispatches = dispatches.filter(
    (d) => d.status !== 'RETURNED' && d.status !== 'CANCELLED'
  ).length;
  const bookedRevenue = rentals
    .filter((r) => r.status !== 'CANCELLED')
    .reduce((sum, r) => sum + (Number(r.totalCost) || 0), 0);

  return (
    <div>
      <div className="grid grid-4">
        <StatCard
          icon={Truck}
          label="Total equipment"
          value={equipment.length}
          note={`${availableEquip} available for booking`}
          tint="amber"
        />
        <StatCard
          icon={CalendarRange}
          label="Rental bookings"
          value={rentals.length}
          note={`${ongoingRentals} currently ongoing`}
          tint="blue"
        />
        <StatCard
          icon={Route}
          label="Open dispatches"
          value={openDispatches}
          note={`${dispatches.length} total dispatches`}
          tint="purple"
        />
        <StatCard
          icon={CheckCircle2}
          label="Booked value"
          value={formatCurrency(bookedRevenue)}
          note={`${contractors.length} registered contractors`}
          tint="green"
        />
      </div>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head">
            <h3>Equipment by status</h3>
            <span className="spacer" />
            <Link to="/equipment" className="btn btn-ghost btn-sm">
              View fleet
            </Link>
          </div>
          <div className="card-body">
            {EQUIPMENT_STATUS.map((status) => (
              <BarRow
                key={status}
                label={titleCase(status)}
                value={equipment.filter((e) => e.status === status).length}
                max={equipment.length}
                color={STATUS_COLORS[status]}
              />
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Dispatches by stage</h3>
            <span className="spacer" />
            <Link to="/dispatch" className="btn btn-ghost btn-sm">
              View dispatches
            </Link>
          </div>
          <div className="card-body">
            {DISPATCH_STATUS.map((status) => (
              <BarRow
                key={status}
                label={titleCase(status)}
                value={dispatches.filter((d) => d.status === status).length}
                max={dispatches.length}
                color={STATUS_COLORS[status]}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <h3>Recent rental bookings</h3>
          <span className="spacer" />
          <Link to="/rentals" className="btn btn-ghost btn-sm">
            Manage rentals
          </Link>
        </div>

        {rentals.length === 0 ? (
          <EmptyState
            icon={HardHat}
            title="No rental bookings yet"
            message="Create a rental booking from the Rentals page."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Equipment</th>
                  <th>Contractor</th>
                  <th>Period</th>
                  <th>Total cost</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rentals.slice(0, 5).map((r) => (
                  <tr key={r.id}>
                    <td className="mono">#{r.id}</td>
                    <td>
                      <div className="cell-title">{r.equipmentName}</div>
                    </td>
                    <td>{r.contractorName}</td>
                    <td>
                      {formatDate(r.startDate)} → {formatDate(r.endDate)}
                    </td>
                    <td className="mono">{formatCurrency(r.totalCost)}</td>
                    <td>
                      <Badge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
