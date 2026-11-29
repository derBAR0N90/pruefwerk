import { FormEvent, ReactNode, useState } from "react";
import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Boxes, ClipboardCheck, LogOut, Printer, ShieldAlert } from "lucide-react";
import styles from "./AuthGate.module.css";
import { Button } from "./Button";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import { supabase } from "../helpers/supabase";
import { useSession } from "../helpers/useSession";
import { toast } from "../helpers/toast";

const Marke = () => (
  <div className={styles.marke}>
    <ClipboardCheck size={26} />
    <span>PrüfWerk</span>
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
        const mailNoetig = await supabase.signUp(email.trim(), passwort);
        if (mailNoetig)
          setHinweis(
            "Fast geschafft: Wir haben dir eine Mail geschickt. Bitte den Link darin anklicken und danach hier anmelden.",
          );
      } else {
        await supabase.signIn(email.trim(), passwort);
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
      </form>
    </div>
  );
};

export const AuthGate = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const zulassung = useQuery({
    queryKey: ["zugelassen", session?.email],
    queryFn: () => supabase.istZugelassen(),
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
          <Button variant="outline" onClick={() => supabase.signOut()}>
            Abmelden
          </Button>
        </div>
      </div>
    );

  return (
    <div className={styles.rahmen}>
      <header className={styles.kopf}>
        <Marke />
        <nav className={styles.nav}>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.aktiv : ""}`
            }
          >
            <ClipboardCheck size={20} /> Geräte
          </NavLink>
          <NavLink
            to="/container"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.aktiv : ""}`
            }
          >
            <Boxes size={20} /> Container
          </NavLink>
          <NavLink
            to="/protokoll"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.aktiv : ""}`
            }
          >
            <Printer size={20} /> Protokolle
          </NavLink>
        </nav>
        <div className={styles.nutzer}>
          <span className={styles.mail}>{session.email}</span>
          <Button
            variant="ghost"
            size="icon-md"
            aria-label="Abmelden"
            onClick={() => {
              supabase.signOut();
              toast("Abgemeldet");
            }}
          >
            <LogOut size={20} />
          </Button>
        </div>
      </header>
      <main className={styles.inhalt}>{children}</main>
    </div>
  );
};
