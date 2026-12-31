import { useQuery } from "@tanstack/react-query";
import { logoKomprimieren } from "../helpers/logoKomprimieren";

type Props = { src: string; alt: string; className?: string };

/**
 * Zeigt ein kleines Bild (Data-URL) ohne weißen Hintergrund. Neue Bilder sind schon freigestellt
 * gespeichert, früher gewählte werden hier beim Anzeigen freigestellt.
 */
export const FreiesBild = ({ src, alt, className }: Props) => {
  const frei = useQuery({
    queryKey: ["freigestellt", src],
    queryFn: async () => logoKomprimieren(await (await fetch(src)).blob(), true),
    staleTime: Infinity,
    networkMode: "always",
    retry: false,
  });
  if (frei.isPending) return null;
  return <img src={frei.data ?? src} alt={alt} className={className} />;
};
