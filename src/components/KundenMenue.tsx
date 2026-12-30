import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown, ClipboardCheck, MapPin, Plus, Printer } from "lucide-react";
import styles from "./KundenMenue.module.css";
import { pfad } from "../helpers/pfad";
import { useKunden } from "../helpers/useKunden";

const ALLE = "alle";
const SEITEN = [
  { reiter: "geraete", name: "Geräte", Symbol: ClipboardCheck },
  { reiter: "orte", name: "Orte", Symbol: MapPin },
  { reiter: "protokoll", name: "Protokolle", Symbol: Printer },
] as const;

type Props = { kundeId: string | undefined; onNeuerKunde: () => void };

/** Kundenliste im Menü: Jeder Kunde klappt seine Seiten auf, immer nur einer ist offen. */
export const KundenMenue = ({ kundeId, onNeuerKunde }: Props) => {
  const kunden = useKunden();
  const { pathname } = useLocation();
  const gewaehlt =
    kundeId ?? (/^\/(geraete|orte|protokoll|ueberfaellig)$/.test(pathname) ? ALLE : null);
  const [offen, setOffen] = useState(gewaehlt);
  // Wird der Kunde woanders gewechselt (z. B. in der Übersicht), klappt er auch hier auf.
  const [vorher, setVorher] = useState(gewaehlt);
  if (vorher !== gewaehlt) {
    setVorher(gewaehlt);
    if (gewaehlt) setOffen(gewaehlt);
  }

  const eintraege = [
    ...(kunden.data ?? [])
      .filter((k) => !k.archiviert || k.id === kundeId)
      .map((k) => ({ id: k.id, nummer: k.kunden_nr, name: k.name })),
    { id: ALLE, nummer: null, name: "Alle Kunden" },
  ];

  return (
    <div className={styles.bereich}>
      <NavLink to="/" end className={styles.titel} title="Zur Kundenübersicht">
        Kunden
      </NavLink>
      <ul className={styles.liste}>
        {eintraege.map((k) => (
          <li key={k.id}>
            <button
              type="button"
              className={`${styles.kunde} ${k.id === gewaehlt ? styles.gewaehlt : ""}`}
              aria-expanded={offen === k.id}
              onClick={() => setOffen(offen === k.id ? null : k.id)}
            >
              <span className={styles.text}>
                {k.nummer && <span className={styles.nummer}>{k.nummer}</span>}
                <span>{k.name}</span>
              </span>
              <ChevronDown size={18} className={styles.pfeil} />
            </button>
            {offen === k.id && (
              <div className={styles.seiten}>
                {SEITEN.map(({ reiter, name, Symbol }) => (
                  <NavLink
                    key={reiter}
                    to={pfad(reiter, k.id === ALLE ? null : k.id)}
                    end
                    className={({ isActive }) => `${styles.seite} ${isActive ? styles.aktiv : ""}`}
                  >
                    <Symbol size={18} /> {name}
                  </NavLink>
                ))}
              </div>
            )}
          </li>
        ))}
        <li>
          <button type="button" className={styles.neu} onClick={onNeuerKunde}>
            <span className={styles.plus}>
              <Plus size={18} />
            </span>
            Neuer Kunde
          </button>
        </li>
      </ul>
    </div>
  );
};
