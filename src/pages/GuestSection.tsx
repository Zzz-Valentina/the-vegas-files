import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useGuest } from '../data/GuestContext';
import { EditName } from '../firebase/PrivateGuest';
import type { Account } from '../firebase/accounts';
import { PersonalLedger } from '../ledger/LedgerPage';
import { FamilyTable } from '../game/FamilyTable';
import { PrivateLedgerPage } from '../ledger/PrivateLedgerPage';
import { GuestHome, Info, Itinerary, Packing, PersonalFlights, Profile, Surprises } from './Guest';

export function GuestSection({
  section,
  account,
  fallback,
}: {
  section?: string;
  account?: Account;
  fallback?: ReactNode;
}) {
  const { base, preview, role } = useGuest();
  switch (section) {
    case undefined:
      return <GuestHome />;
    case 'itinerario':
      return <Itinerary />;
    case 'mesa':
      return <FamilyTable key={base} uid={account?.id} preview={preview} />;
    case 'preparativos':
      return <Packing />;
    case 'vuelos':
      return <PersonalFlights />;
    case 'sorpresas':
      return <Surprises />;
    case 'informacion':
      return <Info />;
    case 'perfil':
      return <Profile>{account && !preview && <EditName account={account} />}</Profile>;
    case 'cuentas':
      return account && account.role === role && account.role !== 'administradora' ? (
        <PrivateLedgerPage account={account} base={base} />
      ) : (
        <PersonalLedger records={[]} base={base} />
      );
    default:
      return (
        fallback ?? (
          <Link className="button soft" to={base}>
            Volver al inicio del pase
          </Link>
        )
      );
  }
}
