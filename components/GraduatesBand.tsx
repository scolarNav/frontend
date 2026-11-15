import Image from "next/image";

/**
 * Last section of the home page: graduates throwing their caps, standing directly on the footer's top edge.
 * The asset is pre-cropped (public/assets/grad-footer.png, from grad.png) so the figures' base is the image's
 * bottom row. The footer drops its top margin on this page (see ConditionalShell), and the negative bottom margin
 * slides the base of the figures under the footer, which paints on top of it.
 */
export default function GraduatesBand() {
  return (
    <div aria-hidden="true" className="mx-auto -mb-4 mt-24 w-full max-w-6xl px-4 sm:-mb-8 sm:px-6">
      <Image
        src="/assets/grad-footer.png"
        alt=""
        width={1405}
        height={532}
        sizes="(min-width: 1152px) 1104px, 100vw"
        className="block h-auto w-full"
      />
    </div>
  );
}
