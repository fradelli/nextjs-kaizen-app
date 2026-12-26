import Image from "next/image";

export function KaizenLogo() {
  return (
    <span aria-hidden="true" className="relative block size-14 shrink-0 md:size-16">
      <Image src="/brand/kaizen-symbol.png" fill sizes="(min-width: 48rem) 64px, 56px" alt="" />
    </span>
  );
}
