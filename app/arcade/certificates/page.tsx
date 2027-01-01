import Link from "next/link";
import { ArcadeCertificateLookup } from "../../../components/ArcadeCertificateLookup";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/certificates", {
  title: "Arcade certificates | Nicholai.online",
  description:
    "Look up a play-earned arcade certificate by its verification code. Certificates cannot be bought.",
});

export default function ArcadeCertificatesPage() {
  return (
    <section className={styles.arcade}>
      <p>
        <Link className={styles.gameLink} href="/arcade/store">
          Arcade store
        </Link>
      </p>
      <h1>Arcade certificates</h1>
      <p>
        Certificates are issued only after a server-side play record earns a
        milestone. Editing local storage cannot create a valid verification
        code. Certificates cannot be bought, including with donor discounts.
      </p>
      <ArcadeCertificateLookup />
    </section>
  );
}
