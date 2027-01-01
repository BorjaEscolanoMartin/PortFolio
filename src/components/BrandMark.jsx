// src/components/BrandMark.jsx
/** The BEM_DEV mark, inline (no request of its own) and decorative: the link around it has the name. */
export default function BrandMark({ size, className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="149 148 692 692"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#a3e635"
        fillRule="evenodd"
        d="M150 148H724L840 264V420L775 494L840 572V732L730 840H150Z M260 260V722H680L723 670V572L677 494L723 416V310L676 260Z"
      />
      <path fill="#ecece6" d="M352 410L468 477V517L352 584V543L429 497L352 452Z M485 549H606V584H485Z" />
    </svg>
  );
}
