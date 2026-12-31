import { FormEvent, ReactNode, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CircleHelp, LogOut, Menu, RefreshCw, Settings, ShieldAlert } from "lucide-react";
import styles from "./AuthGate.module.css";
import { Button } from "./Button";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import { daten } from "../helpers/daten";
import { pfad } from "../helpers/pfad";
import { istSchmal, useMenue } from "../helpers/useMenue";
import { useAktuelleKundeId } from "../helpers/useAktuelleKundeId";
import { Logo } from "./Logo";
import { KundeForm } from "./KundeForm";
import { KundenMenue } from "./KundenMenue";
import { SicherungHinweis } from "./SicherungHinweis";
import { useSession } from "../helpers/useSession";
import { toast } from "../helpers/toast";

const Marke = () => (
  <div className={styles.marke}>
    <Logo size={32} animiert />
    <span>PrüfWerk</span>
    {daten.lokal && <span className={styles.zusatz}>lokal</span>}
  </div>
);

const Anmeldung = () => {
  const [neu, setNeu] = useState(false);
  const [email, setEmail] = useState("");
  const [passwort, setPasswort] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  const senden = async (e: FormEvent) => {
    e.preventDefault();
    setLaeuft(true);
    setFehler(null);
    setHinweis(null);
    try {
      if (neu) {
        const mailNoetig = await daten.signUp!(email.trim(), passwort);
        if (mailNoetig)
          setHinweis(
            "Fast geschafft: Wir haben dir eine Mail geschickt. Bitte den Link darin anklicken und danach hier anmelden.",
          );
      } else {
        await daten.signIn(email.trim(), passwort);
      }
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Das hat nicht geklappt.");
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <div className={styles.loginSeite}>
      <form className={styles.loginKarte} onSubmit={senden}>
        <Marke />
        <h1 className={styles.loginTitel}>
          {neu ? "Konto anlegen" : "Anmelden"}
        </h1>
        <p className={styles.loginText}>
          Prüfprotokolle und Betriebsmittel – nur für freigegebene Konten.
        </p>
        <label className={styles.feld}>
          <span>E-Mail</span>
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.feld}>
          <span>Passwort</span>
          <Input
            type="password"
            autoComplete={neu ? "new-password" : "current-password"}
            required
            minLength={6}
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
          />
        </label>
        {fehler && <p className={styles.fehler}>{fehler}</p>}
        {hinweis && <p className={styles.hinweis}>{hinweis}</p>}
        <Button type="submit" size="lg" disabled={laeuft}>
          {laeuft ? "Einen Moment …" : neu ? "Konto anlegen" : "Anmelden"}
        </Button>
        {daten.signUp && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setNeu(!neu);
              setFehler(null);
              setHinweis(null);
            }}
          >
            {neu ? "Ich habe schon ein Konto" : "Zum ersten Mal hier? Konto anlegen"}
          </Button>
        )}
      </form>
    </div>
  );
};

const navKlasse = ({ isActive }: { isActive: boolean }) =>
  `${styles.navLink} ${isActive ? styles.aktiv : ""}`;

const Navigation = ({
  kundeId,
  onNeuerKunde,
}: {
  kundeId: string | undefined;
  onNeuerKunde: () => void;
}) => {
  return (
    <nav className={styles.nav} aria-label="Seiten">
      <KundenMenue kundeId={kundeId} onNeuerKunde={onNeuerKunde} />
      <div className={styles.unten}>
        <NavLink to="/hilfe" className={(z) => `${navKlasse(z)} ${styles.hilfe}`}>
          <CircleHelp size={20} /> Hilfe
        </NavLink>
        <NavLink to="/einstellungen" className={navKlasse}>
          <Settings size={20} /> Einstellungen
        </NavLink>
        {!daten.lokal && (
          <Button
            variant="ghost"
            size="icon-md"
            className={styles.abmelden}
            aria-label="Abmelden"
            title="Abmelden"
            onClick={() => {
              daten.signOut();
              toast("Abgemeldet");
            }}
          >
            <LogOut size={20} />
          </Button>
        )}
      </div>
    </nav>
  );
};

export const AuthGate = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const menue = useMenue();
  const kundeId = useAktuelleKundeId();
  const navigate = useNavigate();
  const [neuerKunde, setNeuerKunde] = useState(false);
  const [logoLauf, setLogoLauf] = useState(0);
  const zulassung = useQuery({
    queryKey: ["zugelassen", session?.email],
    queryFn: () => daten.istZugelassen(),
    enabled: !!session,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (!session) return <Anmeldung />;

  if (zulassung.isLoading)
    return (
      <div className={styles.laden}>
        <Skeleton style={{ height: "3rem", width: "14rem" }} />
      </div>
    );

  if (zulassung.isError)
    return (
      <div className={styles.loginSeite}>
        <div className={styles.loginKarte} role="alert">
          <Marke />
          <h1 className={styles.loginTitel}>Gerade nicht erreichbar</h1>
          <p className={styles.loginText}>{zulassung.error.message}</p>
          <Button onClick={() => zulassung.refetch()}>Noch einmal versuchen</Button>
        </div>
      </div>
    );

  if (!zulassung.data)
    return (
      <div className={styles.loginSeite}>
        <div className={styles.loginKarte}>
          <Marke />
          <ShieldAlert size={36} className={styles.warnIcon} />
          <h1 className={styles.loginTitel}>Noch nicht freigeschaltet</h1>
          <p className={styles.loginText}>
            Das Konto <strong>{session.email}</strong> hat noch keinen Zugriff.
            Bitte lass die Adresse in die Zugriffsliste eintragen.
          </p>
          <Button variant="outline" onClick={() => daten.signOut()}>
            Abmelden
          </Button>
        </div>
      </div>
    );

  return (
    <div className={styles.rahmen}>
      <header className={styles.kopf}>
        <Button
          variant="ghost"
          size="icon-md"
          className={styles.burger}
          aria-label={menue.offen ? "Menü zuklappen" : "Menü aufklappen"}
          aria-expanded={menue.offen}
          aria-controls="seitenmenue"
          onClick={menue.umschalten}
        >
          <Menu size={24} />
        </Button>
        <Link to="/" className={styles.markeLink} onClick={() => setLogoLauf(logoLauf + 1)}>
          {/* Neuer key: Beim Antippen läuft das Logo noch einmal */}
          <Marke key={logoLauf} />
        </Link>
        {/* Lädt die ganze App neu: aktuelle Daten und, falls es eine gibt, die neue Version */}
        <Button
          variant="ghost"
          size="icon-md"
          className={styles.aktualisieren}
          aria-label="Aktualisieren"
          title="Aktualisieren"
          onClick={() => window.location.reload()}
        >
          <RefreshCw size={22} />
        </Button>
      </header>
      <div className={styles.koerper}>
        {menue.offen && (
          <>
            <div className={styles.abdunklung} onClick={menue.schliessen} />
            <aside id="seitenmenue" className={styles.menue}>
              <Navigation
                kundeId={kundeId}
                onNeuerKunde={() => {
                  if (istSchmal()) menue.schliessen();
                  setNeuerKunde(true);
                }}
              />
            </aside>
          </>
        )}
        <main className={styles.inhalt}>
          {daten.lokal && <SicherungHinweis />}
          {children}
        </main>
      </div>
      <KundeForm
        kunde={neuerKunde ? "neu" : null}
        onSchliessen={() => setNeuerKunde(false)}
        onAngelegt={(id) => navigate(pfad("orte", id))}
      />
    </div>
  );
};
