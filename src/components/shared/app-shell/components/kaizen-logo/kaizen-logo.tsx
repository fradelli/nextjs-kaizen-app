import Image from "next/image";
import styles from "./kaizen-logo.module.css";

const symbolSizes = "(min-width: 48rem) 64px, 56px";

export function KaizenLogo() {
  return (
    <span
      aria-hidden="true"
      className={`${styles.logo} relative block size-14 shrink-0 md:size-16`}
    >
      <Image
        src="/brand/kaizen-symbol.png"
        className={styles.aurora}
        fill
        sizes={symbolSizes}
        alt=""
      />
      <Image
        src="/brand/kaizen-symbol-vivid.png"
        className={styles.vivid}
        fill
        loading="eager"
        sizes={symbolSizes}
        alt=""
      />
    </span>
  );
}
